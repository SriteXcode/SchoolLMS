'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  Users,
  Clock,
  IndianRupee,
  Wallet,
  Search,
  CheckCircle,
  Plus,
  Printer,
  X,
  FileText,
  Edit3,
  Trash2,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import Pagination, { paginateItems } from '@/components/Pagination';
import DocumentHeader from '@/components/DocumentHeader';
import { printDocumentElement } from '@/utils/documentPrint';

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const getInitialSalaryForm = () => ({
  month: months[new Date().getMonth()],
  year: new Date().getFullYear(),
  baseSalary: 30000,
  bonus: 0,
  deductions: [],
  paymentMethod: 'Bank Transfer',
  status: 'Pending',
});

const ManageSalaries = () => {
  const [personnel, setPersonnel] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Modals State
  const [showModal, setShowModal] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [ledgerStaff, setLedgerStaff] = useState(null);
  const [ledgerYearFilter, setLedgerYearFilter] = useState('All');
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState('All');
  const [viewSlip, setViewSlip] = useState(null);

  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [staffFilter, setStaffFilter] = useState('All');

  // Salary Form & Deduction Draft State
  const [salaryData, setSalaryData] = useState(getInitialSalaryForm);
  const [deductionDraft, setDeductionDraft] = useState({ name: '', amount: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [teachersRes, staffAllRes, salariesRes] = await Promise.allSettled([
        axios.get('/teacher/getall'),
        axios.get('/management/staff/all'),
        axios.get('/salary/all'),
      ]);

      const mergedMap = new Map();
      if (teachersRes.status === 'fulfilled' && Array.isArray(teachersRes.value.data)) {
        teachersRes.value.data.forEach((t) => {
          mergedMap.set(t._id, {
            ...t,
            staffModel: 'Teacher',
            displayRole: t.qualification ? `Teacher (${t.qualification})` : 'Teacher',
            email: t.user?.email || t.email || '',
            phone: t.user?.phone || t.phone || '',
          });
        });
      }

      if (staffAllRes.status === 'fulfilled' && staffAllRes.value.data) {
        const { teachers: mgmtTeachers = [], otherStaff = [] } = staffAllRes.value.data;
        mgmtTeachers.forEach((t) => {
          if (!mergedMap.has(t._id)) {
            mergedMap.set(t._id, {
              ...t,
              staffModel: 'Teacher',
              displayRole: 'Teacher',
              email: t.user?.email || t.email || '',
              phone: t.user?.phone || t.phone || '',
            });
          }
        });
        otherStaff.forEach((s) => {
          mergedMap.set(s._id, {
            ...s,
            staffModel: 'Staff',
            displayRole: s.role || 'Administrative Staff',
            email: s.user?.email || s.email || '',
            phone: s.user?.phone || s.phone || '',
          });
        });
      }

      setPersonnel(Array.from(mergedMap.values()));

      if (salariesRes.status === 'fulfilled' && Array.isArray(salariesRes.value.data)) {
        setSalaries(salariesRes.value.data);
      } else {
        setSalaries([]);
      }
    } catch {
      toast.error('Failed to fetch salary data');
    } finally {
      setLoading(false);
    }
  };

  const getStaffIdFromSalary = (sal) => sal?.staff?._id || sal?.staff || sal?.teacher?._id || sal?.teacher;

  const getStaffLedgerRecords = (staffId) =>
    salaries.filter((s) => String(getStaffIdFromSalary(s)) === String(staffId));

  const handleOpenModal = (member, existingRecord = null) => {
    setSelectedTeacher(member);
    setDeductionDraft({ name: '', amount: '' });
    if (existingRecord) {
      setSalaryData({
        month: existingRecord.month || months[new Date().getMonth()],
        year: existingRecord.year || new Date().getFullYear(),
        baseSalary: Number(existingRecord.baseSalary || 0),
        bonus: Number(existingRecord.bonus || 0),
        deductions: Array.isArray(existingRecord.deductions)
          ? existingRecord.deductions.map((d) => ({
              name: d.name || 'Deduction',
              amount: Number(d.amount || 0),
            }))
          : [],
        paymentMethod: existingRecord.paymentMethod || 'Bank Transfer',
        status: existingRecord.status || 'Pending',
      });
    } else {
      setSalaryData({
        ...getInitialSalaryForm(),
        baseSalary: member.baseSalary || member.salary || 30000,
      });
    }
    setShowModal(true);
  };

  const handleAddDeductionRow = () => {
    const amt = Number(deductionDraft.amount);
    if (!deductionDraft.name.trim() || !amt || amt <= 0) {
      return toast.error('Enter deduction label and valid amount');
    }
    setSalaryData((prev) => ({
      ...prev,
      deductions: [
        ...(prev.deductions || []),
        { name: deductionDraft.name.trim(), amount: amt },
      ],
    }));
    setDeductionDraft({ name: '', amount: '' });
  };

  const handleRemoveDeductionRow = (idx) => {
    setSalaryData((prev) => ({
      ...prev,
      deductions: prev.deductions.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveSalary = async (e) => {
    e.preventDefault();
    if (!selectedTeacher?._id) return;
    setSubmitting(true);
    try {
      await axios.post('/salary/record', {
        ...salaryData,
        baseSalary: Number(salaryData.baseSalary || 0),
        bonus: Number(salaryData.bonus || 0),
        year: Number(salaryData.year || new Date().getFullYear()),
        staffId: selectedTeacher._id,
        teacherId: selectedTeacher._id,
        staffModel: selectedTeacher.staffModel || 'Teacher',
      });
      toast.success('Salary record saved');
      setShowModal(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save salary');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkAsPaid = async (sal) => {
    setSubmitting(true);
    try {
      await axios.post(`/salary/pay/${sal._id}`, {
        paymentMethod: sal.paymentMethod || 'Bank Transfer',
      });
      toast.success('Salary marked as paid');
      fetchData();
    } catch {
      toast.error('Failed to update status');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const paid = salaries.filter((s) => s.status === 'Paid');
    const pending = salaries.filter((s) => s.status === 'Pending');
    const totalDisbursed = paid.reduce(
      (sum, s) => sum + Number(s.totalAmount || s.baseSalary || 0),
      0
    );
    return {
      paidCount: paid.length,
      pendingCount: pending.length,
      totalDisbursed,
    };
  }, [salaries]);

  const filteredPersonnel = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return personnel;
    return personnel.filter((t) =>
      `${t.name || ''} ${t.email || ''} ${t.displayRole || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [personnel, searchTerm]);

  const [salaryPage, setSalaryPage] = useState(1);
  const [salaryPageSize, setSalaryPageSize] = useState(10);

  useEffect(() => {
    setSalaryPage(1);
  }, [statusFilter, staffFilter]);

  const filteredSalaries = useMemo(() => {
    return salaries.filter((s) => {
      const matchesStatus = statusFilter === 'All' || s.status === statusFilter;
      const matchesStaff =
        staffFilter === 'All' ||
        String(getStaffIdFromSalary(s)) === String(staffFilter);
      return matchesStatus && matchesStaff;
    });
  }, [salaries, statusFilter, staffFilter]);

  const ledgerRecords = useMemo(() => {
    if (!ledgerStaff) return [];
    return salaries.filter((s) => {
      if (String(getStaffIdFromSalary(s)) !== String(ledgerStaff._id)) return false;
      const matchesYear =
        ledgerYearFilter === 'All' || String(s.year) === String(ledgerYearFilter);
      const matchesStatus =
        ledgerStatusFilter === 'All' || s.status === ledgerStatusFilter;
      return matchesYear && matchesStatus;
    });
  }, [ledgerStaff, salaries, ledgerYearFilter, ledgerStatusFilter]);

  const ledgerSummary = useMemo(() => {
    if (!ledgerStaff) {
      return {
        totalPaid: 0,
        totalPending: 0,
        totalBonusAndHike: 0,
        totalDeductions: 0,
        years: [],
      };
    }
    const allForStaff = salaries.filter(
      (s) => String(getStaffIdFromSalary(s)) === String(ledgerStaff._id)
    );
    const years = Array.from(new Set(allForStaff.map((s) => s.year))).sort(
      (a, b) => b - a
    );
    return {
      totalPaid: allForStaff
        .filter((s) => s.status === 'Paid')
        .reduce((acc, s) => acc + Number(s.totalAmount || s.baseSalary || 0), 0),
      totalPending: allForStaff
        .filter((s) => s.status !== 'Paid')
        .reduce((acc, s) => acc + Number(s.totalAmount || s.baseSalary || 0), 0),
      totalBonusAndHike: allForStaff.reduce(
        (acc, s) =>
          acc + Number(s.bonus || 0) + Number(s.increment || 0) + Number(s.hike || 0),
        0
      ),
      totalDeductions: allForStaff.reduce(
        (acc, s) =>
          acc +
          (s.deductions || []).reduce((dSum, d) => dSum + Number(d.amount || 0), 0),
        0
      ),
      years,
    };
  }, [ledgerStaff, salaries]);

  const draftNetTotal = useMemo(() => {
    const base = Number(salaryData.baseSalary || 0);
    const bonus = Number(salaryData.bonus || 0);
    const ded = (salaryData.deductions || []).reduce(
      (sum, d) => sum + Number(d.amount || 0),
      0
    );
    return Math.max(0, base + bonus - ded);
  }, [salaryData]);

  if (loading) return <Loader message="Loading Staff Payroll Registry..." />;

  return (
    <div className="space-y-4">
      {submitting && <Loader fullScreen text="Updating Payroll Records..." />}

      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Staff Members"
          value={personnel.length}
          subtitle="Payroll-eligible personnel"
          icon={Users}
          chartPoints={[
            Math.max(personnel.length - 3, 1),
            Math.max(personnel.length - 1, 1),
            personnel.length || 1,
            personnel.length || 1,
          ]}
        />

        <KpiGradientCard
          variant="coral"
          title="Pending Payouts"
          value={stats.pendingCount}
          subtitle={
            stats.pendingCount > 0 ? 'Awaiting disbursement' : 'All payouts settled'
          }
          icon={Clock}
          chartPoints={[
            stats.pendingCount + 2,
            stats.pendingCount + 1,
            stats.pendingCount,
            stats.pendingCount,
          ]}
          onClick={() => setStatusFilter('Pending')}
        />

        <KpiGradientCard
          variant="royal"
          title="STAFF SALARY MANAGEMENT"
          description="Click any personnel row to open their detailed payment ledger, or add/edit monthly payouts and print slips."
          icon={Wallet}
          onClick={() => {
            if (personnel[0]) setLedgerStaff(personnel[0]);
          }}
        />

        <KpiGradientCard
          variant="amber"
          title="Total Disbursed"
          value={`₹${stats.totalDisbursed.toLocaleString()}`}
          subtitle={`${stats.paidCount} Settled Vouchers`}
          icon={IndianRupee}
          chartPoints={[40, 55, 70, 90]}
          onClick={() => setStatusFilter('Paid')}
        />
      </div>

      {/* Main CampusGrid Full-Width Stacked Workspace */}
      <div className="space-y-4">
        {/* Major Full-Width Panel: Personnel Directory with Ledger Summary */}
        <div>
          <DashboardPanel
            title="Staff Salary Management — Personnel"
            rightSlot={
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search staff, role, email..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white w-52 sm:w-64"
                />
              </div>
            }
          >
            <div className="p-4">
              <div className="overflow-x-auto custom-scrollbar border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead>
                    <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                      <th className="py-2.5 px-3.5">Staff Member</th>
                      <th className="py-2.5 px-3.5">Role & Contact</th>
                      <th className="py-2.5 px-3.5 text-center">Records</th>
                      <th className="py-2.5 px-3.5 text-right">Disbursed Total</th>
                      <th className="py-2.5 px-3.5 text-right">Pending Due</th>
                      <th className="py-2.5 px-3.5">Last Payment</th>
                      <th className="py-2.5 px-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {filteredPersonnel.length > 0 ? (
                      filteredPersonnel.map((member) => {
                        const staffRecords = getStaffLedgerRecords(member._id);
                        const paidRecords = staffRecords.filter(
                          (r) => r.status === 'Paid'
                        );
                        const paidTotal = paidRecords.reduce(
                          (sum, r) =>
                            sum + Number(r.totalAmount || r.baseSalary || 0),
                          0
                        );
                        const pendingRecords = staffRecords.filter(
                          (r) => r.status === 'Pending'
                        );
                        const pendingTotal = pendingRecords.reduce(
                          (sum, r) =>
                            sum + Number(r.totalAmount || r.baseSalary || 0),
                          0
                        );
                        const lastPaid = paidRecords[0];

                        return (
                          <tr
                            key={member._id}
                            onClick={() => {
                              setLedgerYearFilter('All');
                              setLedgerStatusFilter('All');
                              setLedgerStaff(member);
                            }}
                            className="hover:bg-[#F0F7FF]/60 transition-colors cursor-pointer"
                          >
                            <td className="py-2.5 px-3.5">
                              <div className="font-semibold text-slate-800">
                                {member.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {member.email || 'No email'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3.5">
                              <span className="inline-block px-2 py-0.5 rounded bg-[#F0F7FF] text-[#1A6EC4] text-[10.5px] font-semibold">
                                {member.displayRole}
                              </span>
                              {member.phone && (
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {member.phone}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 text-center font-semibold text-slate-700">
                              {staffRecords.length}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-bold text-[#148772]">
                              ₹{paidTotal.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3.5 text-right">
                              {pendingTotal > 0 ? (
                                <span className="font-bold text-amber-600">
                                  ₹{pendingTotal.toLocaleString()} ({pendingRecords.length})
                                </span>
                              ) : (
                                <span className="text-slate-400 text-xs">₹0</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 text-xs text-slate-600">
                              {lastPaid
                                ? `${lastPaid.month} ${lastPaid.year}`
                                : 'No payouts yet'}
                            </td>
                            <td
                              className="py-2.5 px-3.5 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLedgerYearFilter('All');
                                    setLedgerStatusFilter('All');
                                    setLedgerStaff(member);
                                  }}
                                  title="Open Detailed Payment Ledger"
                                  className="inline-flex items-center gap-1 bg-[#F0F7FF] hover:bg-[#1A6EC4] text-[#0A4A8F] hover:text-white border border-[#CFE4FB] px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer"
                                >
                                  <FileText size={11} /> Payment Ledger
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenModal(member)}
                                  title="Add or Edit Salary"
                                  className="inline-flex items-center gap-1 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer"
                                >
                                  <Plus size={11} /> Pay / Set
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center text-slate-400 text-xs"
                        >
                          No matching staff members found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination
                totalItems={filteredSalaries.length}
                currentPage={paginateItems(filteredSalaries, salaryPage, salaryPageSize).currentPage}
                pageSize={salaryPageSize}
                onPageChange={setSalaryPage}
                onPageSizeChange={setSalaryPageSize}
                itemLabel="salary records"
                className="rounded-b-md border-x border-b border-slate-200"
              />
            </div>
          </DashboardPanel>
        </div>

        {/* Detailed Payment Status & Vouchers Ledger */}
        <div>
          <DashboardPanel
            title="Payment Status & Detailed Vouchers"
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={staffFilter}
                  onChange={(e) => setStaffFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer max-w-[160px]"
                >
                  <option value="All">All Personnel</option>
                  {personnel.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
                >
                  <option value="All">All Statuses</option>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
            }
          >
            <div className="p-4">
              <div className="overflow-x-auto custom-scrollbar border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#0A4A8F] text-white text-[10.5px] font-semibold uppercase tracking-wider">
                      <th className="py-2.5 px-3">Staff</th>
                      <th className="py-2.5 px-3">Period</th>
                      <th className="py-2.5 px-3 text-right">Breakdown</th>
                      <th className="py-2.5 px-3 text-right">Net Total</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {filteredSalaries.length > 0 ? (
                      paginateItems(filteredSalaries, salaryPage, salaryPageSize).items.map((sal) => {
                        const sid = getStaffIdFromSalary(sal);
                        const matchedMember =
                          personnel.find((p) => String(p._id) === String(sid)) ||
                          null;
                        const staffName =
                          sal.staff?.name ||
                          sal.teacher?.name ||
                          matchedMember?.name ||
                          'Staff Member';
                        const base = Number(sal.baseSalary || 0);
                        const bonus =
                          Number(sal.bonus || 0) +
                          Number(sal.increment || 0) +
                          Number(sal.hike || 0);
                        const ded = (sal.deductions || []).reduce(
                          (sum, d) => sum + Number(d.amount || 0),
                          0
                        );
                        const net = Number(sal.totalAmount || base);

                        return (
                          <tr
                            key={sal._id}
                            className="hover:bg-[#F2F5F8]/70 transition-colors"
                          >
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={() => {
                                  if (matchedMember) {
                                    setLedgerYearFilter('All');
                                    setLedgerStatusFilter('All');
                                    setLedgerStaff(matchedMember);
                                  }
                                }}
                                className="font-semibold text-slate-800 hover:text-[#1A6EC4] text-left cursor-pointer"
                              >
                                {staffName}
                              </button>
                              <div className="text-[10.5px] text-slate-500">
                                {sal.paymentMethod || 'Bank Transfer'}
                                {sal.paymentDate
                                  ? ` • ${new Date(
                                      sal.paymentDate
                                    ).toLocaleDateString()}`
                                  : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 font-medium">
                              {sal.month} {sal.year}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[11px] text-slate-500">
                              <div>Base: ₹{base.toLocaleString()}</div>
                              {bonus > 0 && (
                                <div className="text-emerald-600">
                                  +₹{bonus.toLocaleString()} Bonus
                                </div>
                              )}
                              {ded > 0 && (
                                <div className="text-rose-600">
                                  -₹{ded.toLocaleString()} Ded.
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-[#0A4A8F]">
                              ₹{net.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  sal.status === 'Paid'
                                    ? 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {sal.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                {sal.status === 'Pending' && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkAsPaid(sal)}
                                    className="inline-flex items-center gap-1 bg-[#26BFA3] hover:opacity-90 text-white px-2 py-1 rounded text-[10.5px] font-semibold transition cursor-pointer"
                                  >
                                    <CheckCircle size={10} /> Pay
                                  </button>
                                )}
                                {matchedMember && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenModal(matchedMember, sal)}
                                    title="Edit Record"
                                    className="p-1.5 rounded bg-slate-100 text-slate-600 hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                                  >
                                    <Edit3 size={11} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setViewSlip(sal)}
                                  title="View / Print Pay Slip"
                                  className="p-1.5 rounded bg-[#F0F7FF] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white transition cursor-pointer"
                                >
                                  <Printer size={11} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-slate-400 text-xs"
                        >
                          No salary records found for this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination
                totalItems={filteredSalaries.length}
                currentPage={paginateItems(filteredSalaries, salaryPage, salaryPageSize).currentPage}
                pageSize={salaryPageSize}
                onPageChange={setSalaryPage}
                onPageSizeChange={setSalaryPageSize}
                itemLabel="salary records"
                className="rounded-b-md border-x border-b border-slate-200"
              />
            </div>
          </DashboardPanel>
        </div>
      </div>

      {/* Detailed Personnel Payment Ledger Modal */}
      {ledgerStaff && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[120] flex justify-center modal-overlay-safe"
          onClick={() => setLedgerStaff(null)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-[#0A4A8F] text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="text-sm font-bold">
                  Detailed Payment Ledger — {ledgerStaff.name}
                </h2>
                <p className="text-[11px] text-white/75">
                  {ledgerStaff.displayRole}
                  {ledgerStaff.email ? ` • ${ledgerStaff.email}` : ''}
                  {ledgerStaff.phone ? ` • ${ledgerStaff.phone}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenModal(ledgerStaff)}
                  className="px-3 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Add Entry
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printDocumentElement(
                      'staff-detailed-ledger-print',
                      `Salary-Ledger-${ledgerStaff.name}`
                    )
                  }
                  className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer size={12} /> Print Ledger
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerStaff(null)}
                  className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Filters Bar */}
            <div className="px-5 py-2.5 bg-[#F2F5F8] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="text-xs font-semibold text-slate-600">
                Showing {ledgerRecords.length} payment{' '}
                {ledgerRecords.length === 1 ? 'entry' : 'entries'}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={ledgerYearFilter}
                  onChange={(e) => setLedgerYearFilter(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-700 outline-none"
                >
                  <option value="All">All Years</option>
                  {ledgerSummary.years.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
                <select
                  value={ledgerStatusFilter}
                  onChange={(e) => setLedgerStatusFilter(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-700 outline-none"
                >
                  <option value="All">All Statuses</option>
                  <option value="Paid">Paid Only</option>
                  <option value="Pending">Pending Only</option>
                </select>
              </div>
            </div>

            {/* Printable Ledger Body */}
            <div
              id="staff-detailed-ledger-print"
              className="p-5 overflow-y-auto custom-scrollbar flex-1 space-y-4 text-left bg-white"
            >
              <DocumentHeader
                docType="STAFF SALARY PAYMENT LEDGER"
                docNumber={`EMP-${ledgerStaff._id?.slice(-6).toUpperCase()}`}
                docDate={new Date().toLocaleDateString()}
                statusLabel={ledgerStaff.staffModel || 'Staff'}
                statusTone="teal"
                compact
              />

              {/* Personnel Metadata & Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded border border-slate-200 bg-[#F2F5F8]">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Total Disbursed
                  </div>
                  <div className="text-base font-extrabold text-[#148772] mt-0.5">
                    ₹{ledgerSummary.totalPaid.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded border border-slate-200 bg-[#F2F5F8]">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Pending Balance
                  </div>
                  <div className="text-base font-extrabold text-amber-600 mt-0.5">
                    ₹{ledgerSummary.totalPending.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded border border-slate-200 bg-[#F2F5F8]">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Bonuses & Hikes
                  </div>
                  <div className="text-base font-extrabold text-[#1A6EC4] mt-0.5">
                    +₹{ledgerSummary.totalBonusAndHike.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded border border-slate-200 bg-[#F2F5F8]">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Total Deductions
                  </div>
                  <div className="text-base font-extrabold text-rose-600 mt-0.5">
                    -₹{ledgerSummary.totalDeductions.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Detailed Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#0A4A8F] text-white text-[10.5px] font-semibold uppercase tracking-wider">
                      <th className="py-2.5 px-3">Period</th>
                      <th className="py-2.5 px-3 text-right">Base Pay</th>
                      <th className="py-2.5 px-3 text-right">Bonus / Hike</th>
                      <th className="py-2.5 px-3">Deductions</th>
                      <th className="py-2.5 px-3 text-right">Net Total</th>
                      <th className="py-2.5 px-3">Mode & Date</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3 text-right no-print">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {ledgerRecords.length > 0 ? (
                      ledgerRecords.map((rec) => {
                        const bonusTotal =
                          Number(rec.bonus || 0) +
                          Number(rec.increment || 0) +
                          Number(rec.hike || 0);
                        const dedList = Array.isArray(rec.deductions)
                          ? rec.deductions
                          : [];
                        const dedTotal = dedList.reduce(
                          (s, d) => s + Number(d.amount || 0),
                          0
                        );
                        return (
                          <tr key={rec._id} className="hover:bg-[#F2F5F8]/60">
                            <td className="py-2.5 px-3 font-semibold text-slate-800">
                              {rec.month} {rec.year}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              ₹{Number(rec.baseSalary || 0).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right text-emerald-700 font-medium">
                              {bonusTotal > 0 ? `+₹${bonusTotal.toLocaleString()}` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-rose-600">
                              {dedList.length > 0 ? (
                                <div>
                                  <span className="font-semibold">
                                    -₹{dedTotal.toLocaleString()}
                                  </span>
                                  <div className="text-slate-500">
                                    {dedList
                                      .map((d) => `${d.name || 'Ded.'}: ₹${d.amount}`)
                                      .join(', ')}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-400">None</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-[#0A4A8F]">
                              ₹
                              {Number(
                                rec.totalAmount || rec.baseSalary || 0
                              ).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-slate-600">
                              <div>{rec.paymentMethod || 'Bank Transfer'}</div>
                              <div className="text-slate-400">
                                {rec.paymentDate
                                  ? new Date(rec.paymentDate).toLocaleDateString()
                                  : 'Not disbursed'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  rec.status === 'Paid'
                                    ? 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {rec.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right no-print">
                              <div className="inline-flex items-center gap-1">
                                {rec.status === 'Pending' && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkAsPaid(rec)}
                                    className="px-2 py-1 bg-[#26BFA3] text-white rounded text-[10px] font-semibold cursor-pointer"
                                  >
                                    Pay
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleOpenModal(ledgerStaff, rec)}
                                  title="Edit Salary Entry"
                                  className="p-1.5 rounded bg-slate-100 text-slate-600 hover:bg-[#0A4A8F] hover:text-white cursor-pointer"
                                >
                                  <Edit3 size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setViewSlip(rec)}
                                  title="Print Pay Slip"
                                  className="p-1.5 rounded bg-[#F0F7FF] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white cursor-pointer"
                                >
                                  <Printer size={11} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 text-center text-slate-400 text-xs italic"
                        >
                          No salary payment entries recorded for {ledgerStaff.name} yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Record / Edit Salary Modal */}
      {showModal && selectedTeacher && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px] flex justify-center modal-overlay-safe z-[130]"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden max-h-[calc(100vh-6.5rem)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-bold">
                  Set / Edit Salary — {selectedTeacher.name}
                </h3>
                <p className="text-[11px] text-white/75">
                  Configure base pay, bonuses, deductions & disbursement status
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <form
              onSubmit={handleSaveSalary}
              className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Month
                  </label>
                  <select
                    value={salaryData.month}
                    onChange={(e) =>
                      setSalaryData((prev) => ({ ...prev, month: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  >
                    {months.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Year
                  </label>
                  <input
                    type="number"
                    value={salaryData.year}
                    onChange={(e) =>
                      setSalaryData((prev) => ({ ...prev, year: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Base Salary (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={salaryData.baseSalary}
                    onChange={(e) =>
                      setSalaryData((prev) => ({
                        ...prev,
                        baseSalary: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Bonus / Allowance (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={salaryData.bonus}
                    onChange={(e) =>
                      setSalaryData((prev) => ({
                        ...prev,
                        bonus: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
              </div>

              {/* Deductions Section */}
              <div className="p-3 bg-[#F2F5F8] border border-slate-200 rounded-md space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Deductions (Optional)
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Reason (e.g. PF, Leave)"
                    value={deductionDraft.name}
                    onChange={(e) =>
                      setDeductionDraft((p) => ({ ...p, name: e.target.value }))
                    }
                    className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="₹ Amount"
                    value={deductionDraft.amount}
                    onChange={(e) =>
                      setDeductionDraft((p) => ({ ...p, amount: e.target.value }))
                    }
                    className="w-24 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddDeductionRow}
                    className="px-2.5 py-1.5 bg-[#0A4A8F] text-white rounded text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                {salaryData.deductions?.length > 0 && (
                  <div className="space-y-1">
                    {salaryData.deductions.map((d, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                      >
                        <span className="text-slate-700 font-medium">{d.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-rose-600 font-semibold">
                            -₹{Number(d.amount || 0).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDeductionRow(idx)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={salaryData.paymentMethod}
                    onChange={(e) =>
                      setSalaryData((prev) => ({
                        ...prev,
                        paymentMethod: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Payout Status
                  </label>
                  <select
                    value={salaryData.status}
                    onChange={(e) =>
                      setSalaryData((prev) => ({
                        ...prev,
                        status: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                  </select>
                </div>
              </div>

              <div className="p-3 rounded bg-[#F0F7FF] border border-[#CFE4FB] flex items-center justify-between text-xs">
                <span className="font-bold text-[#0A4A8F] uppercase">
                  Calculated Net Salary:
                </span>
                <span className="text-base font-extrabold text-[#0A4A8F]">
                  ₹{draftNetTotal.toLocaleString()}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1A6EC4] hover:bg-[#0A4A8F] rounded-md cursor-pointer disabled:opacity-60"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Salary Slip Modal */}
      {viewSlip && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[140] flex justify-center modal-overlay-safe"
          onClick={() => setViewSlip(null)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div id="admin-salary-slip-content" className="p-6 space-y-5 text-left">
              <DocumentHeader
                docType="PAYROLL VOUCHER & SALARY SLIP"
                docNumber={`SAL-${viewSlip._id?.slice(-8).toUpperCase() || 'REC'}`}
                docDate={
                  viewSlip.paymentDate
                    ? new Date(viewSlip.paymentDate).toLocaleDateString()
                    : new Date().toLocaleDateString()
                }
                statusLabel={viewSlip.status === 'Paid' ? 'DISBURSED' : 'PENDING'}
                statusTone={viewSlip.status === 'Paid' ? 'teal' : 'amber'}
                compact
              />

              <div className="grid grid-cols-2 gap-4 bg-[#F2F5F8] border border-slate-200 rounded p-3 text-[12px]">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Staff Member
                  </div>
                  <div className="font-bold text-slate-900">
                    {viewSlip.staff?.name || viewSlip.teacher?.name || 'Staff Member'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {viewSlip.paymentMethod || 'Bank Transfer'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Pay Period
                  </div>
                  <div className="font-bold text-slate-900">
                    {viewSlip.month} {viewSlip.year}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Status: {viewSlip.status}
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded overflow-hidden text-[12.5px]">
                <div className="bg-[#0A4A8F] text-white px-3.5 py-2 flex justify-between text-[10.5px] font-bold uppercase tracking-wider">
                  <span>Particulars</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="p-3.5 space-y-2 bg-white">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Base Salary</span>
                    <span>₹{Number(viewSlip.baseSalary || 0).toLocaleString()}</span>
                  </div>
                  {Number(viewSlip.bonus || 0) > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Bonus</span>
                      <span>+ ₹{Number(viewSlip.bonus).toLocaleString()}</span>
                    </div>
                  )}
                  {Number(viewSlip.increment || 0) > 0 && (
                    <div className="flex justify-between text-[#1A6EC4] font-medium">
                      <span>Increment</span>
                      <span>+ ₹{Number(viewSlip.increment).toLocaleString()}</span>
                    </div>
                  )}
                  {Number(viewSlip.hike || 0) > 0 && (
                    <div className="flex justify-between text-blue-600 font-medium">
                      <span>Hike</span>
                      <span>+ ₹{Number(viewSlip.hike).toLocaleString()}</span>
                    </div>
                  )}
                  {(viewSlip.deductions || []).map((d, i) => (
                    <div key={i} className="flex justify-between text-rose-600 font-medium">
                      <span>{d.name || 'Deduction'}</span>
                      <span>- ₹{Number(d.amount || 0).toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0A4A8F] text-[14px]">
                    <span>Net Payable</span>
                    <span>
                      ₹
                      {Number(
                        viewSlip.totalAmount || viewSlip.baseSalary || 0
                      ).toLocaleString()}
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
                  <span className="font-semibold uppercase">Principal / Admin</span>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex gap-2.5">
              <button
                type="button"
                onClick={() =>
                  printDocumentElement(
                    'admin-salary-slip-content',
                    `Salary-Slip-${viewSlip.month}-${viewSlip.year}`
                  )
                }
                className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer size={13} /> Print Pay Slip
              </button>
              <button
                type="button"
                onClick={() => setViewSlip(null)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded text-xs font-semibold cursor-pointer"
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

export default ManageSalaries;
