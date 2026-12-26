'use client';

import React, { useState, useEffect } from 'react';
import { useOutletContext, useNavigate, safeStorage } from '@/lib/routerCompat';
import api from '@/lib/axios';
import {
  FaChalkboardTeacher,
  FaBook,
  FaStar,
  FaRegStar,
  FaQuoteLeft,
  FaBullhorn,
  FaTimes,
  FaCalendarCheck,
  FaPencilRuler,
  FaCalendarAlt,
  FaBus,
  FaMapMarkerAlt,
  FaUserTie,
} from 'react-icons/fa';
import { AlertTriangle, Trophy, Calendar, Clock, Edit2, Save, CheckCircle2, CreditCard } from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
  KpiGradientCard,
  DashboardPanel,
  DateNavigatorBar,
  ProgressBarRow,
} from '@/components/DashboardWidgets';

const ExamCountdown = ({ examDate, examTime }) => {
  const [timeLeft, setTimeLeft] = useState(null);

  useEffect(() => {
    const getExamStartDateTime = (dateStr, timeStr) => {
      const baseDate = new Date(dateStr);
      const timePart = (timeStr || '09:00 AM').split('-')[0].trim();
      const match = timePart.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (match) {
        let [, hours, minutes, ampm] = match;
        hours = parseInt(hours, 10);
        minutes = parseInt(minutes, 10);
        if (ampm.toUpperCase() === 'PM' && hours < 12) hours += 12;
        if (ampm.toUpperCase() === 'AM' && hours === 12) hours = 0;
        baseDate.setHours(hours, minutes, 0, 0);
      } else {
        baseDate.setHours(9, 0, 0, 0);
      }
      return baseDate;
    };

    const targetDate = getExamStartDateTime(examDate, examTime);

    const calculateTimeLeft = () => {
      const diff = targetDate.getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft({ total: diff, days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }
      setTimeLeft({
        total: diff,
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / 1000 / 60) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [examDate, examTime]);

  if (!timeLeft) {
    return (
      <span className="ml-1.5 text-[10px] font-semibold text-slate-400">Syncing...</span>
    );
  }

  const { total, days, hours, minutes, seconds } = timeLeft;

  if (total <= 0) {
    const durationMs = 3 * 60 * 60 * 1000;
    if (Math.abs(total) < durationMs) {
      return (
        <span className="ml-1.5 text-[10px] font-semibold text-white bg-[#26BFA3] px-1.5 py-0.5 rounded">
          Live Now
        </span>
      );
    }
    return (
      <span className="ml-1.5 text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
        Ended
      </span>
    );
  }

  if (days > 0) {
    return (
      <span className="ml-1.5 text-[10px] font-semibold text-[#1A6EC4] bg-[#EBF4FF] px-1.5 py-0.5 rounded">
        {days}d {hours}h left
      </span>
    );
  }

  return (
    <span className="ml-1.5 text-[10px] font-semibold text-white bg-red-600 px-1.5 py-0.5 rounded">
      {hours.toString().padStart(2, '0')}:{minutes.toString().padStart(2, '0')}:
      {seconds.toString().padStart(2, '0')}
    </span>
  );
};

const parseSyllabus = (syllabusStr) => {
  if (!syllabusStr) return [];
  const sections = syllabusStr.split(/[;\n]/).filter((s) => s.trim());
  return sections.map((section) => {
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

const SyllabusRenderer = ({ syllabus }) => {
  const parsed = parseSyllabus(syllabus);
  if (parsed.length === 0)
    return <p className="text-slate-400 italic text-[12px]">No details available.</p>;

  return (
    <div className="space-y-3">
      {parsed.map((item, idx) => (
        <div key={idx} className="space-y-1">
          <h4 className="text-[13px] font-semibold text-slate-800 flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-[#1A6EC4] rounded-full"></span>
            {item.topic}
          </h4>
          {item.subtopics.length > 0 && (
            <div className="ml-4 flex flex-wrap gap-x-4 gap-y-1">
              {item.subtopics.map((sub, sIdx) => (
                <div key={sIdx} className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  <span>•</span>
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

const StudentHome = () => {
  const navigate = useNavigate();
  const { student, setStudent } = useOutletContext();
  const userString = safeStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : {};
  const hasTransportAccess =
    user.role === 'Admin' ||
    user.role === 'ManagementCell' ||
    user.schoolCell === 'ManagementCell';

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [notices, setNotices] = useState([]);
  const [classDetails, setClassDetails] = useState(null);
  const [syllabusList, setSyllabusList] = useState([]);
  const [feeRecord, setFeeRecord] = useState(null);
  const [attendanceStats, setAttendanceStats] = useState({ pct: null, present: 0, total: 0 });
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [selectedReview, setSelectedReview] = useState(null);
  const [selectedExam, setSelectedExam] = useState(null);
  const [selectedHw, setSelectedHw] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [hwFilter, setHwFilter] = useState('Pending');
  const [eventFilter, setEventFilter] = useState('month');
  const [eventTypeFilter, setEventTypeFilter] = useState('All');
  const [loadingSyllabus, setLoadingSyllabus] = useState(true);

  const [upcomingExams, setUpcomingExams] = useState([]);
  const [pendingHomework, setPendingHomework] = useState([]);
  const [events, setEvents] = useState([]);
  const [busNickname, setBusNickname] = useState('');
  const [isEditingNickname, setIsEditingNickname] = useState(false);

  useEffect(() => {
    if (student?.busNickname) setBusNickname(student.busNickname);
  }, [student]);

  const handleUpdateNickname = async () => {
    try {
      await api.put('/management/bus/nickname', {
        studentId: student._id,
        nickname: busNickname,
      });
      toast.success('Bus nickname updated!');
      setStudent((prev) => ({ ...prev, busNickname }));
      setIsEditingNickname(false);
    } catch (err) {
      console.error('Nickname update error:', err);
      const errMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to update nickname';
      toast.error(errMsg);
    }
  };

  const updateHomeworkStatus = async (homeworkId, newStatus) => {
    try {
      await api.put('/homework/status', { homeworkId, status: newStatus });
      setPendingHomework((prev) =>
        prev.map((hw) => (hw._id === homeworkId ? { ...hw, myStatus: newStatus } : hw))
      );
      if (selectedHw && selectedHw._id === homeworkId) {
        setSelectedHw((prev) => ({ ...prev, myStatus: newStatus }));
      }
      toast.success(`Status updated to ${newStatus}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [noticeRes, eventRes] = await Promise.all([
          api.get('/notice/getall'),
          api.get('/events/getall'),
        ]);
        setNotices(noticeRes.data);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        setEvents(eventRes.data.filter((e) => new Date(e.date) >= today));
      } catch (err) {
        console.error('Failed to fetch general feeds', err);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    const fetchAcademicFeeds = async () => {
      if (!student?.sClass?._id) return;
      try {
        const [examRes, homeworkRes] = await Promise.all([
          api.get(`/exam/${student.sClass._id}`),
          api.get(`/homework/${student.sClass._id}`),
        ]);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        setUpcomingExams(examRes.data.filter((e) => new Date(e.date) >= today));
        setPendingHomework(homeworkRes.data.slice(0, 8));
      } catch (err) {
        console.error('Failed to fetch academic feeds', err);
      }
    };
    fetchAcademicFeeds();
  }, [student]);

  useEffect(() => {
    const fetchFeeAndAttendance = async () => {
      if (!student?._id) return;
      const [feeRes, attRes] = await Promise.allSettled([
        api.get('/fee/student'),
        api.get(`/attendance/student/${student._id}`),
      ]);
      if (feeRes.status === 'fulfilled') {
        setFeeRecord(feeRes.value.data);
      }
      if (attRes.status === 'fulfilled' && Array.isArray(attRes.value.data)) {
        const rows = attRes.value.data;
        const present = rows.filter((a) => a.status === 'Present').length;
        const pct = rows.length > 0 ? Number(((present / rows.length) * 100).toFixed(1)) : 0;
        setAttendanceStats({ pct, present, total: rows.length });
      }
    };
    fetchFeeAndAttendance();
  }, [student?._id]);

  useEffect(() => {
    const fetchClassAndSyllabus = async () => {
      if (student?.sClass?._id) {
        try {
          const [classRes, syllabusRes] = await Promise.all([
            api.get(`/class/details/${student.sClass._id}`),
            api.get(`/syllabus/class/${student.sClass._id}`),
          ]);
          setClassDetails(classRes.data);
          setSyllabusList(syllabusRes.data);
        } catch (err) {
          console.error('Failed to fetch class/syllabus details', err);
        } finally {
          setLoadingSyllabus(false);
        }
      }
    };
    if (student) fetchClassAndSyllabus();
  }, [student]);

  const getSyllabusStats = (syllabus) => {
    const percentage = syllabus.totalProgress || 0;
    const lastCompleted = [...(syllabus.chapters || [])]
      .filter((c) => c.status === 'Completed')
      .sort((a, b) => b.chapterNo - a.chapterNo)[0];
    return { percentage, lastCompleted };
  };

  const renderStars = (rating) => (
    <div className="flex text-amber-400 text-[13px] gap-0.5">
      {[...Array(5)].map((_, i) => (
        <span key={i}>
          {i < Math.round(rating) ? <FaStar /> : <FaRegStar className="text-slate-200" />}
        </span>
      ))}
    </div>
  );

  const filteredHomework = pendingHomework.filter((hw) => {
    const status = hw.myStatus || 'Not Started';
    if (hwFilter === 'Pending') return status === 'Not Started' || status === 'In Progress';
    if (hwFilter === 'Completed') return status === 'Completed';
    return true;
  });

  const filteredEvents = [
    ...events.map((e) => ({ ...e, itemType: 'Event' })),
    ...upcomingExams.map((e) => ({
      ...e,
      itemType: 'Exam',
      title: e.subject,
      type: 'Exam',
      description: `${e.name} • ${e.time || '09:00 AM'} (${e.shift || 'Morning'})`,
    })),
  ]
    .filter((item) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const eventDate = new Date(item.date);
      const filterDate = new Date();
      if (eventFilter === 'week') filterDate.setDate(today.getDate() + 7);
      else filterDate.setMonth(today.getMonth() + 1);
      filterDate.setHours(23, 59, 59, 999);
      const matchesDate = eventDate >= today && eventDate <= filterDate;
      if (!matchesDate) return false;
      if (eventTypeFilter && eventTypeFilter !== 'All') return item.type === eventTypeFilter;
      return true;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 15);

  const shiftDate = (days) => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  if (!student) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="animate-pulse text-slate-400 font-semibold uppercase tracking-wider text-xs">
          Syncing student profile...
        </div>
      </div>
    );
  }

  const feeDueAmount = Number(feeRecord?.totalDue || 0);
  const hasFeeDue = feeRecord?.isDefaulter || feeDueAmount > 0;
  const ratingScore = Number(student.averageRating || 0);
  const trendChartData = [
    Math.max(4, ratingScore * 1.6 || 7.2),
    Math.max(4, ratingScore * 1.8 || 7.9),
    Math.max(4, ratingScore * 1.7 || 7.6),
    Math.max(4, ratingScore * 1.9 || 8.3),
  ];

  return (
    <div className="space-y-5">
      {/* Modals */}
      {(selectedNotice || selectedReview) && (
        <div
          className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/50 backdrop-blur-xs"
          onClick={() => {
            setSelectedNotice(null);
            setSelectedReview(null);
          }}
        >
          <div
            className="bg-white w-full max-w-xl rounded-md shadow-xl border border-slate-200 overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => {
                setSelectedNotice(null);
                setSelectedReview(null);
              }}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition cursor-pointer"
            >
              <FaTimes size={14} />
            </button>
            {selectedNotice ? (
              <div className="p-6 text-left space-y-3">
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="bg-orange-50 px-2.5 py-1 rounded text-orange-600 uppercase">
                    Notice Board
                  </span>
                  <span className="text-slate-400">
                    {new Date(selectedNotice.date).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selectedNotice.title}</h2>
                <div className="max-h-60 overflow-y-auto text-[13.5px] text-slate-600 leading-relaxed whitespace-pre-wrap">
                  {selectedNotice.details}
                </div>
              </div>
            ) : (
              <div className="p-6 text-left space-y-4">
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="bg-[#EBF4FF] px-2.5 py-1 rounded text-[#1A6EC4] uppercase">
                    Performance Review
                  </span>
                  <span className="text-slate-400">
                    {new Date(selectedReview.date).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded bg-slate-800 text-white flex items-center justify-center text-sm font-bold">
                    {selectedReview.reviewer?.name?.charAt(0) || 'F'}
                  </div>
                  <div>
                    <h4 className="text-[15px] font-semibold text-slate-900">
                      {selectedReview.reviewer?.name || 'Faculty Member'}
                    </h4>
                    <p className="text-[11px] text-slate-400 uppercase">
                      {selectedReview.reviewer?.role || 'Faculty'}
                    </p>
                  </div>
                </div>
                <div className="bg-slate-50 p-4 rounded border border-slate-100 relative">
                  <FaQuoteLeft className="text-slate-200 text-lg mb-1" />
                  <p className="text-[13.5px] text-slate-700 italic leading-relaxed">
                    "{selectedReview.comment}"
                  </p>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">
                    Academic Rating
                  </span>
                  {renderStars(selectedReview.rating)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedExam && (
        <div
          className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setSelectedExam(null)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-md shadow-xl border border-slate-200 overflow-hidden relative max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedExam(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition cursor-pointer"
            >
              <FaTimes size={14} />
            </button>
            <div className="p-6 text-left overflow-y-auto space-y-4">
              <div className="flex items-center gap-2.5 text-[11px] font-semibold">
                <span className="bg-red-50 px-2.5 py-1 rounded text-red-600 flex items-center gap-1.5">
                  <FaCalendarCheck /> Exam Details
                </span>
                <span className="text-slate-400">{selectedExam.examCode}</span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 uppercase">
                  {selectedExam.subject}
                </h2>
                <p className="text-[12px] font-semibold text-[#1A6EC4] mt-0.5">
                  {selectedExam.name}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded border border-slate-100">
                  <span className="block text-[10.5px] text-slate-400 uppercase">Date</span>
                  <span className="font-semibold text-slate-800 text-[13px]">
                    {new Date(selectedExam.date).toLocaleDateString()}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded border border-slate-100">
                  <span className="block text-[10.5px] text-slate-400 uppercase">Max Marks</span>
                  <span className="font-semibold text-slate-800 text-[13px]">
                    {selectedExam.maxMarks} Points
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded border border-slate-100">
                  <span className="block text-[10.5px] text-slate-400 uppercase">Time</span>
                  <span className="font-semibold text-slate-800 text-[13px]">
                    {selectedExam.time || '09:00 AM'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded border border-slate-100">
                  <span className="block text-[10.5px] text-slate-400 uppercase">Shift</span>
                  <span className="font-semibold text-slate-800 text-[13px]">
                    {selectedExam.shift}
                  </span>
                </div>
              </div>
              <div>
                <h4 className="text-[11px] font-semibold text-slate-500 uppercase mb-2">
                  Syllabus Scope
                </h4>
                <div className="bg-slate-50 p-4 rounded border border-slate-100">
                  <SyllabusRenderer syllabus={selectedExam.syllabus} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedHw && (
        <div
          className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setSelectedHw(null)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-md shadow-xl border border-slate-200 overflow-hidden relative max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedHw(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition cursor-pointer"
            >
              <FaTimes size={14} />
            </button>
            <div className="p-6 text-left overflow-y-auto space-y-4">
              <div className="flex items-center gap-2.5 text-[11px] font-semibold">
                <span className="bg-amber-50 px-2.5 py-1 rounded text-amber-700 flex items-center gap-1.5">
                  <FaPencilRuler /> Home Learning
                </span>
                <span className="text-slate-400">
                  Due: {new Date(selectedHw.dueDate).toLocaleDateString()}
                </span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 uppercase">
                  {selectedHw.subject}
                </h2>
                <p className="text-[12px] text-slate-600 mt-0.5">{selectedHw.title}</p>
              </div>
              <div className="bg-slate-50 p-4 rounded border border-slate-100">
                <span className="block text-[10.5px] font-semibold text-slate-400 uppercase mb-1">
                  Task Description
                </span>
                <p className="text-slate-700 text-[13px] leading-relaxed whitespace-pre-wrap">
                  {selectedHw.description || 'No description provided.'}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="text-[12.5px]">
                  <span className="text-slate-400">Assigned by: </span>
                  <span className="font-semibold text-slate-800">
                    {selectedHw.teacher?.name || 'Faculty Member'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-slate-100 text-slate-700">
                  {selectedHw.myStatus || 'Not Started'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <h4 className="text-[11px] font-semibold text-slate-500 uppercase mb-2">
                  Update Your Progress
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  {['Not Started', 'In Progress', 'Completed'].map((status) => (
                    <button
                      key={status}
                      onClick={() => updateHomeworkStatus(selectedHw._id, status)}
                      className={`py-2 rounded text-[11.5px] font-semibold transition border cursor-pointer ${
                        selectedHw.myStatus === status
                          ? 'bg-[#1A6EC4] border-[#1A6EC4] text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedEvent && (
        <div
          className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-md shadow-xl border border-slate-200 overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedEvent(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition cursor-pointer"
            >
              <FaTimes size={14} />
            </button>
            <div className="p-6 text-left space-y-4">
              <div className="flex items-center gap-2.5 text-[11px] font-semibold">
                <span className="px-2.5 py-1 rounded bg-[#EBF4FF] text-[#1A6EC4]">
                  {selectedEvent.type}
                </span>
                <span className="text-slate-400">
                  {new Date(selectedEvent.date).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">{selectedEvent.title}</h2>
              <div className="bg-slate-50 p-4 rounded border border-slate-100 text-[13px] text-slate-600 leading-relaxed">
                {selectedEvent.description || 'No description provided.'}
              </div>
              {selectedEvent.instructions && (
                <div className="bg-[#F0F7FF] p-3.5 rounded border border-[#CFE4FB] text-[12.5px] text-slate-700">
                  <span className="block text-[10.5px] font-semibold text-[#1A6EC4] uppercase mb-1">
                    Special Instructions
                  </span>
                  {selectedEvent.instructions}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showRouteModal && student.bus && (
        <div
          className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setShowRouteModal(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-md shadow-xl border border-slate-200 overflow-hidden relative max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowRouteModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition cursor-pointer"
            >
              <FaTimes size={14} />
            </button>
            <div className="p-6 text-left overflow-y-auto space-y-4">
              <div>
                <span className="text-[11px] font-semibold text-amber-600 uppercase">
                  Route {student.bus.route} • Vehicle #{student.bus.busNumber}
                </span>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">Bus Route Stops</h2>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                {student.bus.stops && student.bus.stops.length > 0 ? (
                  student.bus.stops.map((stop, index) => {
                    const isMyStop =
                      student.busStop &&
                      student.busStop.toLowerCase() === stop.stopName.toLowerCase();
                    return (
                      <div
                        key={index}
                        className={`px-4 py-2.5 flex items-center justify-between text-[13px] ${
                          isMyStop ? 'bg-amber-50/70' : 'bg-white'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-slate-800 flex items-center gap-2">
                            <span>
                              #{index + 1} {stop.stopName}
                            </span>
                            {isMyStop && (
                              <span className="text-[10px] font-semibold bg-amber-500 text-white px-1.5 py-0.5 rounded">
                                Your Stop
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-[12px] font-medium text-slate-500">
                          ₹{stop.fee}/mo
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="p-4 text-slate-400 text-[12.5px]">
                    No stops configured for this route.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Defaulter Alert */}
      {feeRecord?.isDefaulter && (
        <div className="bg-red-50 border border-red-200 px-4 py-3 rounded-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle size={20} className="text-red-600 shrink-0" />
            <div>
              <h3 className="text-[13.5px] font-semibold text-red-900">Payment Required</h3>
              <p className="text-[12px] text-red-700">
                Please clear your outstanding dues at the Admission Cell to avoid restrictions.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/student/fees')}
            className="px-3 py-1.5 bg-red-600 text-white rounded text-[12px] font-semibold hover:bg-red-700 transition shrink-0 cursor-pointer"
          >
            View Fees
          </button>
        </div>
      )}

      {/* Top 4 KPI / Feature Cards (Matching student.png) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Attendance"
          value={attendanceStats.pct !== null ? `${attendanceStats.pct}%` : 'View'}
          subtitle={
            attendanceStats.total > 0
              ? `${attendanceStats.present} / ${attendanceStats.total} Classes Present`
              : `Grade ${student.sClass?.grade || ''}-${student.sClass?.section || ''}`
          }
          icon={CheckCircle2}
          onClick={() => navigate('/student/attendance')}
        />
        <KpiGradientCard
          variant="coral"
          title={hasFeeDue ? 'Fee Due' : 'No Fee Due'}
          value={hasFeeDue ? `₹${feeDueAmount}` : 'Cleared'}
          subtitle={hasFeeDue ? 'Pending Term Balance' : 'All Term Dues Cleared'}
          icon={CreditCard}
          onClick={() => navigate('/student/fees')}
        />
        <KpiGradientCard
          variant="royal"
          title="CAMPUS SHINES"
          description={`Welcome back, ${student.name.split(' ')[0]}! Class ${
            student.sClass?.grade || '-'
          }-${student.sClass?.section || '-'} • Roll #${student.rollNum}`}
          subtitle="Term 1 • Academic Session 2026"
          icon={Trophy}
        />
        <KpiGradientCard
          variant="amber"
          title={`Rating : ${ratingScore.toFixed(2)} / 5`}
          chartPoints={trendChartData}
        />
      </div>

      {/* Row 1: Primary 2-Column Panels (My Classes/Assessments & Syllabus/Attendance Progress) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DashboardPanel
          title="Upcoming Assessments & Homework"
          rightSlot={
            <select
              value={hwFilter}
              onChange={(e) => setHwFilter(e.target.value)}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="Pending">Pending HW</option>
              <option value="Completed">Completed HW</option>
              <option value="All">All Homework</option>
            </select>
          }
        >
          <DateNavigatorBar
            date={selectedDate}
            onPrev={() => shiftDate(-1)}
            onNext={() => shiftDate(1)}
            onToday={() => setSelectedDate(new Date())}
          />

          <div className="border border-slate-200 rounded divide-y divide-slate-200 bg-slate-50/40">
            {upcomingExams.slice(0, 3).map((exam, idx) => (
              <div
                key={`exam-${idx}`}
                onClick={() => setSelectedExam(exam)}
                className="px-4 py-3 hover:bg-white transition cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-slate-800 flex items-center flex-wrap gap-1.5">
                    <span>
                      {exam.time || '09:00 AM'} - {exam.subject}
                    </span>
                    <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-red-50 text-red-600">
                      Exam
                    </span>
                    <ExamCountdown examDate={exam.date} examTime={exam.time} />
                  </div>
                  <div className="text-[11.5px] text-slate-500 mt-0.5">
                    {exam.name} • {new Date(exam.date).toLocaleDateString()} • Max {exam.maxMarks}
                  </div>
                </div>
              </div>
            ))}

            {filteredHomework.slice(0, 4).map((hw, idx) => (
              <div
                key={`hw-${idx}`}
                onClick={() => setSelectedHw(hw)}
                className="px-4 py-3 hover:bg-white transition cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-slate-800 truncate">
                    {hw.subject} — {hw.title}
                  </div>
                  <div className="text-[11.5px] text-slate-500 mt-0.5 truncate">
                    Due {new Date(hw.dueDate).toLocaleDateString()} • {hw.teacher?.name || 'Teacher'}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                    hw.myStatus === 'Completed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : hw.myStatus === 'In Progress'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {hw.myStatus || 'Not Started'}
                </span>
              </div>
            ))}

            {upcomingExams.length === 0 && filteredHomework.length === 0 && (
              <div className="px-4 py-8 text-center text-[13px] text-slate-400">
                No upcoming assessments or matching homework right now.
              </div>
            )}
          </div>
        </DashboardPanel>

        <DashboardPanel
          title="Syllabus Progress"
          rightSlot={
            <span className="text-[11.5px] text-slate-500 font-medium">
              {syllabusList.length} Subjects
            </span>
          }
        >
          {loadingSyllabus ? (
            <div className="py-10 text-center text-[13px] text-slate-400">
              Syncing curriculum...
            </div>
          ) : syllabusList.length > 0 ? (
            <div className="space-y-4">
              {syllabusList.slice(0, 6).map((syllabus, idx) => {
                const { percentage, lastCompleted } = getSyllabusStats(syllabus);
                return (
                  <ProgressBarRow
                    key={idx}
                    label={syllabus.subject}
                    sublabel={
                      lastCompleted
                        ? `Ch ${lastCompleted.chapterNo}: ${lastCompleted.title}`
                        : syllabus.teacher?.name
                    }
                    value={percentage}
                  />
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center text-[13px] text-slate-400">
              Waiting for faculty syllabus updates.
            </div>
          )}
        </DashboardPanel>
      </div>

      {/* Row 2: My Faculty & Bulletins + Events & Transport */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <DashboardPanel title="My Faculty">
            <div className="divide-y divide-slate-100">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded bg-[#EBF4FF] text-[#1A6EC4] flex items-center justify-center text-[13px] font-bold shrink-0">
                    {classDetails?.classTeacher?.name?.charAt(0) || 'T'}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-800 truncate">
                      {classDetails?.classTeacher?.name || 'Unassigned'}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      Class Teacher • {classDetails?.classTeacher?.email || 'N/A'}
                    </div>
                  </div>
                </div>
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[#EBF4FF] text-[#1A6EC4]">
                  Class Teacher
                </span>
              </div>

              {classDetails?.subjects?.map((sub, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded bg-slate-100 text-slate-600 flex items-center justify-center text-[12px] shrink-0">
                      <FaBook />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-slate-800 truncate">
                        {sub.teacher?.name || 'TBA'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{sub.subName}</div>
                    </div>
                  </div>
                  <FaChalkboardTeacher className="text-slate-300 shrink-0" size={14} />
                </div>
              ))}
            </div>
          </DashboardPanel>

          {student.bus && (
            <DashboardPanel
              title="Transport Details & Live Widget"
              rightSlot={
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('/student/bus-track')}
                    className="px-2.5 py-1 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FaBus size={11} /> Track Live Bus
                  </button>
                  {hasTransportAccess &&
                    (isEditingNickname ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={busNickname}
                      onChange={(e) => setBusNickname(e.target.value)}
                      className="px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px] w-32 outline-none"
                      placeholder="Nickname..."
                    />
                    <button
                      onClick={handleUpdateNickname}
                      className="p-1.5 bg-[#1A6EC4] text-white rounded cursor-pointer"
                    >
                      <Save size={12} />
                    </button>
                    <button
                      onClick={() => setIsEditingNickname(false)}
                      className="p-1.5 bg-slate-200 text-slate-600 rounded cursor-pointer"
                    >
                      <FaTimes size={11} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsEditingNickname(true)}
                    className="flex items-center gap-1 text-[11.5px] font-medium text-[#1A6EC4] hover:underline cursor-pointer"
                  >
                    <Edit2 size={11} /> {busNickname || 'Set Nickname'}
                  </button>
                ))}
                </div>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
                <div className="p-3 rounded bg-slate-50 border border-slate-200/70">
                  <div className="text-[10.5px] text-slate-400 uppercase flex items-center gap-1">
                    <FaBus /> Vehicle ID
                  </div>
                  <div className="font-semibold text-slate-800 mt-1">
                    #{student.bus.busNumber}
                  </div>
                </div>
                <div
                  onClick={() => setShowRouteModal(true)}
                  className="p-3 rounded bg-slate-50 border border-slate-200/70 hover:bg-amber-50/40 cursor-pointer transition"
                >
                  <div className="text-[10.5px] text-slate-400 uppercase flex items-center gap-1">
                    <FaMapMarkerAlt /> Assigned Route
                  </div>
                  <div className="font-semibold text-[#1A6EC4] mt-1">
                    {student.bus.route} (View Stops)
                  </div>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200/70">
                  <div className="text-[10.5px] text-slate-400 uppercase flex items-center gap-1">
                    <FaUserTie /> Operator
                  </div>
                  <div className="font-semibold text-slate-800 mt-1 truncate">
                    {student.bus.driver?.name || 'Assigning...'}
                  </div>
                  {student.bus.driver?.phone && (
                    <div className="text-[11px] text-slate-500">{student.bus.driver.phone}</div>
                  )}
                </div>
              </div>
            </DashboardPanel>
          )}
        </div>

        <div className="space-y-5">
          <DashboardPanel
            title="Performance & Recent Feedback"
            rightSlot={
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-bold text-slate-800">
                  {student.averageRating || 0}/5
                </span>
                {renderStars(student.averageRating || 0)}
              </div>
            }
          >
            {student.reviews && student.reviews.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {[...student.reviews]
                  .reverse()
                  .slice(0, 4)
                  .map((review, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedReview(review)}
                      className="py-2.5 hover:bg-slate-50 px-2 -mx-2 rounded cursor-pointer transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-slate-800">
                          {review.reviewer?.name || 'Faculty'}
                        </span>
                        {renderStars(review.rating)}
                      </div>
                      <p className="text-[12px] text-slate-600 line-clamp-2 mt-0.5 italic">
                        "{review.comment}"
                      </p>
                      <span className="text-[10.5px] text-slate-400">
                        {new Date(review.date).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="py-6 text-center text-[13px] text-slate-400">
                No faculty feedback reviews yet.
              </div>
            )}
          </DashboardPanel>

          <DashboardPanel
            title="Bulletins & Upcoming Events"
            rightSlot={
              <div className="flex items-center gap-1.5">
                <select
                  value={eventTypeFilter}
                  onChange={(e) => setEventTypeFilter(e.target.value)}
                  className="px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px] text-slate-700 outline-none cursor-pointer"
                >
                  <option value="All">All Types</option>
                  <option value="Event">Event</option>
                  <option value="Holiday">Holiday</option>
                  <option value="Exam">Exam Info</option>
                  <option value="Meeting">Meeting</option>
                  <option value="Celebration">Celebration</option>
                </select>
                <select
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value)}
                  className="px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px] text-slate-700 outline-none cursor-pointer"
                >
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                </select>
              </div>
            }
          >
            <div className="space-y-4">
              {notices.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <FaBullhorn className="text-orange-500" /> Latest Notices
                  </h4>
                  <div className="divide-y divide-slate-100 border border-slate-200/80 rounded">
                    {notices.slice(0, 3).map((notice) => (
                      <div
                        key={notice._id}
                        onClick={() => setSelectedNotice(notice)}
                        className="px-3.5 py-2.5 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3"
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
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                  <FaCalendarAlt className="text-[#1A6EC4]" /> Events & Activities
                </h4>
                {filteredEvents.length > 0 ? (
                  <div className="divide-y divide-slate-100 border border-slate-200/80 rounded max-h-56 overflow-y-auto">
                    {filteredEvents.map((event, idx) => (
                      <div
                        key={idx}
                        onClick={() =>
                          event.itemType === 'Exam'
                            ? setSelectedExam(event)
                            : setSelectedEvent(event)
                        }
                        className="px-3.5 py-2.5 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-slate-800 truncate">
                            {event.title}
                          </div>
                          <div className="text-[11.5px] text-slate-500 truncate">
                            {event.description}
                          </div>
                        </div>
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[#EBF4FF] text-[#1A6EC4] shrink-0">
                          {new Date(event.date).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12.5px] text-slate-400 py-3 text-center">
                    No events scheduled in this range.
                  </p>
                )}
              </div>
            </div>
          </DashboardPanel>
        </div>
      </div>
    </div>
  );
};

export default StudentHome;
