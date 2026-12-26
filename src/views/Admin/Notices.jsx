'use client';

import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  Bell,
  Megaphone,
  Users,
  Calendar,
  Search,
  Send,
  ChevronDown,
  ChevronUp,
  Filter,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import Pagination, { paginateItems } from '@/components/Pagination';

const Notices = () => {
  const [notices, setNotices] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Composer State
  const [composerOpen, setComposerOpen] = useState(true);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [date, setDate] = useState('');
  const [targetAudience, setTargetAudience] = useState('All');
  const [targetClass, setTargetClass] = useState('');

  // Filters State
  const [filterType, setFilterType] = useState('week'); // 'week', 'month', 'year', 'all'
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [noticePage, setNoticePage] = useState(1);
  const [noticePageSize, setNoticePageSize] = useState(10);
  const [currentYear, setCurrentYear] = useState('');

  useEffect(() => {
    setCurrentYear(String(new Date().getFullYear()));
  }, []);

  useEffect(() => {
    setNoticePage(1);
  }, [filterType, audienceFilter, searchTerm]);

  const fetchData = async () => {
    try {
      const [noticesRes, classesRes] = await Promise.all([
        api.get('/notice/getall'),
        api.get('/class/getall'),
      ]);
      setNotices(Array.isArray(noticesRes.data) ? noticesRes.data : []);
      setClasses(Array.isArray(classesRes.data) ? classesRes.data : []);
    } catch {
      toast.error('Failed to load notices board');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredNotices = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return notices.filter((notice) => {
      const noticeDate = new Date(notice.date);
      const today = new Date();
      today.setHours(23, 59, 59, 999);

      let matchesDate = true;
      if (filterType === 'week') {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        oneWeekAgo.setHours(0, 0, 0, 0);
        matchesDate = noticeDate >= oneWeekAgo && noticeDate <= today;
      } else if (filterType === 'month') {
        const oneMonthAgo = new Date();
        oneMonthAgo.setDate(oneMonthAgo.getDate() - 30);
        oneMonthAgo.setHours(0, 0, 0, 0);
        matchesDate = noticeDate >= oneMonthAgo && noticeDate <= today;
      } else if (filterType === 'year') {
        const thisYearStart = new Date(new Date().getFullYear(), 0, 1);
        matchesDate = noticeDate >= thisYearStart && noticeDate <= today;
      }
      if (!matchesDate) return false;

      if (audienceFilter !== 'all' && notice.targetAudience !== audienceFilter) {
        return false;
      }

      if (!query) return true;
      return `${notice.title || ''} ${notice.details || ''}`
        .toLowerCase()
        .includes(query);
    });
  }, [notices, filterType, audienceFilter, searchTerm]);

  const handleAddNotice = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/notice/create', {
        title,
        details,
        date,
        targetAudience,
        targetClass: targetAudience === 'Class' ? targetClass : null,
      });
      toast.success('Notice posted!');
      setTitle('');
      setDetails('');
      setDate('');
      setTargetAudience('All');
      setTargetClass('');
      fetchData();
    } catch {
      toast.error('Failed to post notice');
    } finally {
      setSubmitting(false);
    }
  };

  const publicCount = useMemo(
    () => notices.filter((n) => n.targetAudience === 'All').length,
    [notices]
  );
  const targetedCount = Math.max(0, notices.length - publicCount);

  const getAudienceBadge = (notice) => {
    if (notice.targetAudience === 'Class' && notice.targetClass) {
      return {
        label: `Class ${notice.targetClass.grade}-${notice.targetClass.section}`,
        classes: 'bg-amber-50 text-amber-700 border-amber-200',
        border: 'border-l-[#F2A900]',
      };
    }
    if (notice.targetAudience === 'Teacher') {
      return {
        label: 'Teachers',
        classes: 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]',
        border: 'border-l-[#26BFA3]',
      };
    }
    if (notice.targetAudience === 'Student') {
      return {
        label: 'Students',
        classes: 'bg-[#F0F7FF] text-[#1A6EC4] border-[#CFE4FB]',
        border: 'border-l-[#1A6EC4]',
      };
    }
    return {
      label: 'All Campus',
      classes: 'bg-slate-100 text-[#0A4A8F] border-slate-200',
      border: 'border-l-[#0A4A8F]',
    };
  };

  if (loading) return <Loader message="Loading Institutional Notices Board..." />;

  return (
    <div className="space-y-4">
      {submitting && <Loader fullScreen text="Broadcasting Notice..." />}

      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Notices"
          value={notices.length}
          subtitle={`${filteredNotices.length} in current filter`}
          icon={Bell}
          chartPoints={[
            Math.max(notices.length - 4, 1),
            Math.max(notices.length - 2, 1),
            Math.max(notices.length - 1, 1),
            notices.length || 1,
          ]}
        />

        <KpiGradientCard
          variant="coral"
          title="Campus-Wide Circulars"
          value={publicCount}
          subtitle="Visible to all portals"
          icon={Megaphone}
          chartPoints={[
            Math.max(publicCount - 2, 1),
            Math.max(publicCount - 1, 1),
            publicCount || 1,
            publicCount || 1,
          ]}
        />

        <KpiGradientCard
          variant="royal"
          title="NOTICES BOARD"
          description="Publish institutional circulars and announcements for everyone, teachers, students, or specific grade sections."
          icon={Send}
          onClick={() => setComposerOpen(true)}
        />

        <KpiGradientCard
          variant="amber"
          title="Targeted Bulletins"
          value={targetedCount}
          subtitle="Role & class-specific notices"
          icon={Users}
          chartPoints={[
            Math.max(targetedCount - 2, 0),
            Math.max(targetedCount - 1, 0),
            targetedCount,
            targetedCount || 1,
          ]}
        />
      </div>

      {/* Post New Notice Composer Panel */}
      <DashboardPanel
        title="Post New Notice"
        rightSlot={
          <button
            type="button"
            onClick={() => setComposerOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F2F5F8] hover:bg-slate-200 text-[#0A4A8F] text-xs font-semibold border border-slate-200 transition cursor-pointer"
          >
            {composerOpen ? (
              <>
                Collapse <ChevronUp size={14} />
              </>
            ) : (
              <>
                Compose Notice <ChevronDown size={14} />
              </>
            )}
          </button>
        }
      >
        {composerOpen && (
          <form onSubmit={handleAddNotice} className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Notice Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Annual Sports Day Schedule & Guidelines"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Notice Date
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Notice Details *
              </label>
              <textarea
                placeholder="Write the full circular or announcement message..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                required
                rows="3"
                className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                  Target Audience:
                </span>
                {['All', 'Student', 'Teacher', 'Class'].map((opt) => (
                  <label
                    key={opt}
                    className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition select-none ${
                      targetAudience === opt
                        ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                        : 'bg-[#F2F5F8] text-slate-700 border-slate-200 hover:bg-slate-200/70'
                    }`}
                  >
                    <input
                      type="radio"
                      name="audience"
                      value={opt}
                      checked={targetAudience === opt}
                      onChange={(e) => setTargetAudience(e.target.value)}
                      className="sr-only"
                    />
                    {opt === 'All' ? 'All Campus' : opt}
                  </label>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Send size={13} /> Post Notice
              </button>
            </div>

            {targetAudience === 'Class' && (
              <div className="pt-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Select Target Class *
                </label>
                <select
                  className="w-full sm:w-72 px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
                  required
                >
                  <option value="">-- Select Target Class --</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      Class {c.grade}-{c.section}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </form>
        )}
      </DashboardPanel>

      {/* Notice History Panel */}
      <DashboardPanel
        title="Notices Board — Bulletin History"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title or details..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white w-44 sm:w-52"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 bg-[#F2F5F8] border border-slate-200 rounded-md px-2.5 py-1.5">
              <Filter className="w-3 h-3 text-slate-400" />
              <select
                value={audienceFilter}
                onChange={(e) => setAudienceFilter(e.target.value)}
                className="text-xs font-semibold text-slate-700 bg-transparent outline-none cursor-pointer"
              >
                <option value="all">All Audiences</option>
                <option value="All">All Campus</option>
                <option value="Student">Students</option>
                <option value="Teacher">Teachers</option>
                <option value="Class">Class</option>
              </select>
            </div>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-2.5 py-1.5 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
            >
              <option value="week">Last 7 Days (1 Week)</option>
              <option value="month">Last 30 Days (1 Month)</option>
              <option value="year">
                {currentYear ? `This Year (${currentYear})` : 'This Year'}
              </option>
              <option value="all">All Bulletins</option>
            </select>
          </div>
        }
      >
        <div className="p-4">
          {filteredNotices.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center">
              <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
              <h3 className="text-sm font-bold text-slate-700">
                No Notices Found
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                No notices matched the selected date range or filter. Try switching to &ldquo;All Bulletins&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {paginateItems(filteredNotices, noticePage, noticePageSize).items.map((notice) => {
                const badge = getAudienceBadge(notice);
                return (
                  <div
                    key={notice._id}
                    className={`bg-white border border-slate-200 border-l-4 ${badge.border} rounded-md p-4 hover:shadow-xs transition-shadow`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {notice.title}
                      </h3>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1">
                          <Calendar size={11} className="text-slate-400" />
                          {new Date(notice.date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                      {notice.details}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <Pagination
          totalItems={filteredNotices.length}
          currentPage={paginateItems(filteredNotices, noticePage, noticePageSize).currentPage}
          pageSize={noticePageSize}
          onPageChange={setNoticePage}
          onPageSizeChange={setNoticePageSize}
          itemLabel="notices"
        />
      </DashboardPanel>
    </div>
  );
};

export default Notices;
