'use client';

import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  CalendarPlus,
  Send,
  History,
  CheckCircle2,
  XCircle,
  Clock,
  Info,
  X,
  RefreshCw,
  FileText,
} from 'lucide-react';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const STATUS_FILTERS = ['All', 'Pending', 'Approved', 'Rejected'];

const countDaysInclusive = (startDate, endDate) => {
  if (!startDate || !endDate) return 0;
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? diff : 0;
};

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const TeacherLeaves = () => {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState('All');
  const [refreshTick, setRefreshTick] = useState(0);
  const [formData, setFormData] = useState({
    leaveType: 'Sick Leave',
    startDate: '',
    endDate: '',
    reason: '',
  });

  useEffect(() => {
    let mounted = true;
    const fetchLeaves = async () => {
      try {
        setLoading(true);
        const res = await api.get('/management/leave/my-leaves');
        if (mounted) {
          setLeaves(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (mounted) {
          toast.error('Failed to load leave history');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };
    fetchLeaves();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.startDate && formData.endDate && formData.endDate < formData.startDate) {
      toast.error('End date cannot be earlier than start date');
      return;
    }
    try {
      setSubmitting(true);
      await api.post('/management/leave/request', formData);
      toast.success('Leave request submitted successfully');
      setShowRequestModal(false);
      setFormData({ leaveType: 'Sick Leave', startDate: '', endDate: '', reason: '' });
      setRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const pending = leaves.filter((l) => l.status === 'Pending').length;
    const approvedList = leaves.filter((l) => l.status === 'Approved');
    const rejected = leaves.filter((l) => l.status === 'Rejected').length;
    const approvedDays = approvedList.reduce(
      (sum, l) => sum + countDaysInclusive(l.startDate, l.endDate),
      0
    );
    return {
      pending,
      approved: approvedList.length,
      rejected,
      total: leaves.length,
      approvedDays,
    };
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    if (statusFilter === 'All') return leaves;
    return leaves.filter((l) => l.status === statusFilter);
  }, [leaves, statusFilter]);

  const getStatusStyle = (status) => {
    switch (status) {
      case 'Approved':
        return 'bg-[#26BFA3]/15 text-[#147a67] border-[#26BFA3]/30';
      case 'Rejected':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-[#F2A900]/15 text-[#9a6b00] border-[#F2A900]/30';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Approved':
        return <CheckCircle2 size={12} />;
      case 'Rejected':
        return <XCircle size={12} />;
      default:
        return <Clock size={12} />;
    }
  };

  const requestedDays = countDaysInclusive(formData.startDate, formData.endDate);

  if (loading && leaves.length === 0) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#1A6EC4]" />
          Accessing leave registry...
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
            <CalendarPlus size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Attendance &amp; Leave
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Submit absence requests and track approval status
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            title="Refresh leave history"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRequestModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-[12.5px] font-semibold shadow-xs transition cursor-pointer"
          >
            <Send size={14} />
            Request Leave
          </button>
        </div>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="amber"
          title="Pending"
          value={stats.pending}
          subtitle="Awaiting admin review"
          icon={Clock}
        />
        <KpiGradientCard
          variant="teal"
          title="Approved"
          value={stats.approved}
          subtitle={`${stats.approvedDays} approved ${stats.approvedDays === 1 ? 'day' : 'days'}`}
          icon={CheckCircle2}
        />
        <KpiGradientCard
          variant="coral"
          title="Rejected"
          value={stats.rejected}
          subtitle="Declined requests"
          icon={XCircle}
        />
        <KpiGradientCard
          variant="royal"
          title="Total Applied"
          value={stats.total}
          subtitle="All submitted requests"
          icon={FileText}
        />
      </div>

      {/* Leave History Panel */}
      <DashboardPanel
        title="Leave History"
        rightSlot={
          <div className="flex flex-wrap items-center gap-1">
            {loading && (
              <span className="text-[11px] font-semibold text-[#1A6EC4] mr-1 inline-flex items-center gap-1">
                <RefreshCw size={12} className="animate-spin" /> Syncing...
              </span>
            )}
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer ${
                  statusFilter === status
                    ? 'bg-[#0A4A8F] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        }
      >
        {filteredLeaves.length > 0 ? (
          <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Leave Type</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Days</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Admin Comment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                {filteredLeaves.map((l) => {
                  const days = countDaysInclusive(l.startDate, l.endDate);
                  return (
                    <tr key={l._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{l.leaveType}</div>
                        <div className="text-[11px] text-slate-400">
                          Applied on {formatDate(l.appliedDate)}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap tabular-nums">
                        {formatDate(l.startDate)} – {formatDate(l.endDate)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold tabular-nums">
                          {days} {days === 1 ? 'day' : 'days'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs">
                        <p className="line-clamp-2">{l.reason}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 ${getStatusStyle(
                            l.status
                          )}`}
                        >
                          {getStatusIcon(l.status)} {l.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-slate-500 max-w-xs">
                        {l.adminComment ? (
                          <span>{l.adminComment}</span>
                        ) : (
                          <span className="italic text-slate-400">No comments yet</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-14 text-center space-y-2">
            <History size={34} className="mx-auto text-slate-300" />
            <p className="text-[13.5px] font-semibold text-slate-600">
              {statusFilter === 'All'
                ? 'No leave history found for your account'
                : `No ${statusFilter.toLowerCase()} leave requests`}
            </p>
            <p className="text-[12px] text-slate-400">
              {statusFilter === 'All'
                ? 'Click "Request Leave" above to submit an absence request.'
                : 'Try switching the status filter to view other requests.'}
            </p>
          </div>
        )}
      </DashboardPanel>

      {/* Request Modal */}
      {showRequestModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
          onClick={() => !submitting && setShowRequestModal(false)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight">New Leave Request</h2>
                <p className="text-white/75 text-[11.5px]">
                  Submit your absence for administrative review
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setShowRequestModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded hover:bg-white/15 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Type of Absence *
                </label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                  value={formData.leaveType}
                  onChange={(e) => setFormData({ ...formData, leaveType: e.target.value })}
                  required
                >
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Duty Leave">Duty Leave</option>
                  <option value="Emergency Leave">Emergency Leave</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    End Date *
                  </label>
                  <input
                    type="date"
                    min={formData.startDate || undefined}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    required
                  />
                </div>
              </div>

              {requestedDays > 0 && (
                <div className="text-[11.5px] font-semibold text-[#0A4A8F] bg-[#EBF3FC] border border-[#C7DDF7] rounded-md px-3 py-1.5">
                  Requested duration: {requestedDays} {requestedDays === 1 ? 'day' : 'days'}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Reason for Leave *
                </label>
                <textarea
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] text-slate-800 focus:border-[#1A6EC4] outline-none min-h-[100px] resize-y"
                  placeholder="Please provide a brief explanation for your absence..."
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  required
                />
              </div>

              <div className="flex items-start gap-2.5 p-3 bg-[#EBF3FC]/70 rounded-md border border-[#C7DDF7]">
                <Info size={15} className="text-[#1A6EC4] mt-0.5 shrink-0" />
                <p className="text-[11.5px] text-slate-700 leading-relaxed">
                  Requests should be submitted at least 48 hours in advance for planned leave.
                  Medical certificates may be required for sick leave exceeding 2 days.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[12.5px] font-semibold transition cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-[12.5px] font-semibold shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                  <Send size={13} />
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherLeaves;
