'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  FaChalkboardTeacher,
  FaChevronDown,
  FaChevronUp,
  FaCheckCircle,
  FaRegCircle,
  FaExternalLinkAlt,
  FaCalendarAlt,
  FaInfoCircle,
  FaPlayCircle,
  FaFilePdf,
} from 'react-icons/fa';
import {
  BookOpen,
  Layers,
  TrendingUp,
  GraduationCap,
  Search,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const SyllabusTracking = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [syllabusList, setSyllabusList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [teacherProfile, setTeacherProfile] = useState(null);
  const [expandedChapter, setExpandedChapter] = useState(null);
  const [expandedSyllabus, setExpandedSyllabus] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const user = JSON.parse(safeStorage.getItem('user')) || {};
  const isStudent = user.role === 'Student';
  const isTeacher = user.role === 'Teacher' || (user.role || '').endsWith('Cell');

  const fetchSyllabus = useCallback(async (classId) => {
    if (!classId) return;
    setLoading(true);
    try {
      const res = await api.get(`/syllabus/class/${classId}`);
      setSyllabusList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load syllabus data');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [classesRes, profileRes] = await Promise.all([
        api.get('/class/getall'),
        api.get('/teacher/profile'),
      ]);

      const allClasses = Array.isArray(classesRes.data) ? classesRes.data : [];
      const profile = profileRes.data;
      setTeacherProfile(profile);

      if (isTeacher) {
        const myClasses = allClasses.filter((c) =>
          c.subjects?.some(
            (s) => (s.teacher?._id || s.teacher) === profile?._id
          )
        );
        setClasses(myClasses);
      } else {
        setClasses(allClasses);
      }
    } catch {
      toast.error('Failed to load environment data');
    } finally {
      setLoading(false);
    }
  }, [isTeacher]);

  useEffect(() => {
    if (isStudent) {
      const classId = safeStorage.getItem('classId');
      if (classId) {
        setSelectedClass(classId);
        fetchSyllabus(classId);
      }
    } else {
      fetchInitialData();
    }
  }, [isStudent, fetchSyllabus, fetchInitialData]);

  const handleTopicToggle = async (
    syllabusId,
    chapterNo,
    topicIndex,
    currentStatus
  ) => {
    if (!isTeacher) return;
    const newStatus = currentStatus === 'Completed' ? 'Pending' : 'Completed';

    try {
      await api.put(`/syllabus/update-topic/${syllabusId}/${chapterNo}`, {
        topicIndex,
        status: newStatus,
      });
      fetchSyllabus(selectedClass);
    } catch {
      toast.error('Status update failed');
    }
  };

  const handleChapterStatusUpdate = async (
    syllabusId,
    chapterNo,
    currentStatus
  ) => {
    if (!isTeacher) return;
    const statusOrder = ['Not Started', 'In Progress', 'Completed'];
    const nextStatus =
      statusOrder[(statusOrder.indexOf(currentStatus) + 1) % statusOrder.length];

    try {
      await api.put(`/syllabus/update-chapter/${syllabusId}`, {
        chapterNo,
        status: nextStatus,
      });
      toast.success(`Chapter marked as ${nextStatus}`);
      fetchSyllabus(selectedClass);
    } catch {
      toast.error('Update failed');
    }
  };

  const getStatusStyle = (status) => {
    if (status === 'Completed') {
      return 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]';
    }
    if (status === 'In Progress') {
      return 'bg-[#F0F7FF] text-[#1A6EC4] border-[#CFE4FB]';
    }
    return 'bg-slate-100 text-slate-500 border-slate-200';
  };

  const visibleSyllabi = useMemo(() => {
    const base = syllabusList.filter((s) => {
      if (!isTeacher) return true;
      const sTeacherId = s.teacher?._id || s.teacher;
      return sTeacherId === teacherProfile?._id;
    });
    const q = searchTerm.trim().toLowerCase();
    if (!q) return base;
    return base.filter((s) => {
      const subjectMatch = `${s.subject || ''} ${s.teacher?.name || ''} ${
        s.academicYear || ''
      }`
        .toLowerCase()
        .includes(q);
      const chapterMatch = (s.chapters || []).some((ch) =>
        (ch.title || '').toLowerCase().includes(q)
      );
      return subjectMatch || chapterMatch;
    });
  }, [syllabusList, isTeacher, teacherProfile, searchTerm]);

  const stats = useMemo(() => {
    const totalSubjects = visibleSyllabi.length;
    const completedSubjects = visibleSyllabi.filter(
      (s) => Number(s.totalProgress || 0) >= 100
    ).length;
    const avgProgress =
      totalSubjects > 0
        ? Math.round(
            visibleSyllabi.reduce(
              (acc, s) => acc + Number(s.totalProgress || 0),
              0
            ) / totalSubjects
          )
        : 0;
    let totalChapters = 0;
    let completedChapters = 0;
    let totalTopics = 0;
    let completedTopics = 0;
    visibleSyllabi.forEach((s) => {
      (s.chapters || []).forEach((ch) => {
        totalChapters += 1;
        if (ch.status === 'Completed') completedChapters += 1;
        (ch.topics || []).forEach((t) => {
          totalTopics += 1;
          if (t.status === 'Completed') completedTopics += 1;
        });
      });
    });
    return {
      totalSubjects,
      completedSubjects,
      avgProgress,
      totalChapters,
      completedChapters,
      totalTopics,
      completedTopics,
    };
  }, [visibleSyllabi]);

  return (
    <div className="space-y-4">
      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Subjects Tracked"
          value={stats.totalSubjects}
          subtitle={`${stats.completedSubjects} Completed (100%)`}
          icon={BookOpen}
          chartPoints={[
            Math.max(stats.totalSubjects - 2, 1),
            Math.max(stats.totalSubjects - 1, 1),
            stats.totalSubjects || 1,
            stats.totalSubjects || 1,
          ]}
        />

        <KpiGradientCard
          variant="coral"
          title="Chapters Covered"
          value={`${stats.completedChapters} / ${stats.totalChapters}`}
          subtitle="Across active syllabi"
          icon={Layers}
          chartPoints={[
            Math.max(stats.completedChapters - 2, 0),
            Math.max(stats.completedChapters - 1, 0),
            stats.completedChapters,
            stats.totalChapters || 1,
          ]}
        />

        <KpiGradientCard
          variant="royal"
          title={isStudent ? 'LEARNING ROADMAP' : 'SYLLABUS MASTERY'}
          description="Track your academic journey and curriculum progress across subjects, chapters, topics, and study resources."
          icon={GraduationCap}
        />

        <KpiGradientCard
          variant="amber"
          title="Overall Progress"
          value={`${stats.avgProgress}%`}
          subtitle={`${stats.completedTopics}/${stats.totalTopics} Topics Done`}
          icon={TrendingUp}
          chartPoints={[40, 56, 70, stats.avgProgress || 75]}
        />
      </div>

      {/* Main CampusGrid Panel */}
      <DashboardPanel
        title={
          isStudent
            ? 'Learning Roadmap — Track Your Academic Journey'
            : 'Syllabus Mastery — Curriculum Progress'
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search subject, chapter..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white w-44 sm:w-52"
              />
            </div>

            {!isStudent && (
              <select
                className="px-3 py-1.5 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1A6EC4] focus:bg-white cursor-pointer"
                value={selectedClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setExpandedSyllabus(null);
                  setExpandedChapter(null);
                  fetchSyllabus(e.target.value);
                }}
              >
                <option value="">-- Select Class --</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    Grade {c.grade} - {c.section}
                  </option>
                ))}
              </select>
            )}
          </div>
        }
      >
        <div className="p-4">
          {loading ? (
            <Loader message="Syncing Curriculum Data..." />
          ) : !isStudent && !selectedClass ? (
            <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center space-y-2">
              <GraduationCap className="w-9 h-9 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-700">No Class Selected</h3>
              <p className="text-xs text-slate-500">
                Choose an active class from the dropdown above to inspect and update its curriculum roadmap.
              </p>
            </div>
          ) : visibleSyllabi.length > 0 ? (
            <div className="space-y-4">
              {visibleSyllabi.map((syllabus) => {
                const isMySubject =
                  !isStudent &&
                  teacherProfile &&
                  (syllabus.teacher?._id === teacherProfile._id ||
                    syllabus.teacher === teacherProfile._id);
                const isExpanded = expandedSyllabus === syllabus._id;
                const progress = Number(syllabus.totalProgress || 0);

                return (
                  <div
                    key={syllabus._id}
                    className={`bg-white rounded-md overflow-hidden border transition-all ${
                      isMySubject
                        ? 'border-[#1A6EC4]/50'
                        : 'border-slate-200'
                    }`}
                  >
                    {/* Subject Header */}
                    <div
                      className={`p-4 bg-[#F2F5F8] cursor-pointer hover:bg-[#EDF2F7] transition-colors ${
                        isExpanded ? 'border-b border-slate-200' : ''
                      }`}
                      onClick={() =>
                        setExpandedSyllabus(isExpanded ? null : syllabus._id)
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-0 text-left">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="w-7 h-7 rounded bg-[#0A4A8F] text-white flex items-center justify-center text-xs font-bold shrink-0">
                              {(syllabus.subject || 'S').charAt(0).toUpperCase()}
                            </span>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                              {syllabus.subject}
                            </h2>
                            {isMySubject && (
                              <span className="px-2 py-0.5 bg-[#0A4A8F] text-white text-[10px] font-bold uppercase rounded-full">
                                Primary Faculty
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500 mt-1.5 ml-9">
                            <span className="inline-flex items-center gap-1.5">
                              <FaChalkboardTeacher className="text-[#1A6EC4]" />
                              {syllabus.teacher?.name || 'Unassigned'}
                            </span>
                            <span>•</span>
                            <span>{syllabus.academicYear || 'Current Session'}</span>
                            <span>•</span>
                            <span>{syllabus.chapters?.length || 0} Chapters</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0">
                          <div className="text-right">
                            <div
                              className={`text-xl font-extrabold leading-none ${
                                progress >= 75 ? 'text-[#148772]' : 'text-[#0A4A8F]'
                              }`}
                            >
                              {progress}%
                            </div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                              Covered
                            </div>
                          </div>
                          <span className="w-7 h-7 rounded bg-white border border-slate-200 flex items-center justify-center text-slate-500">
                            {isExpanded ? (
                              <FaChevronUp size={11} />
                            ) : (
                              <FaChevronDown size={11} />
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-3 w-full bg-white border border-slate-200/70 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            progress >= 75 ? 'bg-[#26BFA3]' : 'bg-[#1A6EC4]'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Expanded Chapters */}
                    {isExpanded && (
                      <div className="p-4 space-y-2.5 bg-white">
                        {syllabus.chapters && syllabus.chapters.length > 0 ? (
                          [...syllabus.chapters]
                            .sort((a, b) => a.chapterNo - b.chapterNo)
                            .map((chapter) => {
                              const isChapExpanded =
                                expandedChapter === chapter._id;
                              return (
                                <div
                                  key={chapter._id}
                                  className={`rounded-md border overflow-hidden transition-colors ${
                                    isChapExpanded
                                      ? 'border-[#1A6EC4]/40 bg-[#F0F7FF]/25'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                >
                                  <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div
                                      className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer text-left"
                                      onClick={() =>
                                        setExpandedChapter(
                                          isChapExpanded ? null : chapter._id
                                        )
                                      }
                                    >
                                      <span className="w-8 h-8 flex items-center justify-center bg-[#F0F7FF] border border-[#CFE4FB] rounded text-[#0A4A8F] font-bold text-xs shrink-0">
                                        {chapter.chapterNo}
                                      </span>
                                      <div className="min-w-0">
                                        <h3 className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                                          {chapter.title}
                                        </h3>
                                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-medium text-slate-500 mt-0.5">
                                          <span className="inline-flex items-center gap-1">
                                            <FaCalendarAlt size={10} className="text-slate-400" />
                                            Target:{' '}
                                            {chapter.plannedDate
                                              ? new Date(
                                                  chapter.plannedDate
                                                ).toLocaleDateString()
                                              : 'TBD'}
                                          </span>
                                          <span>•</span>
                                          <span>
                                            {chapter.topics?.length || 0} Topics
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        disabled={!isMySubject}
                                        onClick={() =>
                                          handleChapterStatusUpdate(
                                            syllabus._id,
                                            chapter.chapterNo,
                                            chapter.status
                                          )
                                        }
                                        title={
                                          isMySubject
                                            ? 'Click to cycle chapter status'
                                            : undefined
                                        }
                                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border transition ${getStatusStyle(
                                          chapter.status
                                        )} ${
                                          isMySubject
                                            ? 'cursor-pointer hover:opacity-85'
                                            : 'cursor-default'
                                        }`}
                                      >
                                        {chapter.status}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedChapter(
                                            isChapExpanded ? null : chapter._id
                                          )
                                        }
                                        className="p-1.5 text-slate-400 hover:text-[#0A4A8F] cursor-pointer"
                                      >
                                        {isChapExpanded ? (
                                          <FaChevronUp size={11} />
                                        ) : (
                                          <FaChevronDown size={11} />
                                        )}
                                      </button>
                                    </div>
                                  </div>

                                  {/* Expanded Topics & Resources */}
                                  {isChapExpanded && (
                                    <div className="px-4 pb-4 pt-3 border-t border-slate-200/80 bg-[#F2F5F8]/50 space-y-4">
                                      <div className="space-y-2">
                                        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider text-left">
                                          Detailed Topics
                                        </h4>
                                        {chapter.topics &&
                                        chapter.topics.length > 0 ? (
                                          chapter.topics.map((topic, idx) => (
                                            <div
                                              key={idx}
                                              className="flex items-center justify-between gap-2 px-3 py-2 bg-white rounded border border-slate-200"
                                            >
                                              <div className="flex items-center gap-2.5 min-w-0">
                                                <button
                                                  type="button"
                                                  disabled={!isMySubject}
                                                  onClick={() =>
                                                    handleTopicToggle(
                                                      syllabus._id,
                                                      chapter.chapterNo,
                                                      idx,
                                                      topic.status
                                                    )
                                                  }
                                                  className={`text-base shrink-0 transition ${
                                                    topic.status === 'Completed'
                                                      ? 'text-[#26BFA3]'
                                                      : 'text-slate-300 hover:text-[#1A6EC4]'
                                                  } ${
                                                    isMySubject
                                                      ? 'cursor-pointer'
                                                      : 'cursor-default'
                                                  }`}
                                                >
                                                  {topic.status === 'Completed' ? (
                                                    <FaCheckCircle />
                                                  ) : (
                                                    <FaRegCircle />
                                                  )}
                                                </button>
                                                <span
                                                  className={`text-xs font-semibold truncate ${
                                                    topic.status === 'Completed'
                                                      ? 'text-slate-400 line-through'
                                                      : 'text-slate-700'
                                                  }`}
                                                >
                                                  {topic.title || topic.name}
                                                </span>
                                              </div>
                                              {topic.completionDate && (
                                                <span className="text-[10px] font-bold text-[#0F766E] bg-[#E6FAF6] border border-[#99E2D4] px-2 py-0.5 rounded shrink-0">
                                                  Done{' '}
                                                  {new Date(
                                                    topic.completionDate
                                                  ).toLocaleDateString()}
                                                </span>
                                              )}
                                            </div>
                                          ))
                                        ) : (
                                          <p className="text-xs text-slate-400 italic text-left">
                                            No topics listed for this chapter yet.
                                          </p>
                                        )}
                                      </div>

                                      {chapter.resources?.length > 0 && (
                                        <div className="pt-3 border-t border-slate-200">
                                          <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 text-left">
                                            Learning Resources
                                          </h4>
                                          <div className="flex flex-wrap gap-2">
                                            {chapter.resources.map((res, rid) => (
                                              <a
                                                key={rid}
                                                href={res.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F0F7FF] text-[#0A4A8F] border border-[#CFE4FB] rounded text-xs font-semibold hover:bg-[#0A4A8F] hover:text-white transition"
                                              >
                                                {res.type === 'Video' ? (
                                                  <FaPlayCircle size={12} />
                                                ) : res.type === 'PDF' ? (
                                                  <FaFilePdf size={12} />
                                                ) : (
                                                  <FaExternalLinkAlt size={10} />
                                                )}
                                                {res.title}
                                              </a>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                        ) : (
                          <p className="text-xs text-slate-400 italic py-4 text-center">
                            No chapters added to this syllabus yet.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center space-y-2">
              <FaInfoCircle className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-700">
                No Syllabus Records Found
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {searchTerm
                  ? 'Try adjusting your search query to view matching subjects or chapters.'
                  : 'No curriculum records have been initialized for this class yet.'}
              </p>
            </div>
          )}
        </div>
      </DashboardPanel>
    </div>
  );
};

export default SyllabusTracking;
