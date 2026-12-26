'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  FaUserCheck,
  FaUserTimes,
  FaLock,
  FaInfoCircle,
  FaTimes,
  FaEdit,
  FaCheckCircle,
} from 'react-icons/fa';
import {
  Users,
  UserCheck,
  ClipboardCheck,
  TrendingUp,
  Search,
  Calendar,
  BookOpen,
} from 'lucide-react';
import AttendanceCalendar from '@/components/AttendanceCalendar';
import StudentDetailsModal from '@/components/StudentDetailsModal';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const Attendance = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState([]);
  const [attendanceData, setAttendanceData] = useState({});
  const [classStats, setClassStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Permission & Class Info
  const [classInfo, setClassInfo] = useState(null);
  const [canEdit, setCanEdit] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const user = JSON.parse(safeStorage.getItem('user')) || {};
  const isAdmin = user.role === 'Admin';

  // Admin Campus Summary & Teacher Attendance State
  const [adminView, setAdminView] = useState(isAdmin ? 'summary' : 'class');
  const [adminSummary, setAdminSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [teacherStatusMap, setTeacherStatusMap] = useState({});

  // Details Modal State
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showCalModal, setShowCalModal] = useState(false);

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const res = await api.get('/class/getall');
        const classesList = Array.isArray(res.data) ? res.data : [];
        setClasses(classesList);

        const myClass = classesList.find(
          (c) =>
            c.classTeacher?.email &&
            user.email &&
            c.classTeacher.email.toLowerCase() === user.email.toLowerCase()
        );

        if (myClass) {
          setSelectedClass(myClass._id);
        }
      } catch {
        toast.error('Failed to fetch classes');
      }
    };
    fetchClasses();
  }, [user.email]);

  const handleFetchStudents = useCallback(async () => {
    if (!selectedClass) return;
    setLoading(true);
    setStudents([]);
    setIsEditing(false);

    try {
      const classRes = await api.get(`/class/details/${selectedClass}`);
      setClassInfo(classRes.data);

      const ct = classRes.data.classTeacher;
      const canMark =
        user.role === 'Admin' ||
        (user.email &&
          ct?.email &&
          user.email.toLowerCase() === ct.email.toLowerCase()) ||
        (user._id && ct?.user && user._id === ct.user);
      setCanEdit(canMark);

      const [studentRes, attendRes, statsRes] = await Promise.all([
        api.get(`/student/class/${selectedClass}`),
        api.get(`/attendance/${selectedClass}/${date}`),
        api.get(`/attendance/stats/${selectedClass}`),
      ]);

      setStudents(studentRes.data || []);

      const existingData = {};
      (attendRes.data || []).forEach((record) => {
        if (record.student?._id) {
          existingData[record.student._id] = record.status;
        }
      });

      const initialData = { ...existingData };
      (studentRes.data || []).forEach((s) => {
        if (!initialData[s._id]) initialData[s._id] = 'Present';
      });
      setAttendanceData(initialData);

      const statsMap = {};
      (statsRes.data || []).forEach((s) => {
        statsMap[s._id] =
          s.total > 0 ? ((s.present / s.total) * 100).toFixed(1) : 0;
      });
      setClassStats(statsMap);
    } catch {
      toast.error('Error fetching class register');
    } finally {
      setLoading(false);
    }
  }, [selectedClass, date, user.role, user.email, user._id]);

  useEffect(() => {
    if (selectedClass) {
      handleFetchStudents();
    }
  }, [selectedClass, date, handleFetchStudents]);

  const fetchAdminSummary = useCallback(
    async (targetDate) => {
      if (!isAdmin) return;
      setLoadingSummary(true);
      try {
        const res = await api.get(`/attendance/admin/summary?date=${targetDate}`);
        setAdminSummary(res.data);
        const tMap = {};
        (res.data.teachers?.records || []).forEach((t) => {
          tMap[t._id] =
            t.status === 'Unmarked' || t.status === 'On Leave'
              ? 'Present'
              : t.status;
        });
        setTeacherStatusMap(tMap);
      } catch {
        toast.error('Failed to load campus attendance summary');
      } finally {
        setLoadingSummary(false);
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    if (isAdmin) {
      fetchAdminSummary(date);
    }
  }, [isAdmin, date, fetchAdminSummary]);

  const handleSaveTeacherAttendance = async () => {
    if (!isAdmin) return;
    setSubmitting(true);
    try {
      const payload = Object.entries(teacherStatusMap).map(
        ([teacherId, status]) => ({
          teacherId,
          status,
        })
      );
      await api.post('/attendance/admin/teacher-mark', {
        date,
        attendanceData: payload,
      });
      toast.success('Teacher daily attendance saved!');
      fetchAdminSummary(date);
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to save teacher attendance'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = (studentId) => {
    if (!canEdit || !isEditing) return;
    setAttendanceData((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === 'Present' ? 'Absent' : 'Present',
    }));
  };

  const handleSave = async () => {
    if (!canEdit || !isEditing) return;
    setSubmitting(true);
    try {
      const formattedData = Object.keys(attendanceData).map((id) => ({
        student: id,
        status: attendanceData[id],
      }));

      await api.post('/attendance/mark', {
        date,
        sClass: selectedClass,
        attendanceData: formattedData,
      });
      toast.success('Attendance saved successfully!');
      setIsEditing(false);
      if (isAdmin) fetchAdminSummary(date);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save attendance');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewAdded = (updatedStudent) => {
    setStudents((prev) =>
      prev.map((s) => (s._id === updatedStudent._id ? updatedStudent : s))
    );
    setSelectedStudent(updatedStudent);
  };

  const isMyClass = (cls) =>
    cls.classTeacher?.email &&
    user.email &&
    cls.classTeacher.email.toLowerCase() === user.email.toLowerCase();

  const markAllPresent = () => {
    if (!canEdit || !isEditing) return;
    const allPresent = {};
    students.forEach((s) => {
      allPresent[s._id] = 'Present';
    });
    setAttendanceData(allPresent);
    toast.success('All students marked as Present');
  };

  const presentCount = useMemo(
    () =>
      students.filter((s) => attendanceData[s._id] === 'Present').length,
    [students, attendanceData]
  );
  const absentCount = Math.max(0, students.length - presentCount);
  const classRate =
    students.length > 0
      ? Math.round((presentCount / students.length) * 100)
      : 0;

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        String(s.rollNum || '').toLowerCase().includes(q)
    );
  }, [students, searchTerm]);

  const showAdminKpi = isAdmin && adminView !== 'class' && adminSummary;

  return (
    <div className="space-y-4 pb-20 md:pb-6 relative">
      {submitting && <Loader fullScreen text="Synchronizing Attendance Data..." />}

      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {showAdminKpi ? (
          <>
            <KpiGradientCard
              variant="teal"
              title="Campus Students"
              value={adminSummary.students.total}
              subtitle={`${adminSummary.students.genderCount.male}M / ${adminSummary.students.genderCount.female}F • ${adminSummary.students.dailyAttendance.present} Present`}
              icon={Users}
              chartPoints={[
                Math.max(adminSummary.students.dailyAttendance.present - 3, 1),
                Math.max(adminSummary.students.dailyAttendance.present - 1, 1),
                adminSummary.students.dailyAttendance.present || 1,
                adminSummary.students.total || 1,
              ]}
            />
            <KpiGradientCard
              variant="coral"
              title="Faculty Strength"
              value={adminSummary.teachers.total}
              subtitle={`${adminSummary.teachers.genderCount.male}M / ${adminSummary.teachers.genderCount.female}F • ${adminSummary.teachers.dailyAttendance.present} Present`}
              icon={UserCheck}
              chartPoints={[
                Math.max(adminSummary.teachers.dailyAttendance.present - 1, 1),
                adminSummary.teachers.dailyAttendance.present || 1,
                adminSummary.teachers.total || 1,
                adminSummary.teachers.total || 1,
              ]}
              onClick={() => setAdminView('teachers')}
            />
            <KpiGradientCard
              variant="royal"
              title="ATTENDANCE REGISTER"
              description={`Daily roll call for ${date} — switch between campus summary, teacher attendance, and class registers.`}
              icon={ClipboardCheck}
              onClick={() => setAdminView('class')}
            />
            <KpiGradientCard
              variant="amber"
              title="Daily Turnout Rate"
              value={`${adminSummary.students.dailyAttendance.rate}%`}
              subtitle={`${adminSummary.classes.length} Active Classes`}
              icon={TrendingUp}
              chartPoints={[72, 78, 84, Number(adminSummary.students.dailyAttendance.rate) || 85]}
            />
          </>
        ) : (
          <>
            <KpiGradientCard
              variant="teal"
              title="Class Enrollment"
              value={students.length}
              subtitle={
                classInfo
                  ? `Grade ${classInfo.grade}-${classInfo.section}`
                  : 'Select a target class'
              }
              icon={Users}
              chartPoints={[
                Math.max(students.length - 3, 1),
                Math.max(students.length - 1, 1),
                students.length || 1,
                students.length || 1,
              ]}
            />
            <KpiGradientCard
              variant="coral"
              title="Marked Present"
              value={presentCount}
              subtitle={`${absentCount} Absent on ${date}`}
              icon={UserCheck}
              chartPoints={[
                Math.max(presentCount - 2, 0),
                Math.max(presentCount - 1, 0),
                presentCount,
                students.length || 1,
              ]}
            />
            <KpiGradientCard
              variant="royal"
              title="DAILY REGISTER"
              description={
                classInfo
                  ? canEdit
                    ? isEditing
                      ? `Editing enabled for Grade ${classInfo.grade}-${classInfo.section}.`
                      : `Managed by ${classInfo.classTeacher?.name || 'Admin'} — click to unlock register.`
                    : `Read-only register (managed by ${classInfo.classTeacher?.name || 'Class Teacher'}).`
                  : 'Pick a class & academic date below to load or mark daily attendance.'
              }
              icon={ClipboardCheck}
              onClick={() => {
                if (canEdit && !isEditing && selectedClass) setIsEditing(true);
              }}
            />
            <KpiGradientCard
              variant="amber"
              title="Session Rate"
              value={`${classRate}%`}
              subtitle={`Register Date: ${date}`}
              icon={TrendingUp}
              chartPoints={[70, 76, 82, classRate || 85]}
            />
          </>
        )}
      </div>

      {/* Main CampusGrid Register Shell */}
      <DashboardPanel
        title="Attendance & Daily Register"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <div className="flex bg-[#F2F5F8] border border-slate-200 rounded-md p-0.5">
                {[
                  { id: 'summary', label: 'Campus Summary' },
                  { id: 'teachers', label: 'Teachers' },
                  { id: 'class', label: 'Class Register' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAdminView(tab.id)}
                    className={`px-3 py-1 rounded text-[11.5px] font-semibold transition cursor-pointer ${
                      adminView === tab.id
                        ? 'bg-[#0A4A8F] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="pl-8 pr-2.5 py-1 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] focus:bg-white"
              />
            </div>
          </div>
        }
      >
        {/* Admin View 1: Campus & Gender Summary */}
        {isAdmin && adminView === 'summary' && (
          <div className="p-4 space-y-4">
            {loadingSummary || !adminSummary ? (
              <div className="py-12 text-center text-xs font-semibold text-slate-400">
                Loading campus daily summary...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-md p-4 bg-white space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#0A4A8F] border-b border-slate-100 pb-2">
                      Students — Gender & Daily Attendance
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                      <div className="p-2.5 bg-[#F2F5F8] rounded border border-slate-200">
                        <div className="text-[10.5px] text-slate-500 font-medium">
                          Total Students
                        </div>
                        <div className="text-lg font-bold text-slate-800">
                          {adminSummary.students.total}
                        </div>
                      </div>
                      <div className="p-2.5 bg-[#F0F7FF] rounded border border-[#CFE4FB]">
                        <div className="text-[10.5px] text-slate-500 font-medium">
                          Male / Female
                        </div>
                        <div className="text-sm font-bold text-[#1A6EC4] mt-0.5">
                          {adminSummary.students.genderCount.male}M /{' '}
                          {adminSummary.students.genderCount.female}F
                        </div>
                      </div>
                      <div className="p-2.5 bg-emerald-50 rounded border border-emerald-200">
                        <div className="text-[10.5px] text-emerald-700 font-medium">
                          Present Today
                        </div>
                        <div className="text-base font-bold text-emerald-700 mt-0.5">
                          {adminSummary.students.dailyAttendance.present} (
                          {adminSummary.students.dailyAttendance.rate}%)
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-4 pt-1">
                      <span>
                        Male Present:{' '}
                        <strong>
                          {adminSummary.students.dailyAttendance.byGender.male.present}/
                          {adminSummary.students.dailyAttendance.byGender.male.total}
                        </strong>
                      </span>
                      <span>
                        Female Present:{' '}
                        <strong>
                          {adminSummary.students.dailyAttendance.byGender.female.present}/
                          {adminSummary.students.dailyAttendance.byGender.female.total}
                        </strong>
                      </span>
                      <span>
                        Absent:{' '}
                        <strong className="text-rose-600">
                          {adminSummary.students.dailyAttendance.absent}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-md p-4 bg-white space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#0A4A8F] border-b border-slate-100 pb-2">
                      Teachers — Gender & Daily Attendance
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                      <div className="p-2.5 bg-[#F2F5F8] rounded border border-slate-200">
                        <div className="text-[10.5px] text-slate-500 font-medium">
                          Total Teachers
                        </div>
                        <div className="text-lg font-bold text-slate-800">
                          {adminSummary.teachers.total}
                        </div>
                      </div>
                      <div className="p-2.5 bg-[#F0F7FF] rounded border border-[#CFE4FB]">
                        <div className="text-[10.5px] text-slate-500 font-medium">
                          Male / Female
                        </div>
                        <div className="text-sm font-bold text-[#1A6EC4] mt-0.5">
                          {adminSummary.teachers.genderCount.male}M /{' '}
                          {adminSummary.teachers.genderCount.female}F
                        </div>
                      </div>
                      <div className="p-2.5 bg-emerald-50 rounded border border-emerald-200">
                        <div className="text-[10.5px] text-emerald-700 font-medium">
                          Present Today
                        </div>
                        <div className="text-base font-bold text-emerald-700 mt-0.5">
                          {adminSummary.teachers.dailyAttendance.present} (
                          {adminSummary.teachers.dailyAttendance.rate}%)
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-4 pt-1">
                      <span>
                        Male Present:{' '}
                        <strong>
                          {adminSummary.teachers.dailyAttendance.byGender.male.present}/
                          {adminSummary.teachers.dailyAttendance.byGender.male.total}
                        </strong>
                      </span>
                      <span>
                        Female Present:{' '}
                        <strong>
                          {adminSummary.teachers.dailyAttendance.byGender.female.present}/
                          {adminSummary.teachers.dailyAttendance.byGender.female.total}
                        </strong>
                      </span>
                      <span>
                        On Leave:{' '}
                        <strong className="text-amber-600">
                          {adminSummary.teachers.dailyAttendance.onLeave}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                        <th className="py-2.5 px-3.5">Class</th>
                        <th className="py-2.5 px-3.5">Class Teacher</th>
                        <th className="py-2.5 px-3.5 text-center">Students</th>
                        <th className="py-2.5 px-3.5 text-center">Male / Female</th>
                        <th className="py-2.5 px-3.5 text-center">Present / Absent</th>
                        <th className="py-2.5 px-3.5 text-center">M / F Present</th>
                        <th className="py-2.5 px-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {adminSummary.classes.map((cls) => (
                        <tr key={cls._id} className="hover:bg-[#F2F5F8]/60">
                          <td className="py-2.5 px-3.5 font-semibold text-slate-800">
                            Grade {cls.grade}-{cls.section}
                          </td>
                          <td className="py-2.5 px-3.5 text-slate-600">
                            {cls.classTeacherName}
                          </td>
                          <td className="py-2.5 px-3.5 text-center font-semibold">
                            {cls.studentCount}
                          </td>
                          <td className="py-2.5 px-3.5 text-center text-xs">
                            <span className="text-[#1A6EC4] font-semibold">
                              {cls.genderCount.male}M
                            </span>{' '}
                            /{' '}
                            <span className="text-[#FF6080] font-semibold">
                              {cls.genderCount.female}F
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-center text-xs">
                            <span className="text-emerald-600 font-semibold">
                              {cls.dailyAttendance.present}P
                            </span>{' '}
                            /{' '}
                            <span className="text-rose-600 font-semibold">
                              {cls.dailyAttendance.absent}A
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-center text-xs text-slate-600">
                            {cls.dailyAttendance.byGender.male.present}M /{' '}
                            {cls.dailyAttendance.byGender.female.present}F
                          </td>
                          <td className="py-2.5 px-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedClass(cls._id);
                                setAdminView('class');
                              }}
                              className="px-2.5 py-1 bg-[#F0F7FF] text-[#1A6EC4] rounded text-[11.5px] font-semibold hover:bg-[#1A6EC4] hover:text-white transition cursor-pointer"
                            >
                              Open Register
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* Admin View 2: Teacher Daily Register */}
        {isAdmin && adminView === 'teachers' && (
          <div className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F2F5F8] border border-slate-200 rounded-md p-3">
              <div className="text-xs font-semibold text-slate-700">
                Teacher Roll Call for <span className="text-[#0A4A8F]">{date}</span>
              </div>
              <button
                type="button"
                onClick={handleSaveTeacherAttendance}
                className="px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold cursor-pointer transition"
              >
                Save Teacher Attendance
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3.5">Teacher</th>
                    <th className="py-2.5 px-3.5">Gender</th>
                    <th className="py-2.5 px-3.5">Assigned Class</th>
                    <th className="py-2.5 px-3.5 text-right">Daily Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {(adminSummary?.teachers?.records || []).map((t) => (
                    <tr key={t._id} className="hover:bg-[#F2F5F8]/60">
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-slate-800">{t.name}</div>
                        <div className="text-[11px] text-slate-500">{t.email}</div>
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-600">{t.gender}</td>
                      <td className="py-2.5 px-3.5 text-slate-600">
                        {t.classAssigned}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <select
                          value={teacherStatusMap[t._id] || 'Present'}
                          onChange={(e) =>
                            setTeacherStatusMap((prev) => ({
                              ...prev,
                              [t._id]: e.target.value,
                            }))
                          }
                          className="px-2.5 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
                        >
                          <option value="Present">Present</option>
                          <option value="Absent">Absent</option>
                          <option value="Late">Late</option>
                          <option value="Half Day">Half Day</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {(adminSummary?.teachers?.records || []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        No teachers found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* View 3: Class Attendance Daily Register */}
        {(!isAdmin || adminView === 'class') && (
          <div className="p-4 space-y-4">
            {/* Compact Filter Bar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#F2F5F8] p-3.5 rounded-md border border-slate-200">
              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Target Class
                </label>
                <div className="relative">
                  <BookOpen className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-800 outline-none focus:border-[#1A6EC4] cursor-pointer"
                    value={selectedClass}
                    onChange={(e) => setSelectedClass(e.target.value)}
                  >
                    <option value="">
                      {classes.length === 0
                        ? 'Loading classes...'
                        : '-- Choose Target Class --'}
                    </option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>
                        Grade {c.grade} - {c.section}
                        {isMyClass(c) ? ' (My Class)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Academic Date
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-800 outline-none focus:border-[#1A6EC4]"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Filter Student
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search name or roll #..."
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1A6EC4]"
                  />
                </div>
              </div>
            </div>

            {/* Authorization & Edit Control Banner */}
            {classInfo && (
              <div
                className={`px-4 py-2.5 rounded-md border flex flex-wrap items-center justify-between gap-3 text-xs ${
                  canEdit
                    ? isEditing
                      ? 'bg-[#E6FAF6] border-[#99E2D4] text-[#0F766E]'
                      : 'bg-[#F0F7FF] border-[#CFE4FB] text-[#0A4A8F]'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <div className="flex items-center gap-2.5 font-semibold">
                  <span
                    className={`w-7 h-7 rounded flex items-center justify-center text-white ${
                      canEdit
                        ? isEditing
                          ? 'bg-[#26BFA3]'
                          : 'bg-[#0A4A8F]'
                        : 'bg-[#F2A900]'
                    }`}
                  >
                    {canEdit ? (
                      isEditing ? (
                        <FaEdit size={12} />
                      ) : (
                        <FaUserCheck size={12} />
                      )
                    ) : (
                      <FaLock size={12} />
                    )}
                  </span>
                  <span>
                    {canEdit
                      ? isEditing
                        ? `Editing Session Active — Grade ${classInfo.grade}-${classInfo.section}`
                        : `Authorized: Class Register for Grade ${classInfo.grade}-${classInfo.section}`
                      : `View Only: Managed by ${
                          classInfo.classTeacher?.name || 'Class Teacher'
                        }`}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {canEdit && !isEditing && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <FaEdit size={11} /> Enable Editing
                    </button>
                  )}
                  {canEdit && isEditing && (
                    <>
                      <button
                        type="button"
                        onClick={markAllPresent}
                        className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 rounded text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <FaCheckCircle size={11} /> Mark All Present
                      </button>
                      <button
                        type="button"
                        onClick={handleSave}
                        className="px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <FaUserCheck size={11} /> Save Attendance
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 rounded text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Attendance Register Table / Cards */}
            {!selectedClass ? (
              <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center space-y-2">
                <FaUserCheck className="w-9 h-9 text-slate-300 mx-auto" />
                <h3 className="text-sm font-bold text-slate-700">
                  No Class Selected
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Choose a target class from the selector above to load the daily attendance register.
                </p>
              </div>
            ) : loading ? (
              <Loader message="Syncing Class Register..." />
            ) : filteredStudents.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center space-y-2">
                <FaInfoCircle className="w-8 h-8 text-amber-400 mx-auto" />
                <h3 className="text-sm font-bold text-slate-700">
                  {students.length === 0
                    ? 'No Students Enrolled'
                    : 'No Matching Students'}
                </h3>
                <p className="text-xs text-slate-500">
                  {students.length === 0
                    ? 'There are currently no students assigned to this class.'
                    : 'Adjust your search query to view matching roll numbers.'}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                        <th className="py-2.5 px-3.5">Roll No</th>
                        <th className="py-2.5 px-3.5">Student Identity</th>
                        <th className="py-2.5 px-3.5 text-center">Gender</th>
                        <th className="py-2.5 px-3.5 text-center">Consistency %</th>
                        <th className="py-2.5 px-3.5 text-center">Daily Status</th>
                        <th className="py-2.5 px-3.5 text-right">Profile</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {filteredStudents.map((student) => {
                        const status = attendanceData[student._id] || 'Present';
                        const pct = Number(classStats[student._id] || 0);
                        return (
                          <tr
                            key={student._id}
                            className="hover:bg-[#F2F5F8]/70 transition-colors"
                          >
                            <td className="py-2.5 px-3.5 font-mono font-bold text-[#0A4A8F]">
                              #{student.rollNum}
                            </td>
                            <td
                              onClick={() => {
                                setSelectedStudent(student);
                                setShowDetailsModal(true);
                              }}
                              className="py-2.5 px-3.5 font-semibold text-slate-800 hover:text-[#1A6EC4] cursor-pointer"
                            >
                              {student.name}
                            </td>
                            <td className="py-2.5 px-3.5 text-center text-xs text-slate-600">
                              {student.gender || 'N/A'}
                            </td>
                            <td className="py-2.5 px-3.5 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStudent(student);
                                  setShowCalModal(true);
                                }}
                                title="View Monthly Attendance Calendar"
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition hover:opacity-85 ${
                                  pct >= 75
                                    ? 'bg-[#26BFA3]/15 text-[#148772]'
                                    : 'bg-rose-50 text-rose-600'
                                }`}
                              >
                                {pct}%
                              </button>
                            </td>
                            <td className="py-2.5 px-3.5 text-center">
                              <button
                                type="button"
                                onClick={() => toggleStatus(student._id)}
                                disabled={!canEdit || !isEditing}
                                className={`px-4 py-1 rounded text-[11px] font-bold uppercase tracking-wider w-28 border transition ${
                                  status === 'Present'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-rose-50 text-rose-600 border-rose-200'
                                } ${
                                  canEdit && isEditing
                                    ? 'cursor-pointer hover:shadow-xs active:scale-95'
                                    : 'cursor-default opacity-80'
                                }`}
                              >
                                {status}
                              </button>
                            </td>
                            <td className="py-2.5 px-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStudent(student);
                                  setShowDetailsModal(true);
                                }}
                                className="p-1.5 rounded text-slate-400 hover:text-[#0A4A8F] hover:bg-[#F0F7FF] transition cursor-pointer"
                                title="Open Student Dossier"
                              >
                                <FaInfoCircle size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {filteredStudents.map((student) => {
                    const status = attendanceData[student._id] || 'Present';
                    const pct = Number(classStats[student._id] || 0);
                    return (
                      <div
                        key={student._id}
                        className="bg-white border border-slate-200 rounded-md p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded bg-[#0A4A8F] text-white flex items-center justify-center font-mono font-bold text-xs shrink-0">
                              {student.rollNum}
                            </span>
                            <div className="min-w-0">
                              <h3 className="text-sm font-bold text-slate-800 truncate">
                                {student.name}
                              </h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStudent(student);
                                  setShowCalModal(true);
                                }}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded mt-0.5 ${
                                  pct >= 75
                                    ? 'bg-[#26BFA3]/15 text-[#148772]'
                                    : 'bg-rose-50 text-rose-600'
                                }`}
                              >
                                {pct}% Attendance
                              </button>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudent(student);
                              setShowDetailsModal(true);
                            }}
                            className="p-1.5 text-slate-400 hover:text-[#0A4A8F]"
                          >
                            <FaInfoCircle size={16} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleStatus(student._id)}
                          disabled={!canEdit || !isEditing}
                          className={`w-full py-2 rounded border text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 ${
                            status === 'Present'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-600 border-rose-200'
                          } ${(!canEdit || !isEditing) && 'opacity-75'}`}
                        >
                          {status === 'Present' ? (
                            <>
                              <FaUserCheck /> Present
                            </>
                          ) : (
                            <>
                              <FaUserTimes /> Absent
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {canEdit && isEditing && (
                  <div className="fixed md:sticky bottom-0 left-0 right-0 p-3 bg-white/95 backdrop-blur-xs border-t border-slate-200 z-40 flex items-center justify-end gap-2 rounded-b-md">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-4 py-2 bg-white border border-slate-200 text-slate-600 text-xs font-semibold rounded hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-xs font-semibold rounded inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FaUserCheck /> Save Attendance
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </DashboardPanel>

      {showDetailsModal && selectedStudent && (
        <StudentDetailsModal
          student={selectedStudent}
          onClose={() => setShowDetailsModal(false)}
          onReviewAdded={handleReviewAdded}
        />
      )}

      {/* Attendance Calendar Modal */}
      {showCalModal && selectedStudent && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px] flex justify-center z-[120] modal-overlay-safe"
          onClick={() => setShowCalModal(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-[95vw] md:w-[85vw] lg:w-[75vw] max-h-[calc(100vh-6.5rem)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-sm font-bold">
                  {selectedStudent.name} — Attendance History
                </h3>
                <p className="text-[11px] text-white/75">
                  Roll No: #{selectedStudent.rollNum}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCalModal(false)}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <FaTimes size={13} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 custom-scrollbar">
              <AttendanceCalendar studentId={selectedStudent._id} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Attendance;
