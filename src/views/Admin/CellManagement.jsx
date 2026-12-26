'use client';

import React, { useState, useEffect } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import { useNavigate } from '@/lib/routerCompat';
import {
  Users,
  Shield,
  Trophy,
  FileText,
  UserCheck,
  ExternalLink,
  X,
  Plus,
  Search,
  Building2,
  Briefcase,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const CELLS = [
  {
    id: 'AdmissionCell',
    label: 'Admission Cell',
    icon: UserCheck,
    accent: 'bg-[#EBF4FF] text-[#1A6EC4] border-[#CFE4FB]',
    path: '/admission/dashboard',
  },
  {
    id: 'ExamCell',
    label: 'Exam Cell',
    icon: FileText,
    accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    path: '/cell/exam/dashboard',
  },
  {
    id: 'DisciplineCell',
    label: 'Discipline Cell',
    icon: Shield,
    accent: 'bg-rose-50 text-rose-600 border-rose-200',
    path: '/cell/discipline/dashboard',
  },
  {
    id: 'SportsCell',
    label: 'Sports Cell',
    icon: Trophy,
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    path: '/cell/sports/dashboard',
  },
  {
    id: 'ManagementCell',
    label: 'Management Cell',
    icon: Briefcase,
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
    path: '/cell/management/dashboard',
  },
];

const CellManagement = () => {
  const navigate = useNavigate();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCellFilter, setSelectedCellFilter] = useState('All');

  useEffect(() => {
    fetchTeachers();
  }, []);

  const fetchTeachers = async () => {
    try {
      const res = await axios.get('/teacher/getall');
      setTeachers(res.data || []);
    } catch {
      toast.error('Failed to fetch teachers');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignCell = async (teacherId, cellId) => {
    if (!teacherId) return;
    setUpdating(true);
    try {
      await axios.post('/cells/assign', { teacherId, cell: cellId });
      toast.success('Cell assignment updated');
      fetchTeachers();
    } catch {
      toast.error('Failed to update assignment');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <Loader fullScreen text="Loading Administrative Cells..." />;

  const assignedCount = teachers.filter(
    (t) => t.schoolCell && t.schoolCell !== 'None'
  ).length;
  const unassignedCount = teachers.length - assignedCount;
  const visibleCells =
    selectedCellFilter === 'All'
      ? CELLS
      : CELLS.filter((c) => c.id === selectedCellFilter);

  return (
    <div className="space-y-5 pb-10 relative">
      {updating && <Loader fullScreen text="Updating Cell Assignments..." />}

      {/* Top 4-Card CampusGrid KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Administrative Cells"
          value={CELLS.length}
          subtitle="Specialized Operational Units"
          icon={Building2}
        />
        <KpiGradientCard
          variant="coral"
          title="Assigned Personnel"
          value={assignedCount}
          subtitle={`Out of ${teachers.length} Faculty Staff`}
          icon={UserCheck}
        />
        <KpiGradientCard
          variant="royal"
          title="CELL MANAGEMENT"
          description="Manage specialized administrative units, personnel assignments, and direct cell portals."
          icon={Users}
        />
        <KpiGradientCard
          variant="amber"
          title="Available Staff"
          value={unassignedCount}
          subtitle="Ready for Cell Assignment"
          icon={Briefcase}
        />
      </div>

      {/* Main CampusGrid Body */}
      <DashboardPanel
        title="Administrative Cells & Personnel Roster"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                size={13}
              />
              <input
                type="text"
                placeholder="Search staff..."
                className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] focus:border-[#1A6EC4] outline-none w-48"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select
              value={selectedCellFilter}
              onChange={(e) => setSelectedCellFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="All">All Cells ({CELLS.length})</option>
              {CELLS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-left">
          {visibleCells.map((cell) => {
            const Icon = cell.icon;
            const assignedTeachers = teachers.filter((t) => t.schoolCell === cell.id);
            const availableTeachers = teachers.filter(
              (t) =>
                t.schoolCell !== cell.id &&
                t.name?.toLowerCase().includes(searchTerm.toLowerCase())
            );

            return (
              <div
                key={cell.id}
                className="bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col shadow-xs hover:border-[#1A6EC4]/50 transition"
              >
                {/* Cell Card Header */}
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded border flex items-center justify-center shrink-0 ${cell.accent}`}
                    >
                      <Icon size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[14.5px] font-semibold text-slate-800 truncate">
                        {cell.label}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {assignedTeachers.length} Active Member
                        {assignedTeachers.length === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(cell.path)}
                    className="px-2.5 py-1.5 bg-white border border-slate-200 hover:border-[#1A6EC4] hover:text-[#1A6EC4] text-slate-600 rounded text-[11.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                    title={`Open ${cell.label}`}
                  >
                    Open <ExternalLink size={12} />
                  </button>
                </div>

                {/* Assigned Members List */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      <span>Assigned Personnel</span>
                      <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                        {assignedTeachers.length}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 min-h-[54px] max-h-36 overflow-y-auto content-start p-2 bg-[#F2F5F8]/60 border border-slate-200/80 rounded">
                      {assignedTeachers.length > 0 ? (
                        assignedTeachers.map((t) => (
                          <span
                            key={t._id}
                            className="inline-flex items-center gap-1.5 bg-white border border-[#CFE4FB] text-[#0A4A8F] px-2.5 py-1 rounded text-[11.5px] font-semibold"
                          >
                            {t.name}
                            <button
                              type="button"
                              onClick={() => handleAssignCell(t._id, 'None')}
                              disabled={updating}
                              className="text-slate-400 hover:text-rose-600 transition cursor-pointer"
                              title="Unassign from cell"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))
                      ) : (
                        <span className="text-[12px] text-slate-400 italic w-full text-center py-2.5">
                          No personnel assigned yet.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Assign Dropdown */}
                  <div className="pt-3 border-t border-slate-100">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                      Assign Staff to {cell.label}
                    </label>
                    <div className="relative">
                      <select
                        onChange={(e) => handleAssignCell(e.target.value, cell.id)}
                        disabled={updating}
                        value=""
                        className="w-full px-3 py-2 pr-8 bg-slate-50 border border-slate-200 rounded text-[12.5px] text-slate-700 outline-none focus:bg-white focus:border-[#1A6EC4] cursor-pointer appearance-none"
                      >
                        <option value="" disabled>
                          Select staff member to add...
                        </option>
                        {availableTeachers.map((t) => (
                          <option key={t._id} value={t._id}>
                            {t.name}
                            {t.schoolCell && t.schoolCell !== 'None'
                              ? ` (${t.schoolCell})`
                              : ''}
                          </option>
                        ))}
                      </select>
                      <Plus
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#1A6EC4] pointer-events-none"
                        size={15}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </DashboardPanel>
    </div>
  );
};

export default CellManagement;
