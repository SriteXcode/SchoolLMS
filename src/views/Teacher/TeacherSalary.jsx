'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  Wallet,
  FileText,
  Printer,
  Calendar,
  TrendingUp,
  TrendingDown,
  Clock,
  RefreshCw,
  IndianRupee,
} from 'lucide-react';
import DocumentHeader from '@/components/DocumentHeader';
import { printDocumentElement } from '@/utils/documentPrint';
import { DashboardPanel, KpiGradientCard } from '@/components/DashboardWidgets';

const formatINR = (amount) => `₹${(Number(amount) || 0).toLocaleString('en-IN')}`;

const formatDateShort = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const TeacherSalary = () => {
  const [salaries, setSalaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewReceipt, setViewReceipt] = useState(null);
  const [schoolConfig, setSchoolConfig] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [refreshTick, setRefreshTick] = useState(0);

  const user = useMemo(() => {
    try {
      return JSON.parse(safeStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  }, []);

  useEffect(() => {
    if (!user._id) {
      setLoading(false);
      return;
    }
    let mounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [salaryRes, schoolRes] = await Promise.all([
          api.get(`/management/salary/history/${user._id}`),
          api.get('/management/school/config'),
        ]);
        if (!mounted) return;
        setSalaries(Array.isArray(salaryRes.data) ? salaryRes.data : []);
        setSchoolConfig(schoolRes.data || null);
      } catch {
        if (mounted) {
          toast.error('Failed to load financial records');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };
    fetchData();
    return () => {
      mounted = false;
    };
  }, [user._id, refreshTick]);

  const stats = useMemo(() => {
    let lifetimePaid = 0;
    let paidCount = 0;
    let pendingTotal = 0;
    let pendingCount = 0;
    let totalIncentives = 0;
    let totalDeductions = 0;

    salaries.forEach((s) => {
      const inc = (s.bonus || 0) + (s.increment || 0) + (s.hike || 0);
      const ded = (s.deductions || []).reduce((acc, d) => acc + (d.amount || 0), 0);
      totalIncentives += inc;
      totalDeductions += ded;
      if (s.status === 'Paid') {
        lifetimePaid += Number(s.totalAmount) || 0;
        paidCount += 1;
      } else {
        pendingTotal += Number(s.totalAmount) || 0;
        pendingCount += 1;
      }
    });

    return {
      lifetimePaid,
      paidCount,
      pendingTotal,
      pendingCount,
      totalIncentives,
      totalDeductions,
    };
  }, [salaries]);

  const filteredSalaries = useMemo(() => {
    if (statusFilter === 'All') return salaries;
    if (statusFilter === 'Paid') return salaries.filter((s) => s.status === 'Paid');
    return salaries.filter((s) => s.status !== 'Paid');
  }, [salaries, statusFilter]);

  const printReceipt = () => {
    printDocumentElement(
      'salary-receipt-content',
      `PaySlip-${viewReceipt?.month || ''}-${viewReceipt?.year || ''}`
    );
  };

  if (loading && salaries.length === 0) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#1A6EC4]" />
          Accessing secure payroll archives...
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
            <Wallet size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Payroll &amp; Earnings
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Manage your digital pay slips and disbursement records
              {user.name ? ` • ${user.name}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setRefreshTick((t) => t + 1)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60 self-start md:self-auto"
          title="Refresh payroll history"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Lifetime Earnings"
          value={formatINR(stats.lifetimePaid)}
          subtitle={`${stats.paidCount} disbursed ${stats.paidCount === 1 ? 'slip' : 'slips'}`}
          icon={IndianRupee}
        />
        <KpiGradientCard
          variant="amber"
          title="Pending Payout"
          value={formatINR(stats.pendingTotal)}
          subtitle={`${stats.pendingCount} awaiting disbursement`}
          icon={Clock}
        />
        <KpiGradientCard
          variant="royal"
          title="Total Incentives"
          value={formatINR(stats.totalIncentives)}
          subtitle="Bonus, increments & hikes"
          icon={TrendingUp}
        />
        <KpiGradientCard
          variant="coral"
          title="Total Deductions"
          value={formatINR(stats.totalDeductions)}
          subtitle="Recorded payroll deductions"
          icon={TrendingDown}
        />
      </div>

      {/* Payment History Panel */}
      <DashboardPanel
        title="Payment History"
        rightSlot={
          <div className="flex items-center gap-1">
            {loading && (
              <span className="text-[11px] font-semibold text-[#1A6EC4] mr-1 inline-flex items-center gap-1">
                <RefreshCw size={12} className="animate-spin" /> Syncing...
              </span>
            )}
            {['All', 'Paid', 'Pending'].map((status) => (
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
        {filteredSalaries.length > 0 ? (
          <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Base Salary</th>
                  <th className="py-3 px-4">Incentives</th>
                  <th className="py-3 px-4">Deductions</th>
                  <th className="py-3 px-4">Net Payable</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                {filteredSalaries.map((record) => {
                  const incentives =
                    (record.bonus || 0) + (record.increment || 0) + (record.hike || 0);
                  const deductions = (record.deductions || []).reduce(
                    (acc, d) => acc + (d.amount || 0),
                    0
                  );

                  return (
                    <tr
                      key={record._id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">
                          {record.month} {record.year}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {record.paymentDate
                            ? `Paid on ${formatDateShort(record.paymentDate)}`
                            : 'Awaiting disbursement'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700 tabular-nums whitespace-nowrap">
                        {formatINR(record.baseSalary)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#147a67] tabular-nums whitespace-nowrap">
                        {incentives > 0 ? `+${formatINR(incentives)}` : '—'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-rose-600 tabular-nums whitespace-nowrap">
                        {deductions > 0 ? `-${formatINR(deductions)}` : '—'}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#0A4A8F] text-[14px] tabular-nums whitespace-nowrap">
                        {formatINR(record.totalAmount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            record.status === 'Paid'
                              ? 'bg-[#26BFA3]/15 text-[#147a67] border-[#26BFA3]/30'
                              : 'bg-[#F2A900]/15 text-[#9a6b00] border-[#F2A900]/30'
                          }`}
                        >
                          {record.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {record.status === 'Paid' ? (
                          <button
                            type="button"
                            onClick={() => setViewReceipt(record)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#EBF3FC] text-[#0A4A8F] border border-[#C7DDF7] hover:bg-[#0A4A8F] hover:text-white text-[11.5px] font-semibold transition cursor-pointer"
                            title="View Pay Slip"
                          >
                            <FileText size={13} />
                            Pay Slip
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Pending</span>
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
            <Calendar size={34} className="mx-auto text-slate-300" />
            <p className="text-[13.5px] font-semibold text-slate-600">
              No payroll records found
            </p>
            <p className="text-[12px] text-slate-400">
              {statusFilter === 'All'
                ? 'Processed salary slips for your account will appear here.'
                : `No ${statusFilter.toLowerCase()} salary records found.`}
            </p>
          </div>
        )}
      </DashboardPanel>

      {/* Receipt Modal */}
      {viewReceipt && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
          onClick={() => setViewReceipt(null)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div id="salary-receipt-content" className="p-6 space-y-5 text-left">
              <DocumentHeader
                schoolConfig={schoolConfig}
                docType="PAYROLL VOUCHER & SALARY SLIP"
                docNumber={`SAL-${viewReceipt._id.slice(-8).toUpperCase()}`}
                docDate={formatDateShort(viewReceipt.paymentDate)}
                statusLabel="DISBURSED"
                statusTone="teal"
                compact
              />

              <div className="grid grid-cols-2 gap-4 bg-[#F2F5F8] border border-slate-200 rounded p-3 text-[12px]">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                    Employee
                  </div>
                  <div className="font-bold text-slate-900 uppercase">{user.name}</div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">
                    {user.role}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                    Pay Period
                  </div>
                  <div className="font-bold text-slate-900">
                    {viewReceipt.month} {viewReceipt.year}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Released: {formatDateShort(viewReceipt.paymentDate)}
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded overflow-hidden">
                <div className="bg-[#0A4A8F] text-white px-3.5 py-2 flex justify-between text-[10.5px] font-bold uppercase tracking-wider">
                  <span>Earnings &amp; Deductions</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="p-3.5 space-y-2.5 bg-white text-[13px]">
                  <div className="flex justify-between font-semibold text-slate-700">
                    <span>Fixed Base Pay</span>
                    <span className="tabular-nums">{formatINR(viewReceipt.baseSalary)}</span>
                  </div>
                  {viewReceipt.bonus > 0 && (
                    <div className="flex justify-between font-semibold text-emerald-600">
                      <span>Performance Bonus</span>
                      <span className="tabular-nums">+ {formatINR(viewReceipt.bonus)}</span>
                    </div>
                  )}
                  {viewReceipt.increment > 0 && (
                    <div className="flex justify-between font-semibold text-[#1A6EC4]">
                      <span>Session Increment</span>
                      <span className="tabular-nums">
                        + {formatINR(viewReceipt.increment)}
                      </span>
                    </div>
                  )}
                  {viewReceipt.hike > 0 && (
                    <div className="flex justify-between font-semibold text-blue-600">
                      <span>Annual Hike</span>
                      <span className="tabular-nums">+ {formatINR(viewReceipt.hike)}</span>
                    </div>
                  )}
                  {viewReceipt.deductions?.map((d, i) => (
                    <div key={i} className="flex justify-between font-semibold text-rose-600">
                      <span>{d.name || 'Deduction'}</span>
                      <span className="tabular-nums">- {formatINR(d.amount)}</span>
                    </div>
                  ))}
                  <div className="pt-3 border-t border-slate-200 flex justify-between items-center bg-[#F2F5F8] -mx-3.5 -mb-3.5 px-3.5 py-3">
                    <span className="text-xs font-bold text-[#0A4A8F] uppercase tracking-wider">
                      Net Disbursement
                    </span>
                    <span className="text-lg font-extrabold text-[#0A4A8F] tabular-nums">
                      {formatINR(viewReceipt.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 flex justify-between items-end text-[10px] text-slate-500">
                <div>
                  <div className="w-32 border-b border-slate-400 mb-1" />
                  <span className="font-semibold uppercase">Accounts Officer</span>
                </div>
                <div className="text-right">
                  <div className="w-32 border-b border-slate-400 mb-1 ml-auto" />
                  <span className="font-semibold uppercase">Principal / Director</span>
                </div>
              </div>
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex gap-2.5">
              <button
                type="button"
                onClick={printReceipt}
                className="flex-1 py-2 bg-[#0A4A8F] text-white rounded font-semibold text-xs hover:bg-[#1A6EC4] transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer size={14} /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => setViewReceipt(null)}
                className="px-5 py-2 bg-white text-slate-600 rounded font-semibold text-xs border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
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

export default TeacherSalary;
