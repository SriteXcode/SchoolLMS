'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import { useLocation, useNavigate, useSearchParams } from '@/lib/routerCompat';
import {
  FileText,
  PlusCircle,
  CheckCircle,
  X,
  Calendar,
  Layers,
  Clock,
  BookOpen,
  Trash2,
  Bell,
  ShieldCheck,
  ChevronDown,
  Check,
  Printer,
  Edit3,
  Save,
  Search,
  RefreshCw,
  PenLine,
  Users,
  Lock,
  Unlock,
  Eye,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Loader from '@/components/Loader';
import { TableSkeleton } from '@/components/Skeleton';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import Pagination, { paginateItems } from '@/components/Pagination';

const MockTestManager = dynamic(() => import('@/components/MockTestManager'), {
  loading: () => <TableSkeleton rows={6} />,
});
import {
  getCachedSchoolConfig,
  getDocumentHeaderHtml,
  getWatermarkHtml,
} from '@/utils/documentPrint';

const toYmd = (dateValue) => {
  if (!dateValue) return '';
  if (typeof dateValue === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateValue)) {
    return dateValue.slice(0, 10);
  }
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

const formatDisplayDate = (dateValue) => {
  const ymd = toYmd(dateValue);
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getTodayYmd = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getExamStatus = (dateValue) => {
  const ymd = toYmd(dateValue);
  if (!ymd) return 'Upcoming';
  const todayYmd = getTodayYmd();
  if (ymd > todayYmd) return 'Upcoming';
  if (ymd === todayYmd) return 'Active';
  return 'Completed';
};

const EXAM_STATUS_BADGES = {
  Upcoming: 'bg-amber-50 text-amber-700 border-amber-200',
  Active: 'bg-[#26BFA3]/15 text-[#147a67] border-[#26BFA3]/35',
  Completed: 'bg-slate-100 text-slate-600 border-slate-200',
};

const createEmptySlot = () => ({
  subject: '',
  classIds: [],
  syllabus: '',
  selectedSyllabusItems: [],
  isIndividual: false,
  individualConfigs: {},
  time: '09:00 AM - 12:00 PM',
  shift: 'Morning',
  maxMarks: 100,
});

const ExamCellDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pathParts = location.pathname.split('/').filter(Boolean);
  const activeTab = pathParts[pathParts.length - 1]; // 'dashboard', 'exams', 'marks'

  const [exams, setExams] = useState([]);
  const [allClasses, setAllClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Schedule Filters & View
  const [scheduleView, setScheduleView] = useState('list'); // 'list' | 'table'
  const [selectedExamCode, setSelectedExamCode] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [cycleFilter, setCycleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Upcoming' | 'Active' | 'Completed'
  const [examPage, setExamPage] = useState(1);
  const [examPageSize, setExamPageSize] = useState(10);
  const [markPage, setMarkPage] = useState(1);
  const [markPageSize, setMarkPageSize] = useState(15);
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(10);

  useEffect(() => {
    setExamPage(1);
  }, [searchTerm, cycleFilter, statusFilter]);

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [examCode, setExamCode] = useState('');
  const [examType, setExamType] = useState('Academics');
  const [subType, setSubType] = useState('Mid Term');
  const [rows, setRows] = useState(1);
  const [cols, setCols] = useState(1);
  const [dates, setDates] = useState(['']);
  const [matrix, setMatrix] = useState([[createEmptySlot()]]);
  const [classSyllabi, setClassSyllabi] = useState({});
  const [syllabusPicker, setSyllabusPicker] = useState(null); // { r, c, classId? }
  const [classPicker, setClassPicker] = useState(null); // { r, c }
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [compData, setCompData] = useState({
    date: '',
    topic: '',
    description: '',
    maxMarks: 100,
    syllabus: '',
  });
  const [sendNotification, setSendNotification] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermissionGranted(Notification.permission === 'granted');
    }
  }, []);

  // Edit Modal State
  const [editingExam, setEditingExam] = useState(null);
  const [editFormData, setEditFormData] = useState({
    subject: '',
    date: '',
    time: '',
    shift: 'Morning',
    maxMarks: 100,
    syllabus: '',
  });

  // Master List Detailed Marks Modal State
  const [detailMarksExam, setDetailMarksExam] = useState(null);
  const [detailMarksStudents, setDetailMarksStudents] = useState([]);
  const [detailMarksMap, setDetailMarksMap] = useState({});
  const [loadingDetailMarks, setLoadingDetailMarks] = useState(false);
  const [detailStudentSearch, setDetailStudentSearch] = useState('');

  // Mark Entry Tab State
  const [markClassId, setMarkClassId] = useState('');
  const [markClassExams, setMarkClassExams] = useState([]);
  const [selectedMarkExamId, setSelectedMarkExamId] = useState('');
  const [pendingExamFromQuery, setPendingExamFromQuery] = useState('');
  const [markStudents, setMarkStudents] = useState([]);
  const [marksMap, setMarksMap] = useState({});
  const [loadingMarksTab, setLoadingMarksTab] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);
  const [isMarksEditable, setIsMarksEditable] = useState(false);
  const [markStudentSearch, setMarkStudentSearch] = useState('');

  useEffect(() => {
    if (activeTab !== 'marks') return;
    const qClassId = searchParams?.get('classId') || '';
    const qExamId = searchParams?.get('examId') || '';
    if (qClassId) {
      setMarkClassId(qClassId);
      if (qExamId) setPendingExamFromQuery(qExamId);
    }
  }, [activeTab, searchParams]);

  useEffect(() => {
    let mounted = true;
    const loadInitial = async () => {
      try {
        setLoading(true);
        const [examRes, classRes] = await Promise.all([
          axios.get('/exam/all'),
          axios.get('/class/getall'),
        ]);
        if (!mounted) return;
        const examList = Array.isArray(examRes.data) ? examRes.data : [];
        const classList = Array.isArray(classRes.data) ? classRes.data : [];
        setExams(examList);
        setAllClasses(classList);

        const codes = [...new Set(examList.map((e) => e.examCode))].filter(Boolean);
        if (codes.length > 0) {
          setSelectedExamCode((prev) => prev || codes[codes.length - 1]);
        }
      } catch {
        if (mounted) toast.error('Failed to fetch exam schedules');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  // Load class exams and enrolled students when Mark Entry class changes
  useEffect(() => {
    setIsMarksEditable(false);
    setMarkStudentSearch('');
    setMarkPage(1);
    if (!markClassId) {
      setMarkClassExams([]);
      setSelectedMarkExamId('');
      setMarkStudents([]);
      setMarksMap({});
      return;
    }

    let mounted = true;
    const fetchClassMarksContext = async () => {
      setLoadingMarksTab(true);
      try {
        const [exRes, stRes] = await Promise.all([
          axios.get(`/exam/${markClassId}`),
          axios.get(`/student/class/${markClassId}`),
        ]);
        if (!mounted) return;
        const examsForClass = Array.isArray(exRes.data) ? exRes.data : [];
        setMarkClassExams(examsForClass);
        setMarkStudents(Array.isArray(stRes.data) ? stRes.data : []);
        setSelectedMarkExamId((prev) => {
          if (pendingExamFromQuery && examsForClass.some((ex) => ex._id === pendingExamFromQuery)) {
            return pendingExamFromQuery;
          }
          return examsForClass.some((ex) => ex._id === prev) ? prev : '';
        });
        setPendingExamFromQuery('');
        setMarksMap({});
      } catch {
        if (mounted) toast.error('Failed to load exams/students for selected class');
      } finally {
        if (mounted) setLoadingMarksTab(false);
      }
    };
    fetchClassMarksContext();
    return () => {
      mounted = false;
    };
  }, [markClassId, pendingExamFromQuery]);

  // Load existing marks when an exam is chosen in Mark Entry
  useEffect(() => {
    setIsMarksEditable(false);
    setMarkStudentSearch('');
    setMarkPage(1);
    if (!selectedMarkExamId) {
      setMarksMap({});
      return;
    }
    let mounted = true;
    const fetchExistingMarks = async () => {
      setLoadingMarksTab(true);
      try {
        const res = await axios.get(`/marks/exam/${selectedMarkExamId}`);
        if (!mounted) return;
        const map = {};
        (Array.isArray(res.data) ? res.data : []).forEach((m) => {
          if (m.student) {
            map[m.student] = m.score;
          }
        });
        setMarksMap(map);
      } catch {
        if (mounted) setMarksMap({});
      } finally {
        if (mounted) setLoadingMarksTab(false);
      }
    };
    fetchExistingMarks();
    return () => {
      mounted = false;
    };
  }, [selectedMarkExamId]);

  const examCodes = useMemo(
    () => [...new Set(exams.map((e) => e.examCode))].filter(Boolean),
    [exams]
  );

  const filteredExams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return exams.filter((ex) => {
      const classLabel = `${ex.sClass?.grade || ''}-${ex.sClass?.section || ''}`.toLowerCase();
      const matchesCycle = cycleFilter === 'All' || ex.examCode === cycleFilter;
      const matchesStatus =
        statusFilter === 'All' || getExamStatus(ex.date) === statusFilter;
      const matchesQuery =
        !q ||
        ex.name?.toLowerCase().includes(q) ||
        ex.examCode?.toLowerCase().includes(q) ||
        ex.subject?.toLowerCase().includes(q) ||
        classLabel.includes(q);
      return matchesCycle && matchesStatus && matchesQuery;
    });
  }, [exams, searchTerm, cycleFilter, statusFilter]);

  const filteredMarkStudents = useMemo(() => {
    const q = markStudentSearch.trim().toLowerCase();
    if (!q) return markStudents;
    return markStudents.filter(
      (st) =>
        st.name?.toLowerCase().includes(q) ||
        String(st.rollNum || '').toLowerCase().includes(q)
    );
  }, [markStudents, markStudentSearch]);

  const filteredDetailStudents = useMemo(() => {
    const q = detailStudentSearch.trim().toLowerCase();
    if (!q) return detailMarksStudents;
    return detailMarksStudents.filter(
      (st) =>
        st.name?.toLowerCase().includes(q) ||
        String(st.rollNum || '').toLowerCase().includes(q)
    );
  }, [detailMarksStudents, detailStudentSearch]);

  const detailMarksSummary = useMemo(() => {
    const scores = detailMarksStudents
      .map((st) => detailMarksMap[st._id])
      .filter((v) => v !== undefined && v !== '' && !Number.isNaN(Number(v)))
      .map(Number);
    const maxM = Number(detailMarksExam?.maxMarks) || 100;
    const avg =
      scores.length > 0
        ? Math.round((scores.reduce((sum, s) => sum + s, 0) / scores.length) * 10) / 10
        : null;
    const highest = scores.length > 0 ? Math.max(...scores) : null;
    const passed = scores.filter((s) => (maxM > 0 ? (s / maxM) * 100 >= 40 : false)).length;
    return {
      total: detailMarksStudents.length,
      graded: scores.length,
      avg,
      highest,
      passed,
    };
  }, [detailMarksStudents, detailMarksMap, detailMarksExam]);

  const visibleListExams =
    activeTab === 'dashboard' ? filteredExams.slice(0, 10) : filteredExams;

  const selectedMarkExam = useMemo(
    () => markClassExams.find((ex) => ex._id === selectedMarkExamId) || null,
    [markClassExams, selectedMarkExamId]
  );

  const isSelectedExamFuture = useMemo(() => {
    if (!selectedMarkExam?.date) return false;
    return toYmd(selectedMarkExam.date) > getTodayYmd();
  }, [selectedMarkExam]);

  const stats = useMemo(() => {
    const todayYmd = getTodayYmd();
    return {
      total: exams.length,
      upcoming: exams.filter((e) => toYmd(e.date) >= todayYmd).length,
      cycles: examCodes.length,
    };
  }, [exams, examCodes]);

  const handlePrintAdmitCards = async () => {
    if (!selectedExamCode) {
      toast.error('Please select an exam cycle first.');
      return;
    }

    setSubmitting(true);
    try {
      const cycleExams = exams.filter((e) => e.examCode === selectedExamCode);
      const classIds = [...new Set(cycleExams.map((e) => e.sClass?._id))].filter(Boolean);

      if (classIds.length === 0) {
        toast.error('No valid classes found for this exam cycle.');
        return;
      }

      const [schoolConfig, ...studentResponses] = await Promise.all([
        getCachedSchoolConfig(),
        ...classIds.map((id) => axios.get(`/student/class/${id}`)),
      ]);
      const allStudents = studentResponses.flatMap((res) => res.data);

      if (allStudents.length === 0) {
        toast.error('No students found in the selected classes.');
        return;
      }

      const parseSyllabus = (str) => {
        if (!str) return [];
        return str
          .split(/[;\n]/)
          .filter((s) => s.trim())
          .map((section) => {
            if (section.includes('-')) {
              const [topic, sub] = section.split('-');
              const subtopics = sub
                .split(/[,~]/)
                .filter((s) => s.trim())
                .map((s) => s.trim());
              return { topic: topic.trim(), subtopics };
            }
            return { topic: section.trim(), subtopics: [] };
          });
      };

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        toast.error('Please allow pop-ups to print admit cards.');
        return;
      }

      let htmlContent = `
        <html>
          <head>
            <title>Merged Admit Cards - ${selectedExamCode}</title>
            <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">
            <style>
              @page { size: A4; margin: 0; }
              body { margin: 0; padding: 0; font-family: sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
              .page {
                width: 210mm;
                height: 297mm;
                padding: 18mm;
                box-sizing: border-box;
                background: white;
                page-break-after: always;
                position: relative;
                display: flex;
                flex-direction: column;
              }
              .back-side { background-color: #FFFFFF; overflow: hidden; }
            </style>
          </head>
          <body>
      `;

      const watermarkHtml = getWatermarkHtml(schoolConfig);

      allStudents.forEach((student) => {
        const studentExams = cycleExams.filter(
          (e) => e.sClass?._id === (student.sClass?._id || student.sClass)
        );
        if (studentExams.length === 0) return;

        const frontHeaderHtml = getDocumentHeaderHtml(schoolConfig, {
          docType: 'ADMIT CARD',
          docNumber: `ROLL #${student.rollNum}`,
          docDate: new Date().toLocaleDateString(),
          statusLabel: selectedExamCode,
        });

        const backHeaderHtml = getDocumentHeaderHtml(schoolConfig, {
          docType: 'EXAMINATION SYLLABUS',
          docNumber: selectedExamCode,
          statusLabel: 'BACK SIDE REFERENCE',
        });

        htmlContent += `
          <div class="page">
            ${frontHeaderHtml}
            <div class="flex gap-8 mb-8 items-start mt-4">
              <div class="w-32 h-40 bg-gray-100 rounded-md border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden shrink-0">
                ${
                  student.profileImage
                    ? `<img src="${student.profileImage}" alt="Profile" class="w-full h-full object-cover" />`
                    : `<span class="text-gray-400 font-black text-[10px] uppercase text-center p-4">Student Photo</span>`
                }
              </div>
              <div class="flex-1 grid grid-cols-2 gap-y-5 gap-x-8 bg-gray-50 p-4 rounded-md border border-gray-200">
                <div>
                  <label class="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Student Name</label>
                  <p class="text-base font-black text-gray-900 truncate">${student.name.toUpperCase()}</p>
                </div>
                <div>
                  <label class="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Roll Number</label>
                  <p class="text-base font-black font-mono" style="color:#0A4A8F;">#${student.rollNum}</p>
                </div>
                <div>
                  <label class="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Class & Section</label>
                  <p class="text-base font-black text-gray-900">${student.sClass?.grade || 'N/A'}-${student.sClass?.section || 'N/A'}</p>
                </div>
                <div>
                  <label class="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Examination</label>
                  <p class="text-base font-black uppercase" style="color:#1A6EC4;">${selectedExamCode}</p>
                </div>
              </div>
            </div>

            <div class="flex-1">
              <table class="w-full border-collapse border border-gray-200">
                <thead>
                  <tr class="text-left text-white" style="background:#0A4A8F;">
                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest">Date</th>
                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest">Subject</th>
                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-center">Time</th>
                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-right">Invigilator</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-200">
                  ${studentExams
                    .map(
                      (ex) => `
                    <tr>
                      <td class="py-3.5 px-4 font-bold text-xs">${formatDisplayDate(ex.date)}</td>
                      <td class="py-3.5 px-4 font-black uppercase text-xs" style="color:#0A4A8F;">${ex.subject}</td>
                      <td class="py-3.5 px-4 font-bold text-gray-600 text-center text-xs">${ex.time || '09:00 AM'}</td>
                      <td class="py-3.5 px-4 border-b border-gray-200"></td>
                    </tr>
                  `
                    )
                    .join('')}
                  </tbody>
              </table>
              <Pagination
                totalItems={visibleListExams.length}
                currentPage={paginateItems(visibleListExams, examPage, examPageSize).currentPage}
                pageSize={examPageSize}
                onPageChange={setExamPage}
                onPageSizeChange={setExamPageSize}
                itemLabel="exams"
              />
            </div>

            <div class="mt-8 p-5 bg-gray-50 rounded-md border border-gray-200">
              <h5 class="text-[9px] font-black uppercase tracking-widest mb-2" style="color:#0A4A8F;">Important Instructions</h5>
              <ul class="text-[9px] text-gray-600 font-bold space-y-1 list-disc pl-4 leading-relaxed">
                <li>Candidates must carry this original admit card and school ID for every session.</li>
                <li>Electronic gadgets, smartwatches, and programmable calculators are prohibited.</li>
                <li>Misconduct or use of unfair means will lead to immediate disqualification.</li>
              </ul>
            </div>

            <div class="mt-auto pt-10 flex justify-between items-end px-6 pb-4">
              <div class="text-center">
                <div class="w-40 border-b-2 border-gray-900 mb-2"></div>
                <p class="text-[9px] font-black text-gray-500 uppercase tracking-widest">Student Signature</p>
              </div>
              <div class="text-center">
                <div class="w-44 border-b-2 border-gray-900 mb-2"></div>
                <p class="text-[9px] font-black text-gray-500 uppercase tracking-widest">Controller of Exams / Principal</p>
              </div>
            </div>
          </div>

          <div class="page back-side">
            ${watermarkHtml}
            <div style="position:relative;z-index:10;">
              ${backHeaderHtml}
            </div>
            <div class="space-y-4 mt-4" style="position:relative;z-index:10;flex:1;">
              ${studentExams
                .map((ex) => {
                  const parsed = parseSyllabus(ex.syllabus);
                  return `
                    <div class="p-5 rounded-md border border-gray-200 shadow-sm" style="background:rgba(255,255,255,0.88);">
                      <h3 class="text-base font-black uppercase mb-3 border-b pb-2" style="color:#0A4A8F;">${ex.subject}</h3>
                      <div class="space-y-3">
                        ${
                          parsed.length > 0
                            ? parsed
                                .map(
                                  (item) => `
                            <div class="space-y-1">
                              <div class="text-xs font-black text-gray-800 uppercase tracking-tight flex items-center gap-2">
                                <span class="w-1.5 h-1.5 rounded-full" style="background:#26BFA3;"></span>
                                ${item.topic}
                              </div>
                              ${
                                item.subtopics.length > 0
                                  ? `
                                <div class="ml-4 flex flex-wrap gap-x-4 gap-y-1">
                                  ${item.subtopics
                                    .map(
                                      (sub) => `
                                    <div class="flex items-center gap-1.5 text-[11px] font-bold text-gray-500">
                                      <span style="color:#1A6EC4;">•</span>
                                      ${sub}
                                    </div>
                                  `
                                    )
                                    .join('')}
                                </div>
                              `
                                  : ''
                              }
                            </div>
                          `
                                )
                                .join('')
                            : '<p class="text-gray-400 italic text-xs">Refer to class curriculum & chapters.</p>'
                        }
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
            <div class="mt-auto pt-6 border-t border-gray-200 flex justify-between text-[9px] font-bold text-gray-400 uppercase tracking-widest" style="position:relative;z-index:10;">
              <span>${schoolConfig?.name || 'Academic Institution'} — Admit Card Reverse</span>
              <span>For Academic Reference Only</span>
            </div>
          </div>
        `;
      });

      htmlContent += `
          <script>
            window.onload = () => {
              var imgs = Array.prototype.slice.call(document.images || []);
              Promise.all(imgs.map(function (img) {
                if (img.complete) return Promise.resolve();
                return new Promise(function (resolve) { img.onload = resolve; img.onerror = resolve; });
              })).then(function () {
                setTimeout(() => {
                  window.print();
                  window.close();
                }, 350);
              });
            }
          </script>
        </body>
        </html>
      `;

      printWindow.document.write(htmlContent);
      printWindow.document.close();
    } catch (error) {
      console.error('Print error', error);
      toast.error('Failed to generate admit cards.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    setMarkPage(1);
  }, [markStudentSearch]);

  useEffect(() => {
    setDetailPage(1);
  }, [detailStudentSearch, detailMarksExam]);

  const openExamMarksDetail = async (exam) => {
    if (!exam?._id) return;
    setDetailMarksExam(exam);
    setDetailStudentSearch('');
    setDetailMarksStudents([]);
    setDetailMarksMap({});

    const classId = exam.sClass?._id || exam.sClass;
    if (!classId) return;

    setLoadingDetailMarks(true);
    try {
      const [stRes, marksRes] = await Promise.all([
        axios.get(`/student/class/${classId}`),
        axios.get(`/marks/exam/${exam._id}`),
      ]);
      setDetailMarksStudents(Array.isArray(stRes.data) ? stRes.data : []);
      const map = {};
      (Array.isArray(marksRes.data) ? marksRes.data : []).forEach((m) => {
        if (m.student) {
          map[m.student] = m.score;
        }
      });
      setDetailMarksMap(map);
    } catch {
      toast.error('Failed to load detailed exam marks');
    } finally {
      setLoadingDetailMarks(false);
    }
  };

  const handleEditExam = (exam) => {
    setEditingExam(exam);
    setEditFormData({
      subject: exam.subject || '',
      date: toYmd(exam.date),
      time: exam.time || '09:00 AM - 12:00 PM',
      shift: exam.shift || 'Morning',
      maxMarks: exam.maxMarks ?? 100,
      syllabus: exam.syllabus || '',
    });
  };

  const handleUpdateExam = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await axios.put(`/exam/update/${editingExam._id}`, editFormData);
      toast.success('Exam details updated');
      setEditingExam(null);
      setRefreshTick((t) => t + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Update failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExam = async (id) => {
    if (!window.confirm('Are you sure you want to delete this exam paper?')) return;
    setSubmitting(true);
    try {
      await axios.delete(`/exam/delete/${id}`);
      toast.success('Exam deleted successfully');
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Deletion failed');
    } finally {
      setSubmitting(false);
    }
  };

  const getTableData = () => {
    if (!selectedExamCode) return { dates: [], rows: [] };

    const cycleExams = exams.filter((e) => e.examCode === selectedExamCode);
    const uniqueDates = [...new Set(cycleExams.map((e) => toYmd(e.date)))].filter(Boolean).sort();
    const classMap = {};

    cycleExams.forEach((e) => {
      const classId = e.sClass?._id;
      if (!classId) return;
      if (!classMap[classId]) {
        classMap[classId] = {
          name: `${e.sClass.grade}-${e.sClass.section}`,
          dates: {},
        };
      }
      classMap[classId].dates[toYmd(e.date)] = e.subject;
    });

    return {
      dates: uniqueDates,
      rows: Object.values(classMap),
    };
  };

  const fetchSyllabusForClass = async (classId) => {
    if (!classId || classSyllabi[classId]) return;
    try {
      const res = await axios.get(`/syllabus/class/${classId}`);
      setClassSyllabi((prev) => ({
        ...prev,
        [classId]: Array.isArray(res.data) ? res.data : [],
      }));
    } catch (error) {
      console.error('Syllabus fetch error', error);
    }
  };

  const requestPermission = async () => {
    if (!('Notification' in window)) {
      toast.error('Browser does not support notifications');
      return;
    }
    const permission = await Notification.requestPermission();
    setPermissionGranted(permission === 'granted');
    if (permission === 'granted') toast.success('Permission granted!');
  };

  const handleMatrixResize = (newRows, newCols) => {
    const safeRows = Math.max(1, Math.min(15, Number(newRows) || 1));
    const safeCols = Math.max(1, Math.min(6, Number(newCols) || 1));

    const updatedDates = [...dates];
    while (updatedDates.length < safeRows) updatedDates.push('');
    updatedDates.length = safeRows;
    setDates(updatedDates);

    const newMatrix = Array.from({ length: safeRows }, (_, r) =>
      Array.from({ length: safeCols }, (_, c) => matrix[r]?.[c] || createEmptySlot())
    );
    setMatrix(newMatrix);
    setRows(safeRows);
    setCols(safeCols);
  };

  const updateMatrixSlot = (r, c, field, value, classId = null) => {
    const updated = matrix.map((row) => row.map((cell) => ({ ...cell })));

    if (classId) {
      const currentConfigs = { ...(updated[r][c].individualConfigs || {}) };
      const classConfig = currentConfigs[classId] || {
        subject: '',
        syllabus: '',
        selectedSyllabusItems: [],
      };
      const nextConfig = { ...classConfig, [field]: value };
      if (field === 'subject' && value) {
        fetchSyllabusForClass(classId);
        nextConfig.syllabus = '';
        nextConfig.selectedSyllabusItems = [];
      }
      currentConfigs[classId] = nextConfig;
      updated[r][c].individualConfigs = currentConfigs;
    } else {
      updated[r][c] = { ...updated[r][c], [field]: value };

      if (field === 'classIds' && Array.isArray(value) && value.length > 0) {
        value.forEach((id) => fetchSyllabusForClass(id));
        updated[r][c].subject = '';
        updated[r][c].syllabus = '';
        updated[r][c].selectedSyllabusItems = [];

        const currentConfigs = { ...(updated[r][c].individualConfigs || {}) };
        value.forEach((id) => {
          if (!currentConfigs[id]) {
            currentConfigs[id] = { subject: '', syllabus: '', selectedSyllabusItems: [] };
          }
        });
        updated[r][c].individualConfigs = currentConfigs;
      }
    }

    setMatrix(updated);
  };

  const toggleSlotClass = (r, c, clsId) => {
    const currentIds = matrix[r][c].classIds || [];
    const nextIds = currentIds.includes(clsId)
      ? currentIds.filter((id) => id !== clsId)
      : [...currentIds, clsId];
    updateMatrixSlot(r, c, 'classIds', nextIds);
  };

  const getAvailableSubjectsForClasses = (classIds) => {
    if (!classIds || classIds.length === 0) return [];
    const subjectSet = new Set();
    classIds.forEach((id) => {
      const cls = allClasses.find((c) => c._id === id);
      (cls?.subjects || []).forEach((s) => {
        if (s.subName) subjectSet.add(s.subName);
      });
    });
    return [...subjectSet];
  };

  const toggleSyllabusItem = (r, c, item, children = [], parent = null, classId = null) => {
    const updated = matrix.map((row) => row.map((cell) => ({ ...cell })));
    const slot = updated[r][c];
    const currentConfigs = { ...(slot.individualConfigs || {}) };

    let items = classId
      ? currentConfigs[classId]?.selectedSyllabusItems || []
      : slot.selectedSyllabusItems || [];

    const isSelected = items.includes(item);
    if (isSelected) {
      const toRemove = [item, ...children];
      items = items.filter((i) => !toRemove.includes(i));
    } else {
      const toAdd = [item, ...children];
      if (parent && !items.includes(parent)) {
        toAdd.push(parent);
      }
      items = [...new Set([...items, ...toAdd])];
    }

    const targetClassId = classId || slot.classIds[0];
    const targetSubject = classId ? currentConfigs[classId]?.subject : slot.subject;
    const sData = (classSyllabi[targetClassId] || []).find((s) => s.subject === targetSubject);

    let syllabusString = items.join(', ');
    let finalInternal = items;

    if (sData) {
      const sortedDisplay = [];
      const sortedInternal = [];

      sData.chapters?.forEach((ch) => {
        const chText = `Chapter ${ch.chapterNo}: ${ch.title}`;
        const chTopicItems =
          ch.topics?.map((t) => ({
            internal: `C${ch.chapterNo}-T: ${t.title}`,
            display: `  • ${t.title}`,
          })) || [];

        const isChInSelection = items.includes(chText);
        const selectedTopicInternals = chTopicItems.filter((t) => items.includes(t.internal));

        if (isChInSelection || selectedTopicInternals.length > 0) {
          sortedDisplay.push(chText);
          sortedInternal.push(chText);
          chTopicItems.forEach((t) => {
            if (items.includes(t.internal)) {
              sortedDisplay.push(t.display);
              sortedInternal.push(t.internal);
            }
          });
        }
      });
      syllabusString = sortedDisplay.join(', ');
      finalInternal = sortedInternal;
    }

    if (classId) {
      currentConfigs[classId] = {
        ...(currentConfigs[classId] || {}),
        selectedSyllabusItems: finalInternal,
        syllabus: syllabusString,
      };
      slot.individualConfigs = currentConfigs;
    } else {
      slot.selectedSyllabusItems = finalInternal;
      slot.syllabus = syllabusString;
    }

    setMatrix(updated);
  };

  const updateDate = (r, val) => {
    const updated = [...dates];
    updated[r] = val;
    setDates(updated);
  };

  const checkForConflicts = (examsToCreate) => {
    for (let i = 0; i < examsToCreate.length; i += 1) {
      const e1 = examsToCreate[i];
      for (let j = i + 1; j < examsToCreate.length; j += 1) {
        const e2 = examsToCreate[j];
        if (e1.sClass === e2.sClass && e1.date === e2.date && e1.shift === e2.shift) {
          const cls = allClasses.find((c) => c._id === e1.sClass);
          return `Conflict: Class ${cls?.grade}-${cls?.section} has multiple exams scheduled for ${e1.date} in the ${e1.shift} shift.`;
        }
      }
      const existingConflict = exams.find(
        (ex) =>
          ex.sClass?._id === e1.sClass && toYmd(ex.date) === e1.date && ex.shift === e1.shift
      );
      if (existingConflict) {
        const cls = allClasses.find((c) => c._id === e1.sClass);
        return `Conflict: Class ${cls?.grade}-${cls?.section} already has an exam (${existingConflict.subject}) on ${e1.date} during ${e1.shift} shift.`;
      }
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const examsToCreate = [];
    const todayYmd = getTodayYmd();

    if (examType === 'Academics') {
      if (!examCode.trim()) {
        toast.error('Please provide an Exam Code for this session.');
        return;
      }
      for (let r = 0; r < matrix.length; r += 1) {
        const date = dates[r];
        if (!date) continue;
        if (date < todayYmd) {
          toast.error(`Error on Day ${r + 1}: Exam date cannot be in the past.`);
          return;
        }
        for (let c = 0; c < matrix[r].length; c += 1) {
          const slot = matrix[r][c];
          for (const clsId of slot.classIds || []) {
            const finalSubject = slot.isIndividual
              ? slot.individualConfigs[clsId]?.subject
              : slot.subject;
            const finalSyllabus = slot.isIndividual
              ? slot.individualConfigs[clsId]?.syllabus
              : slot.syllabus;

            if (!finalSubject?.trim()) {
              const cls = allClasses.find((cl) => cl._id === clsId);
              toast.error(
                `Please select a subject for ${cls?.grade || ''}-${cls?.section || ''} at Day ${
                  r + 1
                }, Slot ${c + 1}`
              );
              return;
            }
            examsToCreate.push({
              name: subType,
              examCode: examCode.trim(),
              sClass: clsId,
              subject: finalSubject.trim(),
              date,
              time: slot.time,
              shift: slot.shift,
              maxMarks: Number(slot.maxMarks) || 100,
              syllabus: finalSyllabus || `${subType} examination`,
              type: 'Main Exam',
            });
          }
        }
      }
    } else {
      if (!compData.date || !compData.topic.trim() || selectedClasses.length === 0) {
        toast.error('Please fill all required fields for competitive exam');
        return;
      }
      const cCode = `COMP_${compData.topic
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '_')}_${new Date().getFullYear()}`;
      selectedClasses.forEach((clsId) => {
        examsToCreate.push({
          name: `Competitive: ${compData.topic.trim()}`,
          examCode: cCode,
          sClass: clsId,
          subject: compData.topic.trim(),
          date: compData.date,
          time: '10:00 AM - 01:00 PM',
          shift: 'Special',
          maxMarks: Number(compData.maxMarks) || 100,
          syllabus: compData.syllabus || compData.description || compData.topic.trim(),
          type: 'Class Test',
        });
      });
    }

    if (examsToCreate.length === 0) {
      toast.error('No valid exam data to submit. Make sure dates and classes are selected.');
      return;
    }

    const conflictMsg = checkForConflicts(examsToCreate);
    if (conflictMsg) {
      toast.error(conflictMsg);
      return;
    }

    setSubmitting(true);
    try {
      await axios.post('/exam/bulk-create', {
        exams: examsToCreate,
        sendNotification: sendNotification && permissionGranted,
      });
      toast.success(`Successfully generated ${examsToCreate.length} exams!`);
      setShowCreateModal(false);
      setSyllabusPicker(null);
      setClassPicker(null);
      setRefreshTick((t) => t + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Generation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveMarks = async () => {
    if (!selectedMarkExam) {
      toast.error('Select an exam first');
      return;
    }
    if (isSelectedExamFuture) {
      toast.error('Marks can only be entered on or after the examination date.');
      return;
    }

    const marksData = [];
    for (const student of markStudents) {
      const rawVal = marksMap[student._id];
      if (rawVal === undefined || rawVal === '') continue;
      const numericScore = Number(rawVal);
      if (
        Number.isNaN(numericScore) ||
        numericScore < 0 ||
        numericScore > selectedMarkExam.maxMarks
      ) {
        toast.error(
          `Score for ${student.name} must be between 0 and ${selectedMarkExam.maxMarks}`
        );
        return;
      }
      marksData.push({
        student: student._id,
        subject: selectedMarkExam.subject,
        score: numericScore,
      });
    }

    if (marksData.length === 0) {
      toast.error('Enter marks for at least one student before saving');
      return;
    }

    setSavingMarks(true);
    try {
      await axios.post('/marks/add', {
        examId: selectedMarkExam._id,
        marksData,
      });
      toast.success(`Saved marks for ${marksData.length} students`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save marks');
    } finally {
      setSavingMarks(false);
    }
  };

  if (loading) return <Loader fullScreen text="Accessing Exam Schedules..." />;

  const activeSyllabusInfo = syllabusPicker
    ? (() => {
        const slot = matrix[syllabusPicker.r]?.[syllabusPicker.c];
        const cId = syllabusPicker.classId || slot?.classIds?.[0];
        const subj = syllabusPicker.classId
          ? slot?.individualConfigs?.[syllabusPicker.classId]?.subject
          : slot?.subject;
        const syllabusDoc = (classSyllabi[cId] || []).find((s) => s.subject === subj);
        const selected = syllabusPicker.classId
          ? slot?.individualConfigs?.[syllabusPicker.classId]?.selectedSyllabusItems || []
          : slot?.selectedSyllabusItems || [];
        return { cId, subj, syllabusDoc, selected };
      })()
    : null;

  return (
    <div className="space-y-4">
      {submitting && <Loader fullScreen text="Processing Examination Records..." />}

      {/* Header & KPI Cards */}
      {activeTab === 'mock-tests' ? (
        <MockTestManager portalTitle="Exam Cell — Mock Tests, Quizzes & Certificates" />
      ) : (
      <>
      {/* CampusGrid Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <FileText size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Exam Cell
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              {activeTab === 'marks'
                ? 'Centralized Examination Mark Entry & Verification'
                : activeTab === 'exams'
                ? 'Schedule Timetables, Matrices & Admit Card Printing'
                : 'Manage Academic & Competitive Assessments'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            title="Refresh exam schedules"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {(activeTab === 'dashboard' || activeTab === 'exams') && (
            <button
              type="button"
              onClick={() => {
                setShowCreateModal(true);
                handleMatrixResize(1, 1);
              }}
              className="px-3.5 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <PlusCircle size={15} /> Generate Exams
            </button>
          )}
        </div>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      {activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title="Total Papers"
            value={stats.total}
            subtitle="Scheduled Assessments"
            icon={FileText}
          />
          <KpiGradientCard
            variant="coral"
            title="Upcoming Tests"
            value={stats.upcoming}
            subtitle="Pending Execution"
            icon={Calendar}
          />
          <KpiGradientCard
            variant="royal"
            title="EXAMINATION CELL"
            description="Centralized exam scheduling, mark verification, and admit card generation"
            icon={ShieldCheck}
          />
          <KpiGradientCard
            variant="amber"
            title={`Exam Cycles : ${stats.cycles}`}
            chartPoints={[8.2, 8.8, 8.5, 9.1]}
          />
        </div>
      )}

      {/* Dashboard & Manage Exams Tabs */}
      {(activeTab === 'dashboard' || activeTab === 'exams') && (
        <DashboardPanel
          title={
            activeTab === 'dashboard'
              ? `Upcoming Exam Schedule (${filteredExams.length})`
              : `Exam Schedule Management (${filteredExams.length})`
          }
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              {scheduleView === 'list' && (
                <>
                  <div className="relative w-44 sm:w-52">
                    <Search
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={14}
                    />
                    <input
                      type="text"
                      placeholder="Search exams or classes..."
                      className="w-full pl-8 pr-3 py-1.5 bg-white rounded border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12px] text-slate-700"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Filter by exam cycle"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 focus:border-[#1A6EC4] outline-none cursor-pointer"
                    value={cycleFilter}
                    onChange={(e) => setCycleFilter(e.target.value)}
                  >
                    <option value="All">All Cycles</option>
                    {examCodes.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <div
                    className="inline-flex bg-white border border-slate-200 p-0.5 rounded items-center"
                    role="group"
                    aria-label="Filter by exam status"
                  >
                    {['All', 'Upcoming', 'Active', 'Completed'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer ${
                          statusFilter === st
                            ? 'bg-[#1A6EC4] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="inline-flex bg-white border border-slate-200 p-0.5 rounded items-center">
                <button
                  type="button"
                  onClick={() => setScheduleView('list')}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition cursor-pointer ${
                    scheduleView === 'list'
                      ? 'bg-[#0A4A8F] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Master List
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleView('table')}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition cursor-pointer ${
                    scheduleView === 'table'
                      ? 'bg-[#0A4A8F] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Schedule Matrix
                </button>
              </div>
            </div>
          }
        >
          {scheduleView === 'table' ? (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-50 p-3.5 rounded-md border border-slate-200/80">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#0A4A8F] text-white rounded">
                    <Layers size={16} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-[13px]">Exam Cycle Matrix</h3>
                    <p className="text-[11px] text-slate-500">
                      Preview date sheet across classes and print double-sided admit cards
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                  <select
                    aria-label="Select exam cycle for matrix"
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-md font-semibold text-[12.5px] text-[#0A4A8F] outline-none focus:border-[#1A6EC4] min-w-[210px] cursor-pointer"
                    value={selectedExamCode}
                    onChange={(e) => setSelectedExamCode(e.target.value)}
                  >
                    <option value="">Choose Exam Cycle</option>
                    {examCodes.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handlePrintAdmitCards}
                    disabled={!selectedExamCode}
                    className="px-4 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] transition flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Printer size={15} /> Print Admit Cards
                  </button>
                </div>
              </div>

              {(() => {
                const { dates: tableDates, rows: tableRows } = getTableData();
                if (tableDates.length === 0) {
                  return (
                    <div className="py-12 text-center font-medium text-[13px] text-slate-400 bg-slate-50/70 rounded-md border border-dashed border-slate-200">
                      Select or generate an exam cycle to view the schedule matrix.
                    </div>
                  );
                }

                return (
                  <div className="overflow-x-auto custom-scrollbar border border-slate-200/80 rounded-md">
                    <table className="w-full text-left border-collapse min-w-[720px]">
                      <thead>
                        <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                          <th className="py-3 px-4 border-r border-white/15 sticky left-0 bg-[#0A4A8F] z-10">
                            Class \ Date
                          </th>
                          {tableDates.map((d) => (
                            <th
                              key={d}
                              className="py-2.5 px-4 text-center border-r border-white/15 last:border-r-0"
                            >
                              <div className="text-[10px] text-white/75">
                                {(() => {
                                  const [y, m, day] = d.split('-').map(Number);
                                  return new Date(y, m - 1, day).toLocaleDateString('en-US', {
                                    weekday: 'short',
                                  });
                                })()}
                              </div>
                              <div className="text-[11.5px] font-bold">
                                {formatDisplayDate(d)}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                        {tableRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-bold text-slate-800 border-r border-slate-200/80 sticky left-0 bg-white z-10 whitespace-nowrap">
                              <span className="px-2.5 py-0.5 bg-[#EBF3FC] text-[#0A4A8F] rounded text-[11px] font-bold">
                                {row.name}
                              </span>
                            </td>
                            {tableDates.map((d) => (
                              <td
                                key={d}
                                className="py-3 px-4 border-r border-slate-200/80 last:border-r-0 text-center"
                              >
                                {row.dates[d] ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="font-semibold text-slate-800">
                                      {row.dates[d]}
                                    </span>
                                    <span className="text-[9.5px] font-semibold text-[#147a67] bg-[#26BFA3]/15 px-1.5 py-0.5 rounded mt-0.5">
                                      Scheduled
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          ) : visibleListExams.length > 0 ? (
            <div className="overflow-x-auto custom-scrollbar -mx-4 md:-mx-5 -my-4 md:-my-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Exam Name / Code</th>
                    <th className="py-3 px-4">Class</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Schedule</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Max Marks</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                  {paginateItems(visibleListExams, examPage, examPageSize).items.map((exam) => {
                    const statusLabel = getExamStatus(exam.date);
                    return (
                    <tr
                      key={exam._id}
                      onClick={() => openExamMarksDetail(exam)}
                      title="Click row to view detailed marks"
                      className="hover:bg-[#F0F7FF]/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{exam.name}</div>
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F]">
                          {exam.examCode || 'NO_CODE'}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] font-bold">
                          {exam.sClass?.grade}-{exam.sClass?.section}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">{exam.subject}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 tabular-nums">
                          {formatDisplayDate(exam.date)}
                        </div>
                        <div className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5">
                          <Clock size={11} /> {exam.shift} ({exam.time})
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold ${
                            EXAM_STATUS_BADGES[statusLabel] || EXAM_STATUS_BADGES.Upcoming
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-700 tabular-nums">
                        {exam.maxMarks ?? 100}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openExamMarksDetail(exam)}
                            title="View detailed marks"
                            className="p-1.5 rounded bg-slate-100 text-slate-600 hover:bg-[#1A6EC4] hover:text-white transition cursor-pointer"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditExam(exam)}
                            title="Edit assessment"
                            className="p-1.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExam(exam._id)}
                            title="Delete assessment"
                            className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                  </tbody>
              </table>
              <Pagination
                totalItems={visibleListExams.length}
                currentPage={paginateItems(visibleListExams, examPage, examPageSize).currentPage}
                pageSize={examPageSize}
                onPageChange={setExamPage}
                onPageSizeChange={setExamPageSize}
                itemLabel="exams"
              />
            </div>
          ) : (
            <div className="py-14 text-center space-y-2">
              <FileText size={34} className="mx-auto text-slate-300" />
              <p className="text-[13.5px] font-semibold text-slate-600">
                No exams found matching your criteria
              </p>
              <p className="text-[12px] text-slate-400">
                Adjust filters or click &quot;Generate Exams&quot; to schedule new assessments.
              </p>
            </div>
          )}
        </DashboardPanel>
      )}

      {/* Mark Entry Tab */}
      {activeTab === 'marks' && (
        <DashboardPanel
          title="Exam Cell Mark Entry"
          rightSlot={
            selectedMarkExam && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMarksEditable((prev) => !prev)}
                  disabled={isSelectedExamFuture || markStudents.length === 0}
                  className={`px-3.5 py-1.5 rounded text-[12px] font-semibold transition inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer border ${
                    isMarksEditable
                      ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isMarksEditable ? (
                    <>
                      <Lock size={14} /> Lock (Read-Only)
                    </>
                  ) : (
                    <>
                      <Unlock size={14} /> Enable Editing
                    </>
                  )}
                </button>
                {isMarksEditable && (
                  <button
                    type="button"
                    onClick={handleSaveMarks}
                    disabled={savingMarks || isSelectedExamFuture || markStudents.length === 0}
                    className="px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-[12px] font-semibold transition inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Save size={14} /> {savingMarks ? 'Saving...' : 'Save Marks'}
                  </button>
                )}
              </div>
            )
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 bg-slate-50 p-3.5 rounded-md border border-slate-200/80">
              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  1. Select Class *
                </label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                  value={markClassId}
                  onChange={(e) => setMarkClassId(e.target.value)}
                >
                  <option value="">-- Choose Class --</option>
                  {allClasses.map((cls) => (
                    <option key={cls._id} value={cls._id}>
                      Grade {cls.grade} - {cls.section}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  2. Select Scheduled Exam *
                </label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer disabled:bg-slate-100"
                  disabled={!markClassId}
                  value={selectedMarkExamId}
                  onChange={(e) => setSelectedMarkExamId(e.target.value)}
                >
                  <option value="">
                    {markClassId ? '-- Choose Examination --' : '-- Select Class First --'}
                  </option>
                  {markClassExams.map((ex) => (
                    <option key={ex._id} value={ex._id}>
                      {ex.name} • {ex.subject} ({formatDisplayDate(ex.date)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedMarkExam && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-md border border-slate-200/80 bg-[#EBF3FC]/50 text-[12px]">
                <div className="flex flex-wrap items-center gap-4 text-slate-700">
                  <span className="font-semibold text-[#0A4A8F] inline-flex items-center gap-1.5">
                    <BookOpen size={14} /> {selectedMarkExam.subject}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar size={13} className="text-slate-400" />
                    {formatDisplayDate(selectedMarkExam.date)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users size={13} className="text-slate-400" />
                    {markStudents.length} Students
                  </span>
                  <span className="font-semibold">
                    Max Marks: {selectedMarkExam.maxMarks}
                  </span>
                </div>
                {isSelectedExamFuture ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                    Locked until exam date ({formatDisplayDate(selectedMarkExam.date)})
                  </span>
                ) : isMarksEditable ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold inline-flex items-center gap-1">
                    <Unlock size={11} /> Edit Mode Active
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold inline-flex items-center gap-1">
                    <Lock size={11} /> Read-Only View (Click &quot;Enable Editing&quot; to update)
                  </span>
                )}
              </div>
            )}

            {selectedMarkExam && markStudents.length > 0 && !loadingMarksTab && (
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
                    value={markStudentSearch}
                    onChange={(e) => setMarkStudentSearch(e.target.value)}
                  />
                  {markStudentSearch && (
                    <button
                      type="button"
                      onClick={() => setMarkStudentSearch('')}
                      aria-label="Clear student search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <span className="text-[11.5px] font-medium text-slate-500">
                  Showing {filteredMarkStudents.length} of {markStudents.length} students
                </span>
              </div>
            )}

            {loadingMarksTab ? (
              <div className="py-12 text-center text-[13px] font-semibold text-slate-500">
                <RefreshCw size={16} className="inline animate-spin text-[#1A6EC4] mr-2" />
                Loading class sheet...
              </div>
            ) : !selectedMarkExam ? (
              <div className="py-14 text-center space-y-2 border border-dashed border-slate-200 rounded-md">
                <PenLine size={30} className="mx-auto text-slate-300" />
                <p className="text-[13px] font-semibold text-slate-600">
                  Select a Class and Examination to Enter Marks
                </p>
                <p className="text-[12px] text-slate-400">
                  Existing marks load automatically in read-only mode.
                </p>
              </div>
            ) : markStudents.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-slate-500 border border-dashed border-slate-200 rounded-md">
                No students enrolled in this class yet.
              </div>
            ) : filteredMarkStudents.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-slate-500 border border-dashed border-slate-200 rounded-md">
                No students matched &quot;{markStudentSearch}&quot;.
              </div>
            ) : (
              <div className="overflow-x-auto custom-scrollbar border border-slate-200/80 rounded-md">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                      <th className="py-3 px-4">Roll No</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Subject</th>
                      <th className="py-3 px-4 w-44">
                        Marks (Out of {selectedMarkExam.maxMarks})
                      </th>
                      <th className="py-3 px-4 text-right">Percentage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                    {paginateItems(filteredMarkStudents, markPage, markPageSize).items.map((student) => {
                      const val = marksMap[student._id] ?? '';
                      const num = val === '' ? null : Number(val);
                      const pct =
                        num !== null && !Number.isNaN(num) && selectedMarkExam.maxMarks > 0
                          ? Math.round((num / selectedMarkExam.maxMarks) * 100)
                          : null;

                      return (
                        <tr key={student._id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-slate-700 tabular-nums">
                            {student.rollNum || '—'}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-800">
                            {student.name}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">{selectedMarkExam.subject}</td>
                          <td className="py-2.5 px-4">
                            {isMarksEditable && !isSelectedExamFuture ? (
                              <input
                                type="number"
                                min={0}
                                max={selectedMarkExam.maxMarks}
                                placeholder={`0 - ${selectedMarkExam.maxMarks}`}
                                className="w-32 px-2.5 py-1.5 bg-white border border-[#1A6EC4]/50 rounded focus:border-[#1A6EC4] outline-none text-[12.5px] font-semibold tabular-nums"
                                value={val}
                                onChange={(e) =>
                                  setMarksMap((prev) => ({
                                    ...prev,
                                    [student._id]: e.target.value,
                                  }))
                                }
                              />
                            ) : (
                              <span className="inline-flex items-center w-32 px-2.5 py-1.5 bg-slate-50 border border-slate-200/80 rounded text-[12.5px] font-semibold tabular-nums text-slate-700">
                                {val !== '' ? `${val} / ${selectedMarkExam.maxMarks}` : 'Not entered'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right tabular-nums">
                            {pct !== null ? (
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  pct >= 40
                                    ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                    : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                {pct}%
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Pagination
                  totalItems={filteredMarkStudents.length}
                  currentPage={paginateItems(filteredMarkStudents, markPage, markPageSize).currentPage}
                  pageSize={markPageSize}
                  onPageChange={setMarkPage}
                  onPageSizeChange={setMarkPageSize}
                  pageSizeOptions={[15, 30, 50, 100]}
                  itemLabel="students"
                />
              </div>
            )}
          </div>
        </DashboardPanel>
      )}

      {/* Generate Exams Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex justify-center modal-overlay-safe"
          onClick={() => !submitting && setShowCreateModal(false)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight">
                  Generate Exam Schedule
                </h2>
                <p className="text-white/75 text-[11.5px]">
                  Bulk schedule academic timetable matrices or competitive assessments
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setShowCreateModal(false)}
                aria-label="Close modal"
                className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Exam Type Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-md border border-slate-200/80">
                <div className="inline-flex bg-white border border-slate-200 p-0.5 rounded">
                  {['Academics', 'Competitive'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setExamType(mode)}
                      className={`px-3.5 py-1.5 rounded text-[12px] font-semibold transition cursor-pointer ${
                        examType === mode
                          ? 'bg-[#0A4A8F] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!permissionGranted) requestPermission();
                      setSendNotification((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11.5px] font-semibold transition cursor-pointer ${
                      sendNotification && permissionGranted
                        ? 'bg-[#EBF3FC] border-[#0A4A8F] text-[#0A4A8F]'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <Bell size={13} />
                    {sendNotification && permissionGranted
                      ? 'Notify Enabled'
                      : 'Browser Notification'}
                  </button>
                </div>
              </div>

              {examType === 'Academics' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Exam Cycle Code *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. MID_TERM_2026"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                        value={examCode}
                        onChange={(e) => setExamCode(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Session Name
                      </label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                        value={subType}
                        onChange={(e) => setSubType(e.target.value)}
                      >
                        {['Unit Test', 'Mid Term', 'Pre-Board', 'Final Term', 'Annual'].map(
                          (opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Exam Days (Rows)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                        value={rows}
                        onChange={(e) => handleMatrixResize(e.target.value, cols)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Slots / Day (Cols)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                        value={cols}
                        onChange={(e) => handleMatrixResize(rows, e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Schedule Matrix Builder */}
                  <div className="space-y-3">
                    {matrix.map((rowSlots, r) => (
                      <div
                        key={r}
                        className="p-3.5 bg-slate-50 rounded-md border border-slate-200/90 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                          <span className="text-[12px] font-bold text-[#0A4A8F]">
                            Day #{r + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] font-semibold text-slate-600">
                              Exam Date:
                            </label>
                            <input
                              type="date"
                              min={getTodayYmd()}
                              className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[12px] outline-none focus:border-[#1A6EC4]"
                              value={dates[r] || ''}
                              onChange={(e) => updateDate(r, e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          {rowSlots.map((slot, c) => {
                            const availableSubjects = getAvailableSubjectsForClasses(
                              slot.classIds
                            );
                            return (
                              <div
                                key={`${r}-${c}`}
                                className="p-3 bg-white rounded border border-slate-200/90 space-y-2.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-slate-500 uppercase">
                                    Slot #{c + 1}
                                  </span>
                                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={slot.isIndividual}
                                      onChange={(e) =>
                                        updateMatrixSlot(r, c, 'isIndividual', e.target.checked)
                                      }
                                    />
                                    Per-Class Subject
                                  </label>
                                </div>

                                <div className="grid grid-cols-3 gap-2">
                                  <input
                                    type="text"
                                    placeholder="Time"
                                    className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11.5px] outline-none focus:border-[#1A6EC4]"
                                    value={slot.time}
                                    onChange={(e) =>
                                      updateMatrixSlot(r, c, 'time', e.target.value)
                                    }
                                  />
                                  <select
                                    className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11.5px] outline-none cursor-pointer"
                                    value={slot.shift}
                                    onChange={(e) =>
                                      updateMatrixSlot(r, c, 'shift', e.target.value)
                                    }
                                  >
                                    <option value="Morning">Morning</option>
                                    <option value="Noon">Noon</option>
                                    <option value="Evening">Evening</option>
                                  </select>
                                  <input
                                    type="number"
                                    min={1}
                                    placeholder="Max"
                                    className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11.5px] outline-none focus:border-[#1A6EC4]"
                                    value={slot.maxMarks}
                                    onChange={(e) =>
                                      updateMatrixSlot(r, c, 'maxMarks', e.target.value)
                                    }
                                  />
                                </div>

                                {/* Class Selector */}
                                <div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setClassPicker(
                                        classPicker?.r === r && classPicker?.c === c
                                          ? null
                                          : { r, c }
                                      )
                                    }
                                    className="w-full px-2.5 py-1.5 bg-[#EBF3FC]/70 border border-[#1A6EC4]/30 rounded text-[11.5px] font-semibold text-[#0A4A8F] flex items-center justify-between cursor-pointer"
                                  >
                                    <span>
                                      {slot.classIds.length > 0
                                        ? `${slot.classIds.length} Class(es) Selected`
                                        : 'Select Classes'}
                                    </span>
                                    <ChevronDown size={14} />
                                  </button>

                                  {classPicker?.r === r && classPicker?.c === c && (
                                    <div className="mt-1.5 p-2 bg-slate-50 rounded border border-slate-200 grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-32 overflow-y-auto">
                                      {allClasses.map((cls) => {
                                        const picked = slot.classIds.includes(cls._id);
                                        return (
                                          <button
                                            key={cls._id}
                                            type="button"
                                            onClick={() => toggleSlotClass(r, c, cls._id)}
                                            className={`px-2 py-1 rounded text-[11px] font-semibold border flex items-center justify-between cursor-pointer ${
                                              picked
                                                ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                                                : 'bg-white text-slate-700 border-slate-200'
                                            }`}
                                          >
                                            <span>
                                              {cls.grade}-{cls.section}
                                            </span>
                                            {picked && <Check size={12} />}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>

                                {/* Subject & Syllabus */}
                                {slot.classIds.length > 0 && !slot.isIndividual && (
                                  <div className="space-y-1.5">
                                    <select
                                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] outline-none focus:border-[#1A6EC4] cursor-pointer"
                                      value={slot.subject}
                                      onChange={(e) =>
                                        updateMatrixSlot(r, c, 'subject', e.target.value)
                                      }
                                    >
                                      <option value="">-- Select Common Subject --</option>
                                      {availableSubjects.map((sub) => (
                                        <option key={sub} value={sub}>
                                          {sub}
                                        </option>
                                      ))}
                                    </select>
                                    <div className="flex gap-1.5">
                                      <input
                                        type="text"
                                        placeholder="Syllabus scope..."
                                        className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[11.5px] outline-none focus:border-[#1A6EC4]"
                                        value={slot.syllabus}
                                        onChange={(e) =>
                                          updateMatrixSlot(r, c, 'syllabus', e.target.value)
                                        }
                                      />
                                      {slot.subject && (
                                        <button
                                          type="button"
                                          onClick={() => setSyllabusPicker({ r, c })}
                                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold cursor-pointer"
                                        >
                                          Pick
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {slot.classIds.length > 0 && slot.isIndividual && (
                                  <div className="space-y-2 pt-1 border-t border-slate-100">
                                    {slot.classIds.map((clsId) => {
                                      const cls = allClasses.find((cl) => cl._id === clsId);
                                      const cfg = slot.individualConfigs?.[clsId] || {};
                                      return (
                                        <div
                                          key={clsId}
                                          className="p-2 bg-slate-50 rounded border border-slate-200/80 space-y-1.5"
                                        >
                                          <div className="text-[11px] font-bold text-[#0A4A8F]">
                                            {cls?.grade}-{cls?.section}
                                          </div>
                                          <select
                                            className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px] outline-none cursor-pointer"
                                            value={cfg.subject || ''}
                                            onChange={(e) =>
                                              updateMatrixSlot(
                                                r,
                                                c,
                                                'subject',
                                                e.target.value,
                                                clsId
                                              )
                                            }
                                          >
                                            <option value="">-- Subject --</option>
                                            {(cls?.subjects || []).map((sub, i) => (
                                              <option key={i} value={sub.subName}>
                                                {sub.subName}
                                              </option>
                                            ))}
                                          </select>
                                          <div className="flex gap-1.5">
                                            <input
                                              type="text"
                                              placeholder="Syllabus..."
                                              className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded text-[11px] outline-none"
                                              value={cfg.syllabus || ''}
                                              onChange={(e) =>
                                                updateMatrixSlot(
                                                  r,
                                                  c,
                                                  'syllabus',
                                                  e.target.value,
                                                  clsId
                                                )
                                              }
                                            />
                                            {cfg.subject && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setSyllabusPicker({ r, c, classId: clsId })
                                                }
                                                className="px-2 py-1 bg-slate-200 text-slate-700 rounded text-[10.5px] font-semibold cursor-pointer"
                                              >
                                                Pick
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Competition / Topic *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Science Olympiad"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                        value={compData.topic}
                        onChange={(e) => setCompData({ ...compData, topic: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Exam Date *
                      </label>
                      <input
                        type="date"
                        required
                        min={getTodayYmd()}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                        value={compData.date}
                        onChange={(e) => setCompData({ ...compData, date: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Max Marks
                      </label>
                      <input
                        type="number"
                        min={1}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                        value={compData.maxMarks}
                        onChange={(e) =>
                          setCompData({ ...compData, maxMarks: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11.5px] font-semibold text-slate-700">
                      Participating Classes *
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 bg-slate-50 rounded-md border border-slate-200/80 max-h-36 overflow-y-auto">
                      {allClasses.map((cls) => {
                        const checked = selectedClasses.includes(cls._id);
                        return (
                          <button
                            key={cls._id}
                            type="button"
                            onClick={() =>
                              setSelectedClasses((prev) =>
                                checked
                                  ? prev.filter((id) => id !== cls._id)
                                  : [...prev, cls._id]
                              )
                            }
                            className={`px-2.5 py-1.5 rounded text-[11.5px] font-semibold border flex items-center justify-between cursor-pointer ${
                              checked
                                ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            <span>
                              {cls.grade}-{cls.section}
                            </span>
                            {checked && <CheckCircle size={13} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11.5px] font-semibold text-slate-700">
                      Syllabus / Instructions
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Topics covered or assessment guidelines..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[12.5px]"
                      value={compData.syllabus}
                      onChange={(e) => setCompData({ ...compData, syllabus: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[12.5px] rounded-md transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white font-semibold text-[12.5px] rounded-md shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Generating...' : 'Generate Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Syllabus Chapter/Topic Picker Modal */}
      {syllabusPicker && activeSyllabusInfo && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[160] flex justify-center modal-overlay-safe"
          onClick={() => setSyllabusPicker(null)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#0A4A8F] text-white flex items-center justify-between">
              <div className="text-[14px] font-bold">
                Pick Syllabus — {activeSyllabusInfo.subj || 'Subject'}
              </div>
              <button
                type="button"
                onClick={() => setSyllabusPicker(null)}
                className="p-1 hover:bg-white/15 rounded cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {activeSyllabusInfo.syllabusDoc?.chapters?.length > 0 ? (
                activeSyllabusInfo.syllabusDoc.chapters.map((ch) => {
                  const chText = `Chapter ${ch.chapterNo}: ${ch.title}`;
                  const topicInternals =
                    ch.topics?.map((t) => `C${ch.chapterNo}-T: ${t.title}`) || [];
                  const isChSelected = activeSyllabusInfo.selected.includes(chText);

                  return (
                    <div
                      key={ch.chapterNo}
                      className="p-2.5 rounded border border-slate-200 bg-slate-50/70 space-y-1.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          toggleSyllabusItem(
                            syllabusPicker.r,
                            syllabusPicker.c,
                            chText,
                            topicInternals,
                            null,
                            syllabusPicker.classId
                          )
                        }
                        className="w-full text-left flex items-center justify-between text-[12.5px] font-bold text-slate-800 cursor-pointer"
                      >
                        <span>{chText}</span>
                        {isChSelected && <CheckCircle size={15} className="text-[#0A4A8F]" />}
                      </button>
                      {ch.topics?.length > 0 && (
                        <div className="pl-3 space-y-1">
                          {ch.topics.map((t, idx) => {
                            const internal = `C${ch.chapterNo}-T: ${t.title}`;
                            const checked = activeSyllabusInfo.selected.includes(internal);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  toggleSyllabusItem(
                                    syllabusPicker.r,
                                    syllabusPicker.c,
                                    internal,
                                    [],
                                    chText,
                                    syllabusPicker.classId
                                  )
                                }
                                className={`w-full text-left px-2 py-1 rounded text-[11.5px] flex items-center justify-between cursor-pointer ${
                                  checked
                                    ? 'bg-[#EBF3FC] text-[#0A4A8F] font-semibold'
                                    : 'text-slate-600 hover:bg-white'
                                }`}
                              >
                                <span>• {t.title}</span>
                                {checked && <Check size={13} />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="py-10 text-center text-[12.5px] text-slate-400">
                  No structured syllabus uploaded for this class/subject yet. Enter scope manually.
                </div>
              )}
            </div>
            <div className="px-4 py-2.5 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSyllabusPicker(null)}
                className="px-4 py-1.5 bg-[#0A4A8F] text-white rounded text-[12px] font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Exam Modal */}
      {editingExam && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex justify-center modal-overlay-safe"
          onClick={() => !submitting && setEditingExam(null)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight">Edit Assessment</h2>
                <p className="text-white/75 text-[11.5px]">
                  Refine schedule for {editingExam.sClass?.grade}-{editingExam.sClass?.section}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setEditingExam(null)}
                aria-label="Close edit modal"
                className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateExam} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Subject</label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={editFormData.subject}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, subject: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Exam Date
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={editFormData.date}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, date: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Max Marks
                  </label>
                  <input
                    type="number"
                    min={1}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={editFormData.maxMarks}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        maxMarks: parseInt(e.target.value, 10) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Shift</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={editFormData.shift}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, shift: e.target.value })
                    }
                  >
                    <option value="Morning">Morning</option>
                    <option value="Noon">Noon</option>
                    <option value="Evening">Evening</option>
                    <option value="Special">Special</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Reporting Time
                </label>
                <input
                  type="text"
                  placeholder="09:00 AM - 12:00 PM"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                  value={editFormData.time}
                  onChange={(e) => setEditFormData({ ...editFormData, time: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Syllabus Scope
                </label>
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[12.5px] resize-y"
                  value={editFormData.syllabus}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, syllabus: e.target.value })
                  }
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setEditingExam(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[12.5px] rounded-md transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white font-semibold text-[12.5px] rounded-md shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save size={14} /> Update Assessment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detailed Marks View Modal (Master List Row Click) */}
      {detailMarksExam && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[170] flex justify-center modal-overlay-safe"
          onClick={() => setDetailMarksExam(null)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[16px] font-bold tracking-tight truncate">
                    {detailMarksExam.name} — {detailMarksExam.subject}
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-white/15 text-[10.5px] font-semibold">
                    {detailMarksExam.examCode || 'EXAM'}
                  </span>
                </div>
                <p className="text-white/80 text-[11.5px] mt-0.5">
                  Grade {detailMarksExam.sClass?.grade}-{detailMarksExam.sClass?.section} •{' '}
                  {formatDisplayDate(detailMarksExam.date)} ({detailMarksExam.shift}) • Max Marks:{' '}
                  {detailMarksExam.maxMarks ?? 100}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailMarksExam(null)}
                aria-label="Close detailed marks modal"
                className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 md:p-5 space-y-4 overflow-y-auto flex-1">
              {/* Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-md bg-slate-50 border border-slate-200/80">
                  <div className="text-[10.5px] uppercase font-semibold text-slate-500">
                    Students
                  </div>
                  <div className="text-[18px] font-bold text-slate-800 tabular-nums mt-0.5">
                    {detailMarksSummary.total}
                  </div>
                </div>
                <div className="p-3 rounded-md bg-slate-50 border border-slate-200/80">
                  <div className="text-[10.5px] uppercase font-semibold text-slate-500">
                    Graded
                  </div>
                  <div className="text-[18px] font-bold text-[#0A4A8F] tabular-nums mt-0.5">
                    {detailMarksSummary.graded} / {detailMarksSummary.total}
                  </div>
                </div>
                <div className="p-3 rounded-md bg-slate-50 border border-slate-200/80">
                  <div className="text-[10.5px] uppercase font-semibold text-slate-500">
                    Average Score
                  </div>
                  <div className="text-[18px] font-bold text-[#1A6EC4] tabular-nums mt-0.5">
                    {detailMarksSummary.avg !== null ? detailMarksSummary.avg : '—'}
                  </div>
                </div>
                <div className="p-3 rounded-md bg-slate-50 border border-slate-200/80">
                  <div className="text-[10.5px] uppercase font-semibold text-slate-500">
                    Highest / Passed
                  </div>
                  <div className="text-[18px] font-bold text-[#147a67] tabular-nums mt-0.5">
                    {detailMarksSummary.highest !== null ? detailMarksSummary.highest : '—'}
                    <span className="text-[12px] font-semibold text-slate-500 ml-1.5">
                      ({detailMarksSummary.passed} pass)
                    </span>
                  </div>
                </div>
              </div>

              {/* Search Student in Detailed View */}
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
                    value={detailStudentSearch}
                    onChange={(e) => setDetailStudentSearch(e.target.value)}
                  />
                  {detailStudentSearch && (
                    <button
                      type="button"
                      onClick={() => setDetailStudentSearch('')}
                      aria-label="Clear student search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <span className="text-[11.5px] font-medium text-slate-500">
                  Showing {filteredDetailStudents.length} of {detailMarksStudents.length} students
                </span>
              </div>

              {loadingDetailMarks ? (
                <div className="py-12 text-center text-[13px] font-semibold text-slate-500">
                  <RefreshCw size={16} className="inline animate-spin text-[#1A6EC4] mr-2" />
                  Loading student marks...
                </div>
              ) : detailMarksStudents.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-slate-500 border border-dashed border-slate-200 rounded-md">
                  No students enrolled in this class.
                </div>
              ) : filteredDetailStudents.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-slate-500 border border-dashed border-slate-200 rounded-md">
                  No students matched &quot;{detailStudentSearch}&quot;.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200/80 rounded-md">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                        <th className="py-2.5 px-4">Roll No</th>
                        <th className="py-2.5 px-4">Student Name</th>
                        <th className="py-2.5 px-4">Marks</th>
                        <th className="py-2.5 px-4 text-right">Percentage</th>
                        <th className="py-2.5 px-4 text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                      {paginateItems(filteredDetailStudents, detailPage, detailPageSize).items.map((student) => {
                        const raw = detailMarksMap[student._id];
                        const hasScore = raw !== undefined && raw !== '';
                        const scoreNum = hasScore ? Number(raw) : null;
                        const maxM = Number(detailMarksExam.maxMarks) || 100;
                        const pct =
                          scoreNum !== null && !Number.isNaN(scoreNum) && maxM > 0
                            ? Math.round((scoreNum / maxM) * 100)
                            : null;

                        return (
                          <tr key={student._id} className="hover:bg-slate-50/80">
                            <td className="py-2.5 px-4 font-semibold text-slate-700 tabular-nums">
                              {student.rollNum || '—'}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-800">
                              {student.name}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-700 tabular-nums">
                              {hasScore ? `${scoreNum} / ${maxM}` : 'Not graded'}
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums">
                              {pct !== null ? `${pct}%` : '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {pct === null ? (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10.5px] font-semibold">
                                  Pending
                                </span>
                              ) : pct >= 40 ? (
                                <span className="px-2 py-0.5 rounded-full bg-[#26BFA3]/15 text-[#147a67] text-[10.5px] font-semibold">
                                  Pass
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10.5px] font-semibold">
                                  Needs Review
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <Pagination
                    totalItems={filteredDetailStudents.length}
                    currentPage={paginateItems(filteredDetailStudents, detailPage, detailPageSize).currentPage}
                    pageSize={detailPageSize}
                    onPageChange={setDetailPage}
                    onPageSizeChange={setDetailPageSize}
                    itemLabel="students"
                  />
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11.5px] text-slate-500">
                Status: <strong>{getExamStatus(detailMarksExam.date)}</strong>
              </span>
              <div className="flex items-center gap-2">
                {detailMarksExam.sClass?._id && (
                  <button
                    type="button"
                    onClick={() => {
                      const cId = detailMarksExam.sClass._id;
                      const eId = detailMarksExam._id;
                      setDetailMarksExam(null);
                      navigate(`/cell/exam/marks?classId=${cId}&examId=${eId}`);
                    }}
                    className="px-4 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-[12px] font-semibold transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PenLine size={13} /> Open in Mark Entry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailMarksExam(null)}
                  className="px-4 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-md text-[12px] font-semibold transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};

export default ExamCellDashboard;
