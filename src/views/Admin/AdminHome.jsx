'use client';

import React, { useState, useEffect } from 'react';
import { useNavigate, safeStorage } from '@/lib/routerCompat';
import api from '@/lib/axios';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Users,
  GraduationCap,
  Shield,
  Building2,
  CheckCircle2,
  School,
  BookOpen,
  Wallet,
  AlertCircle,
  ArrowRight,
  X,
} from 'lucide-react';
import {
  KpiGradientCard,
  DashboardPanel,
  DateNavigatorBar,
  ProgressBarRow,
} from '@/components/DashboardWidgets';

const formatIsoDate = (dateObj) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const DEFAULT_AVATAR_URL = 'https://cdn-icons-png.flaticon.com/512/149/149071.png';

const getAdminProfileStatus = (userObj) => {
  const checks = [
    {
      key: 'profileImage',
      label: 'Profile Photo',
      done: Boolean(userObj?.profileImage && userObj.profileImage !== DEFAULT_AVATAR_URL),
    },
    {
      key: 'phone',
      label: 'Phone Number',
      done: Boolean(userObj?.phone && String(userObj.phone).trim()),
    },
    {
      key: 'address',
      label: 'Address',
      done: Boolean(userObj?.address && String(userObj.address).trim()),
    },
    {
      key: 'bloodGroup',
      label: 'Blood Group',
      done: Boolean(userObj?.bloodGroup && userObj.bloodGroup !== 'Unknown'),
    },
  ];
  const missing = checks.filter((c) => !c.done);
  const completedCount = checks.length - missing.length;
  const pct = Math.round((completedCount / checks.length) * 100);
  return { missing, completedCount, totalCount: checks.length, pct };
};

const AdminHome = () => {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [adminUser, setAdminUser] = useState({});
  const [profileBannerDismissed, setProfileBannerDismissed] = useState(false);

  useEffect(() => {
    try {
      setAdminUser(JSON.parse(safeStorage.getItem('user')) || {});
    } catch {
      setAdminUser({});
    }
    if (typeof window !== 'undefined') {
      setProfileBannerDismissed(
        window.sessionStorage.getItem('adminProfileBannerDismissed') === '1'
      );
    }
  }, []);

  useEffect(() => {
    const syncUser = (e) => {
      if (e?.detail) {
        setAdminUser(e.detail);
        return;
      }
      try {
        setAdminUser(JSON.parse(safeStorage.getItem('user')) || {});
      } catch {
        setAdminUser({});
      }
    };
    window.addEventListener('userProfileUpdated', syncUser);
    return () => window.removeEventListener('userProfileUpdated', syncUser);
  }, []);

  const profileStatus = getAdminProfileStatus(adminUser);
  const [stats, setStats] = useState({
    students: 0,
    teachers: 0,
    classes: 0,
    pendingLeaves: 0,
    collectionPct: 88,
    syllabusAvg: 0,
    syllabusCount: 0,
    salaryPaidTotal: 0,
    salaryPendingCount: 0,
    salaryCount: 0,
  });
  const [notices, setNotices] = useState([]);

  useEffect(() => {
    const fetchGeneralStats = async () => {
      const [nRes, fRes, lRes, sylRes, salRes] = await Promise.allSettled([
        api.get('/notice/getall'),
        api.get('/fee/all'),
        api.get('/management/leave/all'),
        api.get('/syllabus/all'),
        api.get('/salary/all'),
      ]);

      const noticeList =
        nRes.status === 'fulfilled' && Array.isArray(nRes.value.data) ? nRes.value.data : [];
      const fees =
        fRes.status === 'fulfilled' && Array.isArray(fRes.value.data) ? fRes.value.data : [];
      const leaves =
        lRes.status === 'fulfilled' && Array.isArray(lRes.value.data) ? lRes.value.data : [];
      const syllabi =
        sylRes.status === 'fulfilled' && Array.isArray(sylRes.value.data) ? sylRes.value.data : [];
      const salaries =
        salRes.status === 'fulfilled' && Array.isArray(salRes.value.data) ? salRes.value.data : [];

      const totalPaid = fees.reduce((acc, f) => acc + (Number(f.totalPaid) || 0), 0);
      const totalDue = fees.reduce((acc, f) => acc + (Number(f.totalDue) || 0), 0);
      const totalBilled = totalPaid + totalDue;
      const collectionPct = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 88;

      const syllabusAvg =
        syllabi.length > 0
          ? Math.round(
              syllabi.reduce((acc, s) => acc + (Number(s.totalProgress) || 0), 0) / syllabi.length
            )
          : 0;
      const salaryPaidTotal = salaries
        .filter((s) => s.status === 'Paid')
        .reduce((acc, s) => acc + (Number(s.totalAmount) || 0), 0);
      const salaryPendingCount = salaries.filter((s) => s.status !== 'Paid').length;

      setNotices(noticeList.slice(0, 5));
      setStats((prev) => ({
        ...prev,
        pendingLeaves: leaves.filter((l) => l.status === 'Pending').length,
        collectionPct,
        syllabusAvg,
        syllabusCount: syllabi.length,
        salaryPaidTotal,
        salaryPendingCount,
        salaryCount: salaries.length,
      }));
    };
    fetchGeneralStats();
  }, []);

  useEffect(() => {
    let active = true;
    const isoDate = formatIsoDate(selectedDate);

    const fetchSummary = async () => {
      setLoadingSummary(true);
      try {
        const res = await api.get(`/attendance/admin/summary?date=${isoDate}`);
        if (!active) return;
        setSummary(res.data);
        setStats((prev) => ({
          ...prev,
          students: res.data.students?.total || 0,
          teachers: res.data.teachers?.total || 0,
          classes: res.data.classes?.length || 0,
        }));
      } catch (err) {
        console.error('Failed to load admin summary', err);
      } finally {
        if (active) setLoadingSummary(false);
      }
    };

    fetchSummary();
    return () => {
      active = false;
    };
  }, [selectedDate]);

  const shiftDate = (days) => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const studentGender = summary?.students?.genderCount || { male: 0, female: 0, other: 0 };
  const teacherGender = summary?.teachers?.genderCount || { male: 0, female: 0, other: 0 };
  const studentDaily = summary?.students?.dailyAttendance || {
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    marked: 0,
    unmarked: 0,
    rate: 0,
    byGender: { male: { present: 0, total: 0 }, female: { present: 0, total: 0 } },
  };
  const teacherDaily = summary?.teachers?.dailyAttendance || {
    present: 0,
    absent: 0,
    late: 0,
    onLeave: 0,
    marked: 0,
    unmarked: 0,
    rate: 0,
    byGender: { male: { present: 0, total: 0 }, female: { present: 0, total: 0 } },
  };
  const classRows = summary?.classes || [];

  const chartData = [
    { name: 'Students (M)', count: studentGender.male },
    { name: 'Students (F)', count: studentGender.female },
    { name: 'Teachers (M)', count: teacherGender.male },
    { name: 'Teachers (F)', count: teacherGender.female },
  ];

  return (
    <div className="space-y-5">
      {/* Incomplete Admin Profile Prompt */}
      {profileStatus.missing.length > 0 && !profileBannerDismissed && (
        <div className="bg-[#FFFBF0] border border-[#F2A900]/50 border-l-4 border-l-[#F2A900] rounded-md px-4 py-3 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-[#F2A900]/20 text-[#9a6b00] flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircle size={18} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[14px] font-bold text-slate-800">
                  Complete your Admin profile
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#F2A900]/20 text-[#9a6b00] text-[10.5px] font-bold tabular-nums">
                  {profileStatus.pct}% complete ({profileStatus.completedCount}/
                  {profileStatus.totalCount})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-600 font-medium">Missing:</span>
                {profileStatus.missing.map((item) => (
                  <span
                    key={item.key}
                    className="px-2 py-0.5 rounded bg-white border border-[#F2A900]/40 text-slate-700 font-semibold"
                  >
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 pl-12 lg:pl-0">
            <button
              type="button"
              onClick={() => navigate('/admin/profile')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-[12px] font-semibold shadow-xs transition cursor-pointer"
            >
              Complete Profile <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileBannerDismissed(true);
                sessionStorage.setItem('adminProfileBannerDismissed', '1');
              }}
              title="Remind me later"
              aria-label="Dismiss reminder"
              className="p-2 rounded-md text-slate-500 hover:bg-slate-200/70 transition cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Top 4 KPI / Feature Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Students"
          value={stats.students.toLocaleString()}
          subtitle={`Male: ${studentGender.male} • Female: ${studentGender.female}${
            studentGender.other > 0 ? ` • Other: ${studentGender.other}` : ''
          }`}
          icon={GraduationCap}
          onClick={() => navigate('/admin/students')}
        />
        <KpiGradientCard
          variant="coral"
          title="Total Teachers"
          value={`${stats.teachers} Active`}
          subtitle={`Male: ${teacherGender.male} • Female: ${teacherGender.female}${
            stats.pendingLeaves > 0 ? ` • ${stats.pendingLeaves} Leaves` : ''
          }`}
          icon={Users}
          onClick={() => navigate('/admin/teachers')}
        />
        <KpiGradientCard
          variant="royal"
          title="DAILY ATTENDANCE"
          description={`Students Present: ${studentDaily.present}/${stats.students} (${studentDaily.rate}%) • Teachers Present: ${teacherDaily.present}/${stats.teachers}`}
          subtitle={`${stats.classes} Active Classes`}
          icon={Building2}
          onClick={() => navigate('/admin/attendance')}
        />
        <KpiGradientCard
          variant="amber"
          title={`Fee Collection : ${stats.collectionPct}%`}
          chartPoints={[7.4, 8.1, 7.9, (stats.collectionPct / 10).toFixed(1)]}
          onClick={() => navigate('/admission/fees')}
        />
      </div>

      {/* Row 2: 4 Module Shortcut KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Classes"
          value={`${stats.classes} Active`}
          subtitle="Manage Classes & Sections"
          icon={School}
          onClick={() => navigate('/admin/classes')}
        />
        <KpiGradientCard
          variant="royal"
          title="Academic Progress"
          value={`${stats.syllabusAvg}% Avg`}
          subtitle={
            stats.syllabusCount > 0
              ? `${stats.syllabusCount} Subject Syllabi`
              : 'View Curriculum Tracking'
          }
          icon={BookOpen}
          onClick={() => navigate('/admin/syllabus-overview')}
        />
        <KpiGradientCard
          variant="coral"
          title="Salaries"
          value={`₹${stats.salaryPaidTotal.toLocaleString()}`}
          subtitle={
            stats.salaryPendingCount > 0
              ? `${stats.salaryPendingCount} Pending Payroll`
              : `${stats.salaryCount} Payroll Records`
          }
          icon={Wallet}
          onClick={() => navigate('/admin/salaries')}
        />
        <KpiGradientCard
          variant="amber"
          title="Cells Hub"
          value="5 Cells"
          subtitle="Admission • Exam • Discipline • Sports • Mgmt"
          icon={Shield}
          onClick={() => navigate('/admin/cells')}
        />
      </div>

      {/* Daily Attendance & Gender Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DashboardPanel
          title="Daily Attendance & Gender Summary"
          rightSlot={
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={formatIsoDate(selectedDate)}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(new Date(`${e.target.value}T00:00:00`));
                }}
                className="px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px] text-slate-700 outline-none"
              />
              <button
                onClick={() => navigate('/admin/attendance')}
                className="text-[12px] font-medium text-[#1A6EC4] hover:underline cursor-pointer"
              >
                Mark Attendance
              </button>
            </div>
          }
        >
          <DateNavigatorBar
            date={selectedDate}
            onPrev={() => shiftDate(-1)}
            onNext={() => shiftDate(1)}
            onToday={() => setSelectedDate(new Date())}
          />

          {loadingSummary ? (
            <div className="py-10 text-center text-[13px] text-slate-400">
              Calculating attendance metrics...
            </div>
          ) : (
            <div className="space-y-4">
              {/* Student Daily Breakdown */}
              <div className="p-3.5 rounded border border-slate-200 bg-slate-50/50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-slate-800 flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-[#26BFA3]" /> Student Daily
                    Attendance
                  </span>
                  <span className="text-[12px] font-bold text-[#1A6EC4]">
                    {studentDaily.rate}% Present
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center text-[12px]">
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">Present</div>
                    <div className="font-bold text-emerald-600">{studentDaily.present}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">Absent</div>
                    <div className="font-bold text-rose-600">{studentDaily.absent}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">Late</div>
                    <div className="font-bold text-amber-600">{studentDaily.late}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">Unmarked</div>
                    <div className="font-bold text-slate-500">{studentDaily.unmarked}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 text-[11.5px] text-slate-600 pt-1">
                  <span>
                    Male Present:{' '}
                    <strong className="text-slate-800">
                      {studentDaily.byGender?.male?.present || 0} /{' '}
                      {studentDaily.byGender?.male?.total || 0}
                    </strong>
                  </span>
                  <span>
                    Female Present:{' '}
                    <strong className="text-slate-800">
                      {studentDaily.byGender?.female?.present || 0} /{' '}
                      {studentDaily.byGender?.female?.total || 0}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Teacher Daily Breakdown */}
              <div className="p-3.5 rounded border border-slate-200 bg-slate-50/50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-slate-800 flex items-center gap-1.5">
                    <Users size={14} className="text-[#1A6EC4]" /> Teacher Daily Attendance
                  </span>
                  <span className="text-[12px] font-bold text-[#1A6EC4]">
                    {teacherDaily.rate}% Present
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center text-[12px]">
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">Present</div>
                    <div className="font-bold text-emerald-600">{teacherDaily.present}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">Absent</div>
                    <div className="font-bold text-rose-600">{teacherDaily.absent}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">On Leave</div>
                    <div className="font-bold text-amber-600">{teacherDaily.onLeave}</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200/70">
                    <div className="text-[10.5px] text-slate-400">Unmarked</div>
                    <div className="font-bold text-slate-500">{teacherDaily.unmarked}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 text-[11.5px] text-slate-600 pt-1">
                  <span>
                    Male Present:{' '}
                    <strong className="text-slate-800">
                      {teacherDaily.byGender?.male?.present || 0} /{' '}
                      {teacherDaily.byGender?.male?.total || 0}
                    </strong>
                  </span>
                  <span>
                    Female Present:{' '}
                    <strong className="text-slate-800">
                      {teacherDaily.byGender?.female?.present || 0} /{' '}
                      {teacherDaily.byGender?.female?.total || 0}
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          )}
        </DashboardPanel>

        <DashboardPanel title="Gender Distribution (Students & Teachers)">
          <div className="space-y-3.5 mb-4">
            <ProgressBarRow
              label="Male Students"
              sublabel={`${studentGender.male} of ${stats.students}`}
              value={stats.students > 0 ? Math.round((studentGender.male / stats.students) * 100) : 0}
            />
            <ProgressBarRow
              label="Female Students"
              sublabel={`${studentGender.female} of ${stats.students}`}
              value={
                stats.students > 0 ? Math.round((studentGender.female / stats.students) * 100) : 0
              }
            />
            <ProgressBarRow
              label="Male Teachers"
              sublabel={`${teacherGender.male} of ${stats.teachers}`}
              value={stats.teachers > 0 ? Math.round((teacherGender.male / stats.teachers) * 100) : 0}
            />
            <ProgressBarRow
              label="Female Teachers"
              sublabel={`${teacherGender.female} of ${stats.teachers}`}
              value={
                stats.teachers > 0 ? Math.round((teacherGender.female / stats.teachers) * 100) : 0
              }
            />
          </div>

          <div className="h-[195px] pt-2 border-t border-slate-100">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 11.5, fontWeight: 500 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 11.5, fontWeight: 500 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#1877D2" radius={[4, 4, 0, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DashboardPanel>
      </div>

      {/* Class-Wise Student Count, Gender Count & Daily Attendance */}
      <DashboardPanel
        title="Class-Wise Student Count, Gender Breakdown & Daily Attendance"
        rightSlot={
          <span className="text-[11.5px] font-medium text-slate-500">
            {formatIsoDate(selectedDate)} • {classRows.length} Classes
          </span>
        }
      >
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A4A8F] text-white text-[11.5px] font-semibold uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Class</th>
                <th className="py-2.5 px-3.5">Class Teacher</th>
                <th className="py-2.5 px-3.5 text-center">Students</th>
                <th className="py-2.5 px-3.5 text-center">Male / Female</th>
                <th className="py-2.5 px-3.5 text-center">Present</th>
                <th className="py-2.5 px-3.5 text-center">Absent / Late</th>
                <th className="py-2.5 px-3.5 text-center">M / F Present</th>
                <th className="py-2.5 px-3.5 text-right">Attendance %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {classRows.length > 0 ? (
                classRows.map((cls) => (
                  <tr
                    key={cls._id}
                    onClick={() => navigate(`/admin/class/${cls._id}`)}
                    className="hover:bg-[#F0F7FF]/60 transition cursor-pointer"
                  >
                    <td className="py-2.5 px-3.5 font-semibold text-slate-800">
                      Grade {cls.grade}-{cls.section}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600">{cls.classTeacherName}</td>
                    <td className="py-2.5 px-3.5 text-center font-semibold text-slate-800">
                      {cls.studentCount}
                    </td>
                    <td className="py-2.5 px-3.5 text-center text-[12px]">
                      <span className="text-[#1A6EC4] font-semibold">
                        {cls.genderCount.male}M
                      </span>{' '}
                      /{' '}
                      <span className="text-[#FF6080] font-semibold">
                        {cls.genderCount.female}F
                      </span>
                      {cls.genderCount.other > 0 && (
                        <span className="text-slate-400"> / {cls.genderCount.other}O</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 text-center font-semibold text-emerald-600">
                      {cls.dailyAttendance.present}
                    </td>
                    <td className="py-2.5 px-3.5 text-center text-[12px]">
                      <span className="text-rose-600 font-medium">
                        {cls.dailyAttendance.absent}A
                      </span>{' '}
                      /{' '}
                      <span className="text-amber-600 font-medium">
                        {cls.dailyAttendance.late}L
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-center text-[12px] text-slate-600">
                      {cls.dailyAttendance.byGender?.male?.present || 0}M /{' '}
                      {cls.dailyAttendance.byGender?.female?.present || 0}F
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-semibold text-[#1A6EC4] tabular-nums">
                      {cls.dailyAttendance.rate}%
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[13px] text-slate-400">
                    No classes found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </DashboardPanel>

      {/* Bottom Notices & Quick Campus Links */}
      <DashboardPanel
        title="Recent Notices & Campus Shortcuts"
        rightSlot={
          <button
            onClick={() => navigate('/admin/notices')}
            className="text-[12px] font-medium text-[#1A6EC4] hover:underline cursor-pointer"
          >
            Manage Notices
          </button>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 border border-slate-200 rounded divide-y divide-slate-200 bg-slate-50/40">
            {notices.length > 0 ? (
              notices.map((notice) => (
                <div
                  key={notice._id}
                  onClick={() => navigate('/admin/notices')}
                  className="px-4 py-2.5 hover:bg-white transition cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-slate-800 truncate">
                      {notice.title}
                    </div>
                    <div className="text-[11.5px] text-slate-500 truncate">
                      {notice.details}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(notice.date).toLocaleDateString()}
                  </span>
                </div>
              ))
            ) : (
              <div className="px-4 py-6 text-center text-[13px] text-slate-400">
                No notices published yet.
              </div>
            )}
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 gap-2.5 content-start">
            {[
              { label: 'Classes', path: '/admin/classes' },
              { label: 'Attendance', path: '/admin/attendance' },
              { label: 'Salaries', path: '/admin/salaries' },
              { label: 'Cells Hub', path: '/admin/cells' },
            ].map((item) => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className="py-2.5 px-3 rounded border border-slate-200 bg-white hover:bg-[#F0F7FF] hover:border-[#1A6EC4] text-[12.5px] font-semibold text-slate-700 hover:text-[#1A6EC4] transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Shield size={13} />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </DashboardPanel>
    </div>
  );
};

export default AdminHome;
