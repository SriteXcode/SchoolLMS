'use client';

import React, { useState, useEffect } from 'react';
import axios from '@/lib/axios';
import { useNavigate } from '@/lib/routerCompat';
import { Users, CreditCard, AlertCircle, User, UserPlus, IdCard, Eye, Edit3 } from 'lucide-react';
import {
  KpiGradientCard,
  DashboardPanel,
  DateNavigatorBar,
  ProgressBarRow,
} from '@/components/DashboardWidgets';
import StudentDetailsModal from '@/components/StudentDetailsModal';

const AdmissionDashboard = () => {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [filterByDate, setFilterByDate] = useState(false);
  const [allStudents, setAllStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [modalInitialEdit, setModalInitialEdit] = useState(false);
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalFeesCollected: 0,
    pendingFees: 0,
    collectionPct: 91,
    recentAdmissions: [],
    gradeOccupancy: [],
  });

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [studentsRes, feesRes] = await Promise.all([
          axios.get('/student/getall'),
          axios.get('/fee/all'),
        ]);

        const totalFees = feesRes.data.reduce(
          (acc, curr) => acc + (Number(curr.totalPaid) || 0),
          0
        );
        const pendingFees = feesRes.data.reduce(
          (acc, curr) => acc + (Number(curr.totalDue) || 0),
          0
        );
        const totalBilled = totalFees + pendingFees;
        const collectionPct =
          totalBilled > 0 ? Math.round((totalFees / totalBilled) * 100) : 91;

        const byGrade = {};
        studentsRes.data.forEach((s) => {
          const label = s.sClass?.grade ? `Grade ${s.sClass.grade}` : 'Unassigned';
          byGrade[label] = (byGrade[label] || 0) + 1;
        });
        const maxPerGrade = Math.max(1, ...Object.values(byGrade));
        const gradeOccupancy = Object.entries(byGrade)
          .slice(0, 5)
          .map(([label, count]) => ({
            label,
            count,
            pct: Math.round((count / maxPerGrade) * 100),
          }));

        setAllStudents(studentsRes.data || []);
        setStats({
          totalStudents: studentsRes.data.length,
          totalFeesCollected: totalFees,
          pendingFees,
          collectionPct,
          recentAdmissions: (studentsRes.data || []).slice(-6).reverse(),
          gradeOccupancy,
        });
      } catch (error) {
        console.error('Dashboard error', error);
      }
    };
    fetchDashboardData();
  }, []);

  const shiftDate = (days) => {
    setFilterByDate(true);
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const displayedAdmissions = filterByDate
    ? allStudents
        .filter((s) => {
          if (!s.createdAt) return false;
          const created = new Date(s.createdAt);
          return (
            created.getFullYear() === selectedDate.getFullYear() &&
            created.getMonth() === selectedDate.getMonth() &&
            created.getDate() === selectedDate.getDate()
          );
        })
        .reverse()
    : stats.recentAdmissions;

  const handleStudentSync = (updatedStudent) => {
    if (!updatedStudent?._id) return;
    setAllStudents((prev) =>
      prev.map((s) => (s._id === updatedStudent._id ? updatedStudent : s))
    );
    setStats((prev) => ({
      ...prev,
      recentAdmissions: prev.recentAdmissions.map((s) =>
        s._id === updatedStudent._id ? updatedStudent : s
      ),
    }));
    setSelectedStudent(updatedStudent);
  };

  return (
    <div className="space-y-5">
      {/* Top 4 KPI Cards (Matching admission-cell.png) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Admissions"
          value={stats.totalStudents}
          subtitle="Active Enrolled Students"
          icon={Users}
          onClick={() => navigate('/admission/register')}
        />
        <KpiGradientCard
          variant="coral"
          title="Pending Dues"
          value={`₹${stats.pendingFees.toLocaleString()}`}
          subtitle={`Collected: ₹${stats.totalFeesCollected.toLocaleString()}`}
          icon={AlertCircle}
          onClick={() => navigate('/admission/fees')}
        />
        <KpiGradientCard
          variant="royal"
          title="ADMISSION CELL"
          description="Streamlined student onboarding, enrollment verification, and fee ledger management"
          icon={IdCard}
        />
        <KpiGradientCard
          variant="amber"
          title={`Fee Target : ${stats.collectionPct}%`}
          chartPoints={[7.8, 8.5, 8.1, (stats.collectionPct / 10).toFixed(1)]}
        />
      </div>

      {/* Bottom 2-Column Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DashboardPanel
          title="Recent Admissions"
          rightSlot={
            <div className="flex items-center gap-3">
              {filterByDate && (
                <button
                  type="button"
                  onClick={() => setFilterByDate(false)}
                  className="text-[11.5px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Show Latest All
                </button>
              )}
              <button
                onClick={() => navigate('/admission/register')}
                className="text-[12px] font-medium text-[#1A6EC4] hover:underline cursor-pointer"
              >
                + New Admission
              </button>
            </div>
          }
        >
          <DateNavigatorBar
            date={selectedDate}
            onPrev={() => shiftDate(-1)}
            onNext={() => shiftDate(1)}
            onToday={() => {
              setSelectedDate(new Date());
              setFilterByDate((prev) => !prev);
            }}
          />

          <div className="border border-slate-200 rounded divide-y divide-slate-200 bg-slate-50/40">
            {displayedAdmissions.length > 0 ? (
              displayedAdmissions.map((student, idx) => (
                <div
                  key={student._id || idx}
                  onClick={() => {
                    setSelectedStudent(student);
                    setModalInitialEdit(false);
                  }}
                  className="px-4 py-3 hover:bg-[#F0F7FF]/60 transition flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 text-left">
                    <div className="text-[13px] font-semibold text-slate-800 truncate">
                      {student.name} —{' '}
                      {student.sClass
                        ? `Grade ${student.sClass.grade}-${student.sClass.section}`
                        : 'Unassigned'}
                    </div>
                    <div className="text-[11.5px] text-slate-500 mt-0.5 truncate">
                      Roll #{student.rollNum}
                      {student.user?.phone ? ` • ${student.user.phone}` : ''}
                      {student.transportMode ? ` • ${student.transportMode}` : ''}
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-[11px] font-medium text-slate-400 mr-1 hidden sm:inline">
                      {student.createdAt
                        ? new Date(student.createdAt).toLocaleDateString()
                        : 'Active'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudent(student);
                        setModalInitialEdit(false);
                      }}
                      className="p-1.5 rounded bg-[#F0F7FF] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white transition cursor-pointer"
                      title="View Student Details & Fee Ledger"
                    >
                      <Eye size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudent(student);
                        setModalInitialEdit(true);
                      }}
                      className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-[#26BFA3] hover:text-white transition cursor-pointer"
                      title="Edit Student & Bus Route"
                    >
                      <Edit3 size={13} />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-4 py-8 text-center text-[13px] text-slate-400">
                {filterByDate
                  ? 'No admissions on this date.'
                  : 'No recent admissions found.'}
              </div>
            )}
          </div>
        </DashboardPanel>

        <DashboardPanel title="Grade Occupancy & Quick Actions">
          {stats.gradeOccupancy.length > 0 && (
            <div className="space-y-3.5 mb-5">
              {stats.gradeOccupancy.map((row) => (
                <ProgressBarRow
                  key={row.label}
                  label={row.label}
                  sublabel={`${row.count} students`}
                  value={row.pct}
                />
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100">
            <button
              onClick={() => navigate('/admission/register')}
              className="py-2.5 px-3 bg-[#1A6EC4] text-white rounded text-[12px] font-semibold hover:bg-[#14589E] transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus size={15} /> Register Student
            </button>
            <button
              onClick={() => navigate('/admission/fees')}
              className="py-2.5 px-3 bg-[#26BFA3] text-white rounded text-[12px] font-semibold hover:opacity-90 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CreditCard size={15} /> Manage Fees
            </button>
            <button
              onClick={() => navigate('/admission/profile')}
              className="py-2.5 px-3 bg-white border border-slate-200 text-slate-700 rounded text-[12px] font-semibold hover:bg-slate-50 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <User size={15} /> View Profile
            </button>
          </div>

          <div className="mt-4 p-3 bg-[#F0F7FF] rounded border border-[#CFE4FB] text-[12px] text-[#0A4A8F]">
            Financial records reflect total collected fees (₹
            {stats.totalFeesCollected.toLocaleString()}) and pending dues up to{' '}
            {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}.
          </div>
        </DashboardPanel>
      </div>

      {selectedStudent && (
        <StudentDetailsModal
          student={selectedStudent}
          initialEditMode={modalInitialEdit}
          onClose={() => {
            setSelectedStudent(null);
            setModalInitialEdit(false);
          }}
          onReviewAdded={handleStudentSync}
          onStudentUpdated={handleStudentSync}
        />
      )}
    </div>
  );
};

export default AdmissionDashboard;
