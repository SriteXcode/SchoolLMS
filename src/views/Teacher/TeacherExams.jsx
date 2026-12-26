'use client';

import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  Calendar,
  Search,
  ClipboardList,
  Clock,
  BookOpen,
  Filter,
  ChevronDown,
  ChevronUp,
  X,
  RefreshCw,
  Layers,
  GraduationCap,
} from 'lucide-react';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const formatDateShort = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getClassLabel = (sClass) => {
  if (!sClass) return '';
  const grade = sClass.grade ?? '';
  const section = sClass.section ?? '';
  return section ? `Class ${grade}-${section}` : `Class ${grade}`;
};

const getClassKey = (sClass) => {
  if (!sClass) return '';
  return sClass._id || `${sClass.grade || ''}-${sClass.section || ''}`;
};

const parseSyllabus = (syllabusStr) => {
  if (!syllabusStr) return [];
  const normalized = syllabusStr.replace(/\s+(?=Chapter\s+\d+\s*[:.-])/gi, '\n');
  const sections = normalized.split(/[;\n]+/).filter((s) => s.trim());
  return sections.map((section) => {
    if (section.includes('-')) {
      const [topic, ...rest] = section.split('-');
      const sub = rest.join('-');
      const subtopics = sub
        .split(/[,~]/)
        .filter((s) => s.trim())
        .map((s) => s.trim());
      return { topic: topic.trim(), subtopics };
    }
    return { topic: section.trim(), subtopics: [] };
  });
};

const SyllabusRenderer = ({ syllabus, compact = false }) => {
  const parsed = parseSyllabus(syllabus);
  if (parsed.length === 0) {
    return <p className="text-slate-400 italic text-[11px]">No details available.</p>;
  }

  if (compact) {
    return (
      <div className="flex flex-col items-start gap-1">
        {parsed.slice(0, 3).map((item, idx) => (
          <div
            key={idx}
            className="px-2 py-0.5 bg-[#EBF3FC] text-[#0A4A8F] rounded text-[10px] font-semibold max-w-full truncate"
            title={item.topic}
          >
            {item.topic}
          </div>
        ))}
        {parsed.length > 3 && (
          <span className="text-[10px] font-semibold text-slate-400">
            +{parsed.length - 3} more
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {parsed.map((item, idx) => (
        <div key={idx} className="space-y-1.5">
          <h4 className="text-[13px] font-bold text-slate-800 flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-[#1A6EC4] rounded-full shrink-0" />
            {item.topic}
          </h4>
          {item.subtopics.length > 0 && (
            <div className="ml-4 flex flex-wrap gap-x-4 gap-y-1">
              {item.subtopics.map((sub, sIdx) => (
                <div
                  key={sIdx}
                  className="flex items-center gap-1.5 text-[12px] text-slate-600"
                >
                  <span className="text-[#26BFA3]">•</span>
                  {sub}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const SyllabusModal = ({ data, onClose }) => (
  <div
    className="fixed inset-0 z-[150] flex justify-center modal-overlay-safe bg-slate-900/60 backdrop-blur-sm"
    onClick={onClose}
  >
    <div
      className="bg-white w-full max-w-lg rounded-md border border-slate-200 shadow-2xl overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-md bg-white/15 flex items-center justify-center shrink-0">
            <ClipboardList size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[16px] font-bold tracking-tight truncate">{data.subject}</h3>
            <p className="text-white/75 text-[11.5px] truncate">
              {data.name}
              {data.sClass ? ` • ${getClassLabel(data.sClass)}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close syllabus modal"
          className="p-1.5 rounded hover:bg-white/15 transition cursor-pointer shrink-0"
        >
          <X size={18} />
        </button>
      </div>
      <div className="p-5 max-h-[60vh] overflow-y-auto">
        <SyllabusRenderer syllabus={data.syllabus} />
      </div>
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-[12.5px] font-semibold transition cursor-pointer"
        >
          Close Preview
        </button>
      </div>
    </div>
  </div>
);

const TeacherExams = () => {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  // Filter state — filter card collapsed by default
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExamCode, setSelectedExamCode] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');

  const [viewingSyllabus, setViewingSyllabus] = useState(null);

  useEffect(() => {
    let mounted = true;
    const fetchExams = async () => {
      try {
        setLoading(true);
        const res = await api.get('/exam/all');
        if (mounted) {
          setExams(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (mounted) {
          toast.error('Failed to load examinations');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };
    fetchExams();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  const examCodes = useMemo(
    () => [...new Set(exams.map((e) => e.examCode).filter(Boolean))].sort(),
    [exams]
  );

  const classOptions = useMemo(() => {
    const map = new Map();
    exams.forEach((e) => {
      const key = getClassKey(e.sClass);
      const label = getClassLabel(e.sClass);
      if (key && label && !map.has(key)) {
        map.set(key, label);
      }
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  }, [exams]);

  const subjectOptions = useMemo(() => {
    const source = selectedClass
      ? exams.filter((e) => getClassKey(e.sClass) === selectedClass)
      : exams;
    return [...new Set(source.map((e) => e.subject).filter(Boolean))].sort();
  }, [exams, selectedClass]);

  const filteredExams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return exams.filter((exam) => {
      const matchesSearch =
        !q ||
        exam.name?.toLowerCase().includes(q) ||
        exam.subject?.toLowerCase().includes(q) ||
        getClassLabel(exam.sClass).toLowerCase().includes(q);
      const matchesCode = !selectedExamCode || exam.examCode === selectedExamCode;
      const matchesClass = !selectedClass || getClassKey(exam.sClass) === selectedClass;
      const matchesSubject = !selectedSubject || exam.subject === selectedSubject;
      return matchesSearch && matchesCode && matchesClass && matchesSubject;
    });
  }, [exams, searchTerm, selectedExamCode, selectedClass, selectedSubject]);

  const groupedExams = useMemo(() => {
    return filteredExams.reduce((acc, exam) => {
      const key = selectedExamCode ? exam.examCode : exam.examCode || exam.name || 'General';
      if (!acc[key]) acc[key] = [];
      acc[key].push(exam);
      return acc;
    }, {});
  }, [filteredExams, selectedExamCode]);

  const upcomingCount = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return filteredExams.filter((e) => e.date && new Date(e.date) >= now).length;
  }, [filteredExams]);

  const activeFilterCount = [
    searchTerm.trim(),
    selectedExamCode,
    selectedClass,
    selectedSubject,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedExamCode('');
    setSelectedClass('');
    setSelectedSubject('');
  };

  if (loading && exams.length === 0) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#1A6EC4]" />
          Synchronizing examination database...
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* CampusGrid Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <ClipboardList size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Exam Timetable
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Search and view global academic assessment schedules
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            title="Refresh timetable"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-[12.5px] font-semibold border transition cursor-pointer ${
              filtersOpen || activeFilterCount > 0
                ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Filter size={14} />
            Filters
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#F2A900] text-[#0A4A8F] text-[10px] font-bold leading-none tabular-nums">
                {activeFilterCount}
              </span>
            )}
            {filtersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {/* Collapsible Filter Card (Collapsed by default) */}
      {filtersOpen && (
        <DashboardPanel
          title="Filter Timetable"
          rightSlot={
            activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <X size={12} /> Clear Filters
              </button>
            )
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Search
              </label>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Subject, exam, or class..."
                  className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px] text-slate-800 focus:border-[#1A6EC4] outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Class
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none cursor-pointer"
                value={selectedClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setSelectedSubject('');
                }}
              >
                <option value="">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Subject
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none cursor-pointer"
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
              >
                <option value="">All Subjects</option>
                {subjectOptions.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Exam Cycle
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none cursor-pointer"
                value={selectedExamCode}
                onChange={(e) => setSelectedExamCode(e.target.value)}
              >
                <option value="">All Exam Cycles</option>
                {examCodes.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </DashboardPanel>
      )}

      {/* CampusGrid 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="royal"
          title="Scheduled Papers"
          value={filteredExams.length}
          subtitle={activeFilterCount > 0 ? 'Matching active filters' : 'Total examinations'}
          icon={ClipboardList}
        />
        <KpiGradientCard
          variant="teal"
          title="Upcoming Exams"
          value={upcomingCount}
          subtitle="Today & future dates"
          icon={Calendar}
        />
        <KpiGradientCard
          variant="amber"
          title="Exam Cycles"
          value={Object.keys(groupedExams).length}
          subtitle="Grouped timetables"
          icon={Layers}
        />
        <KpiGradientCard
          variant="coral"
          title="Classes Covered"
          value={classOptions.length}
          subtitle={`${subjectOptions.length} subjects available`}
          icon={GraduationCap}
        />
      </div>

      {/* Grouped Exam Panels */}
      <div className="space-y-4">
        {Object.keys(groupedExams).length > 0 ? (
          Object.entries(groupedExams).map(([code, list]) => (
            <DashboardPanel
              key={code}
              title={code}
              rightSlot={
                <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums">
                  {list.length} {list.length === 1 ? 'paper' : 'papers'}
                </span>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {list
                  .slice()
                  .sort((a, b) => new Date(a.date) - new Date(b.date))
                  .map((exam) => (
                    <div
                      key={exam._id}
                      className="bg-slate-50/70 border border-slate-200/90 hover:border-[#1A6EC4] hover:bg-white rounded-md p-3.5 transition flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-800 text-[14.5px] leading-snug truncate">
                            {exam.subject}
                          </h3>
                          <p className="text-[11px] font-semibold text-[#1A6EC4] truncate">
                            {exam.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setViewingSyllabus(exam)}
                          title="View syllabus scope"
                          className="p-2 rounded-md bg-white border border-slate-200 text-slate-500 hover:text-[#0A4A8F] hover:border-[#1A6EC4] transition cursor-pointer shrink-0"
                        >
                          <BookOpen size={15} />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                          Syllabus Scope
                        </div>
                        <SyllabusRenderer syllabus={exam.syllabus} compact />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="px-2.5 py-2 bg-white rounded border border-slate-200/80">
                          <div className="text-[10px] font-semibold text-slate-400 uppercase flex items-center gap-1">
                            <Calendar size={10} className="text-[#1A6EC4]" /> Date
                          </div>
                          <div className="text-[12px] font-semibold text-slate-800 mt-0.5 tabular-nums">
                            {formatDateShort(exam.date)}
                          </div>
                        </div>
                        <div className="px-2.5 py-2 bg-white rounded border border-slate-200/80">
                          <div className="text-[10px] font-semibold text-slate-400 uppercase flex items-center gap-1">
                            <Clock size={10} className="text-[#26BFA3]" /> Shift
                          </div>
                          <div className="text-[12px] font-semibold text-slate-800 mt-0.5 truncate">
                            {exam.shift || '—'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 mt-auto">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded bg-[#0A4A8F] text-white flex items-center justify-center text-[10.5px] font-bold shrink-0">
                            {exam.sClass?.grade || '—'}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12px] font-semibold text-slate-800 truncate">
                              {getClassLabel(exam.sClass) || 'Unassigned'}
                            </div>
                            <div className="text-[10px] text-slate-400">Target Class</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[12px] font-semibold text-slate-800 tabular-nums">
                            {exam.time || '09:00 AM'}
                          </div>
                          <div className="text-[10px] text-slate-400">Reporting</div>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </DashboardPanel>
          ))
        ) : (
          <DashboardPanel title="Examinations">
            <div className="py-14 text-center space-y-2">
              <Search size={32} className="mx-auto text-slate-300" />
              <h3 className="text-[14.5px] font-semibold text-slate-700">
                No Examinations Found
              </h3>
              <p className="text-[12px] text-slate-400">
                Try adjusting your filters or selecting a different class, subject, or exam
                cycle.
              </p>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#0A4A8F] text-white text-[12px] font-semibold hover:bg-[#1A6EC4] transition cursor-pointer"
                >
                  <X size={13} /> Clear All Filters
                </button>
              )}
            </div>
          </DashboardPanel>
        )}
      </div>

      {viewingSyllabus && (
        <SyllabusModal data={viewingSyllabus} onClose={() => setViewingSyllabus(null)} />
      )}
    </div>
  );
};

export default TeacherExams;
