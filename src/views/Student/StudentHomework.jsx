'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from '@/lib/routerCompat';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Filter,
  Calendar,
  X,
  ArrowRight,
  Circle,
  TrendingUp,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const StudentHomework = () => {
  const { student } = useOutletContext();
  const [homework, setHomework] = useState([]);
  const [selectedHw, setSelectedHw] = useState(null);
  const [filters, setFilters] = useState({
    subject: 'All',
    timeframe: 'All',
    status: 'All',
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHomework = async () => {
      if (!student?.sClass?._id) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get(`/homework/${student.sClass._id}`);
        setHomework(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load homework tasks');
      } finally {
        setLoading(false);
      }
    };
    fetchHomework();
  }, [student]);

  const subjects = useMemo(
    () => ['All', ...new Set(homework.map((h) => h.subject).filter(Boolean))],
    [homework]
  );

  const getDaysRemainingInfo = (dueDate) => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return { label: 'Overdue', isUrgent: true };
    if (diffDays === 0) return { label: 'Due Today', isUrgent: true };
    if (diffDays === 1) return { label: 'Due Tomorrow', isUrgent: true };
    return { label: `${diffDays} Days Left`, isUrgent: diffDays <= 3 };
  };

  const stats = useMemo(() => {
    const total = homework.length;
    const completed = homework.filter((h) => h.myStatus === 'Completed').length;
    const inProgress = homework.filter((h) => h.myStatus === 'In Progress').length;
    const pending = Math.max(0, total - completed);
    const urgent = homework.filter((h) => {
      if (h.myStatus === 'Completed') return false;
      return getDaysRemainingInfo(h.dueDate).isUrgent;
    }).length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, pending, urgent, rate };
  }, [homework]);

  const filteredHomework = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return homework.filter((h) => {
      if (filters.subject !== 'All' && h.subject !== filters.subject) return false;

      const normalizedStatus = h.myStatus || 'Not Started';
      if (filters.status !== 'All' && normalizedStatus !== filters.status) {
        return false;
      }

      if (filters.timeframe === 'This Week') {
        const weekStart = new Date();
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        weekStart.setHours(0, 0, 0, 0);
        if (new Date(h.date || h.dueDate) < weekStart) return false;
      }

      if (!query) return true;
      return `${h.title || ''} ${h.subject || ''} ${h.description || ''}`
        .toLowerCase()
        .includes(query);
    });
  }, [homework, filters, searchTerm]);

  const updateStatus = async (homeworkId, newStatus) => {
    try {
      await api.put('/homework/status', { homeworkId, status: newStatus });
      setHomework((prev) =>
        prev.map((hw) =>
          hw._id === homeworkId ? { ...hw, myStatus: newStatus } : hw
        )
      );
      if (selectedHw && selectedHw._id === homeworkId) {
        setSelectedHw((prev) => ({ ...prev, myStatus: newStatus }));
      }
      toast.success(`Status updated to ${newStatus}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  const getStatusMeta = (status) => {
    if (status === 'Completed') {
      return {
        label: 'Completed',
        badge: 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]',
        accent: 'border-t-[#26BFA3]',
        Icon: CheckCircle2,
        iconColor: 'text-[#26BFA3]',
      };
    }
    if (status === 'In Progress') {
      return {
        label: 'In Progress',
        badge: 'bg-amber-50 text-amber-700 border-amber-200',
        accent: 'border-t-[#F2A900]',
        Icon: Clock,
        iconColor: 'text-[#F2A900]',
      };
    }
    return {
      label: 'Not Started',
      badge: 'bg-slate-100 text-slate-600 border-slate-200',
      accent: 'border-t-[#0A4A8F]',
      Icon: Circle,
      iconColor: 'text-slate-400',
    };
  };

  if (loading) return <Loader message="Syncing Curriculum Tasks..." />;

  return (
    <div className="space-y-4">
      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Tasks"
          value={stats.total}
          subtitle={`${stats.completed} Completed`}
          icon={BookOpen}
          chartPoints={[
            Math.max(stats.total - 3, 1),
            Math.max(stats.total - 2, 1),
            Math.max(stats.total - 1, 1),
            stats.total || 1,
          ]}
          onClick={() => setFilters((prev) => ({ ...prev, status: 'All' }))}
        />

        <KpiGradientCard
          variant="coral"
          title="Due Soon / Overdue"
          value={stats.urgent}
          subtitle={`${stats.inProgress} In Progress`}
          icon={AlertCircle}
          chartPoints={[
            stats.urgent + 2,
            stats.urgent + 1,
            stats.urgent,
            stats.urgent,
          ]}
          onClick={() =>
            setFilters((prev) => ({
              ...prev,
              status: prev.status === 'In Progress' ? 'All' : 'In Progress',
            }))
          }
        />

        <KpiGradientCard
          variant="royal"
          title="CURRICULUM TASKS"
          description={
            student?.sClass
              ? `Academic Homework & Deadlines for Grade ${student.sClass.grade}-${student.sClass.section} • click any task card to inspect instructions and update progress.`
              : 'Academic Homework & Deadlines — track assignments, filter by subject, and update completion status.'
          }
          icon={BookOpen}
        />

        <KpiGradientCard
          variant="amber"
          title="Completion Rate"
          value={`${stats.rate}%`}
          subtitle={`${stats.pending} Tasks Remaining`}
          icon={TrendingUp}
          chartPoints={[40, 55, 70, stats.rate || 75]}
          onClick={() =>
            setFilters((prev) => ({
              ...prev,
              status: prev.status === 'Completed' ? 'All' : 'Completed',
            }))
          }
        />
      </div>

      {/* Main CampusGrid Panel */}
      <DashboardPanel
        title="Curriculum Tasks — Academic Homework & Deadlines"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title, subject..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white w-44 sm:w-52"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 bg-[#F2F5F8] border border-slate-200 rounded-md px-2.5 py-1.5">
              <Filter className="w-3 h-3 text-slate-400" />
              <select
                className="bg-transparent text-xs font-semibold text-slate-700 outline-none cursor-pointer"
                value={filters.subject}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, subject: e.target.value }))
                }
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'All Subjects' : s}
                  </option>
                ))}
              </select>
            </div>

            <select
              className="px-2.5 py-1.5 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
              value={filters.status}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, status: e.target.value }))
              }
            >
              <option value="All">All Statuses</option>
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>

            <select
              className="px-2.5 py-1.5 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
              value={filters.timeframe}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, timeframe: e.target.value }))
              }
            >
              <option value="All">All Time</option>
              <option value="This Week">This Week</option>
            </select>
          </div>
        }
      >
        <div className="p-4">
          {filteredHomework.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredHomework.map((hw) => {
                const statusMeta = getStatusMeta(hw.myStatus);
                const StatusIcon = statusMeta.Icon;
                const dueInfo = getDaysRemainingInfo(hw.dueDate);

                return (
                  <div
                    key={hw._id}
                    onClick={() => setSelectedHw(hw)}
                    className={`group bg-white border border-slate-200 border-t-[3px] ${statusMeta.accent} rounded-md overflow-hidden hover:border-[#1A6EC4]/60 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between`}
                  >
                    {/* Card Header Bar */}
                    <div className="px-4 py-2.5 bg-[#F2F5F8] border-b border-slate-200 flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#F0F7FF] text-[#0A4A8F] border border-[#CFE4FB] text-[10.5px] font-bold uppercase tracking-wider truncate">
                        {hw.subject}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider shrink-0 ${statusMeta.badge}`}
                      >
                        <StatusIcon size={10} className={statusMeta.iconColor} />
                        {statusMeta.label}
                      </span>
                    </div>

                    {/* Card Body */}
                    <div className="p-4 flex-1 space-y-2 text-left">
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#0A4A8F] transition-colors line-clamp-1">
                        {hw.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 min-h-[36px]">
                        {hw.description || 'Click to inspect full homework instructions.'}
                      </p>
                    </div>

                    {/* Card Footer */}
                    <div className="px-4 py-2.5 bg-[#F2F5F8]/60 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        {hw.myStatus !== 'Completed' && (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                              dueInfo.isUrgent
                                ? 'bg-rose-50 text-rose-600 border-rose-200'
                                : 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]'
                            }`}
                          >
                            {dueInfo.label}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                          <Calendar size={11} className="text-slate-400" />
                          Due{' '}
                          {new Date(hw.dueDate).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A4A8F] group-hover:translate-x-0.5 transition-transform shrink-0">
                        Open <ArrowRight size={12} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center">
              <BookOpen className="w-9 h-9 text-slate-300 mx-auto mb-2.5" />
              <h3 className="text-sm font-bold text-slate-700">No Tasks Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                {homework.length === 0
                  ? 'No homework assignments have been posted for your class yet.'
                  : 'Try adjusting your search query or filters.'}
              </p>
            </div>
          )}
        </div>
      </DashboardPanel>

      {/* Homework Details Modal */}
      {selectedHw && (
        <div
          className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/55 backdrop-blur-[2px]"
          onClick={() => setSelectedHw(null)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-md shadow-2xl border border-slate-200 overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-[#0A4A8F] text-white px-5 py-3.5 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 text-left">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase tracking-wider">
                    {selectedHw.subject}
                  </span>
                  <span className="text-[11px] text-white/80 inline-flex items-center gap-1">
                    <Calendar size={11} />
                    Due {new Date(selectedHw.dueDate).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-base font-bold leading-snug">
                  {selectedHw.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHw(null)}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 text-left overflow-y-auto flex-1 space-y-5">
              <div className="bg-[#F2F5F8] p-4 rounded-md border border-slate-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Assignment Instructions
                </div>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {selectedHw.description || 'No specific instructions provided.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Update Your Progress
                  </h4>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                      getStatusMeta(selectedHw.myStatus).badge
                    }`}
                  >
                    Current: {selectedHw.myStatus || 'Not Started'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {['Not Started', 'In Progress', 'Completed'].map((status) => {
                    const active = (selectedHw.myStatus || 'Not Started') === status;
                    const activeClass =
                      status === 'Completed'
                        ? 'bg-[#26BFA3] border-[#26BFA3] text-white'
                        : status === 'In Progress'
                        ? 'bg-[#F2A900] border-[#F2A900] text-white'
                        : 'bg-[#0A4A8F] border-[#0A4A8F] text-white';

                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => updateStatus(selectedHw._id, status)}
                        className={`py-2.5 px-2 rounded-md border text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                          active
                            ? activeClass
                            : 'bg-white border-slate-200 text-slate-600 hover:border-[#1A6EC4] hover:text-[#0A4A8F]'
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedHw(null)}
                className="px-4 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-md cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentHomework;
