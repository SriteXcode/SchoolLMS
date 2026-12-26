'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  PenLine,
  GraduationCap,
  BookOpen,
  Calendar,
  Plus,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  X,
  ClipboardList,
  Users,
  Layers,
  Award,
  Save,
  Lock,
  Unlock,
  Search,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const formatDateShort = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const Marks = () => {
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);
  const [activeTab, setActiveTab] = useState('main'); // 'main' or 'classTest'
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Selection States
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedExam, setSelectedExam] = useState('');
  const [subject, setSubject] = useState('');
  const [expandedSubjects, setExpandedSubjects] = useState({});

  // Teacher Context
  const [teacherSubjects, setTeacherSubjects] = useState([]);
  const [isClassTeacher, setIsClassTeacher] = useState(false);

  const user = useMemo(() => {
    try {
      return JSON.parse(safeStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  }, []);

  // Data States
  const [students, setStudents] = useState([]);
  const [marksMap, setMarksMap] = useState({});
  const [isMarksEditable, setIsMarksEditable] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (st) =>
        st.name?.toLowerCase().includes(q) ||
        String(st.rollNum || '').toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  // Create Exam Form State
  const [newExamName, setNewExamName] = useState('');
  const [newExamDate, setNewExamDate] = useState('');
  const [newExamTime, setNewExamTime] = useState('09:00 AM');
  const [newExamSubject, setNewExamSubject] = useState('');
  const [newExamMaxMarks, setNewExamMaxMarks] = useState('');
  const [newExamSyllabus, setNewExamSyllabus] = useState('');
  const [availableSyllabusItems, setAvailableSyllabusItems] = useState([]);
  const [selectedSyllabusItems, setSelectedSyllabusItems] = useState([]);
  const [showSyllabusPicker, setShowSyllabusPicker] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);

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

  // Handle Class Change -> Fetch Exams & Teacher Context
  useEffect(() => {
    if (!selectedClass) {
      setExams([]);
      setTeacherSubjects([]);
      setIsClassTeacher(false);
      setSelectedExam('');
      setStudents([]);
      return;
    }

    let mounted = true;
    const fetchClassData = async () => {
      setSubmitting(true);
      try {
        const [examRes, classRes] = await Promise.all([
          api.get(`/exam/${selectedClass}`),
          api.get(`/class/details/${selectedClass}`),
        ]);
        if (!mounted) return;

        setExams(Array.isArray(examRes.data) ? examRes.data : []);
        const cls = classRes.data || {};

        const isCT = cls.classTeacher?.email?.toLowerCase() === user.email?.toLowerCase();
        setIsClassTeacher(isCT);

        const mySubs =
          cls.subjects
            ?.filter((sub) => sub.teacher?.email?.toLowerCase() === user.email?.toLowerCase())
            .map((s) => s.subName) || [];
        setTeacherSubjects(mySubs);

        setSelectedExam('');
        setStudents([]);
        setMarksMap({});
        setIsMarksEditable(false);
        setStudentSearch('');

        if (mySubs.length > 0) {
          setNewExamSubject(mySubs[0]);
          setSubject(mySubs[0]);
        } else {
          setNewExamSubject('');
          setSubject('');
        }
      } catch {
        if (mounted) toast.error('Failed to load class exam data');
      } finally {
        if (mounted) setSubmitting(false);
      }
    };
    fetchClassData();
    return () => {
      mounted = false;
    };
  }, [selectedClass, user.email]);

  useEffect(() => {
    if (!selectedClass || !newExamSubject) {
      setAvailableSyllabusItems([]);
      return;
    }
    let mounted = true;
    const fetchSyllabusItems = async () => {
      try {
        const res = await api.get(`/syllabus/class/${selectedClass}`);
        if (!mounted) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const subjectSyllabus = list.find((s) => s.subject === newExamSubject);
        setAvailableSyllabusItems(subjectSyllabus?.chapters || []);
      } catch {
        if (mounted) setAvailableSyllabusItems([]);
      }
    };
    fetchSyllabusItems();
    return () => {
      mounted = false;
    };
  }, [selectedClass, newExamSubject]);

  const toggleSyllabusItem = (item, children = [], parent = null) => {
    setSelectedSyllabusItems((prev) => {
      const isSelected = prev.includes(item);
      let newSelection;

      if (isSelected) {
        const itemsToRemove = [item, ...children];
        newSelection = prev.filter((i) => !itemsToRemove.includes(i));
      } else {
        const itemsToAdd = [item, ...children];
        if (parent && !prev.includes(parent)) {
          itemsToAdd.push(parent);
        }
        newSelection = [...new Set([...prev, ...itemsToAdd])];
      }

      const sortedDisplay = [];
      const sortedInternal = [];

      availableSyllabusItems.forEach((ch) => {
        const chText = `Chapter ${ch.chapterNo}: ${ch.title}`;
        const chTopicItems =
          ch.topics?.map((t) => ({
            internal: `C${ch.chapterNo}-T: ${t.title}`,
            display: `  • ${t.title}`,
          })) || [];

        const isChInSelection = newSelection.includes(chText);
        const selectedTopicInternals = chTopicItems.filter((t) =>
          newSelection.includes(t.internal)
        );

        if (isChInSelection || selectedTopicInternals.length > 0) {
          sortedDisplay.push(chText);
          sortedInternal.push(chText);

          chTopicItems.forEach((t) => {
            if (newSelection.includes(t.internal)) {
              sortedDisplay.push(t.display);
              sortedInternal.push(t.internal);
            }
          });
        }
      });

      setNewExamSyllabus(sortedDisplay.join('\n'));
      return sortedInternal;
    });
  };

  const isItemSelected = (item) => selectedSyllabusItems.includes(item);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    if (!selectedClass) return toast.error('Select a class first');
    if (!newExamSubject || !newExamMaxMarks || !newExamSyllabus) {
      return toast.error('Subject, Max Marks, and Syllabus are required');
    }

    setCreateLoading(true);
    setSubmitting(true);

    const sanitizedSubject = newExamSubject.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const sanitizedName = newExamName.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const generatedCode =
      sanitizedSubject || sanitizedName
        ? `CT_${sanitizedSubject}_${sanitizedName}`
        : `CT_${Date.now()}`;

    try {
      await api.post('/exam/create', {
        name: newExamName,
        examCode: generatedCode,
        date: newExamDate,
        time: newExamTime,
        sClass: selectedClass,
        subject: newExamSubject,
        maxMarks: newExamMaxMarks,
        syllabus: newExamSyllabus,
        type: 'Class Test',
      });
      toast.success('Class Test Scheduled!');
      setNewExamName('');
      setNewExamDate('');
      setNewExamTime('09:00 AM');
      setNewExamMaxMarks('');
      setNewExamSyllabus('');
      setSelectedSyllabusItems([]);
      const res = await api.get(`/exam/${selectedClass}`);
      setExams(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to schedule class test');
    } finally {
      setCreateLoading(false);
      setSubmitting(false);
    }
  };

  const handleFetchData = async () => {
    if (!selectedClass || !selectedExam || !subject) {
      return toast.error('Please select all fields');
    }

    const currentExam = exams.find((e) => e._id === selectedExam);
    if (currentExam && new Date(currentExam.date) > new Date()) {
      return toast.error('Marks can only be entered after the examination date.');
    }

    setSubmitting(true);
    setIsMarksEditable(false);
    setStudentSearch('');
    try {
      const [studentRes, marksRes] = await Promise.all([
        api.get(`/student/class/${selectedClass}`),
        api.get(`/marks/exam/${selectedExam}`),
      ]);
      setStudents(Array.isArray(studentRes.data) ? studentRes.data : []);

      const existingScores = {};
      (Array.isArray(marksRes.data) ? marksRes.data : []).forEach((m) => {
        if (m.subject?.toLowerCase() === subject.toLowerCase()) {
          existingScores[m.student] = m.score;
        }
      });
      setMarksMap(existingScores);
      toast.success('Student Data Loaded');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Error fetching data');
    } finally {
      setSubmitting(false);
    }
  };

  const handleScoreChange = (studentId, score) => {
    const currentExam = exams.find((e) => e._id === selectedExam);
    if (currentExam && parseInt(score, 10) > currentExam.maxMarks) {
      toast.error(`Marks cannot exceed the maximum (${currentExam.maxMarks})`);
    }
    setMarksMap((prev) => ({ ...prev, [studentId]: score }));
  };

  const handleSaveMarks = async () => {
    const currentExam = exams.find((e) => e._id === selectedExam);
    if (!currentExam) return toast.error('Exam details not found');

    if (new Date(currentExam.date) > new Date()) {
      return toast.error('Marks can only be entered after the examination date.');
    }

    const invalidScores = Object.values(marksMap).some(
      (score) => parseInt(score, 10) > currentExam.maxMarks
    );
    if (invalidScores) {
      return toast.error(
        `Some scores exceed the maximum marks allowed (${currentExam.maxMarks}). Please fix them before saving.`
      );
    }

    setSubmitting(true);
    try {
      const marksData = Object.keys(marksMap)
        .filter((studentId) => marksMap[studentId] !== '' && marksMap[studentId] !== undefined)
        .map((studentId) => ({
          student: studentId,
          subject,
          score: Number(marksMap[studentId]),
        }));

      await api.post('/marks/add', {
        examId: selectedExam,
        marksData,
      });
      toast.success('Marks Saved Successfully!');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to save marks');
    } finally {
      setSubmitting(false);
    }
  };

  const isMyClass = (cls) =>
    cls.classTeacher?.email?.toLowerCase() === user.email?.toLowerCase();

  const filteredExams = exams.filter((e) =>
    activeTab === 'main' ? e.type === 'Main Exam' : e.type === 'Class Test'
  );

  const examsBySubject = filteredExams.reduce((acc, exam) => {
    if (!acc[exam.subject]) acc[exam.subject] = [];
    acc[exam.subject].push(exam);
    return acc;
  }, {});

  const toggleSubject = (sub) => {
    setExpandedSubjects((prev) => ({ ...prev, [sub]: !prev[sub] }));
  };

  const selectedClassObj = classes.find((c) => c._id === selectedClass);
  const currentExamObj = exams.find((e) => e._id === selectedExam);
  const now = new Date();

  if (loading) return <Loader fullScreen text="Accessing Examination Archives..." />;

  return (
    <div className="space-y-4 relative text-left">
      {submitting && <Loader fullScreen text="Synchronizing Result Database..." />}

      {/* CampusGrid Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <PenLine size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Examinations &amp; Marks
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Schedule class tests, review timetables, and record student scores
            </p>
          </div>
        </div>

        {/* Tab Switch */}
        <div className="flex bg-slate-100 p-1 rounded-md border border-slate-200/80 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('main');
              setSelectedExam('');
              setStudents([]);
            }}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded text-[12px] font-semibold transition cursor-pointer ${
              activeTab === 'main'
                ? 'bg-[#0A4A8F] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar size={14} /> Exam Cell Schedule
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('classTest');
              setSelectedExam('');
              setStudents([]);
            }}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded text-[12px] font-semibold transition cursor-pointer ${
              activeTab === 'classTest'
                ? 'bg-[#0A4A8F] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Plus size={14} /> Teacher Class Tests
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
          title={activeTab === 'main' ? 'Main Exams' : 'Class Tests'}
          value={filteredExams.length}
          subtitle={`${Object.keys(examsBySubject).length} subject groups`}
          icon={Layers}
        />
        <KpiGradientCard
          variant="amber"
          title="My Subjects"
          value={teacherSubjects.length}
          subtitle={
            selectedClass
              ? isClassTeacher
                ? 'Class Teacher role'
                : 'Subject Teacher role'
              : 'Select a class to inspect'
          }
          icon={BookOpen}
        />
        <KpiGradientCard
          variant="coral"
          title="Loaded Students"
          value={students.length}
          subtitle={
            currentExamObj ? `Max marks: ${currentExamObj.maxMarks}` : 'Load list to enter marks'
          }
          icon={Award}
        />
      </div>

      {/* Class Selector & Role Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <label className="text-[12px] font-semibold text-slate-700 shrink-0">
            Select Class
          </label>
          <select
            className="flex-1 px-3 py-2 border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 bg-slate-50 focus:border-[#1A6EC4] focus:bg-white outline-none"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            <option value="">Choose Class</option>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.grade} - {c.section} {isMyClass(c) ? '(Your Class)' : ''}
              </option>
            ))}
          </select>
        </div>

        {selectedClass && (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-semibold border ${
                isClassTeacher
                  ? 'bg-[#EBF3FC] text-[#0A4A8F] border-[#C7DDF7]'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <GraduationCap size={14} />
              {isClassTeacher ? 'Class Teacher' : 'Subject Teacher'}
            </span>
            {teacherSubjects.length > 0 &&
              teacherSubjects.map((sub) => (
                <span
                  key={sub}
                  className="px-2 py-0.5 rounded-full bg-[#26BFA3]/15 text-[#147a67] text-[11px] font-semibold"
                >
                  {sub}
                </span>
              ))}
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Left Column: Schedule Class Test Form & Exam List */}
        <div className="lg:col-span-1 space-y-4">
          {activeTab === 'classTest' && (
            <DashboardPanel title="Schedule Class Test">
              <form onSubmit={handleCreateExam} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                    Test Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Unit Test 1"
                    className="w-full px-3 py-2 border border-slate-200 rounded-md text-[13px] bg-white focus:border-[#1A6EC4] outline-none"
                    value={newExamName}
                    onChange={(e) => setNewExamName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                      Subject *
                    </label>
                    <select
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-md text-[12.5px] bg-white focus:border-[#1A6EC4] outline-none"
                      value={newExamSubject}
                      onChange={(e) => setNewExamSubject(e.target.value)}
                      required
                    >
                      <option value="">Select</option>
                      {teacherSubjects.map((sub, i) => (
                        <option key={i} value={sub}>
                          {sub}
                        </option>
                      ))}
                      {isClassTeacher && <option value="General">General</option>}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                      Max Marks *
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-md text-[12.5px] bg-white focus:border-[#1A6EC4] outline-none"
                      value={newExamMaxMarks}
                      onChange={(e) => setNewExamMaxMarks(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                      Date *
                    </label>
                    <input
                      type="date"
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-md text-[12.5px] bg-white focus:border-[#1A6EC4] outline-none"
                      value={newExamDate}
                      onChange={(e) => setNewExamDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                      Time *
                    </label>
                    <input
                      type="text"
                      placeholder="09:00 AM"
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-md text-[12.5px] bg-white focus:border-[#1A6EC4] outline-none"
                      value={newExamTime}
                      onChange={(e) => setNewExamTime(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide flex justify-between items-center">
                    <span>Test Syllabus *</span>
                    {selectedSyllabusItems.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedSyllabusItems([]);
                          setNewExamSyllabus('');
                        }}
                        className="text-[10.5px] text-rose-600 font-semibold hover:underline cursor-pointer normal-case"
                      >
                        Clear All
                      </button>
                    )}
                  </label>
                  <div
                    onClick={() => setShowSyllabusPicker(true)}
                    className="w-full p-2.5 border border-slate-200 rounded-md bg-slate-50 min-h-[46px] cursor-pointer hover:border-[#1A6EC4] transition flex flex-wrap gap-1.5 relative pr-8"
                  >
                    <div className="absolute top-0 right-0 h-full w-8 flex items-center justify-center text-slate-400">
                      <Eye size={14} />
                    </div>
                    {selectedSyllabusItems.length > 0 ? (
                      availableSyllabusItems
                        .filter((ch) =>
                          selectedSyllabusItems.includes(`Chapter ${ch.chapterNo}: ${ch.title}`)
                        )
                        .map((chapter, idx) => {
                          const chapterText = `Chapter ${chapter.chapterNo}: ${chapter.title}`;
                          const selectedTopics =
                            chapter.topics?.filter((t) =>
                              selectedSyllabusItems.includes(
                                `C${chapter.chapterNo}-T: ${t.title}`
                              )
                            ) || [];
                          return (
                            <div
                              key={idx}
                              className="flex flex-col gap-1 w-full border-b border-slate-200/70 pb-1.5 last:border-0 last:pb-0"
                            >
                              <span className="text-[10.5px] font-semibold text-[#0A4A8F] bg-[#EBF3FC] px-2 py-0.5 rounded w-fit">
                                {chapterText}
                              </span>
                              {selectedTopics.length > 0 && (
                                <div className="flex flex-wrap gap-1 pl-2">
                                  {selectedTopics.map((topic, tidx) => (
                                    <span
                                      key={tidx}
                                      className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-600 rounded text-[10px]"
                                    >
                                      {topic.title}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })
                    ) : (
                      <span className="text-slate-400 text-[12px] py-0.5">
                        Click to select topics from syllabus...
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={createLoading || !selectedClass}
                  className="w-full py-2.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-[13px] font-semibold rounded-md transition disabled:bg-slate-300 shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus size={15} />
                  {createLoading ? 'Scheduling...' : 'Schedule Test'}
                </button>
              </form>
            </DashboardPanel>
          )}

          {/* Exam / Test Schedule Accordion Panel */}
          <DashboardPanel
            title={activeTab === 'main' ? 'Exam Schedule' : 'Test Schedule'}
            rightSlot={
              <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums">
                {filteredExams.length}
              </span>
            }
          >
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {Object.keys(examsBySubject).length > 0 ? (
                Object.keys(examsBySubject)
                  .sort()
                  .map((sub) => (
                    <div
                      key={sub}
                      className="border border-slate-200/90 rounded-md overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSubject(sub)}
                        className="w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 transition font-semibold text-slate-700 text-[12.5px] cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <BookOpen size={14} className="text-[#1A6EC4] shrink-0" />
                          <span className="truncate">{sub}</span>
                          <span className="text-[10.5px] bg-[#0A4A8F]/10 text-[#0A4A8F] px-1.5 py-0.5 rounded-full tabular-nums">
                            {examsBySubject[sub].length}
                          </span>
                        </div>
                        {expandedSubjects[sub] ? (
                          <ChevronDown size={14} className="text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight size={14} className="text-slate-400 shrink-0" />
                        )}
                      </button>

                      {expandedSubjects[sub] && (
                        <div className="divide-y divide-slate-100 bg-white">
                          {examsBySubject[sub]
                            .slice()
                            .sort((a, b) => new Date(b.date) - new Date(a.date))
                            .map((e) => {
                              const isPast = new Date(e.date) < now;
                              const isSelected = selectedExam === e._id;
                              return (
                                <button
                                  type="button"
                                  key={e._id}
                                  onClick={() => {
                                    setSelectedExam(e._id);
                                    setSubject(e.subject);
                                  }}
                                  className={`w-full text-left px-3 py-2.5 hover:bg-[#EBF3FC]/70 transition cursor-pointer flex justify-between items-center gap-2 ${
                                    isSelected
                                      ? 'bg-[#EBF3FC] border-l-[3px] border-[#0A4A8F]'
                                      : ''
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <h4 className="text-[12.5px] font-semibold text-slate-800 truncate">
                                      {e.name}
                                    </h4>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                      <span className="text-[11px] text-slate-500 tabular-nums">
                                        {formatDateShort(e.date)}
                                      </span>
                                      <span
                                        className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded ${
                                          isPast
                                            ? 'bg-slate-100 text-slate-600'
                                            : 'bg-[#26BFA3]/15 text-[#147a67]'
                                        }`}
                                      >
                                        {isPast ? 'Past' : 'Upcoming'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <p className="text-[9.5px] text-slate-400 uppercase font-semibold">
                                      Max
                                    </p>
                                    <p className="text-[13px] font-bold text-[#0A4A8F] tabular-nums">
                                      {e.maxMarks}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  ))
              ) : (
                <div className="text-center py-10 text-slate-400 space-y-1.5">
                  <Calendar size={28} className="mx-auto text-slate-300" />
                  <p className="text-[12.5px]">
                    No {activeTab === 'main' ? 'exams' : 'tests'} scheduled yet.
                  </p>
                </div>
              )}
            </div>
          </DashboardPanel>
        </div>

        {/* Right Column: Mark Entry Panel */}
        <div className="lg:col-span-2">
          <DashboardPanel
            title="Enter Student Marks"
            rightSlot={
              selectedExam && (
                <div className="flex items-center gap-2">
                  {students.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsMarksEditable((prev) => !prev)}
                      className={`px-3 py-1 rounded text-[11.5px] font-semibold border transition inline-flex items-center gap-1.5 cursor-pointer ${
                        isMarksEditable
                          ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isMarksEditable ? (
                        <>
                          <Lock size={12} /> Lock (Read-Only)
                        </>
                      ) : (
                        <>
                          <Unlock size={12} /> Enable Editing
                        </>
                      )}
                    </button>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      isMarksEditable
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-[#26BFA3]/15 text-[#147a67]'
                    }`}
                  >
                    <CheckCircle2 size={12} />{' '}
                    {students.length > 0
                      ? isMarksEditable
                        ? 'Edit Mode'
                        : 'Read-Only'
                      : 'Ready to load'}
                  </span>
                </div>
              )
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  Select Subject First
                </label>
                <select
                  className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setSelectedExam('');
                  }}
                >
                  <option value="">-- Choose Subject --</option>
                  {Object.keys(examsBySubject)
                    .sort()
                    .map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  {teacherSubjects.length > 0 &&
                    teacherSubjects.map(
                      (s) =>
                        !examsBySubject[s] && (
                          <option key={s} value={s}>
                            {s} (No Exams)
                          </option>
                        )
                    )}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  Select {activeTab === 'main' ? 'Exam' : 'Test'}
                </label>
                <select
                  className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none disabled:bg-slate-50 disabled:text-slate-400"
                  value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  disabled={!subject}
                >
                  <option value="">-- Select {activeTab === 'main' ? 'Exam' : 'Test'} --</option>
                  {subject &&
                    examsBySubject[subject] &&
                    examsBySubject[subject]
                      .slice()
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map((e) => (
                        <option key={e._id} value={e._id}>
                          {e.name} ({formatDateShort(e.date)})
                        </option>
                      ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFetchData}
              disabled={!selectedExam || !subject}
              className="w-full py-2.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-[13px] font-semibold rounded-md transition shadow-xs disabled:bg-slate-300 flex items-center justify-center gap-2 cursor-pointer"
            >
              <GraduationCap size={16} /> Load Student List
            </button>

            {students.length > 0 && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="relative w-full sm:w-72">
                    <Search
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={14}
                    />
                    <input
                      type="text"
                      placeholder="Search student by name or roll no..."
                      className="w-full pl-8 pr-8 py-1.5 bg-white rounded-md border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12.5px] text-slate-700"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                    {studentSearch && (
                      <button
                        type="button"
                        onClick={() => setStudentSearch('')}
                        aria-label="Clear student search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  <span className="text-[11.5px] font-medium text-slate-500">
                    Showing {filteredStudents.length} of {students.length} students
                  </span>
                </div>

                {filteredStudents.length === 0 ? (
                  <div className="py-10 text-center text-[13px] text-slate-500 border border-dashed border-slate-200 rounded-md">
                    No students matched &quot;{studentSearch}&quot;.
                  </div>
                ) : (
                <div className="overflow-x-auto rounded-md border border-slate-200/90">
                  <table className="min-w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                        <th className="py-2.5 px-4">Roll No</th>
                        <th className="py-2.5 px-4">Student Name</th>
                        <th className="py-2.5 px-4 text-center">
                          Score {currentExamObj ? `(Max ${currentExamObj.maxMarks})` : ''}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 text-[13px]">
                      {filteredStudents.map((student) => {
                        const rawVal = marksMap[student._id] ?? '';
                        const exceedsMax =
                          currentExamObj &&
                          rawVal !== '' &&
                          parseInt(rawVal, 10) > currentExamObj.maxMarks;
                        return (
                          <tr key={student._id} className="hover:bg-slate-50 transition">
                            <td className="py-2.5 px-4 font-mono text-slate-500 text-[12px]">
                              {student.rollNum}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-800">
                              {student.name}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isMarksEditable ? (
                                <input
                                  type="number"
                                  className={`px-2.5 py-1.5 border rounded-md w-24 text-center font-bold outline-none tabular-nums ${
                                    exceedsMax
                                      ? 'border-rose-400 bg-rose-50 text-rose-700'
                                      : 'border-slate-200 focus:border-[#1A6EC4]'
                                  }`}
                                  value={rawVal}
                                  onChange={(e) => handleScoreChange(student._id, e.target.value)}
                                  placeholder="0"
                                />
                              ) : (
                                <span className="inline-flex items-center justify-center w-24 px-2.5 py-1.5 bg-slate-50 border border-slate-200/80 rounded-md font-bold tabular-nums text-slate-700 text-[12.5px]">
                                  {rawVal !== '' ? rawVal : '—'}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                )}

                {isMarksEditable && (
                <div className="p-4 bg-[#EBF3FC] rounded-md border border-[#C7DDF7] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <p className="text-[13px] text-[#0A4A8F]">
                      Saving marks for: <strong className="underline">{subject}</strong>
                      {currentExamObj ? ` • ${currentExamObj.name}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Verify all entered scores before saving results.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveMarks}
                    className="px-6 py-2.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-[13px] font-semibold rounded-md shadow-xs transition flex items-center gap-2 cursor-pointer shrink-0"
                  >
                    <Save size={15} /> Save All Results
                  </button>
                </div>
                )}
              </div>
            )}

            {!selectedExam && (
              <div className="mt-5 text-center py-14 bg-slate-50/70 rounded-md border border-dashed border-slate-300 space-y-2">
                <PenLine size={30} className="mx-auto text-slate-300" />
                <p className="text-[13px] text-slate-500 font-medium">
                  Select a subject and {activeTab === 'main' ? 'exam' : 'test'} to start
                  entering marks.
                </p>
              </div>
            )}
          </DashboardPanel>
        </div>
      </div>

      {/* Syllabus Picker Modal */}
      {showSyllabusPicker && (
        <div
          className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/50 backdrop-blur-sm"
          onClick={() => setShowSyllabusPicker(false)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-md border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
              <div>
                <h3 className="text-[16px] font-bold tracking-tight">Hierarchical Syllabus</h3>
                <p className="text-white/75 text-[11.5px]">
                  {newExamSubject || 'Selected Subject'} Curriculum
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSyllabusPicker(false)}
                aria-label="Close syllabus picker"
                className="p-1.5 rounded hover:bg-white/15 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 max-h-[60vh] overflow-y-auto">
              {availableSyllabusItems.length > 0 ? (
                <div className="space-y-4">
                  {availableSyllabusItems.map((chapter) => {
                    const chapterText = `Chapter ${chapter.chapterNo}: ${chapter.title}`;
                    const chTopicItems =
                      chapter.topics?.map((t) => ({
                        internal: `C${chapter.chapterNo}-T: ${t.title}`,
                        display: t.title,
                      })) || [];
                    const topicInternals = chTopicItems.map((t) => t.internal);
                    const allSelected =
                      isItemSelected(chapterText) &&
                      topicInternals.every((t) => isItemSelected(t));

                    return (
                      <div key={chapter._id} className="space-y-2">
                        <div
                          onClick={() => toggleSyllabusItem(chapterText, topicInternals)}
                          className={`p-3 rounded-md border transition cursor-pointer flex justify-between items-center ${
                            isItemSelected(chapterText)
                              ? 'border-[#0A4A8F] bg-[#EBF3FC]'
                              : 'border-slate-200 hover:border-[#1A6EC4]/50'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-8 h-8 rounded flex items-center justify-center font-bold text-[12px] shrink-0 ${
                                isItemSelected(chapterText)
                                  ? 'bg-[#0A4A8F] text-white'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {chapter.chapterNo}
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-800 text-[13px] truncate block">
                                {chapter.title}
                              </span>
                              <p className="text-[11px] text-slate-500">
                                {chapter.topics?.length || 0} subtopics
                              </p>
                            </div>
                          </div>
                          {allSelected ? (
                            <CheckCircle2 className="text-[#26BFA3] shrink-0" size={18} />
                          ) : isItemSelected(chapterText) ? (
                            <div className="w-4 h-4 rounded-full border-2 border-[#0A4A8F] flex items-center justify-center shrink-0">
                              <div className="w-2 h-2 bg-[#0A4A8F] rounded-full" />
                            </div>
                          ) : (
                            <div className="w-4 h-4 rounded-full border-2 border-slate-300 shrink-0" />
                          )}
                        </div>

                        {chTopicItems.length > 0 && (
                          <div className="space-y-1.5 pl-11">
                            {chTopicItems.map((topicItem, tidx) => (
                              <div
                                key={tidx}
                                onClick={() =>
                                  toggleSyllabusItem(topicItem.internal, [], chapterText)
                                }
                                className={`px-3 py-2 rounded-md border text-[12px] font-medium transition cursor-pointer flex justify-between items-center ${
                                  isItemSelected(topicItem.internal)
                                    ? 'border-[#1A6EC4] bg-[#F0F7FF] text-[#0A4A8F]'
                                    : 'border-slate-100 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <span className="truncate">{topicItem.display}</span>
                                {isItemSelected(topicItem.internal) ? (
                                  <CheckCircle2 size={14} className="text-[#1A6EC4] shrink-0" />
                                ) : (
                                  <div className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0" />
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12 bg-slate-50 rounded-md border border-dashed border-slate-200 space-y-2">
                  <ClipboardList className="mx-auto text-slate-300" size={32} />
                  <p className="font-semibold text-slate-500 text-[12.5px]">
                    No curriculum data found for this subject
                  </p>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSyllabusPicker(false)}
                className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-[12.5px] font-semibold transition cursor-pointer"
              >
                Apply Selection ({selectedSyllabusItems.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Marks;
