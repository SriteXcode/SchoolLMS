'use client';

import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import { toast } from 'react-hot-toast';
import { Calendar, Clock, BookOpen, Users, Coffee, Layers, RefreshCw } from 'lucide-react';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const toDateKey = (value) => {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getTodayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getPhaseStatus = (phase) => {
  const startKey = toDateKey(phase?.startDate);
  const endKey = toDateKey(phase?.endDate);
  if (!startKey || !endKey) return 'Scheduled';
  const todayKey = getTodayKey();
  if (todayKey >= startKey && todayKey <= endKey) return 'Current Phase';
  if (todayKey < startKey) return 'Upcoming';
  return 'Past';
};

const isCurrentPhase = (phase) => getPhaseStatus(phase) === 'Current Phase';

const formatPhaseDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const formatPhaseTiming = (phase) => {
  if (!phase) return '';
  const start = phase.reportingTime || phase.slots?.[0]?.startTime;
  const end = phase.leavingTime || phase.slots?.[phase.slots.length - 1]?.endTime;
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
};

const TeacherSchedule = () => {
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [phases, setPhases] = useState([]);
  const [selectedPhase, setSelectedPhase] = useState('');
  const [teacherProfile, setTeacherProfile] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const todayName = useMemo(() => {
    const idx = new Date().getDay();
    const map = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return map[idx];
  }, []);

  useEffect(() => {
    let mounted = true;
    const fetchInitial = async () => {
      try {
        const [profileRes, phaseRes] = await Promise.all([
          api.get('/teacher/profile'),
          api.get('/management/schedule/phase/all'),
        ]);
        if (!mounted) return;
        setTeacherProfile(profileRes.data);
        const phaseList = Array.isArray(phaseRes.data) ? phaseRes.data : [];
        setPhases(phaseList);
        if (phaseList.length > 0) {
          const activePhase = phaseList.find(isCurrentPhase) || phaseList[0];
          setSelectedPhase((prev) => prev || activePhase._id);
        } else {
          setLoading(false);
        }
      } catch {
        if (mounted) {
          toast.error('Failed to load initial data');
          setLoading(false);
        }
      }
    };
    fetchInitial();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!teacherProfile?._id) return;
    let mounted = true;
    const fetchSchedule = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/management/schedule/teacher/${teacherProfile._id}`);
        if (mounted) {
          setSchedule(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (mounted) {
          toast.error('Failed to load schedule');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };
    fetchSchedule();
    return () => {
      mounted = false;
    };
  }, [teacherProfile, selectedPhase, refreshTick]);

  const currentPhase = phases.find((p) => p._id === selectedPhase);
  const activePhase = phases.find(isCurrentPhase) || null;
  const selectedStatus = currentPhase ? getPhaseStatus(currentPhase) : '';
  const isSelectedCurrent = selectedStatus === 'Current Phase';
  const currentTiming = formatPhaseTiming(currentPhase);
  const currentDateRange =
    currentPhase?.startDate && currentPhase?.endDate
      ? `${formatPhaseDate(currentPhase.startDate)} – ${formatPhaseDate(currentPhase.endDate)}`
      : '';
  const activeTiming = formatPhaseTiming(activePhase);

  const getSlotDetails = (day, slotIndex) => {
    const daySchedule = schedule.find((s) => s.day === day && s.phase?._id === selectedPhase);
    if (!daySchedule || !Array.isArray(daySchedule.slots)) return null;
    return daySchedule.slots.find((s) => s.slotIndex === slotIndex) || null;
  };

  const stats = useMemo(() => {
    if (!currentPhase || !Array.isArray(currentPhase.slots)) {
      return {
        totalAssigned: 0,
        totalPossible: 0,
        freePeriods: 0,
        freePct: 0,
        todayCount: 0,
        uniqueClasses: 0,
        uniqueSubjects: 0,
        activeDays: 0,
      };
    }

    const totalPossible = currentPhase.slots.length * DAYS.length;
    let totalAssigned = 0;
    let todayCount = 0;
    const classSet = new Set();
    const subjectSet = new Set();
    const daySet = new Set();

    DAYS.forEach((day) => {
      const daySchedule = schedule.find((s) => s.day === day && s.phase?._id === selectedPhase);
      if (!daySchedule || !Array.isArray(daySchedule.slots)) return;
      daySchedule.slots.forEach((slot) => {
        if (slot.slotIndex >= 0 && slot.slotIndex < currentPhase.slots.length) {
          totalAssigned += 1;
          daySet.add(day);
          if (day === todayName) todayCount += 1;
          if (slot.sClass?._id || slot.sClass?.grade) {
            classSet.add(
              slot.sClass._id || `${slot.sClass.grade}-${slot.sClass.section || ''}`
            );
          }
          if (slot.subject) subjectSet.add(slot.subject);
        }
      });
    });

    const freePeriods = Math.max(0, totalPossible - totalAssigned);
    const freePct = totalPossible > 0 ? Math.round((freePeriods / totalPossible) * 100) : 0;

    return {
      totalAssigned,
      totalPossible,
      freePeriods,
      freePct,
      todayCount,
      uniqueClasses: classSet.size,
      uniqueSubjects: subjectSet.size,
      activeDays: daySet.size,
    };
  }, [currentPhase, schedule, selectedPhase, todayName]);

  const subjectSummary = useMemo(() => {
    if (!currentPhase) return [];
    const counts = new Map();
    DAYS.forEach((day) => {
      const daySchedule = schedule.find((s) => s.day === day && s.phase?._id === selectedPhase);
      if (!daySchedule || !Array.isArray(daySchedule.slots)) return;
      daySchedule.slots.forEach((slot) => {
        if (!slot.subject) return;
        const classLabel = slot.sClass
          ? `Class ${slot.sClass.grade}-${slot.sClass.section}`
          : 'Unassigned Class';
        const key = `${slot.subject}__${classLabel}`;
        const existing = counts.get(key) || {
          subject: slot.subject,
          classLabel,
          periods: 0,
        };
        existing.periods += 1;
        counts.set(key, existing);
      });
    });
    return Array.from(counts.values()).sort((a, b) => b.periods - a.periods);
  }, [currentPhase, schedule, selectedPhase]);

  if (loading && !phases.length) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#1A6EC4]" />
          Loading academic timetable...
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
            <Calendar size={19} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
                My Teaching Schedule
              </h1>
              {currentPhase && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    isSelectedCurrent
                      ? 'bg-[#26BFA3]/15 text-[#147a67]'
                      : selectedStatus === 'Upcoming'
                      ? 'bg-[#EBF3FC] text-[#0A4A8F]'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  <Clock size={11} />
                  {isSelectedCurrent
                    ? `Applied to current phase: ${currentPhase.name}${
                        currentTiming ? ` (${currentTiming})` : ''
                      }`
                    : `${selectedStatus}: ${currentPhase.name} Phase${
                        currentTiming ? ` (${currentTiming})` : ''
                      }`}
                </span>
              )}
            </div>
            <p className="text-[12px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                Personalized weekly period distribution
                {teacherProfile?.user?.name ? ` • ${teacherProfile.user.name}` : ''}
              </span>
              {currentDateRange && (
                <span className="text-slate-600 font-medium">
                  • Effective: {currentDateRange}
                </span>
              )}
              {!isSelectedCurrent && activePhase && (
                <span className="text-[#0A4A8F] font-semibold">
                  • Currently applied: {activePhase.name} Phase
                  {activeTiming ? ` (${activeTiming})` : ''}
                </span>
              )}
              {!activePhase && phases.length > 0 && (
                <span className="text-amber-700 font-medium">
                  • No phase spans today&apos;s date
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {phases.length > 0 && (
            <select
              aria-label="Select schedule phase"
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-[12.5px] font-semibold text-[#0A4A8F] outline-none focus:border-[#1A6EC4] min-w-[180px] cursor-pointer"
              value={selectedPhase}
              onChange={(e) => setSelectedPhase(e.target.value)}
            >
              {phases.map((p) => {
                const timing = formatPhaseTiming(p);
                const statusLabel = getPhaseStatus(p);
                return (
                  <option key={p._id} value={p._id}>
                    {p.name} Phase{timing ? ` (${timing})` : ''} •{' '}
                    {statusLabel === 'Current Phase' ? 'Current' : statusLabel}
                  </option>
                );
              })}
            </select>
          )}
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            title="Refresh schedule"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Weekly Periods"
          value={stats.totalAssigned}
          subtitle={`${stats.activeDays} active teaching ${stats.activeDays === 1 ? 'day' : 'days'}`}
          icon={Layers}
        />
        <KpiGradientCard
          variant="royal"
          title="Today's Classes"
          value={stats.todayCount}
          subtitle={todayName === 'Sunday' ? 'Sunday — No scheduled classes' : `${todayName} workload`}
          icon={Clock}
        />
        <KpiGradientCard
          variant="amber"
          title="Assigned Classes"
          value={stats.uniqueClasses}
          subtitle={`${stats.uniqueSubjects} ${stats.uniqueSubjects === 1 ? 'subject' : 'subjects'} taught`}
          icon={Users}
        />
        <KpiGradientCard
          variant="coral"
          title="Free Periods"
          value={stats.freePeriods}
          subtitle={`${stats.freePct}% of weekly slots`}
          icon={Coffee}
        />
      </div>

      {/* Weekly Period Grid */}
      {currentPhase ? (
        <DashboardPanel
          title={`${currentPhase.name} Phase — Weekly Timetable${
            isSelectedCurrent ? ' (Applied to Current Phase)' : ''
          }`}
          rightSlot={
            <div className="flex flex-wrap items-center justify-end gap-2 text-[11px] font-semibold">
              {loading && (
                <span className="text-[#1A6EC4] flex items-center gap-1">
                  <RefreshCw size={12} className="animate-spin" /> Syncing...
                </span>
              )}
              {currentTiming && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 tabular-nums">
                  <Clock size={11} className="text-[#0A4A8F]" />
                  {currentTiming}
                </span>
              )}
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0A4A8F]/10 text-[#0A4A8F]">
                <span className="w-2 h-2 rounded-full bg-[#0A4A8F]" /> Assigned
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F2A900]/20 text-[#9a6b00]">
                <span className="w-2 h-2 rounded-full bg-[#F2A900]" /> Today ({todayName})
              </span>
            </div>
          }
        >
          <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0A4A8F] text-white text-[11.5px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4 border-r border-white/15 sticky left-0 bg-[#0A4A8F] z-10 min-w-[155px]">
                    Time Slots
                  </th>
                  {DAYS.map((day) => {
                    const isToday = day === todayName;
                    return (
                      <th
                        key={day}
                        className={`py-3 px-3 text-center border-r border-white/15 last:border-r-0 min-w-[150px] ${
                          isToday ? 'bg-[#1A6EC4]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{day}</span>
                          {isToday && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F2A900] text-[#0A4A8F] text-[9.5px] font-bold tracking-normal uppercase">
                              Today
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {currentPhase.slots.map((phaseSlot, idx) => (
                  <tr key={idx} className="group hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 border-r border-slate-200/80 sticky left-0 bg-white group-hover:bg-slate-50 z-10">
                      <div className="flex flex-col">
                        <span className="text-[12.5px] font-semibold text-slate-800">
                          {phaseSlot.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1 mt-0.5 tabular-nums">
                          <Clock size={11} className="text-[#1A6EC4]" />
                          {phaseSlot.startTime} – {phaseSlot.endTime}
                        </span>
                      </div>
                    </td>
                    {DAYS.map((day) => {
                      const slot = getSlotDetails(day, idx);
                      const isToday = day === todayName;
                      return (
                        <td
                          key={day}
                          className={`p-2 border-r border-slate-200/70 last:border-r-0 text-center align-middle ${
                            isToday ? 'bg-[#EBF3FC]/55' : ''
                          }`}
                        >
                          {slot ? (
                            <div
                              className={`rounded-md px-3 py-2.5 border text-left transition ${
                                isToday
                                  ? 'bg-[#0A4A8F] text-white border-[#0A4A8F] shadow-xs'
                                  : 'bg-[#F0F7FF] text-slate-800 border-[#C7DDF7] hover:border-[#1A6EC4]'
                              }`}
                            >
                              <div
                                className={`text-[12.5px] font-bold leading-snug truncate ${
                                  isToday ? 'text-white' : 'text-[#0A4A8F]'
                                }`}
                              >
                                {slot.subject}
                              </div>
                              <div
                                className={`flex items-center gap-1 text-[11px] font-medium mt-1 ${
                                  isToday ? 'text-white/85' : 'text-slate-600'
                                }`}
                              >
                                <BookOpen
                                  size={11}
                                  className={isToday ? 'text-[#F2A900]' : 'text-[#26BFA3]'}
                                />
                                <span>
                                  Class {slot.sClass?.grade}-{slot.sClass?.section}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="inline-block px-2.5 py-1 rounded text-[11px] font-medium text-slate-300 uppercase tracking-wider">
                              Free
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DashboardPanel>
      ) : (
        <DashboardPanel title="Weekly Timetable">
          <div className="py-14 text-center space-y-2">
            <BookOpen size={36} className="mx-auto text-slate-300" />
            <p className="text-[13.5px] font-semibold text-slate-600">
              No active schedule phase selected
            </p>
            <p className="text-[12px] text-slate-400">
              Schedule phases configured by administration will appear here.
            </p>
          </div>
        </DashboardPanel>
      )}

      {/* Weekly Subject Distribution Breakdown */}
      {subjectSummary.length > 0 && (
        <DashboardPanel
          title="Weekly Period Distribution by Subject"
          rightSlot={
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {stats.totalAssigned} total periods
            </span>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {subjectSummary.map((item) => {
              const pct =
                stats.totalAssigned > 0
                  ? Math.round((item.periods / stats.totalAssigned) * 100)
                  : 0;
              return (
                <div
                  key={`${item.subject}-${item.classLabel}`}
                  className="border border-slate-200/90 rounded-md p-3 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-800 truncate">
                        {item.subject}
                      </div>
                      <div className="text-[11.5px] text-slate-500 truncate">
                        {item.classLabel}
                      </div>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#26BFA3]/15 text-[#147a67] text-[11px] font-bold tabular-nums">
                      {item.periods} {item.periods === 1 ? 'period' : 'periods'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#26BFA3] to-[#1A6EC4]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </DashboardPanel>
      )}
    </div>
  );
};

export default TeacherSchedule;
