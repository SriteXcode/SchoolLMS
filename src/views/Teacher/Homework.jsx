'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, safeStorage } from '@/lib/routerCompat';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  BookOpen,
  ClipboardList,
  CheckCircle2,
  Clock,
  Circle,
  PenLine,
  Plus,
  RefreshCw,
  Users,
  Layers,
  Calendar,
  X,
  GraduationCap,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const formatDayNum = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? '—' : d.getDate();
};

const formatMonthShort = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-IN', { month: 'short' });
};

const formatShortDate = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
};

const Homework = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'submissions' ? 'submissions' : 'assign';

  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [homeworkList, setHomeworkList] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [recognizedSubject, setRecognizedSubject] = useState(null);
  const [editingHomework, setEditingHomework] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Submissions Tab States
  const [selectedSubHw, setSelectedSubHw] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  const [formData, setFormData] = useState({
    subject: '',
    title: '',
    description: '',
    dueDate: '',
  });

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
      try {
        const res = await api.get('/class/getall');
        if (mounted) {
          setClasses(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        // Ignore non-fatal fetch error
      } finally {
        if (mounted) setLoading(false);
      }
    };
    if (user.email) fetchClasses();
    else setLoading(false);
    return () => {
      mounted = false;
    };
  }, [user.email]);

  const fetchHomework = async (classId) => {
    try {
      const res = await api.get(`/homework/${classId}`);
      setHomeworkList(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error('Failed to load homework list');
    }
  };

  const handleTabChange = (tab) => {
    setSearchParams({ tab });
    setSelectedSubHw(null);
    setSubmissions([]);
  };

  const handleClassChange = async (e) => {
    const id = e.target.value;
    setSelectedClass(id);
    setRecognizedSubject(null);
    setEditingHomework(null);
    setSelectedSubHw(null);
    setSubmissions([]);
    setHomeworkList([]);
    if (id) {
      setSubmitting(true);
      fetchHomework(id);
      try {
        const classRes = await api.get(`/class/details/${id}`);
        const subjects = classRes.data?.subjects || [];
        const mySubjects = subjects.filter(
          (sub) => sub.teacher?.email?.toLowerCase() === user.email?.toLowerCase()
        );
        setAvailableSubjects(mySubjects);
        if (mySubjects.length > 0) {
          setFormData((prev) => ({ ...prev, subject: mySubjects[0].subName }));
          setRecognizedSubject(mySubjects.map((s) => s.subName).join(', '));
          toast.success(`Recognized subjects: ${mySubjects.map((s) => s.subName).join(', ')}`);
        } else {
          setFormData((prev) => ({ ...prev, subject: '' }));
        }
      } catch {
        toast.error('Failed to fetch class details');
      } finally {
        setSubmitting(false);
      }
    } else {
      setAvailableSubjects([]);
      setFormData((prev) => ({ ...prev, subject: '' }));
    }
  };

  const handleHwSelectForSubmissions = async (hw) => {
    setSelectedSubHw(hw);
    setLoadingSubmissions(true);
    try {
      const res = await api.get(`/homework/submissions/${hw._id}`);
      setSubmissions(Array.isArray(res.data?.submissions) ? res.data.submissions : []);
    } catch {
      toast.error('Failed to load student submissions');
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const isDueToday = (dueDateString) => {
    if (!dueDateString) return false;
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(today.getDate()).padStart(2, '0')}`;
    const due = new Date(dueDateString);
    if (Number.isNaN(due.getTime())) return false;
    const dueStr = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(due.getDate()).padStart(2, '0')}`;
    return todayStr === dueStr;
  };

  const todayDueList = useMemo(
    () => homeworkList.filter((hw) => isDueToday(hw.dueDate)),
    [homeworkList]
  );

  const selectedClassObj = classes.find((c) => c._id === selectedClass);

  const handleEditClick = (hw) => {
    setEditingHomework(hw);
    setFormData({
      subject: hw.subject || '',
      title: hw.title || '',
      description: hw.description || '',
      dueDate: hw.dueDate ? new Date(hw.dueDate).toISOString().split('T')[0] : '',
    });
  };

  const handleCancelEdit = () => {
    setEditingHomework(null);
    setFormData((prev) => ({ ...prev, title: '', description: '', dueDate: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedClass) return toast.error('Select a class');
    setSubmitting(true);
    try {
      if (editingHomework) {
        await api.put(`/homework/${editingHomework._id}`, formData);
        toast.success('Homework updated!');
        setEditingHomework(null);
      } else {
        await api.post('/homework/create', { ...formData, sClass: selectedClass });
        toast.success('Homework assigned!');
      }
      setFormData((prev) => ({ ...prev, title: '', description: '', dueDate: '' }));
      fetchHomework(selectedClass);
    } catch {
      toast.error(editingHomework ? 'Failed to update homework' : 'Failed to assign homework');
    } finally {
      setSubmitting(false);
    }
  };

  const isMyClass = (cls) =>
    cls.classTeacher?.email?.toLowerCase() === user.email?.toLowerCase();

  const submissionStats = useMemo(
    () =>
      submissions.reduce(
        (acc, curr) => {
          acc[curr.status] = (acc[curr.status] || 0) + 1;
          return acc;
        },
        { Completed: 0, 'In Progress': 0, 'Not Started': 0 }
      ),
    [submissions]
  );

  const completedPct =
    submissions.length > 0
      ? Math.round((submissionStats.Completed / submissions.length) * 100)
      : 0;

  if (loading) return <Loader fullScreen text="Accessing Homework Portals..." />;

  return (
    <div className="space-y-4 relative text-left">
      {submitting && <Loader fullScreen text="Synchronizing Academic Tasks..." />}

      {/* CampusGrid Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <BookOpen size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Homework Management
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Assign tasks, manage deadlines, and monitor student submissions
            </p>
          </div>
        </div>

        {/* Segmented Tab Switch */}
        <div className="flex bg-slate-100 p-1 rounded-md border border-slate-200/80 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={() => handleTabChange('assign')}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded text-[12px] font-semibold transition cursor-pointer ${
              activeTab === 'assign'
                ? 'bg-[#0A4A8F] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Plus size={14} /> Assign Homework
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('submissions')}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded text-[12px] font-semibold transition cursor-pointer ${
              activeTab === 'submissions'
                ? 'bg-[#0A4A8F] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList size={14} /> Submissions
          </button>
        </div>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="royal"
          title="Available Classes"
          value={classes.length}
          subtitle={
            selectedClassObj
              ? `Selected: ${selectedClassObj.grade} - ${selectedClassObj.section}`
              : 'Choose a class below'
          }
          icon={Users}
        />
        <KpiGradientCard
          variant="teal"
          title="Assigned Tasks"
          value={homeworkList.length}
          subtitle={selectedClass ? 'Total in selected class' : 'Select a class to load'}
          icon={Layers}
        />
        <KpiGradientCard
          variant="amber"
          title="Due Today"
          value={todayDueList.length}
          subtitle={selectedClass ? 'Active deadline today' : 'Select a class to check'}
          icon={Calendar}
        />
        <KpiGradientCard
          variant="coral"
          title="My Subjects"
          value={availableSubjects.length}
          subtitle={recognizedSubject || 'In selected class'}
          icon={GraduationCap}
        />
      </div>

      {/* Recognized Subjects Banner */}
      {selectedClass && recognizedSubject && activeTab === 'assign' && (
        <div className="px-4 py-2.5 rounded-md flex items-center gap-2.5 bg-[#EBF3FC] text-[#0A4A8F] border border-[#C7DDF7] text-[12.5px]">
          <GraduationCap size={16} className="shrink-0 text-[#1A6EC4]" />
          <span className="font-medium">
            Your subjects for{' '}
            <strong>
              {selectedClassObj?.grade} - {selectedClassObj?.section}
            </strong>
            : <strong className="underline">{recognizedSubject}</strong>
          </span>
        </div>
      )}

      {/* Tab Contents */}
      {activeTab === 'assign' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Assign / Edit Form Panel */}
          <DashboardPanel
            title={editingHomework ? 'Edit Homework' : 'Assign New Homework'}
            rightSlot={
              editingHomework && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold hover:bg-rose-100 cursor-pointer"
                >
                  <X size={12} /> Cancel Edit
                </button>
              )
            }
          >
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {!editingHomework && (
                <div className="space-y-1">
                  <label className="block text-[11.5px] font-semibold text-slate-700">
                    Select Class *
                  </label>
                  <select
                    className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 bg-white focus:border-[#1A6EC4] outline-none"
                    value={selectedClass}
                    onChange={handleClassChange}
                    required
                  >
                    <option value="">Choose Class</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.grade} - {c.section} {isMyClass(c) ? '(Your Class)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11.5px] font-semibold text-slate-700">
                  Select Subject *
                </label>
                <select
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 bg-white focus:border-[#1A6EC4] outline-none"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  required
                >
                  <option value="">-- Choose Subject --</option>
                  {availableSubjects.map((sub, idx) => (
                    <option key={idx} value={sub.subName}>
                      {sub.subName}
                    </option>
                  ))}
                  {availableSubjects.length === 0 && selectedClass && (
                    <option value="General">General/Other</option>
                  )}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11.5px] font-semibold text-slate-700">
                  Homework Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Chapter 1 Exercise"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] text-slate-800 bg-white focus:border-[#1A6EC4] outline-none"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11.5px] font-semibold text-slate-700">
                  Instructions
                </label>
                <textarea
                  placeholder="Details about the homework..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] text-slate-800 bg-white focus:border-[#1A6EC4] outline-none resize-y"
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11.5px] font-semibold text-slate-700">
                  Due Date
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] text-slate-800 bg-white focus:border-[#1A6EC4] outline-none"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-2.5 rounded-md text-white text-[13px] font-semibold shadow-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                  editingHomework
                    ? 'bg-[#F2A900] hover:bg-[#d99700] text-slate-900'
                    : 'bg-[#0A4A8F] hover:bg-[#1A6EC4]'
                }`}
              >
                {editingHomework ? <PenLine size={15} /> : <BookOpen size={15} />}
                {editingHomework ? 'Update Homework' : 'Assign Homework'}
              </button>
            </form>
          </DashboardPanel>

          {/* Recent Homework List Panel */}
          <DashboardPanel
            title="Recent Homework"
            rightSlot={
              <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums">
                {homeworkList.length} {homeworkList.length === 1 ? 'task' : 'tasks'}
              </span>
            }
          >
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {homeworkList.map((hw) => {
                const dueToday = isDueToday(hw.dueDate);
                return (
                  <div
                    key={hw._id}
                    className={`p-3.5 border rounded-md transition flex flex-col gap-2.5 ${
                      editingHomework?._id === hw._id
                        ? 'border-[#F2A900] bg-[#FFFBF0]'
                        : 'border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-[#C7DDF7]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-md flex items-center justify-center bg-[#0A4A8F]/10 text-[#0A4A8F] shrink-0">
                          <BookOpen size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10.5px] font-bold uppercase tracking-wide text-[#1A6EC4]">
                              {hw.subject}
                            </span>
                            {dueToday && (
                              <span className="px-1.5 py-0.5 rounded bg-[#F2A900]/20 text-[#9a6b00] text-[9.5px] font-bold uppercase">
                                Due Today
                              </span>
                            )}
                          </div>
                          <h4 className="font-semibold text-slate-800 text-[13.5px] truncate">
                            {hw.title}
                          </h4>
                        </div>
                      </div>
                      {hw.dueDate && (
                        <div className="text-center px-2.5 py-1 rounded bg-white border border-slate-200 shrink-0 min-w-[46px]">
                          <div className="text-[15px] font-bold text-[#0A4A8F] leading-none tabular-nums">
                            {formatDayNum(hw.dueDate)}
                          </div>
                          <div className="text-[9.5px] font-semibold text-slate-500 uppercase mt-0.5">
                            {formatMonthShort(hw.dueDate)}
                          </div>
                        </div>
                      )}
                    </div>

                    {hw.description && (
                      <p className="text-[12px] text-slate-600 line-clamp-2 leading-relaxed">
                        {hw.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                      <span className="text-[11px] text-slate-500">
                        Assigned: {formatShortDate(hw.date)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleEditClick(hw)}
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#1A6EC4] hover:text-[#0A4A8F] cursor-pointer"
                      >
                        <PenLine size={12} /> Edit Details
                      </button>
                    </div>
                  </div>
                );
              })}
              {selectedClass && homeworkList.length === 0 && (
                <div className="text-center py-12 text-slate-400 space-y-2">
                  <BookOpen size={30} className="mx-auto text-slate-300" />
                  <p className="text-[13px]">No homework found for this class.</p>
                </div>
              )}
              {!selectedClass && (
                <div className="text-center py-12 text-slate-400 space-y-2">
                  <GraduationCap size={30} className="mx-auto text-slate-300" />
                  <p className="text-[13px]">Select a class on the left to view history.</p>
                </div>
              )}
            </div>
          </DashboardPanel>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Today's Due Homeworks Panel */}
          <DashboardPanel
            title="Today's Due Homeworks"
            rightSlot={
              <span className="px-2 py-0.5 rounded-full bg-[#F2A900]/20 text-[#9a6b00] text-[11px] font-semibold tabular-nums">
                {todayDueList.length} due today
              </span>
            }
          >
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[11.5px] font-semibold text-slate-700">
                  Select Class
                </label>
                <select
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 bg-white focus:border-[#1A6EC4] outline-none"
                  value={selectedClass}
                  onChange={handleClassChange}
                >
                  <option value="">Choose Class</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.grade} - {c.section} {isMyClass(c) ? '(Your Class)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {selectedClass ? (
                  todayDueList.length > 0 ? (
                    todayDueList.map((hw) => {
                      const isSelected = selectedSubHw?._id === hw._id;
                      return (
                        <button
                          key={hw._id}
                          type="button"
                          onClick={() => handleHwSelectForSubmissions(hw)}
                          className={`w-full text-left p-3.5 border rounded-md transition flex flex-col gap-2 cursor-pointer ${
                            isSelected
                              ? 'border-[#0A4A8F] bg-[#EBF3FC] shadow-xs'
                              : 'border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-[#C7DDF7]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-[#0A4A8F] text-white'
                                    : 'bg-[#0A4A8F]/10 text-[#0A4A8F]'
                                }`}
                              >
                                <BookOpen size={15} />
                              </div>
                              <div className="min-w-0">
                                <span className="text-[10.5px] font-bold uppercase tracking-wide text-[#1A6EC4]">
                                  {hw.subject}
                                </span>
                                <h4 className="font-semibold text-slate-800 text-[13.5px] truncate">
                                  {hw.title}
                                </h4>
                              </div>
                            </div>
                            <div className="text-center px-2 py-1 rounded bg-white border border-slate-200 shrink-0 min-w-[42px]">
                              <div className="text-[14px] font-bold text-[#0A4A8F] leading-none tabular-nums">
                                {formatDayNum(hw.dueDate)}
                              </div>
                              <div className="text-[9px] font-semibold text-slate-500 uppercase mt-0.5">
                                {formatMonthShort(hw.dueDate)}
                              </div>
                            </div>
                          </div>
                          {hw.description && (
                            <p className="text-[12px] text-slate-600 line-clamp-2">
                              {hw.description}
                            </p>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <div className="text-center py-12 text-slate-400 space-y-2">
                      <BookOpen size={30} className="mx-auto text-slate-300" />
                      <p className="text-[13px]">No homework due today for this class.</p>
                    </div>
                  )
                ) : (
                  <div className="text-center py-12 text-slate-400 space-y-2">
                    <GraduationCap size={30} className="mx-auto text-slate-300" />
                    <p className="text-[13px]">Select a class to view homeworks due today.</p>
                  </div>
                )}
              </div>
            </div>
          </DashboardPanel>

          {/* Detailed Submissions Panel */}
          <DashboardPanel
            title="Submission Details"
            rightSlot={
              selectedSubHw &&
              submissions.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#26BFA3]/15 text-[#147a67] text-[11px] font-semibold tabular-nums">
                  {completedPct}% complete
                </span>
              )
            }
          >
            {selectedSubHw ? (
              loadingSubmissions ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-2">
                  <RefreshCw size={20} className="animate-spin text-[#1A6EC4]" />
                  <p className="text-[12.5px] font-semibold">Loading student statuses...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h3 className="font-bold text-slate-800 text-[15px]">
                      {selectedSubHw.title}
                    </h3>
                    <p className="text-[11.5px] text-slate-500 mt-0.5">
                      Class {selectedClassObj?.grade} - {selectedClassObj?.section} •{' '}
                      {selectedSubHw.subject}
                    </p>
                  </div>

                  {/* Stats Summary */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-[#26BFA3]/10 border border-[#26BFA3]/30 p-2.5 rounded-md text-center">
                      <div className="text-[18px] font-bold text-[#147a67] tabular-nums">
                        {submissionStats.Completed}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 uppercase">
                        Completed
                      </div>
                    </div>
                    <div className="bg-[#F2A900]/10 border border-[#F2A900]/30 p-2.5 rounded-md text-center">
                      <div className="text-[18px] font-bold text-[#9a6b00] tabular-nums">
                        {submissionStats['In Progress']}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 uppercase">
                        In Progress
                      </div>
                    </div>
                    <div className="bg-slate-100 border border-slate-200 p-2.5 rounded-md text-center">
                      <div className="text-[18px] font-bold text-slate-700 tabular-nums">
                        {submissionStats['Not Started']}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 uppercase">
                        Not Started
                      </div>
                    </div>
                  </div>

                  {/* Completion Bar */}
                  <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#26BFA3] to-[#1A6EC4] transition-all duration-500"
                      style={{ width: `${completedPct}%` }}
                    />
                  </div>

                  {/* Students List */}
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {submissions.length > 0 ? (
                      submissions.map((sub) => (
                        <div
                          key={sub._id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50/70 rounded-md border border-slate-200/80"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 text-[13px] truncate">
                              {sub.name}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              Roll: {sub.rollNum}
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 shrink-0 ${
                              sub.status === 'Completed'
                                ? 'bg-[#26BFA3]/15 border-[#26BFA3]/30 text-[#147a67]'
                                : sub.status === 'In Progress'
                                ? 'bg-[#F2A900]/15 border-[#F2A900]/30 text-[#9a6b00]'
                                : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                          >
                            {sub.status === 'Completed' && <CheckCircle2 size={11} />}
                            {sub.status === 'In Progress' && <Clock size={11} />}
                            {sub.status === 'Not Started' && <Circle size={11} />}
                            {sub.status}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-center py-8 text-slate-400 text-[12.5px]">
                        No students registered in this class.
                      </p>
                    )}
                  </div>
                </div>
              )
            ) : (
              <div className="flex flex-col items-center justify-center py-14 text-slate-400 text-center space-y-2">
                <BookOpen size={30} className="text-slate-300" />
                <p className="text-[13px]">
                  Select a homework card from the left to view student submissions.
                </p>
              </div>
            )}
          </DashboardPanel>
        </div>
      )}
    </div>
  );
};

export default Homework;
