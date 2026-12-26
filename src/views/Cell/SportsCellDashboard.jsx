'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import { useLocation } from '@/lib/routerCompat';
import {
  Trophy,
  Users,
  PlusCircle,
  Search,
  Trash2,
  Edit3,
  User,
  Award,
  Flag,
  X,
  Plus,
  RefreshCw,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
} from 'lucide-react';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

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

const STATUS_STYLES = {
  Scheduled: 'bg-[#EBF3FC] text-[#0A4A8F] border-[#0A4A8F]/20',
  Ongoing: 'bg-[#26BFA3]/15 text-[#147a67] border-[#26BFA3]/30',
  Completed: 'bg-slate-100 text-slate-700 border-slate-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

const INITIAL_EVENT_FORM = {
  title: '',
  sport: '',
  sportsType: 'Outdoor',
  eventType: 'Tournament',
  date: '',
  endDate: '',
  time: '09:00 AM',
  venue: '',
  teams: '',
  status: 'Scheduled',
  description: '',
};

const SportsCellDashboard = () => {
  const location = useLocation();
  const pathParts = location.pathname.split('/').filter(Boolean);
  const activeTab = pathParts[pathParts.length - 1]; // 'dashboard', 'records', 'events'

  const [records, setRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Athlete record modal & filters
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add');
  const [currentRecord, setCurrentRecord] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [formData, setFormData] = useState({
    studentId: '',
    sport: '',
    sportsType: 'Outdoor',
    role: 'Player',
    team: '',
    achievements: [],
  });
  const [studentSearch, setStudentSearch] = useState('');

  // Sports events calendar state & modal
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [eventStatusFilter, setEventStatusFilter] = useState('All');
  const [showEventModal, setShowEventModal] = useState(false);
  const [eventModalType, setEventModalType] = useState('add');
  const [currentEvent, setCurrentEvent] = useState(null);
  const [eventForm, setEventForm] = useState(INITIAL_EVENT_FORM);
  const [submittingEvent, setSubmittingEvent] = useState(false);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [recRes, stdRes, evtRes] = await Promise.all([
          axios.get('/cells/sports/all'),
          axios.get('/student/getall'),
          axios.get('/cells/sports/events/all').catch(() => ({ data: [] })),
        ]);
        if (!mounted) return;
        setRecords(Array.isArray(recRes.data) ? recRes.data : []);
        setStudents(Array.isArray(stdRes.data) ? stdRes.data : []);
        setEvents(Array.isArray(evtRes.data) ? evtRes.data : []);
      } catch {
        if (mounted) toast.error('Failed to fetch sports data');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchData();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (modalType === 'add' && !formData.studentId) {
      toast.error('Please select a student athlete');
      return;
    }

    try {
      setSubmitting(true);
      if (modalType === 'add') {
        await axios.post('/cells/sports/record', {
          student: formData.studentId,
          sport: formData.sport,
          sportsType: formData.sportsType,
          role: formData.role,
          team: formData.team,
          achievements: formData.achievements,
        });
        toast.success('Sports record added');
      } else {
        await axios.put(`/cells/sports/${currentRecord._id}`, {
          sport: formData.sport,
          sportsType: formData.sportsType,
          role: formData.role,
          team: formData.team,
          achievements: formData.achievements,
        });
        toast.success('Sports record updated');
      }
      setShowModal(false);
      setRefreshTick((t) => t + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this sports record?')) return;
    try {
      await axios.delete(`/cells/sports/${id}`);
      toast.success('Record deleted');
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Deletion failed');
    }
  };

  const openModal = (type, record = null) => {
    setModalType(type);
    if (type === 'edit' && record) {
      setCurrentRecord(record);
      setFormData({
        studentId: record.student?._id || '',
        sport: record.sport || '',
        sportsType: record.sportsType || 'Outdoor',
        role: record.role || 'Player',
        team: record.team || '',
        achievements: Array.isArray(record.achievements)
          ? record.achievements.map((a) => ({ ...a }))
          : [],
      });
    } else {
      setCurrentRecord(null);
      setFormData({
        studentId: '',
        sport: '',
        sportsType: 'Outdoor',
        role: 'Player',
        team: '',
        achievements: [],
      });
      setStudentSearch('');
    }
    setShowModal(true);
  };

  const openEventModal = (type, event = null, prefillDate = '') => {
    setEventModalType(type);
    if (type === 'edit' && event) {
      setCurrentEvent(event);
      setEventForm({
        title: event.title || '',
        sport: event.sport || '',
        sportsType: event.sportsType || 'Outdoor',
        eventType: event.eventType || 'Tournament',
        date: toYmd(event.date),
        endDate: toYmd(event.endDate),
        time: event.time || '09:00 AM',
        venue: event.venue || '',
        teams: event.teams || '',
        status: event.status || 'Scheduled',
        description: event.description || '',
      });
    } else {
      setCurrentEvent(null);
      setEventForm({
        ...INITIAL_EVENT_FORM,
        date: prefillDate || selectedDay || getTodayYmd(),
      });
    }
    setShowEventModal(true);
  };

  const handleEventSubmit = async (e) => {
    e.preventDefault();
    if (!eventForm.title.trim() || !eventForm.sport.trim() || !eventForm.date) {
      toast.error('Please fill in event title, sport, and date');
      return;
    }
    if (eventForm.endDate && eventForm.endDate < eventForm.date) {
      toast.error('End date cannot be earlier than start date');
      return;
    }

    try {
      setSubmittingEvent(true);
      const payload = {
        ...eventForm,
        title: eventForm.title.trim(),
        sport: eventForm.sport.trim(),
        venue: eventForm.venue.trim(),
        teams: eventForm.teams.trim(),
        time: eventForm.time.trim() || '09:00 AM',
        description: eventForm.description.trim(),
        endDate: eventForm.endDate || null,
      };
      if (eventModalType === 'add') {
        await axios.post('/cells/sports/events', payload);
        toast.success('Sports event created');
      } else {
        await axios.put(`/cells/sports/events/${currentEvent._id}`, payload);
        toast.success('Sports event updated');
      }
      setShowEventModal(false);
      setRefreshTick((t) => t + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save sports event');
    } finally {
      setSubmittingEvent(false);
    }
  };

  const handleDeleteEvent = async (id) => {
    if (!window.confirm('Delete this sports event?')) return;
    try {
      await axios.delete(`/cells/sports/events/${id}`);
      toast.success('Sports event deleted');
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Failed to delete sports event');
    }
  };

  const addAchievement = () => {
    setFormData((prev) => ({
      ...prev,
      achievements: [...prev.achievements, { title: '', date: '', description: '' }],
    }));
  };

  const removeAchievement = (index) => {
    setFormData((prev) => ({
      ...prev,
      achievements: prev.achievements.filter((_, i) => i !== index),
    }));
  };

  const updateAchievement = (index, field, value) => {
    setFormData((prev) => ({
      ...prev,
      achievements: prev.achievements.map((ach, i) =>
        i === index ? { ...ach, [field]: value } : ach
      ),
    }));
  };

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((rec) => {
      const matchesSearch =
        !q ||
        rec.student?.name?.toLowerCase().includes(q) ||
        rec.sport?.toLowerCase().includes(q) ||
        rec.team?.toLowerCase().includes(q);
      const matchesType = filterType === 'All' || rec.sportsType === filterType;
      return matchesSearch && matchesType;
    });
  }, [records, searchTerm, filterType]);

  const stats = useMemo(() => {
    const todayYmd = getTodayYmd();
    return {
      totalAthletes: [...new Set(records.map((r) => r.student?._id).filter(Boolean))].length,
      activeTeams: [...new Set(records.map((r) => r.team).filter(Boolean))].length,
      totalAchievements: records.reduce((acc, r) => acc + (r.achievements?.length || 0), 0),
      outdoor: records.filter((r) => r.sportsType === 'Outdoor').length,
      upcomingEvents: events.filter(
        (ev) => ev.status !== 'Cancelled' && (toYmd(ev.endDate) || toYmd(ev.date)) >= todayYmd
      ).length,
    };
  }, [records, events]);

  const visibleRecords =
    activeTab === 'dashboard' ? filteredRecords.slice(0, 8) : filteredRecords;

  const matchingStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students
      .filter(
        (s) =>
          !q ||
          s.name?.toLowerCase().includes(q) ||
          String(s.rollNum || '')
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 10);
  }, [students, studentSearch]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((ev) => {
      const startYmd = toYmd(ev.date);
      const endYmd = toYmd(ev.endDate) || startYmd;
      const matchesDay =
        !selectedDay || (selectedDay >= startYmd && selectedDay <= endYmd);
      const matchesStatus =
        eventStatusFilter === 'All' || ev.status === eventStatusFilter;
      const matchesQuery =
        !q ||
        ev.title?.toLowerCase().includes(q) ||
        ev.sport?.toLowerCase().includes(q) ||
        ev.venue?.toLowerCase().includes(q) ||
        ev.teams?.toLowerCase().includes(q);
      return matchesDay && matchesStatus && matchesQuery;
    });
  }, [events, selectedDay, eventStatusFilter, eventSearch]);

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayEvents = events.filter((ev) => {
        const startYmd = toYmd(ev.date);
        const endYmd = toYmd(ev.endDate) || startYmd;
        return ymd >= startYmd && ymd <= endYmd;
      });
      cells.push({ day, ymd, dayEvents });
    }
    return cells;
  }, [calendarMonth, events]);

  const todayYmd = getTodayYmd();

  if (loading && records.length === 0 && events.length === 0) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#1A6EC4]" />
          Syncing sports database...
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* CampusGrid Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <Trophy size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Sports Cell
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Manage Athletic Excellence &amp; Team Records
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            title="Refresh records and events"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {activeTab === 'events' ? (
            <button
              type="button"
              onClick={() => openEventModal('add')}
              className="px-3.5 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <PlusCircle size={15} /> Add Sports Event
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openModal('add')}
              className="px-3.5 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <PlusCircle size={15} /> Add Sports Record
            </button>
          )}
        </div>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      {activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title="Active Teams"
            value={`${stats.activeTeams} Squads`}
            subtitle={`${stats.totalAthletes} Student Athletes`}
            icon={Users}
          />
          <KpiGradientCard
            variant="coral"
            title="Outdoor Records"
            value={`${stats.outdoor} Active`}
            subtitle="Season Tracking"
            icon={Flag}
          />
          <KpiGradientCard
            variant="royal"
            title="SPORTS CELL"
            description={`${stats.upcomingEvents} upcoming tournament${
              stats.upcomingEvents === 1 ? '' : 's'
            } & fixtures scheduled on calendar`}
            icon={Calendar}
          />
          <KpiGradientCard
            variant="amber"
            title={`Awards Won : ${stats.totalAchievements}`}
            chartPoints={[5.2, 7.1, 8.6, 8.2]}
          />
        </div>
      )}

      {/* Athlete Registry Table */}
      {(activeTab === 'dashboard' || activeTab === 'records') && (
        <DashboardPanel
          title={`Athlete Registry (${filteredRecords.length})`}
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              {loading && (
                <span className="text-[11px] font-semibold text-[#1A6EC4] inline-flex items-center gap-1">
                  <RefreshCw size={12} className="animate-spin" /> Syncing...
                </span>
              )}
              <div className="relative w-44 sm:w-56">
                <Search
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  size={14}
                />
                <input
                  type="text"
                  placeholder="Search athletes or sports..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white rounded border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12px] text-slate-700"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter by sport category"
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 focus:border-[#1A6EC4] outline-none cursor-pointer"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="All">All Types</option>
                <option value="Indoor">Indoor</option>
                <option value="Outdoor">Outdoor</option>
                <option value="Other">Other</option>
              </select>
            </div>
          }
        >
          {visibleRecords.length > 0 ? (
            <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Student Athlete</th>
                    <th className="py-3 px-4">Sport &amp; Type</th>
                    <th className="py-3 px-4">Team / Role</th>
                    <th className="py-3 px-4">Achievements</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                  {visibleRecords.map((rec) => (
                    <tr key={rec._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-md bg-[#EBF3FC] text-[#0A4A8F] flex items-center justify-center font-bold text-[12px] shrink-0">
                            {rec.student?.name?.charAt(0) || <User size={15} />}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-800">
                              {rec.student?.name || 'Unknown Athlete'}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              Roll: {rec.student?.rollNum || '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{rec.sport}</div>
                        <span
                          className={`inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            rec.sportsType === 'Outdoor'
                              ? 'bg-[#26BFA3]/15 text-[#147a67]'
                              : rec.sportsType === 'Indoor'
                              ? 'bg-[#EBF3FC] text-[#0A4A8F]'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {rec.sportsType}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-700">
                          {rec.team || 'No Team'}
                        </div>
                        <div className="text-[11px] text-slate-400">{rec.role}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(rec.achievements || []).map((ach, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFFBF0] text-[#9a6b00] rounded border border-[#F2A900]/40 text-[10.5px] font-semibold"
                            >
                              <Award size={11} className="text-[#F2A900]" />
                              {ach.title}
                            </span>
                          ))}
                          {(!rec.achievements || rec.achievements.length === 0) && (
                            <span className="text-[11px] text-slate-400 italic">
                              No achievements recorded
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openModal('edit', rec)}
                            title="Edit sports record"
                            className="p-1.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rec._id)}
                            title="Delete sports record"
                            className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-14 text-center space-y-2">
              <Trophy size={34} className="mx-auto text-slate-300" />
              <p className="text-[13.5px] font-semibold text-slate-600">
                No sports records found
              </p>
              <p className="text-[12px] text-slate-400">
                Try adjusting your filters or click &quot;Add Sports Record&quot; to log an
                athlete.
              </p>
            </div>
          )}
        </DashboardPanel>
      )}

      {/* Events Tab: Interactive Monthly Calendar + Tournaments & Fixtures List */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          <DashboardPanel
            title="Sports Events Calendar"
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center border border-slate-200 rounded bg-white">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                    title="Previous month"
                    className="p-1.5 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span className="px-2.5 text-[12px] font-bold text-slate-700 min-w-[125px] text-center">
                    {calendarMonth.toLocaleDateString('en-IN', {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                      )
                    }
                    title="Next month"
                    className="p-1.5 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDay('');
                  }}
                  className="px-2.5 py-1.5 text-[12px] font-semibold border border-slate-200 rounded bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => openEventModal('add')}
                  className="px-3 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-[12px] font-semibold transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={14} /> Schedule Event
                </button>
              </div>
            }
          >
            <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((dayLabel) => (
                <div
                  key={dayLabel}
                  className="py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50 rounded border border-slate-200/70"
                >
                  {dayLabel}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[82px] rounded bg-slate-50/50 border border-slate-100"
                    />
                  );
                }
                const isToday = cell.ymd === todayYmd;
                const isSelected = cell.ymd === selectedDay;

                return (
                  <div
                    key={cell.ymd}
                    onClick={() => setSelectedDay((prev) => (prev === cell.ymd ? '' : cell.ymd))}
                    className={`min-h-[82px] p-1.5 rounded border text-left transition cursor-pointer flex flex-col justify-between group ${
                      isSelected
                        ? 'bg-[#EBF3FC] border-[#0A4A8F] shadow-xs'
                        : isToday
                        ? 'bg-[#FFFBF0] border-[#F2A900]'
                        : 'bg-white border-slate-200/80 hover:border-[#1A6EC4]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11.5px] font-bold tabular-nums px-1.5 py-0.5 rounded ${
                          isToday
                            ? 'bg-[#0A4A8F] text-white'
                            : isSelected
                            ? 'text-[#0A4A8F]'
                            : 'text-slate-700'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEventModal('add', null, cell.ymd);
                        }}
                        title={`Add event on ${formatDisplayDate(cell.ymd)}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    <div className="space-y-1 mt-1">
                      {cell.dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev._id}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEventModal('edit', ev);
                          }}
                          title={`${ev.title} (${ev.sport})`}
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded truncate border ${
                            STATUS_STYLES[ev.status] || STATUS_STYLES.Scheduled
                          }`}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {cell.dayEvents.length > 2 && (
                        <div className="text-[10px] font-semibold text-[#0A4A8F] px-1">
                          +{cell.dayEvents.length - 2} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </DashboardPanel>

          <DashboardPanel
            title={
              selectedDay
                ? `Fixtures on ${formatDisplayDate(selectedDay)} (${filteredEvents.length})`
                : `Tournaments & Fixtures (${filteredEvents.length})`
            }
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                {selectedDay && (
                  <button
                    type="button"
                    onClick={() => setSelectedDay('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EBF3FC] text-[#0A4A8F] text-[11.5px] font-semibold hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                  >
                    <X size={12} /> Show All Dates
                  </button>
                )}
                <div className="relative w-44 sm:w-56">
                  <Search
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={14}
                  />
                  <input
                    type="text"
                    placeholder="Search events, sport, venue..."
                    className="w-full pl-8 pr-3 py-1.5 bg-white rounded border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12px] text-slate-700"
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter events by status"
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 focus:border-[#1A6EC4] outline-none cursor-pointer"
                  value={eventStatusFilter}
                  onChange={(e) => setEventStatusFilter(e.target.value)}
                >
                  <option value="All">All Statuses</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            }
          >
            {filteredEvents.length > 0 ? (
              <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4">Event / Tournament</th>
                      <th className="py-3 px-4">Sport &amp; Venue</th>
                      <th className="py-3 px-4">Teams / Participants</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                    {filteredEvents.map((ev) => (
                      <tr key={ev._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-800 tabular-nums">
                            {formatDisplayDate(ev.date)}
                            {ev.endDate && toYmd(ev.endDate) !== toYmd(ev.date)
                              ? ` – ${formatDisplayDate(ev.endDate)}`
                              : ''}
                          </div>
                          <div className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5">
                            <Clock size={11} /> {ev.time || '09:00 AM'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-800">{ev.title}</span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#FFFBF0] text-[#9a6b00] border border-[#F2A900]/40">
                              {ev.eventType}
                            </span>
                          </div>
                          {ev.description && (
                            <p className="text-[11.5px] text-slate-500 mt-0.5 line-clamp-2">
                              {ev.description}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-800">{ev.sport}</span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {ev.sportsType}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5">
                            <MapPin size={11} /> {ev.venue || 'School Ground'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-slate-700 font-medium">
                            {ev.teams || 'Open / All Houses'}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full border ${
                              STATUS_STYLES[ev.status] || STATUS_STYLES.Scheduled
                            }`}
                          >
                            {ev.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEventModal('edit', ev)}
                              title="Edit sports event"
                              className="p-1.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(ev._id)}
                              title="Delete sports event"
                              className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-14 text-center space-y-3 max-w-md mx-auto">
                <div className="w-12 h-12 bg-[#FFFBF0] border border-[#F2A900]/40 text-[#9a6b00] rounded-md flex items-center justify-center mx-auto">
                  <Calendar size={22} />
                </div>
                <div className="space-y-1">
                  <h2 className="text-[15px] font-bold text-slate-800">
                    {selectedDay
                      ? `No sports events on ${formatDisplayDate(selectedDay)}`
                      : 'No Sports Events Scheduled Yet'}
                  </h2>
                  <p className="text-[12.5px] text-slate-500">
                    Create tournaments, match fixtures, selection trials, or Sports Day events to
                    populate the calendar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEventModal('add', null, selectedDay)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold transition cursor-pointer"
                >
                  <PlusCircle size={15} /> Create Sports Event
                </button>
              </div>
            )}
          </DashboardPanel>
        </div>
      )}

      {/* Add/Edit Sports Record Modal */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
          onClick={() => !submitting && setShowModal(false)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight">
                  {modalType === 'add' ? 'New Sports Record' : 'Edit Performance Profile'}
                </h2>
                <p className="text-white/75 text-[11.5px]">
                  {modalType === 'add'
                    ? 'Document student athletic participation & team roles'
                    : `Athlete: ${currentRecord?.student?.name || ''}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setShowModal(false)}
                aria-label="Close modal"
                className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {modalType === 'add' && (
                <div className="space-y-2">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Assign Student Athlete *
                  </label>
                  <div className="relative">
                    <Search
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      size={14}
                    />
                    <input
                      type="text"
                      placeholder="Search athlete by name or roll number..."
                      className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-50 rounded-md border border-slate-200/80">
                    {matchingStudents.map((s) => {
                      const isSelected = formData.studentId === s._id;
                      return (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, studentId: s._id });
                            setStudentSearch(s.name);
                          }}
                          className={`flex items-center gap-2.5 p-2 rounded-md border text-left transition cursor-pointer ${
                            isSelected
                              ? 'border-[#0A4A8F] bg-[#EBF3FC] text-[#0A4A8F]'
                              : 'border-slate-200/80 bg-white hover:border-[#1A6EC4]/50'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded flex items-center justify-center font-bold text-[11px] shrink-0 ${
                              isSelected
                                ? 'bg-[#0A4A8F] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {s.name?.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12px] font-semibold truncate">{s.name}</div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {s.rollNum} • {s.sClass?.grade}-{s.sClass?.section}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {matchingStudents.length === 0 && (
                      <div className="col-span-full py-4 text-center text-[12px] text-slate-400">
                        No students match your search.
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Discipline / Sport *
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    placeholder="e.g. Cricket, Basketball"
                    value={formData.sport}
                    onChange={(e) => setFormData({ ...formData, sport: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Sports Category
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={formData.sportsType}
                    onChange={(e) => setFormData({ ...formData, sportsType: e.target.value })}
                  >
                    {['Indoor', 'Outdoor', 'Other'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Team Name
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    placeholder="e.g. Senior Boys A"
                    value={formData.team}
                    onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Athlete Role
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    placeholder="e.g. Captain, Goal Keeper"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <label className="text-[11.5px] font-bold text-[#0A4A8F] uppercase tracking-wide">
                    Achievements &amp; Accolades
                  </label>
                  <button
                    type="button"
                    onClick={addAchievement}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[11px] font-semibold transition cursor-pointer"
                  >
                    <Plus size={13} /> Add Achievement
                  </button>
                </div>

                <div className="space-y-2.5">
                  {formData.achievements.map((ach, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-md border border-slate-200/80 space-y-2.5 relative"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold text-slate-500 uppercase">
                          Achievement #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAchievement(idx)}
                          title="Remove achievement"
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded transition cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          placeholder="Title (e.g. Best Bowler)"
                          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                          value={ach.title}
                          onChange={(e) => updateAchievement(idx, 'title', e.target.value)}
                        />
                        <input
                          type="date"
                          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                          value={ach.date ? ach.date.split('T')[0] : ''}
                          onChange={(e) => updateAchievement(idx, 'date', e.target.value)}
                        />
                      </div>
                      <textarea
                        placeholder="Achievement details..."
                        rows={2}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] outline-none focus:border-[#1A6EC4] resize-y"
                        value={ach.description}
                        onChange={(e) => updateAchievement(idx, 'description', e.target.value)}
                      />
                    </div>
                  ))}
                  {formData.achievements.length === 0 && (
                    <div className="text-center py-5 border border-dashed border-slate-200 rounded-md text-slate-400 text-[12px]">
                      No achievements added yet.
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[12.5px] rounded-md transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white font-semibold text-[12.5px] rounded-md shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : modalType === 'add'
                    ? 'Record Achievement'
                    : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Sports Event Modal */}
      {showEventModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
          onClick={() => !submittingEvent && setShowEventModal(false)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight">
                  {eventModalType === 'add' ? 'Create Sports Event' : 'Edit Sports Event'}
                </h2>
                <p className="text-white/75 text-[11.5px]">
                  Schedule tournaments, matches, selection trials, or Sports Day events
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submittingEvent && setShowEventModal(false)}
                aria-label="Close event modal"
                className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEventSubmit} className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Event / Tournament Title *
                </label>
                <input
                  type="text"
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                  placeholder="e.g. Inter-House Cricket Championship"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Sport *</label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    placeholder="e.g. Cricket"
                    value={eventForm.sport}
                    onChange={(e) => setEventForm({ ...eventForm, sport: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Event Type</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={eventForm.eventType}
                    onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })}
                  >
                    {['Tournament', 'Match', 'Trials', 'Practice', 'Sports Day', 'Other'].map(
                      (opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Category</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={eventForm.sportsType}
                    onChange={(e) => setEventForm({ ...eventForm, sportsType: e.target.value })}
                  >
                    {['Outdoor', 'Indoor', 'Other'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={eventForm.date}
                    onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    min={eventForm.date || undefined}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={eventForm.endDate}
                    onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Time</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    placeholder="e.g. 09:00 AM - 02:00 PM"
                    value={eventForm.time}
                    onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Venue / Ground
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    placeholder="e.g. Main Ground, Indoor Stadium"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Status</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={eventForm.status}
                    onChange={(e) => setEventForm({ ...eventForm, status: e.target.value })}
                  >
                    {['Scheduled', 'Ongoing', 'Completed', 'Cancelled'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Participating Teams / Classes
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                  placeholder="e.g. Senior Boys A vs B, Classes 9-12"
                  value={eventForm.teams}
                  onChange={(e) => setEventForm({ ...eventForm, teams: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Fixture Brackets &amp; Notes
                </label>
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[12.5px] resize-y"
                  placeholder="Tournament rules, reporting time, round details..."
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submittingEvent}
                  onClick={() => setShowEventModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[12.5px] rounded-md transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEvent}
                  className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white font-semibold text-[12.5px] rounded-md shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                  {submittingEvent
                    ? 'Saving...'
                    : eventModalType === 'add'
                    ? 'Create Sports Event'
                    : 'Save Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SportsCellDashboard;
