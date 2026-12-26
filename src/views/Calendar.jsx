'use client';

import React, { useState, useEffect } from 'react';
import {
  FaCalendarAlt,
  FaChevronLeft,
  FaChevronRight,
  FaPlus,
  FaTrash,
  FaEdit,
  FaTimes,
  FaExternalLinkAlt,
  FaInfoCircle,
  FaClock,
  FaBook,
  FaBullhorn,
} from 'react-icons/fa';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, safeStorage } from '@/lib/routerCompat';
import { DashboardPanel } from '@/components/DashboardWidgets';

const MotionDiv = motion.div;

const Calendar = ({ initialEvents = [] }) => {
  const navigate = useNavigate();
  const [events, setEvents] = useState(initialEvents);
  const [exams, setExams] = useState([]);
  const [currentDate, setCurrentDate] = useState(() => new Date(2026, 0, 1));
  const [todayDateString, setTodayDateString] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);

  const [showDayModal, setShowDayModal] = useState(false);
  const [showAddEditModal, setShowAddEditModal] = useState(false);

  const [user, setUser] = useState(null);

  useEffect(() => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setTodayDateString(now.toDateString());
    try {
      const userString = safeStorage.getItem('user');
      setUser(userString ? JSON.parse(userString) : null);
    } catch {
      setUser(null);
    }
  }, []);

  const [upcomingFilter, setUpcomingFilter] = useState('month');
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'Event',
    instructions: '',
    date: '',
  });

  const fetchData = async () => {
    try {
      const token = safeStorage.getItem('token');
      const eventsRes = await api.get('/events/getall');
      setEvents(eventsRes.data);

      if (token && user) {
        try {
          const examsRes = await api.get('/exam/all');
          setExams(examsRes.data);
        } catch {
          setExams([]);
        }
      } else {
        setExams([]);
      }
    } catch {
      console.error('Failed to fetch calendar data');
    }
  };

  useEffect(() => {
    let active = true;
    const token = safeStorage.getItem('token');

    api
      .get('/events/getall')
      .then((eventsRes) => {
        if (active) setEvents(eventsRes.data);
      })
      .catch(() => console.error('Failed to fetch events'));

    if (token && user) {
      api
        .get('/exam/all')
        .then((examsRes) => {
          if (active) setExams(examsRes.data);
        })
        .catch(() => {
          if (active) setExams([]);
        });
    }

    return () => {
      active = false;
    };
  }, [user]);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handleDateClick = (day) => {
    const clickedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    const offset = clickedDate.getTimezoneOffset();
    const adjustedDate = new Date(clickedDate.getTime() - offset * 60 * 1000);
    setSelectedDate(adjustedDate);
    setShowDayModal(true);
  };

  const handleAddItem = () => {
    setEditingItem(null);
    const dateVal = selectedDate
      ? selectedDate.toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    setFormData({
      title: '',
      description: '',
      type: 'Event',
      instructions: '',
      date: dateVal,
    });
    setShowAddEditModal(true);
  };

  const handleEditItem = (item) => {
    setEditingItem(item);
    setFormData({
      ...item,
      date: new Date(item.date).toISOString().split('T')[0],
    });
    setShowAddEditModal(true);
  };

  const handleDeleteItem = async (id) => {
    if (!window.confirm('Are you sure you want to delete this event?')) return;
    try {
      await api.delete(`/events/delete/${id}`);
      toast.success('Event deleted');
      fetchData();
    } catch {
      toast.error('Failed to delete event');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await api.put(`/events/update/${editingItem._id}`, formData);
        toast.success('Event updated successfully!');
      } else {
        await api.post('/events/create', formData);
        toast.success('Event added successfully!');
      }
      setShowAddEditModal(false);
      fetchData();
    } catch (error) {
      toast.error(
        error.response?.data?.message || `Failed to ${editingItem ? 'update' : 'add'} event`
      );
    }
  };

  const handleMoreDetail = (exam) => {
    if (user?.role === 'Student') {
      const studentClassId =
        user.sClass?._id || user.sClass || safeStorage.getItem('classId');
      const examClassId = exam.sClass?._id || exam.sClass;
      if (studentClassId && examClassId && studentClassId !== examClassId) {
        toast.error('This exam does not belong to your class.');
        return;
      }
    }
    navigate('/student/exams');
  };

  const navigateToGallery = (item) => {
    navigate(`/gallery?category=${item.title || item.subject}`);
  };

  const daysInMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0
  ).getDate();
  const firstDayOfMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  ).getDay();

  const renderCalendarDays = () => {
    const days = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(
        <div
          key={`empty-${i}`}
          className="h-20 md:h-24 bg-slate-50/70 border border-slate-200/70"
        ></div>
      );
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      const dateString = date.toDateString();
      const isToday = Boolean(todayDateString) && todayDateString === dateString;

      const dayEvents = events.filter(
        (e) => new Date(e.date).toDateString() === dateString
      );
      const dayExams = exams.filter(
        (e) => new Date(e.date).toDateString() === dateString
      );
      const allDayItems = [
        ...dayEvents.map((e) => ({ ...e, itemType: 'Event' })),
        ...dayExams.map((e) => ({ ...e, itemType: 'Exam' })),
      ];

      days.push(
        <div
          key={day}
          onClick={() => handleDateClick(day)}
          className={`h-20 md:h-24 border border-slate-200/70 p-1.5 cursor-pointer hover:bg-[#F0F7FF] transition overflow-hidden ${
            isToday ? 'bg-[#F0F7FF] ring-1 ring-inset ring-[#1A6EC4]' : 'bg-white'
          }`}
        >
          <span
            className={`text-[12px] font-semibold inline-flex items-center justify-center w-6 h-6 rounded-full ${
              isToday ? 'bg-[#1A6EC4] text-white' : 'text-slate-600'
            }`}
          >
            {day}
          </span>
          <div className="mt-1 space-y-0.5">
            {allDayItems.slice(0, 2).map((item, idx) => (
              <div
                key={idx}
                className={`text-[10px] px-1.5 py-0.5 rounded truncate text-white font-medium ${
                  item.itemType === 'Exam'
                    ? 'bg-[#FF6080]'
                    : item.type === 'Holiday'
                    ? 'bg-slate-500'
                    : 'bg-[#1A6EC4]'
                }`}
              >
                {item.title || item.subject}
              </div>
            ))}
            {allDayItems.length > 2 && (
              <div className="text-[10px] font-medium text-slate-400 px-1">
                +{allDayItems.length - 2} more
              </div>
            )}
          </div>
        </div>
      );
    }
    return days;
  };

  const getUpcomingItems = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const filterDate = new Date();
    if (upcomingFilter === 'week') filterDate.setDate(today.getDate() + 7);
    else filterDate.setMonth(today.getMonth() + 1);

    const upcomingEvents = events
      .filter((e) => {
        const d = new Date(e.date);
        return d >= today && d <= filterDate;
      })
      .map((e) => ({ ...e, itemType: 'Event' }));

    const upcomingExams = exams
      .filter((e) => {
        const d = new Date(e.date);
        return d >= today && d <= filterDate;
      })
      .map((e) => ({ ...e, itemType: 'Exam' }));

    return [...upcomingEvents, ...upcomingExams].sort(
      (a, b) => new Date(a.date) - new Date(b.date)
    );
  };

  const upcomingItems = getUpcomingItems();
  const isEditable = user?.role === 'ManagementCell' || user?.role === 'Admin';

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Main Calendar */}
        <div className="lg:col-span-7 space-y-4">
          <DashboardPanel
            title="Academic Calendar & Scheduling"
            rightSlot={
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handlePrevMonth}
                  className="w-7 h-7 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[#1A6EC4] flex items-center justify-center cursor-pointer"
                >
                  <FaChevronLeft size={11} />
                </button>
                <span className="text-[13.5px] font-semibold text-slate-800 px-2">
                  {currentDate.toLocaleString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <button
                  onClick={handleNextMonth}
                  className="w-7 h-7 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[#1A6EC4] flex items-center justify-center cursor-pointer"
                >
                  <FaChevronRight size={11} />
                </button>
              </div>
            }
          >
            <div className="border border-slate-200 rounded overflow-hidden">
              <div className="grid grid-cols-7 bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider text-center py-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7">{renderCalendarDays()}</div>
            </div>

            <div className="flex flex-wrap gap-5 mt-3 text-[11.5px] text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1A6EC4]"></span>
                <span>Events & Activities</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FF6080]"></span>
                <span>Exams & Tests</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-500"></span>
                <span>Holidays</span>
              </div>
            </div>
          </DashboardPanel>
        </div>

        {/* Right: Upcoming Schedule */}
        <div className="lg:col-span-5">
          <DashboardPanel
            title="Upcoming Schedule"
            rightSlot={
              <select
                value={upcomingFilter}
                onChange={(e) => setUpcomingFilter(e.target.value)}
                className="px-2.5 py-1 rounded bg-white border border-slate-200 text-[12px] font-medium text-slate-700 outline-none cursor-pointer"
              >
                <option value="week">This Week</option>
                <option value="month">This Month</option>
              </select>
            }
          >
            {upcomingItems.length > 0 ? (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded max-h-[540px] overflow-y-auto">
                {upcomingItems.map((item) => (
                  <div
                    key={`${item.itemType}-${item._id}`}
                    onClick={() => {
                      setSelectedDate(new Date(item.date));
                      setShowDayModal(true);
                    }}
                    className="p-3.5 bg-white hover:bg-slate-50 transition cursor-pointer flex items-start justify-between gap-3 text-left"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded flex items-center justify-center shrink-0 ${
                          item.itemType === 'Exam'
                            ? 'bg-rose-50 text-[#FF6080]'
                            : 'bg-[#F0F7FF] text-[#1A6EC4]'
                        }`}
                      >
                        {item.itemType === 'Exam' ? (
                          <FaBook size={15} />
                        ) : (
                          <FaBullhorn size={15} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-semibold text-slate-800 truncate">
                            {item.title || item.subject}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              item.itemType === 'Exam'
                                ? 'bg-rose-50 text-rose-600'
                                : 'bg-[#EBF4FF] text-[#1A6EC4]'
                            }`}
                          >
                            {item.itemType}
                          </span>
                        </div>
                        <p className="text-[12px] text-slate-500 line-clamp-1 mt-0.5">
                          {item.description || item.name || 'Scheduled activity.'}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                          <span className="flex items-center gap-1">
                            <FaClock size={10} /> {item.time || 'Full Day'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigateToGallery(item);
                            }}
                            className="text-[#26BFA3] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <FaExternalLinkAlt size={9} /> Gallery
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoreDetail(item);
                            }}
                            className="text-[#1A6EC4] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <FaInfoCircle size={10} /> Details
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[15px] font-bold text-slate-800 leading-none">
                        {new Date(item.date).getDate()}
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase mt-0.5">
                        {new Date(item.date).toLocaleString('default', { month: 'short' })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-14 text-center text-slate-400 space-y-2">
                <FaCalendarAlt size={28} className="mx-auto text-slate-300" />
                <p className="text-[13px]">No upcoming agenda found for this period.</p>
              </div>
            )}
          </DashboardPanel>
        </div>
      </div>

      {/* Day Details Popup Modal */}
      <AnimatePresence>
        {showDayModal && selectedDate && (
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex justify-center modal-overlay-safe z-[120]"
            onClick={() => setShowDayModal(false)}
          >
            <div
              className="bg-white rounded-md shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                <div>
                  <h3 className="text-[15px] font-semibold">
                    {selectedDate.toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </h3>
                  <p className="text-[11px] text-white/75">Daily Schedule Log</p>
                </div>
                <button
                  onClick={() => setShowDayModal(false)}
                  className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
                >
                  <FaTimes size={15} />
                </button>
              </div>

              <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
                {(() => {
                  const dateString = selectedDate.toDateString();
                  const dayEvents = events.filter(
                    (e) => new Date(e.date).toDateString() === dateString
                  );
                  const dayExams = exams.filter(
                    (e) => new Date(e.date).toDateString() === dateString
                  );

                  if (dayEvents.length === 0 && dayExams.length === 0) {
                    return (
                      <div className="py-10 text-center bg-slate-50 rounded border border-dashed border-slate-200 text-[13px] text-slate-400">
                        No institutional items scheduled for this date.
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-2.5 text-left">
                      {dayEvents.map((e) => (
                        <div
                          key={e._id}
                          className="p-3.5 bg-[#F0F7FF] rounded border border-[#CFE4FB] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-semibold text-slate-800 text-[13.5px]">
                              {e.title}
                            </h4>
                            <span className="text-[10.5px] font-semibold bg-white text-[#1A6EC4] px-2 py-0.5 rounded border border-[#CFE4FB]">
                              {e.type}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-slate-600">{e.description}</p>
                          <div className="flex items-center gap-3 pt-1 text-[11.5px]">
                            <button
                              onClick={() => navigateToGallery(e)}
                              className="text-[#26BFA3] font-medium hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <FaExternalLinkAlt size={9} /> Gallery
                            </button>
                            {isEditable && (
                              <>
                                <button
                                  onClick={() => handleEditItem(e)}
                                  className="text-[#1A6EC4] font-medium hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <FaEdit size={10} /> Edit
                                </button>
                                <button
                                  onClick={() => handleDeleteItem(e._id)}
                                  className="text-red-600 font-medium hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <FaTrash size={10} /> Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}

                      {dayExams.map((e) => (
                        <div
                          key={e._id}
                          className="p-3.5 bg-rose-50/70 rounded border border-rose-200 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-semibold text-slate-800 text-[13.5px]">
                              {e.subject}{' '}
                              <span className="text-rose-600 text-[12px]">({e.name})</span>
                            </h4>
                            <span className="text-[10.5px] font-semibold bg-white text-rose-600 px-2 py-0.5 rounded border border-rose-200">
                              {e.type}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-slate-500 flex items-center gap-1.5">
                            <FaClock className="text-rose-400" /> {e.time} ({e.shift})
                          </p>
                          <div className="flex items-center gap-3 text-[11.5px]">
                            <button
                              onClick={() => handleMoreDetail(e)}
                              className="text-[#1A6EC4] font-medium hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <FaInfoCircle size={10} /> Details
                            </button>
                            <button
                              onClick={() => navigateToGallery(e)}
                              className="text-[#26BFA3] font-medium hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <FaExternalLinkAlt size={9} /> Gallery
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {isEditable && (
                  <button
                    onClick={() => handleAddItem()}
                    className="w-full py-2.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FaPlus size={12} /> Add Institutional Event
                  </button>
                )}
              </div>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Add/Edit Event Modal */}
      <AnimatePresence>
        {showAddEditModal && (
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex justify-center modal-overlay-safe z-[130]"
            onClick={() => setShowAddEditModal(false)}
          >
            <div
              className="bg-white rounded-md shadow-2xl w-full max-w-md overflow-hidden border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                <h3 className="text-[15px] font-semibold">
                  {editingItem ? 'Edit' : 'Add New'} Event
                </h3>
                <button
                  onClick={() => setShowAddEditModal(false)}
                  className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
                >
                  <FaTimes size={14} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4 text-left">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                    Event Title
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                    placeholder="Annual Day, Holi Celebration..."
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                    Category Type
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="Event">Event</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Exam">Exam Info</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Celebration">Celebration</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                    rows="3"
                    placeholder="Briefly describe the event details..."
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  ></textarea>
                </div>
                {formData.type === 'Celebration' && (
                  <div>
                    <label className="block text-[12px] font-semibold text-[#1A6EC4] mb-1">
                      Special Instructions
                    </label>
                    <textarea
                      className="w-full px-3 py-2 bg-[#F0F7FF] border border-[#CFE4FB] rounded text-[13px] outline-none"
                      rows="2"
                      placeholder="Dress code, items to bring..."
                      value={formData.instructions}
                      onChange={(e) =>
                        setFormData({ ...formData, instructions: e.target.value })
                      }
                    ></textarea>
                  </div>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddEditModal(false)}
                    className="flex-1 py-2 bg-slate-100 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-[2] py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold cursor-pointer"
                  >
                    {editingItem ? 'Save Changes' : 'Add Event'}
                  </button>
                </div>
              </form>
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Calendar;
