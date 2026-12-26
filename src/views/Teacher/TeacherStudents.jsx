'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  GraduationCap,
  Search,
  Star,
  Award,
  X,
  RefreshCw,
  Users,
  ShieldCheck,
  AlertTriangle,
  School,
} from 'lucide-react';
import StudentDetailsModal from '@/components/StudentDetailsModal';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const TeacherStudents = () => {
  const [students, setStudents] = useState([]);
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');

  // Selection for Modals
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showAchievementModal, setShowAchievementModal] = useState(false);

  // Achievement Form
  const [achievementForm, setAchievementForm] = useState({
    title: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
  });
  const [submittingAchievement, setSubmittingAchievement] = useState(false);

  const user = useMemo(() => {
    try {
      return JSON.parse(safeStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const fetchClasses = async () => {
      setLoading(true);
      try {
        const res = await api.get('/class/getall');
        if (!mounted) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setAssignedClasses(list);

        if (list.length > 0) {
          const ctClass = list.find(
            (c) =>
              c.classTeacher?.email &&
              user.email &&
              c.classTeacher.email.toLowerCase() === user.email.toLowerCase()
          );
          setSelectedClassId((prev) => prev || (ctClass ? ctClass._id : list[0]._id));
        }
      } catch {
        if (mounted) toast.error('Failed to load classes');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchClasses();
    return () => {
      mounted = false;
    };
  }, [user.email]);

  useEffect(() => {
    if (!selectedClassId) return;
    let mounted = true;
    const fetchStudents = async () => {
      setLoadingStudents(true);
      try {
        const studentRes = await api.get(`/student/class/${selectedClassId}`);
        if (mounted) {
          setStudents(Array.isArray(studentRes.data) ? studentRes.data : []);
        }
      } catch {
        if (mounted) toast.error('Failed to load students');
      } finally {
        if (mounted) setLoadingStudents(false);
      }
    };
    fetchStudents();
    return () => {
      mounted = false;
    };
  }, [selectedClassId, refreshTick]);

  const handleUpdateStatus = async (studentId, category) => {
    try {
      await api.put(`/student/update/${studentId}`, { category });
      setStudents((prev) =>
        prev.map((s) => (s._id === studentId ? { ...s, category } : s))
      );
      toast.success(`Status updated to ${category}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleAddAchievement = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    if (!achievementForm.title) return toast.error('Title is required');

    setSubmittingAchievement(true);
    try {
      const student = students.find((s) => s._id === selectedStudent._id);
      const updatedAchievements = [...(student?.achievements || []), achievementForm];

      const res = await api.put(`/student/update/${selectedStudent._id}`, {
        achievements: updatedAchievements,
      });

      const updated = res.data?.student || { ...student, achievements: updatedAchievements };
      setStudents((prev) =>
        prev.map((s) => (s._id === selectedStudent._id ? updated : s))
      );
      toast.success('Achievement Added!');
      setShowAchievementModal(false);
      setAchievementForm({
        title: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
      });
    } catch {
      toast.error('Failed to add achievement');
    } finally {
      setSubmittingAchievement(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !q ||
        s.name?.toLowerCase().includes(q) ||
        String(s.rollNum || '')
          .toLowerCase()
          .includes(q);
      const matchesFilter = filterCategory === 'All' || s.category === filterCategory;
      return matchesSearch && matchesFilter;
    });
  }, [students, searchTerm, filterCategory]);

  const stats = useMemo(() => {
    const male = students.filter((s) => s.gender === 'Male').length;
    const female = students.filter((s) => s.gender === 'Female').length;
    const best = students.filter((s) => s.category === 'Best').length;
    const disciplined = students.filter((s) => s.category === 'Disciplined').length;
    const feeDefaulters = students.filter((s) => s.isDefaulter).length;
    const flaggedDefaulters = students.filter((s) => s.category === 'Defaulter').length;
    const totalReviews = students.reduce((sum, s) => sum + (s.reviews?.length || 0), 0);
    const rated = students.filter((s) => Number(s.averageRating) > 0);
    const avgRating =
      rated.length > 0
        ? (
            rated.reduce((sum, s) => sum + Number(s.averageRating || 0), 0) / rated.length
          ).toFixed(1)
        : '0.0';
    return {
      male,
      female,
      best,
      disciplined,
      feeDefaulters,
      flaggedDefaulters,
      totalReviews,
      avgRating,
    };
  }, [students]);

  const currentClass = assignedClasses.find((c) => c._id === selectedClassId);
  const isClassTeacher =
    currentClass?.classTeacher?.email?.toLowerCase() === user.email?.toLowerCase();

  if (loading && assignedClasses.length === 0) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#1A6EC4]" />
          Loading assigned classes...
        </span>
      </div>
    );
  }

  if (assignedClasses.length === 0) {
    return (
      <DashboardPanel title="Students Management">
        <div className="py-16 text-center space-y-2">
          <GraduationCap size={40} className="mx-auto text-slate-300" />
          <h2 className="text-[15px] font-bold text-slate-700">No Assigned Classes Found</h2>
          <p className="text-[12.5px] text-slate-500">
            Please contact the administrator to assign you to a class.
          </p>
        </div>
      </DashboardPanel>
    );
  }

  return (
    <div className="space-y-4">
      {/* CampusGrid Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <GraduationCap size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
                Students Management
              </h1>
              {currentClass && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    isClassTeacher
                      ? 'bg-[#26BFA3]/15 text-[#147a67]'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isClassTeacher ? 'Class Teacher' : 'Subject Teacher'}
                </span>
              )}
            </div>
            <p className="text-[12px] text-slate-500 truncate">
              Review student profiles, track categories, and record achievements
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md">
            <School size={14} className="text-[#0A4A8F] shrink-0" />
            <select
              aria-label="Select class"
              className="bg-transparent text-[12.5px] font-semibold text-[#0A4A8F] outline-none cursor-pointer pr-1"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
            >
              {assignedClasses.map((c) => (
                <option key={c._id} value={c._id}>
                  Class {c.grade} - {c.section}
                  {c.classTeacher?.email?.toLowerCase() === user.email?.toLowerCase()
                    ? ' (Class Teacher)'
                    : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loadingStudents}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            title="Refresh student list"
          >
            <RefreshCw
              size={14}
              className={loadingStudents ? 'animate-spin text-[#1A6EC4]' : ''}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="royal"
          title="Total Students"
          value={students.length}
          subtitle={`${stats.male} Male • ${stats.female} Female`}
          icon={Users}
        />
        <KpiGradientCard
          variant="teal"
          title="Best & Disciplined"
          value={stats.best + stats.disciplined}
          subtitle={`${stats.best} Best • ${stats.disciplined} Disciplined`}
          icon={ShieldCheck}
        />
        <KpiGradientCard
          variant="coral"
          title="Fee Defaulters"
          value={stats.feeDefaulters}
          subtitle={`${stats.flaggedDefaulters} flagged in category`}
          icon={AlertTriangle}
        />
        <KpiGradientCard
          variant="amber"
          title="Average Rating"
          value={stats.avgRating}
          subtitle={`${stats.totalReviews} total reviews`}
          icon={Star}
        />
      </div>

      {/* Student Directory Panel */}
      <DashboardPanel
        title={
          currentClass
            ? `Class ${currentClass.grade}-${currentClass.section} Directory (${filteredStudents.length})`
            : 'Student Directory'
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {loadingStudents && (
              <span className="text-[11px] font-semibold text-[#1A6EC4] inline-flex items-center gap-1">
                <RefreshCw size={12} className="animate-spin" /> Syncing...
              </span>
            )}
            <div className="relative w-44 sm:w-56">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search name or roll..."
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded text-[12px] text-slate-700 focus:border-[#1A6EC4] outline-none"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter by category"
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 focus:border-[#1A6EC4] outline-none cursor-pointer"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Regular">Regular</option>
              <option value="Defaulter">Defaulter</option>
              <option value="Disciplined">Disciplined</option>
              <option value="Best">Best</option>
            </select>
          </div>
        }
      >
        {filteredStudents.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredStudents.map((student) => (
              <div
                key={student._id}
                className="bg-white rounded-md border border-slate-200/90 hover:border-[#1A6EC4] hover:shadow-sm transition overflow-hidden flex flex-col"
              >
                {/* Compact CampusGrid Navy Card Strip */}
                <div className="bg-gradient-to-r from-[#0A4A8F] to-[#1A6EC4] px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-white text-[#0A4A8F] font-bold text-[15px] flex items-center justify-center shrink-0 shadow-xs">
                      {student.name?.charAt(0) || '?'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13.5px] font-bold text-white truncate">
                        {student.name}
                      </h3>
                      <p className="text-[10.5px] font-mono text-white/80 truncate">
                        Roll: {student.rollNum || '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-3.5 flex-1 flex flex-col gap-3">
                  {/* Status Badges */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        student.category === 'Best'
                          ? 'bg-[#F2A900]/20 text-[#9a6b00]'
                          : student.category === 'Defaulter'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : student.category === 'Disciplined'
                          ? 'bg-[#26BFA3]/15 text-[#147a67]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {student.category || 'Regular'}
                    </span>
                    {student.isDefaulter && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-rose-600 text-white">
                        FEES DUE
                      </span>
                    )}
                  </div>

                  {/* Metrics Row */}
                  <div className="grid grid-cols-3 divide-x divide-slate-200/80 bg-slate-50 border border-slate-200/70 rounded-md py-2 text-center">
                    <div>
                      <p className="text-[9.5px] font-semibold text-slate-400 uppercase">
                        Rating
                      </p>
                      <p className="text-[12.5px] font-bold text-[#0A4A8F] tabular-nums">
                        {student.averageRating || 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-semibold text-slate-400 uppercase">
                        Reviews
                      </p>
                      <p className="text-[12.5px] font-bold text-slate-700 tabular-nums">
                        {student.reviews?.length || 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-semibold text-slate-400 uppercase">
                        Gender
                      </p>
                      <p className="text-[12px] font-semibold text-slate-700 truncate px-1">
                        {student.gender || 'N/A'}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudent(student);
                        setShowDetailsModal(true);
                      }}
                      className="col-span-2 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12px] transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Star size={13} /> View &amp; Review
                    </button>

                    {isClassTeacher && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudent(student);
                          setShowAchievementModal(true);
                        }}
                        className="py-1.5 bg-[#F2A900]/15 hover:bg-[#F2A900]/25 text-[#9a6b00] border border-[#F2A900]/40 rounded-md font-semibold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Award size={12} /> Award
                      </button>
                    )}

                    <select
                      aria-label={`Category for ${student.name}`}
                      className={`py-1.5 px-2 border rounded-md font-semibold text-[11px] outline-none transition cursor-pointer ${
                        !isClassTeacher ? 'col-span-2' : ''
                      } ${
                        student.category === 'Defaulter'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                      }`}
                      value={student.category}
                      onChange={(e) => handleUpdateStatus(student._id, e.target.value)}
                    >
                      <option value="Regular">Regular</option>
                      <option value="Defaulter">Defaulter</option>
                      <option value="Disciplined">Disciplined</option>
                      <option value="Best">Best</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-14 text-center space-y-2">
            <GraduationCap size={34} className="mx-auto text-slate-300" />
            <p className="text-[13px] font-medium text-slate-500">
              No students match your search criteria.
            </p>
          </div>
        )}
      </DashboardPanel>

      {/* Achievement Modal */}
      {showAchievementModal && selectedStudent && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex justify-center z-[120] modal-overlay-safe"
          onClick={() => !submittingAchievement && setShowAchievementModal(false)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
              <div>
                <h3 className="text-[16px] font-bold tracking-tight">Add Achievement</h3>
                <p className="text-white/75 text-[11.5px]">
                  For {selectedStudent.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submittingAchievement && setShowAchievementModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded hover:bg-white/15 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddAchievement} className="p-5 space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1st Rank in Science Quiz"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                  value={achievementForm.title}
                  onChange={(e) =>
                    setAchievementForm({ ...achievementForm, title: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  placeholder="Brief details about the achievement..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none resize-y"
                  rows={3}
                  value={achievementForm.description}
                  onChange={(e) =>
                    setAchievementForm({ ...achievementForm, description: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">Date</label>
                <input
                  type="date"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                  value={achievementForm.date}
                  onChange={(e) =>
                    setAchievementForm({ ...achievementForm, date: e.target.value })
                  }
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAchievementModal(false)}
                  disabled={submittingAchievement}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[12.5px] font-semibold rounded-md transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAchievement}
                  className="px-5 py-2 bg-[#F2A900] hover:bg-[#d99700] text-[#0A4A8F] font-bold text-[12.5px] rounded-md transition shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Award size={14} />
                  {submittingAchievement ? 'Submitting...' : 'Record Achievement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Details Modal */}
      {showDetailsModal && selectedStudent && (
        <StudentDetailsModal
          student={selectedStudent}
          onClose={() => setShowDetailsModal(false)}
          onReviewAdded={(updatedStudent) => {
            setStudents((prev) =>
              prev.map((s) => (s._id === updatedStudent._id ? updatedStudent : s))
            );
            setSelectedStudent(updatedStudent);
          }}
        />
      )}
    </div>
  );
};

export default TeacherStudents;
