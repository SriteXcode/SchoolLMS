'use client';

import React, { useState, useEffect } from 'react';
import { Link, useNavigate, safeStorage } from '@/lib/routerCompat';
import api from '@/lib/axios';
import {
  FaBullhorn,
  FaUsers,
  FaChalkboardTeacher,
  FaSchool,
  FaClipboardCheck,
  FaBook,
  FaMoneyBillWave,
} from 'react-icons/fa';
import { DollarSign, FileText, BookOpen, CheckSquare, Calendar } from 'lucide-react';
import {
  KpiGradientCard,
  DashboardPanel,
  DateNavigatorBar,
  ProgressBarRow,
} from '@/components/DashboardWidgets';
import DocumentHeader from '@/components/DocumentHeader';
import { printDocumentElement } from '@/utils/documentPrint';

const TeacherHome = () => {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [notices, setNotices] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [classes, setClasses] = useState([]);
  const [viewReceipt, setViewReceipt] = useState(null);
  const user = JSON.parse(safeStorage.getItem('user')) || {};

  useEffect(() => {
    const fetchData = async () => {
      const [noticeRes, salaryRes, classRes] = await Promise.allSettled([
        api.get('/notice/getall'),
        api.get(`/management/salary/history/${user._id}`),
        api.get('/class/getall'),
      ]);
      if (noticeRes.status === 'fulfilled') setNotices(noticeRes.value.data || []);
      if (salaryRes.status === 'fulfilled') setSalaries(salaryRes.value.data || []);
      if (classRes.status === 'fulfilled') setClasses(classRes.value.data || []);
    };
    fetchData();
  }, [user._id]);

  const myClass = classes.find(
    (c) =>
      c.classTeacher?.email &&
      user.email &&
      c.classTeacher.email.toLowerCase() === user.email.toLowerCase()
  );

  const printReceipt = () => {
    printDocumentElement(
      'salary-receipt',
      `PaySlip-${viewReceipt?.month || ''}-${viewReceipt?.year || ''}`
    );
  };

  const getAudienceLabel = (notice) => {
    const baseClass =
      'text-[10.5px] font-semibold px-2 py-0.5 rounded inline-flex items-center gap-1';
    if (notice.targetAudience === 'All') {
      return (
        <span className={`${baseClass} bg-emerald-50 text-emerald-700`}>
          <FaSchool size={10} /> Public
        </span>
      );
    }
    if (notice.targetAudience === 'Teacher') {
      return (
        <span className={`${baseClass} bg-[#EBF4FF] text-[#1A6EC4]`}>
          <FaChalkboardTeacher size={10} /> Teachers
        </span>
      );
    }
    if (notice.targetAudience === 'Class') {
      return (
        <span className={`${baseClass} bg-amber-50 text-amber-700`}>
          <FaUsers size={10} /> Class {notice.targetClass?.grade}
        </span>
      );
    }
    return null;
  };

  const shiftDate = (days) => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const latestSalary = salaries[0]?.totalAmount;

  return (
    <div className="space-y-5">
      {/* Receipt Modal */}
      {viewReceipt && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[120] flex justify-center modal-overlay-safe">
          <div className="bg-white rounded-md shadow-2xl w-full max-w-lg overflow-hidden flex flex-col border border-slate-200">
            <div className="p-6 space-y-5 text-left" id="salary-receipt">
              <DocumentHeader
                docType="PAYROLL VOUCHER & SALARY SLIP"
                docNumber={`SAL-${viewReceipt._id.slice(-8).toUpperCase()}`}
                docDate={new Date(viewReceipt.paymentDate).toLocaleDateString()}
                statusLabel="DISBURSED"
                statusTone="teal"
                compact
              />

              <div className="grid grid-cols-2 gap-4 bg-[#F2F5F8] border border-slate-200 rounded p-3 text-[12px]">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                    Employee
                  </div>
                  <div className="font-bold text-slate-900">{user.name}</div>
                  <div className="text-[11px] text-slate-500">{user.role}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                    Pay Period
                  </div>
                  <div className="font-bold text-slate-900">
                    {viewReceipt.month} {viewReceipt.year}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Released: {new Date(viewReceipt.paymentDate).toLocaleDateString()}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-[13px]">
                <div className="flex justify-between text-slate-600">
                  <span>Fixed Pay</span>
                  <span className="font-medium">₹{viewReceipt.baseSalary}</span>
                </div>
                {viewReceipt.bonus > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Performance Bonus</span>
                    <span>+ ₹{viewReceipt.bonus}</span>
                  </div>
                )}
                {viewReceipt.increment > 0 && (
                  <div className="flex justify-between text-[#1A6EC4]">
                    <span>Annual Increment</span>
                    <span>+ ₹{viewReceipt.increment}</span>
                  </div>
                )}
                {viewReceipt.deductions?.map((d, i) => (
                  <div key={i} className="flex justify-between text-rose-600">
                    <span>{d.name || 'Deduction'}</span>
                    <span>- ₹{d.amount}</span>
                  </div>
                ))}
                <div className="pt-3 border-t border-slate-300 flex justify-between items-center">
                  <span className="font-semibold text-slate-800">Net Disbursement</span>
                  <span className="text-lg font-bold text-slate-900">
                    ₹{viewReceipt.totalAmount}
                  </span>
                </div>
              </div>
            </div>
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex gap-3">
              <button
                onClick={printReceipt}
                className="flex-1 py-2.5 bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold hover:bg-[#083B73] transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileText size={15} /> Download PDF
              </button>
              <button
                onClick={() => setViewReceipt(null)}
                className="px-5 py-2.5 bg-white text-slate-600 rounded text-[12.5px] font-semibold border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top 4 KPI / Feature Cards (Matching teacher.png) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="My Classes"
          value={myClass ? `Grade ${myClass.grade}-${myClass.section}` : `${classes.length} Classes`}
          subtitle="Mark Daily Attendance"
          icon={CheckSquare}
          onClick={() => navigate('/teacher/attendance')}
        />
        <KpiGradientCard
          variant="coral"
          title="Homework & Grading"
          value="Manage Tasks"
          subtitle="Assign & Review Submissions"
          icon={BookOpen}
          onClick={() => navigate('/teacher/homework')}
        />
        <KpiGradientCard
          variant="royal"
          title="TEACHING HUB"
          description={`Hello, ${user.name?.split(' ')[0] || 'Teacher'}! Track schedules, syllabus completion, and student progress effortlessly.`}
          icon={Calendar}
        />
        <KpiGradientCard
          variant="amber"
          title={latestSalary ? `Latest Pay : ₹${latestSalary}` : 'Payroll & Notices'}
          chartPoints={[7.5, 8.2, 7.9, 8.6]}
        />
      </div>

      {/* Bottom 2-Column Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <DashboardPanel title="My Teaching Tasks & Schedule">
            <DateNavigatorBar
              date={selectedDate}
              onPrev={() => shiftDate(-1)}
              onNext={() => shiftDate(1)}
              onToday={() => setSelectedDate(new Date())}
            />

            <div className="border border-slate-200 rounded divide-y divide-slate-200 bg-slate-50/40">
              <div className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white transition">
                <div className="flex items-center gap-3">
                  <FaClipboardCheck className="text-emerald-600 shrink-0" size={16} />
                  <div>
                    <div className="text-[13px] font-medium text-slate-800">
                      Daily Attendance Register
                    </div>
                    <div className="text-[11.5px] text-slate-500">
                      Mark daily presence for your assigned classes
                    </div>
                  </div>
                </div>
                <Link
                  to="/teacher/attendance"
                  className="px-3 py-1.5 bg-[#26BFA3] text-white rounded text-[11.5px] font-semibold hover:opacity-90 transition shrink-0"
                >
                  Start Attendance
                </Link>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white transition">
                <div className="flex items-center gap-3">
                  <FaBook className="text-[#1A6EC4] shrink-0" size={16} />
                  <div>
                    <div className="text-[13px] font-medium text-slate-800">
                      Homework Assignments
                    </div>
                    <div className="text-[11.5px] text-slate-500">
                      Assign tasks and review student submissions
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Link
                    to="/teacher/homework?tab=assign"
                    className="px-2.5 py-1.5 bg-[#1A6EC4] text-white rounded text-[11.5px] font-semibold hover:bg-[#14589E] transition"
                  >
                    Assign
                  </Link>
                  <Link
                    to="/teacher/homework?tab=submissions"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 text-slate-700 rounded text-[11.5px] font-semibold hover:bg-slate-50 transition"
                  >
                    Submissions
                  </Link>
                </div>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white transition">
                <div>
                  <div className="text-[13px] font-medium text-slate-800">
                    Syllabus, Marks & Schedule
                  </div>
                  <div className="text-[11.5px] text-slate-500">
                    Quick access to academic workflows
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Link
                    to="/teacher/schedule"
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-medium text-slate-700 hover:border-[#1A6EC4]"
                  >
                    Schedule
                  </Link>
                  <Link
                    to="/teacher/marks"
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-medium text-slate-700 hover:border-[#1A6EC4]"
                  >
                    Marks
                  </Link>
                  <Link
                    to="/teacher/syllabus"
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-medium text-slate-700 hover:border-[#1A6EC4]"
                  >
                    Syllabus
                  </Link>
                </div>
              </div>
            </div>
          </DashboardPanel>

          <DashboardPanel
            title="Recent Pay Slips"
            rightSlot={<FaMoneyBillWave className="text-emerald-600" size={16} />}
          >
            {salaries.length > 0 ? (
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded">
                {salaries.slice(0, 5).map((record) => (
                  <div
                    key={record._id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
                  >
                    <div>
                      <div className="text-[13px] font-semibold text-slate-800">
                        {record.month} {record.year}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {record.status} • {new Date(record.paymentDate).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[13px] font-bold text-emerald-600">
                        ₹{record.totalAmount}
                      </span>
                      <button
                        onClick={() => setViewReceipt(record)}
                        className="p-1.5 rounded border border-slate-200 bg-white text-[#1A6EC4] hover:bg-[#F0F7FF] transition cursor-pointer"
                        title="View Pay Slip"
                      >
                        <FileText size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-[13px] text-slate-400">
                No payroll records generated yet.
              </div>
            )}
          </DashboardPanel>
        </div>

        <div className="space-y-5">
          <DashboardPanel
            title="Campus Notice Board"
            rightSlot={<FaBullhorn className="text-orange-500" size={15} />}
          >
            {notices.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {notices.map((notice) => (
                  <div key={notice._id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      {getAudienceLabel(notice)}
                      <span className="text-[11px] text-slate-400">
                        {new Date(notice.date).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <h3 className="text-[13.5px] font-semibold text-slate-800 leading-snug">
                      {notice.title}
                    </h3>
                    <p className="text-[12px] text-slate-600 line-clamp-2 mt-0.5">
                      {notice.details}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-[13px] text-slate-400">
                No notices published today.
              </div>
            )}
          </DashboardPanel>

          {classes.length > 0 && (
            <DashboardPanel title="Class Overview">
              <div className="space-y-3">
                {classes.slice(0, 4).map((cls) => (
                  <ProgressBarRow
                    key={cls._id}
                    label={`Grade ${cls.grade} - ${cls.section}`}
                    sublabel={cls.classTeacher?.name || 'Teacher Assigned'}
                    value={Math.min(100, (cls.students?.length || 30) * 2)}
                    suffix="%"
                  />
                ))}
              </div>
            </DashboardPanel>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeacherHome;
