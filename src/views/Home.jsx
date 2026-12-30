'use client';

import React, { useState, useEffect } from 'react';
import { Link, useNavigate, safeStorage } from '@/lib/routerCompat';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaSchool,
  FaPaperPlane,
  FaChevronLeft,
  FaChevronRight,
  FaClock,
  FaBook,
  FaBullhorn,
  FaCalendarAlt,
  FaExternalLinkAlt,
  FaInfoCircle,
  FaTimes,
  FaLayerGroup,
  FaEye,
  FaBullseye,
  FaQuoteLeft,
  FaFilePdf,
  FaWifi,
  FaLaptopCode,
  FaMicroscope,
  FaMusic,
  FaBasketballBall,
  FaCertificate,
  FaMobileAlt,
  FaGamepad,
  FaRocket,
} from 'react-icons/fa';
import { Users, GraduationCap, Award, Layers } from 'lucide-react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const MotionDiv = motion.div;
const PRINCIPAL_MESSAGE_PREVIEW_WORDS = 25;

const fallbackPrincipalMessage = {
  name: 'Dr. Alaric Vance',
  designation: 'Institutional Principal',
  image:
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80',
  message:
    'Education is not merely the accumulation of facts, but the training of the mind to think beyond the horizon. We are dedicated to this journey of discovery.',
};

const getWordPreview = (text, wordLimit = PRINCIPAL_MESSAGE_PREVIEW_WORDS) => {
  const words = text.trim().split(/\s+/);
  return {
    preview: words.length > wordLimit ? `${words.slice(0, wordLimit).join(' ')}...` : text,
    hasMore: words.length > wordLimit,
  };
};

const Home = ({ initialCarousel = [] }) => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [carouselItems, setCarouselItems] = useState(initialCarousel);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [upcomingItems, setUpcomingItems] = useState([]);
  const [loadingUpcoming, setLoadingUpcoming] = useState(false);
  const [upcomingFilter, setUpcomingFilter] = useState('month');
  const [selectedItem, setSelectedItem] = useState(null);
  const [showProspectusPreview, setShowProspectusPreview] = useState(false);
  const [principalMessage, setPrincipalMessage] = useState(fallbackPrincipalMessage);
  const [showPrincipalMessage, setShowPrincipalMessage] = useState(false);

  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      const userString = safeStorage.getItem('user');
      setUser(userString ? JSON.parse(userString) : null);
    } catch {
      setUser(null);
    }
  }, []);

  const [allExams, setAllExams] = useState([]);
  const [selectedExamCode, setSelectedExamCode] = useState('');
  const [loadingUniversal, setLoadingUniversal] = useState(false);
  const [selectedExamDetail, setSelectedExamDetail] = useState(null);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const carouselRes = await api.get('/management/carousel/all');
        setCarouselItems(carouselRes.data);
      } catch {
        // Ignore optional carousel fetch errors on fresh instances
      }
      setPrincipalMessage(fallbackPrincipalMessage);
    };
    fetchInitialData();
  }, []);

  useEffect(() => {
    const token = safeStorage.getItem('token');
    if (!user || !token) return;
    const fetchUpcoming = async () => {
      setLoadingUpcoming(true);
      try {
        const eventsRes = await api.get('/events/getall');
        let examsRes = { data: [] };

        if (user.role === 'Student') {
          let classId = user.sClass?._id || user.sClass || safeStorage.getItem('classId');
          if (!classId) {
            try {
              const profile = await api.get('/student/profile');
              if (profile.data?.sClass?._id) {
                classId = profile.data.sClass._id;
                safeStorage.setItem('classId', classId);
                safeStorage.setItem('studentId', profile.data._id);
              }
            } catch (e) {
              console.error('Profile fetch failed', e);
            }
          }
          if (classId) examsRes = await api.get(`/exam/${classId}`);
        } else {
          examsRes = await api.get('/exam/all');
        }

        const allEvents = (eventsRes.data || []).map((e) => ({ ...e, itemType: 'Event' }));
        const examsList = (examsRes.data || []).map((e) => ({ ...e, itemType: 'Exam' }));
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const filterDate = new Date();
        if (upcomingFilter === 'week') filterDate.setDate(today.getDate() + 7);
        else filterDate.setMonth(today.getMonth() + 1);

        const combined = [...allEvents, ...examsList]
          .filter((item) => {
            const d = new Date(item.date);
            return d >= today && d <= filterDate;
          })
          .sort((a, b) => new Date(a.date) - new Date(b.date));

        setUpcomingItems(combined);
      } catch (err) {
        console.error('Failed to fetch upcoming items', err);
      } finally {
        setLoadingUpcoming(false);
      }
    };

    const fetchUniversalExams = async () => {
      setLoadingUniversal(true);
      try {
        const res = await api.get('/exam/all');
        setAllExams(res.data);
        const codes = [...new Set(res.data.map((e) => e.examCode))].filter(Boolean);
        if (codes.length > 0) {
          setSelectedExamCode((prev) => prev || codes[0]);
        }
      } catch (err) {
        console.error('Failed to fetch universal exams', err);
      } finally {
        setLoadingUniversal(false);
      }
    };

    fetchUpcoming();
    fetchUniversalExams();
  }, [user, upcomingFilter]);

  useEffect(() => {
    if (carouselItems.length > 0) {
      const timer = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % carouselItems.length);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [carouselItems]);

  const getUniversalTableData = () => {
    if (!selectedExamCode) return { dates: [], rows: [] };
    const filteredExams = allExams.filter((e) => e.examCode === selectedExamCode);
    const uniqueDates = [
      ...new Set(filteredExams.map((e) => new Date(e.date).toISOString().split('T')[0])),
    ].sort();

    const classMap = {};
    filteredExams.forEach((e) => {
      const classId = e.sClass?._id;
      if (!classId) return;
      if (!classMap[classId]) {
        classMap[classId] = {
          name: `${e.sClass.grade}-${e.sClass.section}`,
          dates: {},
        };
      }
      classMap[classId].dates[new Date(e.date).toISOString().split('T')[0]] = {
        type: e.type || 'Main Exam',
        subject: e.subject,
        name: e.name,
        time: e.time || '09:00 AM',
        shift: e.shift || 'Morning',
        maxMarks: e.maxMarks,
        syllabus: e.syllabus,
        classDetails: `${e.sClass.grade}-${e.sClass.section}`,
        date: e.date,
      };
    });

    return { dates: uniqueDates, rows: Object.values(classMap) };
  };

  const handleSend = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/comms/send', { ...formData, type: 'Contact' });
      toast.success('Message sent! We will contact you soon.');
      setFormData({ name: '', email: '', message: '' });
    } catch {
      toast.error('Failed to send message');
    }
  };

  const handleMoreDetail = (item) => {
    if (item.itemType === 'Exam') {
      if (user?.role === 'Student') {
        const studentClassId =
          user.sClass?._id || user.sClass || safeStorage.getItem('classId');
        const examClassId = item.sClass?._id || item.sClass;
        if (studentClassId && examClassId && studentClassId !== examClassId) {
          toast.error('This exam does not belong to your class.');
          return;
        }
      }
      navigate('/student/exams');
    } else {
      setSelectedItem(item);
    }
  };

  const academicYear = '2026-2027';
  const principalMessagePreview = getWordPreview(principalMessage.message);

  return (
    <div className="min-h-screen bg-[#F2F5F8] flex flex-col">
      <div className="max-w-7xl w-full mx-auto px-4 md:px-6 py-6 space-y-8">
        {/* Hero Carousel + Title */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7">
            {carouselItems.length > 0 ? (
              <div className="h-[300px] md:h-[360px] relative rounded-md overflow-hidden border border-slate-200 shadow-sm group bg-slate-900">
                <AnimatePresence mode="wait">
                  <MotionDiv
                    key={currentIndex}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-0"
                  >
                    <img
                      src={carouselItems[currentIndex].image}
                      alt={carouselItems[currentIndex].title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A4A8F]/95 via-[#0A4A8F]/35 to-transparent flex flex-col justify-end p-6 text-left">
                      <span className="inline-block w-fit px-2.5 py-0.5 bg-[#F2A900] text-white rounded text-[10.5px] font-bold uppercase tracking-wider mb-2">
                        Featured Highlight
                      </span>
                      <h2 className="text-white text-[20px] md:text-[26px] font-bold leading-tight">
                        {carouselItems[currentIndex].title}
                      </h2>
                      <p className="text-white/85 text-[13px] mt-1 line-clamp-2 max-w-xl">
                        {carouselItems[currentIndex].subtitle}
                      </p>
                    </div>
                  </MotionDiv>
                </AnimatePresence>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex(
                      (prev) => (prev - 1 + carouselItems.length) % carouselItems.length
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-black/35 hover:bg-black/60 rounded-full text-white transition cursor-pointer"
                >
                  <FaChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((prev) => (prev + 1) % carouselItems.length)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-black/35 hover:bg-black/60 rounded-full text-white transition cursor-pointer"
                >
                  <FaChevronRight size={14} />
                </button>

                <div className="absolute bottom-3 right-4 flex gap-1.5">
                  {carouselItems.map((_, i) => (
                    <button
                      type="button"
                      key={i}
                      onClick={() => setCurrentIndex(i)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        currentIndex === i ? 'bg-[#F2A900] w-7' : 'bg-white/40 w-2.5'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-[300px] md:h-[360px] bg-gradient-to-br from-[#0A4A8F] to-[#1877D2] rounded-md border border-[#0A4A8F] flex flex-col items-center justify-center text-white p-8 text-center relative overflow-hidden">
                <FaSchool className="text-white/15 absolute -right-6 -bottom-6" size={180} />
                <div className="w-12 h-12 rounded bg-[#F2A900] flex items-center justify-center mb-4">
                  <FaSchool size={24} />
                </div>
                <h2 className="text-[22px] font-bold">Smart Academic Ecosystem</h2>
                <p className="text-[13.5px] text-white/80 mt-1.5 max-w-md">
                  Unified digital portal for attendance, exams, homework, payroll, and school cells.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white rounded-md border border-slate-200 shadow-xs p-6 md:p-7 flex flex-col justify-between text-left">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded bg-[#F0F7FF] text-[#1A6EC4] text-[11px] font-semibold uppercase tracking-wider mb-3">
                Academic Session {academicYear}
              </span>
              <h1 className="text-[26px] md:text-[32px] font-bold text-slate-900 leading-tight tracking-tight">
                Empowering Minds,{' '}
                <span className="text-[#1A6EC4]">Shaping Futures</span>
              </h1>
              <p className="text-[13.5px] text-slate-600 mt-3 leading-relaxed">
                Welcome to the digital heart of our institution. A unified, high-performance platform connecting students, faculty, parents, and campus cells.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {!user ? (
                <>
                  <Link
                    to="/login"
                    className="px-5 py-2.5 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[13px] font-semibold transition"
                  >
                    Portal Login
                  </Link>
                  <Link
                    to="/register"
                    className="px-5 py-2.5 bg-[#F2A900] hover:bg-[#dc9900] text-white rounded text-[13px] font-semibold transition"
                  >
                    Staff / Admin Register
                  </Link>
                </>
              ) : (
                <Link
                  to="/calendar"
                  className="px-5 py-2.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[13px] font-semibold transition"
                >
                  Open Academic Calendar
                </Link>
              )}
              <Link
                to="/notices"
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[13px] font-semibold transition"
              >
                Notice Board
              </Link>
            </div>
          </div>
        </div>

        {/* 4-Column Dashboard-Style Metric Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-left">
          <KpiGradientCard
            variant="teal"
            title="Active Scholars"
            value="1,200+"
            subtitle="Enrolled Across All Grades"
            icon={GraduationCap}
          />
          <KpiGradientCard
            variant="coral"
            title="Faculty Members"
            value="85+"
            subtitle="Dedicated Subject Educators"
            icon={Users}
          />
          <KpiGradientCard
            variant="royal"
            title="CAMPUS SHINES"
            description="100% digital logs across attendance, exams, homework, and fee transparency."
            icon={Award}
          />
          <KpiGradientCard
            variant="amber"
            title="Extended Clubs : 25+"
            chartPoints={[7.2, 8.1, 8.5, 9.2]}
          />
        </div>

        {/* Logged-in User Upcoming Schedule & Universal Exam Timetable (Above Vision) */}
        {user && (
          <div className="space-y-5 text-left">
            <DashboardPanel
              title="Your Upcoming Schedule"
              rightSlot={
                <div className="flex bg-white border border-slate-200 rounded p-0.5">
                  <button
                    type="button"
                    onClick={() => setUpcomingFilter('week')}
                    className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer ${
                      upcomingFilter === 'week'
                        ? 'bg-[#1A6EC4] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Next 7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpcomingFilter('month')}
                    className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer ${
                      upcomingFilter === 'month'
                        ? 'bg-[#1A6EC4] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    This Month
                  </button>
                </div>
              }
            >
              {loadingUpcoming ? (
                <div className="py-10 text-center text-[13px] text-slate-400">
                  Syncing calendar...
                </div>
              ) : upcomingItems.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {upcomingItems.slice(0, 6).map((item) => (
                    <div
                      key={`${item.itemType}-${item._id}`}
                      onClick={() => handleMoreDetail(item)}
                      className="p-4 rounded border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-[#1A6EC4] transition cursor-pointer flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span
                            className={`inline-block text-[10.5px] font-semibold px-2 py-0.5 rounded mb-1 ${
                              item.itemType === 'Exam'
                                ? 'bg-rose-50 text-rose-600'
                                : 'bg-[#EBF4FF] text-[#1A6EC4]'
                            }`}
                          >
                            {item.itemType}
                          </span>
                          <h4 className="text-[14px] font-semibold text-slate-800 truncate">
                            {item.title || item.subject}
                          </h4>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[16px] font-bold text-slate-800 leading-none">
                            {new Date(item.date).getDate()}
                          </div>
                          <div className="text-[10px] text-slate-400 uppercase mt-0.5">
                            {new Date(item.date).toLocaleString('default', { month: 'short' })}
                          </div>
                        </div>
                      </div>
                      <p className="text-[12px] text-slate-500 line-clamp-2">
                        {item.description || item.name || 'Scheduled campus activity.'}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <FaClock size={11} /> {item.time || 'Full Day'}
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/gallery?category=${item.title || item.subject}`}
                            onClick={(e) => e.stopPropagation()}
                            className="hover:text-[#1A6EC4]"
                          >
                            <FaExternalLinkAlt size={11} />
                          </Link>
                          <FaInfoCircle size={12} className="text-[#1A6EC4]" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-[13px] text-slate-400">
                  Your schedule is clear for this period.
                </div>
              )}
            </DashboardPanel>

            <DashboardPanel
              title="Universal Exam Timetable"
              rightSlot={
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] font-medium text-slate-500">Cycle:</span>
                  <select
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[12px] font-semibold text-[#1A6EC4] outline-none cursor-pointer"
                    value={selectedExamCode}
                    onChange={(e) => setSelectedExamCode(e.target.value)}
                  >
                    {[...new Set(allExams.map((e) => e.examCode))]
                      .filter(Boolean)
                      .map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                  </select>
                </div>
              }
            >
              {loadingUniversal ? (
                <div className="py-10 text-center text-[13px] text-slate-400">
                  Building schedule matrix...
                </div>
              ) : (() => {
                const { dates: tableDates, rows: tableRows } = getUniversalTableData();
                if (tableDates.length === 0) {
                  return (
                    <div className="py-10 text-center text-[13px] text-slate-400">
                      No active exam cycle selected or found.
                    </div>
                  );
                }
                return (
                  <div className="overflow-x-auto border border-slate-200 rounded">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="bg-[#0A4A8F] text-white">
                          <th className="py-3 px-4 text-[11.5px] font-semibold uppercase tracking-wider border-r border-white/10 sticky left-0 bg-[#0A4A8F] z-10">
                            Class \ Date
                          </th>
                          {tableDates.map((d) => (
                            <th
                              key={d}
                              className="py-3 px-4 text-center border-r border-white/10 min-w-[140px]"
                            >
                              <div className="text-[10px] uppercase opacity-75">
                                {new Date(d).toLocaleDateString('en-US', { weekday: 'short' })}
                              </div>
                              <div className="text-[12px] font-semibold text-[#F2A900]">
                                {new Date(d).toLocaleDateString()}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {tableRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-semibold text-[13px] text-slate-800 border-r border-slate-200 sticky left-0 bg-white z-10">
                              {row.name}
                            </td>
                            {tableDates.map((d) => (
                              <td
                                key={d}
                                className="p-2 border-r border-slate-200 text-center"
                              >
                                {row.dates[d] ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedExamDetail(row.dates[d])}
                                    className="w-full p-2 rounded hover:bg-[#F0F7FF] transition cursor-pointer"
                                  >
                                    <div className="text-[12.5px] font-semibold text-[#1A6EC4]">
                                      {row.dates[d].subject}
                                    </div>
                                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                                      {row.dates[d].time} • {row.dates[d].shift}
                                    </div>
                                  </button>
                                ) : (
                                  <span className="text-slate-300 text-xs">—</span>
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
            </DashboardPanel>
          </div>
        )}

        {/* Vision, Goal & Principal's Word */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-left">
          <DashboardPanel title="Our Vision">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded bg-[#F0F7FF] text-[#1A6EC4] shrink-0">
                <FaEye size={18} />
              </div>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                To cultivate a dynamic learning environment where innovation meets tradition, nurturing students to become global leaders who act with integrity and wisdom.
              </p>
            </div>
          </DashboardPanel>

          <DashboardPanel title="Institutional Goal">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded bg-emerald-50 text-[#26BFA3] shrink-0">
                <FaBullseye size={18} />
              </div>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Providing 100% digital transparency, achieving 98% student placement in top universities, and fostering a culture of continuous skill-based excellence.
              </p>
            </div>
          </DashboardPanel>

          <div className="bg-[#0A4A8F] rounded-md p-5 text-white shadow-xs relative overflow-hidden flex flex-col justify-between">
            <FaQuoteLeft className="absolute -top-2 -right-2 text-white/10 text-[76px]" />
            <div className="relative z-10 flex items-center gap-3 mb-3">
              <img
                src={principalMessage.image}
                alt="Principal"
                className="w-11 h-11 rounded-full object-cover border-2 border-[#F2A900]"
              />
              <div>
                <p className="font-semibold text-[14.5px] leading-tight">
                  {principalMessage.name}
                </p>
                <p className="text-[11px] text-[#F2A900] font-semibold uppercase tracking-wider mt-0.5">
                  {principalMessage.designation}
                </p>
              </div>
            </div>
            <p className="relative z-10 text-[12.5px] text-white/85 italic leading-relaxed">
              "{principalMessagePreview.preview}"
            </p>
            {principalMessagePreview.hasMore && (
              <button
                type="button"
                onClick={() => setShowPrincipalMessage(true)}
                className="relative z-10 mt-3 w-fit text-[11.5px] font-semibold text-[#F2A900] hover:underline cursor-pointer"
              >
                Read Full Message →
              </button>
            )}
          </div>
        </div>

        {/* Explore Portal Quick Links */}
        <DashboardPanel title="Explore Campus Portal">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            <QuickLink
              to="/wall-of-fame"
              label="Wall of Fame"
              accent="border-l-4 border-[#F2A900] hover:bg-amber-50/40"
            />
            <QuickLink
              to="/achievements"
              label="Achievements"
              accent="border-l-4 border-[#26BFA3] hover:bg-emerald-50/40"
            />
            <QuickLink
              to="/gallery"
              label="Gallery"
              accent="border-l-4 border-[#1A6EC4] hover:bg-[#F0F7FF]"
            />
            <QuickLink
              to="/calendar"
              label="Calendar"
              accent="border-l-4 border-[#0A4A8F] hover:bg-slate-50"
            />
            <QuickLink
              to="/notices"
              label="Notices"
              accent="border-l-4 border-[#FF6080] hover:bg-rose-50/40"
            />
          </div>
        </DashboardPanel>

        {/* Prospectus Banner */}
        <div className="bg-gradient-to-r from-[#0A4A8F] to-[#1877D2] rounded-md p-6 md:p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="space-y-3 text-left max-w-xl">
            <span className="inline-block px-2.5 py-0.5 bg-[#F2A900] text-white rounded text-[10.5px] font-bold uppercase tracking-wider">
              Academic Brochure {academicYear}
            </span>
            <h2 className="text-[22px] md:text-[26px] font-bold leading-tight">
              Download Our Official Prospectus
            </h2>
            <p className="text-[13px] text-white/85 leading-relaxed">
              Get a detailed look into our curriculum, faculty profiles, and the vibrant campus life that awaits you.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowProspectusPreview(true)}
                className="px-4 py-2 bg-white text-[#0A4A8F] rounded text-[12.5px] font-semibold hover:bg-slate-100 transition flex items-center gap-2 cursor-pointer"
              >
                <FaFilePdf size={13} /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => setShowProspectusPreview(true)}
                className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white rounded text-[12.5px] font-semibold transition flex items-center gap-2 border border-white/25 cursor-pointer"
              >
                <FaEye size={13} /> Instant Preview
              </button>
            </div>
          </div>
          <div
            onClick={() => setShowProspectusPreview(true)}
            className="w-36 md:w-44 aspect-[3/4] bg-white rounded p-1.5 shadow-md cursor-pointer hover:scale-[1.02] transition shrink-0"
          >
            <img
              src="https://images.unsplash.com/photo-1544640808-32ca72ac7f37?auto=format&fit=crop&q=80"
              alt="Brochure Cover"
              className="w-full h-full object-cover rounded-sm"
            />
          </div>
        </div>

        {/* Premier Infrastructure & Extended Learning */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-left">
          <DashboardPanel title="Premier Infrastructure" className="lg:col-span-7">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FacilityCard
                icon={<FaWifi size={17} />}
                title="Giga-Fiber Campus"
                desc="Seamless high-speed internet across 100% of campus premises."
              />
              <FacilityCard
                icon={<FaLaptopCode size={17} />}
                title="Modern IT Labs"
                desc="Latest workstation nodes with high-end graphical processing units."
              />
              <FacilityCard
                icon={<FaMicroscope size={17} />}
                title="Advanced Science Hub"
                desc="Integrated physics, chemistry, and biology research wings."
              />
              <FacilityCard
                icon={<FaBook size={17} />}
                title="Digital Library"
                desc="Access to 50,000+ e-journals and physical academic volumes."
              />
              <FacilityCard
                icon={<FaMusic size={17} />}
                title="Arts & Performance"
                desc="Dedicated sound-proof studios for music, dance, and theater."
              />
              <FacilityCard
                icon={<FaBasketballBall size={17} />}
                title="Olympic Sports Wing"
                desc="All-weather synthetic tracks and multi-sport indoor arenas."
              />
              <FacilityCard
                icon={<FaSchool size={17} />}
                title="Smart Classrooms"
                desc="Interactive panels and collaborative classroom layouts."
              />
              <FacilityCard
                icon={<FaLayerGroup size={17} />}
                title="Hybrid Auditorium"
                desc="1500+ seating capacity with 4K projection and live streaming."
              />
            </div>
          </DashboardPanel>

          <DashboardPanel title="Extended Learning & Skill-Up" className="lg:col-span-5">
            <div className="space-y-3">
              <div className="p-3.5 rounded bg-[#F0F7FF] border border-[#CFE4FB] flex items-start gap-3">
                <FaMobileAlt className="text-[#1A6EC4] mt-0.5 shrink-0" size={18} />
                <div>
                  <div className="text-[12.5px] font-semibold text-[#0A4A8F]">
                    Platform Update v2.4
                  </div>
                  <p className="text-[12px] text-slate-600 mt-0.5">
                    Web & PWA portal live with offline sync and real-time transparency logs.
                  </p>
                </div>
              </div>
              <ExtraProgramCard
                icon={<FaRocket size={15} />}
                title="Monthly Skill-Labs"
                type="ONLINE / OFFLINE"
                desc="Saturday sessions on Robotics, AI Ethics, and Creative Writing."
              />
              <ExtraProgramCard
                icon={<FaGamepad size={15} />}
                title="Monthly Brain-Quiz"
                type="GAMIFIED"
                desc="Inter-class trivia and logic challenges for student rewards."
              />
              <ExtraProgramCard
                icon={<FaMusic size={15} />}
                title="Extracurriculars"
                type="WEEKLY"
                desc="30+ clubs ranging from Astronomy to Zen Meditation and Gardening."
              />
              <ExtraProgramCard
                icon={<FaCertificate size={15} />}
                title="Certifications"
                type="PROFESSIONAL"
                desc="Partnered workshops and skill credits with industry experts."
              />
            </div>
          </DashboardPanel>
        </div>

        {/* Contact Section */}
        <div className="bg-white rounded-md border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-12 text-left">
          <div className="md:col-span-5 bg-[#0A4A8F] text-white p-6 md:p-8 flex flex-col justify-between">
            <div>
              <h2 className="text-[20px] font-bold">Get In Touch</h2>
              <p className="text-[13px] text-white/80 mt-1.5">
                Have questions about admissions or campus operations? Our team will reach out.
              </p>
            </div>
            <div className="space-y-3 mt-6 text-[13px] text-white/90">
              <div>📍 123 Education Lane, Digital City</div>
              <div>📞 +1 234 567 890</div>
              <div>✉️ info@edumanage.com</div>
            </div>
          </div>

          <form onSubmit={handleSend} className="md:col-span-7 p-6 md:p-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="John Doe"
                  required
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded w-full text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="john@example.com"
                  required
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded w-full text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                Your Inquiry
              </label>
              <textarea
                placeholder="How can we help you today?"
                rows="3"
                required
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded w-full text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              ></textarea>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white text-[13px] font-semibold rounded transition inline-flex items-center gap-2 cursor-pointer"
            >
              <FaPaperPlane size={12} /> Send Message
            </button>
          </form>
        </div>
      </div>

      {/* Prospectus Preview Modal */}
      <AnimatePresence>
        {showProspectusPreview && (
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-slate-900/60 backdrop-blur-xs flex justify-center modal-overlay-safe"
            onClick={() => setShowProspectusPreview(false)}
          >
            <div
              className="bg-white w-full max-w-2xl h-[70vh] rounded-md shadow-2xl overflow-hidden relative flex flex-col items-center justify-center p-8 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowProspectusPreview(false)}
                className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <FaTimes size={16} />
              </button>
              <FaFilePdf size={48} className="text-rose-500 mb-4" />
              <h3 className="text-[18px] font-bold text-slate-800">
                Academic Prospectus {academicYear}
              </h3>
              <p className="text-[13px] text-slate-500 mt-1">
                Previewing institutional brochure & academic handbook...
              </p>
              <div className="mt-5 px-5 py-2 bg-[#0A4A8F] text-white rounded text-[12px] font-semibold">
                Page 1 of 42
              </div>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Principal Message Modal */}
      <AnimatePresence>
        {showPrincipalMessage && (
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[180] bg-slate-900/60 backdrop-blur-xs flex justify-center modal-overlay-safe"
            onClick={() => setShowPrincipalMessage(false)}
          >
            <div
              className="bg-white w-full max-w-xl rounded-md shadow-2xl overflow-hidden relative p-6 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowPrincipalMessage(false)}
                className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <FaTimes size={14} />
              </button>
              <div className="flex items-center gap-3 mb-4">
                <img
                  src={principalMessage.image}
                  alt="Principal"
                  className="w-12 h-12 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <h2 className="text-[16px] font-bold text-slate-900">
                    {principalMessage.name}
                  </h2>
                  <p className="text-[11px] font-semibold text-[#1A6EC4] uppercase">
                    {principalMessage.designation}
                  </p>
                </div>
              </div>
              <p className="text-[13.5px] text-slate-600 italic leading-relaxed">
                "{principalMessage.message}"
              </p>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Event Details Modal */}
      <AnimatePresence>
        {selectedItem && (
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-xs flex justify-center modal-overlay-safe"
            onClick={() => setSelectedItem(null)}
          >
            <div
              className="bg-white w-full max-w-lg rounded-md shadow-2xl overflow-hidden relative p-6 text-left space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setSelectedItem(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <FaTimes size={14} />
              </button>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="px-2.5 py-1 rounded bg-[#EBF4FF] text-[#1A6EC4]">
                  {selectedItem.itemType} Log
                </span>
                <span className="text-slate-400">
                  {new Date(selectedItem.date).toLocaleDateString()}
                </span>
              </div>
              <h3 className="text-[18px] font-bold text-slate-900">
                {selectedItem.title || selectedItem.subject}
              </h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                {selectedItem.description || selectedItem.name}
              </p>
              {selectedItem.instructions && (
                <div className="p-3 bg-slate-50 rounded border border-slate-200 text-[12.5px] text-slate-600">
                  {selectedItem.instructions}
                </div>
              )}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-[12px] font-medium text-slate-600 flex items-center gap-1.5">
                  <FaClock size={12} /> {selectedItem.time || 'Full Day'}
                </span>
                <button
                  onClick={() => navigate('/calendar')}
                  className="px-4 py-2 bg-[#1A6EC4] text-white rounded text-[12px] font-semibold hover:bg-[#0A4A8F] transition cursor-pointer"
                >
                  Open Calendar
                </button>
              </div>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Universal Exam Details Modal */}
      <AnimatePresence>
        {selectedExamDetail && (
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedExamDetail(null)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[120] flex justify-center modal-overlay-safe"
          >
            <div
              className="bg-white w-full max-w-lg rounded-md shadow-2xl overflow-hidden relative p-6 text-left space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setSelectedExamDetail(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <FaTimes size={14} />
              </button>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="px-2.5 py-1 rounded bg-[#EBF4FF] text-[#1A6EC4]">
                  {selectedExamDetail.type || 'Main Exam'}
                </span>
                <span className="text-slate-400">
                  {new Date(selectedExamDetail.date).toLocaleDateString('en-US', {
                    weekday: 'short',
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <div>
                <h3 className="text-[18px] font-bold text-slate-900">
                  {selectedExamDetail.subject}
                </h3>
                <p className="text-[12px] text-slate-500">
                  {selectedExamDetail.name} • Class {selectedExamDetail.classDetails}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded border border-slate-200 text-[12.5px]">
                <div>
                  <div className="text-[10.5px] text-slate-400 uppercase">Time & Shift</div>
                  <div className="font-semibold text-slate-800">
                    {selectedExamDetail.time} ({selectedExamDetail.shift})
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-slate-400 uppercase">Max Marks</div>
                  <div className="font-semibold text-slate-800">
                    {selectedExamDetail.maxMarks} Marks
                  </div>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-500 uppercase mb-1.5">
                  Syllabus Details
                </div>
                <div className="p-3.5 bg-[#F0F7FF] rounded border border-[#CFE4FB] max-h-44 overflow-y-auto space-y-1.5">
                  {selectedExamDetail.syllabus ? (
                    selectedExamDetail.syllabus
                      .split(/[,\n;]+/)
                      .map((item) => item.trim())
                      .filter(Boolean)
                      .map((line, i) => (
                        <div key={i} className="text-[12.5px] text-slate-700 flex gap-2">
                          <span className="text-[#1A6EC4]">•</span>
                          <span>{line}</span>
                        </div>
                      ))
                  ) : (
                    <p className="text-slate-400 text-[12.5px] italic">
                      No syllabus specified.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="mt-auto bg-[#0A4A8F] text-white/80 py-5 px-6 text-center text-[12px] border-t-4 border-[#F2A900]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 EduManage School Management System • All Rights Reserved</span>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="hover:text-white transition">
              Privacy Policy
            </Link>
            <Link to="/data-deletion" className="hover:text-white transition">
              Data Deletion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

const FacilityCard = ({ icon, title, desc }) => (
  <div className="p-3.5 rounded border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-[#1A6EC4] transition">
    <div className="flex items-center gap-2.5 mb-1.5">
      <div className="text-[#1A6EC4] shrink-0">{icon}</div>
      <h3 className="text-[13.5px] font-semibold text-slate-800">{title}</h3>
    </div>
    <p className="text-[12px] text-slate-500 leading-relaxed">{desc}</p>
  </div>
);

const ExtraProgramCard = ({ icon, title, type, desc }) => (
  <div className="p-3.5 rounded border border-slate-200 bg-slate-50/50 hover:bg-white transition">
    <div className="flex items-center justify-between gap-2 mb-1">
      <div className="flex items-center gap-2 text-[#0A4A8F] font-semibold text-[13px]">
        <span>{icon}</span>
        <span>{title}</span>
      </div>
      <span className="text-[10px] font-semibold bg-[#EBF4FF] text-[#1A6EC4] px-2 py-0.5 rounded">
        {type}
      </span>
    </div>
    <p className="text-[12px] text-slate-500 leading-relaxed">{desc}</p>
  </div>
);

const QuickLink = ({ to, label, accent }) => (
  <Link
    to={to}
    className={`p-3.5 rounded bg-white border border-slate-200 text-[13px] font-semibold text-slate-700 hover:text-[#1A6EC4] transition flex items-center justify-center text-center shadow-2xs ${accent}`}
  >
    {label}
  </Link>
);

export default Home;
