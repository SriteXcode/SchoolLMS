'use client';

import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  FaArrowLeft,
  FaExclamationTriangle,
  FaCheckCircle,
  FaTrashAlt,
  FaTimes,
} from 'react-icons/fa';
import {
  BookOpen,
  Layers,
  GraduationCap,
  TrendingUp,
  Search,
  Plus,
  ArrowRight,
  BarChart3,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const SyllabusOverview = () => {
  const [syllabusList, setSyllabusList] = useState([]);
  const [allClasses, setAllClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Navigation State
  const [view, setView] = useState('classes'); // 'classes', 'subjects', 'details'
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedSyllabus, setSelectedSyllabus] = useState(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    classId: '',
    subject: '',
    teacherId: '',
    academicYear: '2026-2027',
  });
  const [availableSubjects, setAvailableSubjects] = useState([]);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [syllabusRes, classesRes] = await Promise.all([
        api.get('/syllabus/all'),
        api.get('/class/getall'),
      ]);
      setSyllabusList(Array.isArray(syllabusRes.data) ? syllabusRes.data : []);
      setAllClasses(Array.isArray(classesRes.data) ? classesRes.data : []);
    } catch {
      toast.error('Failed to load academic progress');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSyllabus = async (e) => {
    e.preventDefault();
    if (!formData.classId || !formData.subject || !formData.teacherId) {
      return toast.error('Please fill all fields');
    }

    setSubmitting(true);
    try {
      const payload = {
        sClass: formData.classId,
        subject: formData.subject,
        teacherId: formData.teacherId,
        academicYear: formData.academicYear,
        description: `Official ${formData.subject} curriculum.`,
        chapters: [
          {
            chapterNo: 1,
            title: 'Introduction & Basics',
            topics: [{ name: 'Overview' }],
          },
          {
            chapterNo: 2,
            title: 'Core Concepts',
            topics: [{ name: 'Foundations' }],
          },
        ],
      };

      await api.post('/syllabus/create', payload);
      toast.success('Syllabus initialized!');
      setIsModalOpen(false);
      setFormData({
        classId: '',
        subject: '',
        teacherId: '',
        academicYear: '2026-2027',
      });
      setAvailableSubjects([]);
      fetchInitialData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Creation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const onClassSelectInModal = (classId) => {
    const cls = allClasses.find((c) => c._id === classId);
    if (cls) {
      setAvailableSubjects(cls.subjects || []);
      setFormData((prev) => ({
        ...prev,
        classId,
        subject: '',
        teacherId: '',
      }));
    } else {
      setAvailableSubjects([]);
      setFormData((prev) => ({
        ...prev,
        classId: '',
        subject: '',
        teacherId: '',
      }));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this syllabus?')) return;
    try {
      await api.delete(`/syllabus/delete/${id}`);
      toast.success('Syllabus removed');
      fetchInitialData();
      if (view === 'details') setView('subjects');
    } catch {
      toast.error('Delete failed');
    }
  };

  const trackedClasses = useMemo(() => {
    return Array.from(
      new Set(syllabusList.map((s) => s.sClass?._id).filter(Boolean))
    )
      .map((id) => {
        const syllabus = syllabusList.find((s) => s.sClass?._id === id);
        return syllabus ? syllabus.sClass : null;
      })
      .filter(Boolean)
      .sort(
        (a, b) =>
          String(a.grade || '').localeCompare(String(b.grade || '')) ||
          String(a.section || '').localeCompare(String(b.section || ''))
      );
  }, [syllabusList]);

  const getSubjectsForClass = (classId) =>
    syllabusList.filter((s) => s.sClass?._id === classId);

  const filteredClasses = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return trackedClasses;
    return trackedClasses.filter((c) =>
      `class ${c.grade}-${c.section} ${c.grade} ${c.section}`
        .toLowerCase()
        .includes(q)
    );
  }, [trackedClasses, searchTerm]);

  const globalAvg = useMemo(() => {
    if (syllabusList.length === 0) return 0;
    return Math.round(
      syllabusList.reduce((acc, s) => acc + Number(s.totalProgress || 0), 0) /
        syllabusList.length
    );
  }, [syllabusList]);

  const completedSyllabiCount = useMemo(
    () => syllabusList.filter((s) => Number(s.totalProgress || 0) >= 100).length,
    [syllabusList]
  );

  const panelTitle =
    view === 'classes'
      ? 'Academic Mastery — Global Curriculum Tracking'
      : view === 'subjects'
      ? `Class ${selectedClass?.grade}-${selectedClass?.section} — Subject Matrix`
      : `${selectedSyllabus?.subject} — Chapter Timeline`;

  if (loading) return <Loader message="Orchestrating Academic Data..." />;

  return (
    <div className="space-y-4">
      {submitting && <Loader fullScreen text="Initializing Curriculum..." />}

      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Tracked Classes"
          value={trackedClasses.length}
          subtitle={`Out of ${allClasses.length} Active Units`}
          icon={Layers}
          chartPoints={[
            Math.max(trackedClasses.length - 3, 1),
            Math.max(trackedClasses.length - 1, 1),
            trackedClasses.length || 1,
            allClasses.length || 1,
          ]}
        />

        <KpiGradientCard
          variant="coral"
          title="Active Curricula"
          value={syllabusList.length}
          subtitle={`${completedSyllabiCount} Completed (100%)`}
          icon={BookOpen}
          chartPoints={[
            Math.max(syllabusList.length - 4, 1),
            Math.max(syllabusList.length - 2, 1),
            syllabusList.length || 1,
            syllabusList.length || 1,
          ]}
        />

        <KpiGradientCard
          variant="royal"
          title="ACADEMIC MASTERY"
          description="Global curriculum tracking and progress analytics — inspect class syllabi, chapters, and completion metrics."
          icon={GraduationCap}
          onClick={() => setIsModalOpen(true)}
        />

        <KpiGradientCard
          variant="amber"
          title="Global Avg Completion"
          value={`${globalAvg}%`}
          subtitle={`Across ${syllabusList.length} tracked subjects`}
          icon={TrendingUp}
          chartPoints={[45, 58, 70, globalAvg || 75]}
        />
      </div>

      {/* Main CampusGrid Panel */}
      <DashboardPanel
        title={panelTitle}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {view !== 'classes' && (
              <button
                type="button"
                onClick={() =>
                  setView(view === 'details' ? 'subjects' : 'classes')
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F2F5F8] hover:bg-slate-200 text-[#0A4A8F] text-xs font-semibold border border-slate-200 transition cursor-pointer"
              >
                <FaArrowLeft size={10} /> Back
              </button>
            )}

            {view === 'classes' && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search class..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white w-44 sm:w-52 transition-colors"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Initialize Curriculum
                </button>
              </>
            )}
          </div>
        }
      >
        <div className="p-4">
          {/* View 1: Class Command Grid */}
          {view === 'classes' && (
            <>
              {filteredClasses.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredClasses.map((c) => {
                    const subs = getSubjectsForClass(c._id);
                    const avgProgress =
                      subs.length > 0
                        ? Math.round(
                            subs.reduce(
                              (acc, s) => acc + Number(s.totalProgress || 0),
                              0
                            ) / subs.length
                          )
                        : 0;

                    return (
                      <div
                        key={c._id}
                        onClick={() => {
                          setSelectedClass(c);
                          setView('subjects');
                        }}
                        className="group bg-white border border-slate-200 rounded-md overflow-hidden hover:border-[#1A6EC4]/60 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                      >
                        <div className="px-4 py-2.5 bg-[#F2F5F8] border-b border-slate-200 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-7 h-7 rounded bg-[#0A4A8F] text-white flex items-center justify-center text-xs font-bold shrink-0">
                              {c.grade}
                            </span>
                            <h3 className="text-sm font-bold text-slate-800 group-hover:text-[#0A4A8F] truncate">
                              Class {c.grade}-{c.section}
                            </h3>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#F0F7FF] text-[#1A6EC4] text-[10px] font-bold shrink-0">
                            {subs.length} {subs.length === 1 ? 'Subject' : 'Subjects'}
                          </span>
                        </div>

                        <div className="p-4 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                              Avg Completion
                            </span>
                            <span
                              className={`text-sm font-extrabold ${
                                avgProgress >= 75
                                  ? 'text-[#148772]'
                                  : avgProgress < 30
                                  ? 'text-amber-600'
                                  : 'text-[#0A4A8F]'
                              }`}
                            >
                              {avgProgress}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-700 ${
                                avgProgress >= 75
                                  ? 'bg-[#26BFA3]'
                                  : avgProgress < 30
                                  ? 'bg-[#F2A900]'
                                  : 'bg-[#1A6EC4]'
                              }`}
                              style={{ width: `${avgProgress}%` }}
                            />
                          </div>
                        </div>

                        <div className="px-4 py-2.5 bg-[#F2F5F8]/60 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0A4A8F] group-hover:translate-x-0.5 transition-transform">
                            Explore Subjects <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                          {avgProgress < 30 && (
                            <span
                              title="Low curriculum completion"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600"
                            >
                              <FaExclamationTriangle size={11} /> Attention
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center">
                  <GraduationCap className="w-9 h-9 text-slate-300 mx-auto mb-2.5" />
                  <h3 className="text-sm font-bold text-slate-700">
                    {trackedClasses.length === 0
                      ? 'No Active Classes Tracked'
                      : 'No Matching Classes'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    {trackedClasses.length === 0
                      ? 'Initialize a subject syllabus to start tracking institutional curriculum progress.'
                      : 'Try adjusting your search query.'}
                  </p>
                  {trackedClasses.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(true)}
                      className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Initialize First Curriculum
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* View 2: Subject Matrix */}
          {view === 'subjects' && selectedClass && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {getSubjectsForClass(selectedClass._id).map((s) => (
                <div
                  key={s._id}
                  className="bg-white border border-slate-200 rounded-md overflow-hidden hover:border-[#1A6EC4]/60 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="px-4 py-2.5 bg-[#F2F5F8] border-b border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-800 truncate">
                        {s.subject}
                      </h3>
                      <p className="text-[11px] font-medium text-slate-500 truncate">
                        Faculty: {s.teacher?.name || 'Unassigned'}
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded bg-[#0A4A8F]/10 text-[#0A4A8F] flex items-center justify-center shrink-0">
                      <BarChart3 size={15} />
                    </span>
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                        Curriculum Status
                      </span>
                      <span className="font-bold text-[#0A4A8F]">
                        {s.totalProgress}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          s.totalProgress >= 75 ? 'bg-[#26BFA3]' : 'bg-[#1A6EC4]'
                        }`}
                        style={{ width: `${s.totalProgress}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {s.chapters?.length || 0} Chapters • Session{' '}
                      {s.academicYear || 'Current'}
                    </div>
                  </div>

                  <div className="px-4 py-2.5 bg-[#F2F5F8]/60 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSyllabus(s);
                        setView('details');
                      }}
                      className="flex-1 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold transition-colors cursor-pointer"
                    >
                      View Chapter Timeline
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s._id)}
                      title="Delete Syllabus"
                      className="p-2 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white rounded border border-rose-200 transition-colors cursor-pointer"
                    >
                      <FaTrashAlt size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* View 3: Granular Chapter Timeline */}
          {view === 'details' && selectedSyllabus && (
            <div className="space-y-4">
              {/* Summary Strip */}
              <div className="bg-[#0A4A8F] text-white rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                    Subject Mastery • Faculty:{' '}
                    {selectedSyllabus.teacher?.name || 'Unassigned'}
                  </div>
                  <h2 className="text-2xl font-extrabold mt-0.5">
                    {selectedSyllabus.subject} — {selectedSyllabus.totalProgress}%
                    Complete
                  </h2>
                </div>
                <div className="w-full sm:w-56">
                  <div className="flex justify-between text-[11px] font-semibold text-white/80 mb-1">
                    <span>Overall Progress</span>
                    <span>{selectedSyllabus.totalProgress}%</span>
                  </div>
                  <div className="w-full bg-white/20 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#26BFA3] rounded-full transition-all duration-700"
                      style={{ width: `${selectedSyllabus.totalProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Chapters List */}
              <div className="border border-slate-200 rounded-md divide-y divide-slate-200 bg-white">
                {selectedSyllabus.chapters &&
                selectedSyllabus.chapters.length > 0 ? (
                  [...selectedSyllabus.chapters]
                    .sort((a, b) => a.chapterNo - b.chapterNo)
                    .map((chapter) => (
                      <div
                        key={chapter._id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F2F5F8]/60 transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                          <span className="w-9 h-9 rounded bg-[#F0F7FF] border border-[#CFE4FB] text-[#0A4A8F] font-bold text-sm flex items-center justify-center shrink-0">
                            {chapter.chapterNo}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-slate-800 truncate">
                              {chapter.title}
                            </h4>
                            <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] font-medium text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                {chapter.status === 'Completed' ? (
                                  <FaCheckCircle className="text-[#26BFA3]" />
                                ) : (
                                  <span className="w-2 h-2 rounded-full bg-[#1A6EC4]" />
                                )}
                                {chapter.status}
                              </span>
                              {chapter.completionDate && (
                                <span>
                                  • Completed{' '}
                                  {new Date(
                                    chapter.completionDate
                                  ).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                          <span className="text-[10.5px] font-bold uppercase text-slate-400">
                            {chapter.topics?.length || 0} Topics
                          </span>
                          <div className="flex gap-1">
                            {chapter.topics?.map((t, i) => (
                              <span
                                key={i}
                                title={t.name || t.title || `Topic ${i + 1}`}
                                className={`w-2.5 h-2.5 rounded-full ${
                                  t.status === 'Completed'
                                    ? 'bg-[#26BFA3]'
                                    : 'bg-slate-200'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    ))
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400 italic">
                    No chapters defined for this curriculum.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </DashboardPanel>

      {/* Initialize Curriculum Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px] flex justify-center z-[120] modal-overlay-safe"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl max-w-md w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] px-5 py-3.5 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Initialize Curriculum</h3>
                <p className="text-[11px] text-white/75">
                  Configure subject syllabus & faculty tracking
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer"
              >
                <FaTimes size={13} />
              </button>
            </div>

            <form onSubmit={handleCreateSyllabus} className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Select Class *
                </label>
                <select
                  required
                  className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  value={formData.classId}
                  onChange={(e) => onClassSelectInModal(e.target.value)}
                >
                  <option value="">-- Choose Class --</option>
                  {allClasses.map((c) => (
                    <option key={c._id} value={c._id}>
                      Grade {c.grade} - {c.section}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Select Subject & Faculty *
                </label>
                <select
                  required
                  disabled={!formData.classId}
                  className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white disabled:opacity-50"
                  value={`${formData.subject}|${formData.teacherId}`}
                  onChange={(e) => {
                    const [sub, teacher] = e.target.value.split('|');
                    setFormData((prev) => ({
                      ...prev,
                      subject: sub,
                      teacherId: teacher,
                    }));
                  }}
                >
                  <option value="|">-- Select Subject --</option>
                  {availableSubjects.map((s, i) => (
                    <option
                      key={i}
                      value={`${s.subName}|${s.teacher?._id || s.teacher}`}
                    >
                      {s.subName} ({s.teacher?.name || 'Assigned Staff'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Academic Year *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 2026-2027"
                  className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  value={formData.academicYear}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      academicYear: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded-md text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Initializing...' : 'Initialize Curriculum'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SyllabusOverview;
