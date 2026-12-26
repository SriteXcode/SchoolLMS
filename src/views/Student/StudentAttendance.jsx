'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from '@/lib/routerCompat';
import api from '@/lib/axios';
import { Calendar, CheckCircle2, UserX, TrendingUp } from 'lucide-react';
import AttendanceCalendar from '@/components/AttendanceCalendar';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const StudentAttendance = () => {
  const { student } = useOutletContext();
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAttendance = async () => {
      if (!student?._id) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get(`/attendance/student/${student._id}`);
        setAttendance(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAttendance();
  }, [student]);

  const stats = useMemo(() => {
    const total = attendance.length;
    const present = attendance.filter((a) => a.status === 'Present').length;
    const absent = Math.max(0, total - present);
    const percentage = total > 0 ? ((present / total) * 100).toFixed(1) : '0.0';
    return { total, present, absent, percentage };
  }, [attendance]);

  const recentRecords = useMemo(
    () =>
      [...attendance]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 12),
    [attendance]
  );

  if (loading) return <Loader message="Syncing Attendance Ledger..." />;

  return (
    <div className="space-y-4">
      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Attendance Rate"
          value={`${stats.percentage}%`}
          subtitle={
            Number(stats.percentage) >= 75
              ? 'Good standing (≥ 75%)'
              : 'Needs improvement (< 75%)'
          }
          icon={TrendingUp}
          chartPoints={[65, 72, 78, Number(stats.percentage) || 80]}
        />

        <KpiGradientCard
          variant="coral"
          title="Days Absent"
          value={stats.absent}
          subtitle={`${stats.total} Total Recorded Days`}
          icon={UserX}
          chartPoints={[
            stats.absent + 2,
            stats.absent + 1,
            stats.absent,
            stats.absent,
          ]}
        />

        <KpiGradientCard
          variant="royal"
          title="MY ATTENDANCE"
          description={
            student?.sClass
              ? `Daily attendance record for Grade ${student.sClass.grade}-${student.sClass.section} • Roll #${student.rollNum}.`
              : 'Track your daily presence rate, holidays, and monthly attendance log.'
          }
          icon={Calendar}
        />

        <KpiGradientCard
          variant="amber"
          title="Days Present"
          value={stats.present}
          subtitle={`Out of ${stats.total} sessions`}
          icon={CheckCircle2}
          chartPoints={[
            Math.max(stats.present - 3, 1),
            Math.max(stats.present - 2, 1),
            Math.max(stats.present - 1, 1),
            stats.present || 1,
          ]}
        />
      </div>

      {/* Main CampusGrid Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8">
          <DashboardPanel title="My Attendance — Monthly Calendar">
            <div className="p-4">
              <AttendanceCalendar studentId={student?._id} />
            </div>
          </DashboardPanel>
        </div>

        <div className="xl:col-span-4">
          <DashboardPanel title="Recent Attendance Log">
            <div className="p-4">
              {recentRecords.length > 0 ? (
                <div className="border border-slate-200 rounded-md divide-y divide-slate-200 bg-white">
                  {recentRecords.map((rec, idx) => (
                    <div
                      key={rec._id || idx}
                      className="px-3.5 py-2.5 flex items-center justify-between text-xs hover:bg-[#F2F5F8]/70"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">
                          {new Date(rec.date).toLocaleDateString(undefined, {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          rec.status === 'Present'
                            ? 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]'
                            : 'bg-rose-50 text-rose-600 border-rose-200'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-10 text-center text-xs text-slate-400">
                  No attendance entries recorded yet.
                </div>
              )}
            </div>
          </DashboardPanel>
        </div>
      </div>
    </div>
  );
};

export default StudentAttendance;
