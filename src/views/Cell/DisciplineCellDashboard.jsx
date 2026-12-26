'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import { useLocation } from '@/lib/routerCompat';
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  PlusCircle,
  Search,
  Trash2,
  Edit3,
  Calendar,
  Clock,
  X,
  ArrowLeftRight,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const SEVERITY_BADGE = {
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Medium: 'bg-[#FFFBF0] text-[#9a6b00] border-[#F2A900]/40',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_BADGE = {
  Open: 'bg-[#FFFBF0] text-[#9a6b00] border-[#F2A900]/40',
  Resolved: 'bg-[#26BFA3]/15 text-[#147a67] border-[#26BFA3]/30',
  Dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
};

const INITIAL_FORM = {
  involvedStudents: [],
  hasSides: false,
  incidentType: 'Misconduct',
  severity: 'Low',
  description: '',
  actionTaken: 'Under Review',
  teacherComment: '',
  status: 'Open',
};

const DisciplineCellDashboard = () => {
  const location = useLocation();
  const pathParts = location.pathname.split('/').filter(Boolean);
  const activeTab = pathParts[pathParts.length - 1]; // 'dashboard', 'incidents', 'students'

  const [incidents, setIncidents] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add');
  const [currentIncident, setCurrentIncident] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [directorySearch, setDirectorySearch] = useState('');
  const [modalStudentSearch, setModalStudentSearch] = useState('');
  const [formData, setFormData] = useState(INITIAL_FORM);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [incRes, stdRes] = await Promise.all([
          axios.get('/cells/discipline/all'),
          axios.get('/student/getall'),
        ]);
        if (!mounted) return;
        setIncidents(Array.isArray(incRes.data) ? incRes.data : []);
        setStudents(Array.isArray(stdRes.data) ? stdRes.data : []);
      } catch {
        if (mounted) toast.error('Failed to fetch discipline data');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchData();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  const toggleStudent = (s) => {
    if (!s?._id) return;
    setFormData((prev) => {
      const exists = prev.involvedStudents.some((item) => item.student === s._id);
      return {
        ...prev,
        involvedStudents: exists
          ? prev.involvedStudents.filter((item) => item.student !== s._id)
          : [...prev.involvedStudents, { student: s._id, side: 'Side A', details: s }],
      };
    });
  };

  const removeStudentById = (studentId) => {
    setFormData((prev) => ({
      ...prev,
      involvedStudents: prev.involvedStudents.filter((item) => item.student !== studentId),
    }));
  };

  const updateStudentSide = (studentId, side) => {
    setFormData((prev) => ({
      ...prev,
      involvedStudents: prev.involvedStudents.map((item) =>
        item.student === studentId ? { ...item, side } : item
      ),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.involvedStudents.length === 0) {
      toast.error('Select at least one student');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        student: formData.involvedStudents[0].student,
        involvedStudents: formData.involvedStudents.map((i) => ({
          student: i.student,
          side: i.side,
        })),
        hasSides: formData.hasSides,
        incidentType: formData.incidentType,
        severity: formData.severity,
        description: formData.description,
        actionTaken: formData.actionTaken,
        status: formData.status,
      };

      if (modalType === 'add') {
        await axios.post('/cells/discipline/report', payload);
        toast.success('Incident reported successfully');
      } else {
        await axios.put(`/cells/discipline/${currentIncident._id}`, {
          ...payload,
          teacherComment: formData.teacherComment,
        });
        toast.success('Incident updated successfully');
      }
      setShowModal(false);
      setRefreshTick((t) => t + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this record?')) return;
    try {
      await axios.delete(`/cells/discipline/${id}`);
      toast.success('Record deleted');
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Deletion failed');
    }
  };

  const openModal = (type, incident = null, preselectedStudent = null) => {
    setModalType(type);
    setModalStudentSearch('');
    if (type === 'edit' && incident) {
      setCurrentIncident(incident);
      const mapped =
        incident.involvedStudents?.length > 0
          ? incident.involvedStudents
              .filter((i) => i.student?._id)
              .map((i) => ({
                student: i.student._id,
                side: i.side || 'Side A',
                details: i.student,
              }))
          : incident.student?._id
          ? [{ student: incident.student._id, side: 'Side A', details: incident.student }]
          : [];
      setFormData({
        involvedStudents: mapped,
        hasSides: Boolean(incident.hasSides),
        incidentType: incident.incidentType || 'Misconduct',
        severity: incident.severity || 'Low',
        description: incident.description || '',
        actionTaken: incident.actionTaken || 'Under Review',
        teacherComment: incident.teacherComment || '',
        status: incident.status || 'Open',
      });
    } else {
      setCurrentIncident(null);
      setFormData({
        ...INITIAL_FORM,
        involvedStudents: preselectedStudent
          ? [{ student: preselectedStudent._id, side: 'Side A', details: preselectedStudent }]
          : [],
      });
    }
    setShowModal(true);
  };

  const filteredIncidents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return incidents.filter((inc) => {
      const studentNames = [
        inc.student?.name,
        ...(inc.involvedStudents?.map((i) => i.student?.name) || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch =
        !q ||
        studentNames.includes(q) ||
        inc.description?.toLowerCase().includes(q) ||
        inc.incidentType?.toLowerCase().includes(q);
      const matchesSeverity = filterSeverity === 'All' || inc.severity === filterSeverity;
      const matchesStatus = filterStatus === 'All' || inc.status === filterStatus;
      return matchesSearch && matchesSeverity && matchesStatus;
    });
  }, [incidents, searchTerm, filterSeverity, filterStatus]);

  const incidentCountByStudent = useMemo(() => {
    const counts = {};
    incidents.forEach((inc) => {
      const ids = new Set();
      if (inc.student?._id) ids.add(inc.student._id);
      (inc.involvedStudents || []).forEach((item) => {
        if (item.student?._id) ids.add(item.student._id);
      });
      ids.forEach((id) => {
        counts[id] = (counts[id] || 0) + 1;
      });
    });
    return counts;
  }, [incidents]);

  const filteredDirectoryStudents = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return students.filter((s) => {
      if (!q) return true;
      const classLabel = `${s.sClass?.grade || ''}-${s.section || s.sClass?.section || ''}`.toLowerCase();
      return (
        s.name?.toLowerCase().includes(q) ||
        String(s.rollNum || '')
          .toLowerCase()
          .includes(q) ||
        classLabel.includes(q)
      );
    });
  }, [students, directorySearch]);

  const modalMatchingStudents = useMemo(() => {
    const q = modalStudentSearch.trim().toLowerCase();
    if (!q) return [];
    return students
      .filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          String(s.rollNum || '')
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 8);
  }, [students, modalStudentSearch]);

  const stats = useMemo(
    () => ({
      critical: incidents.filter((i) => i.severity === 'Critical' && i.status !== 'Resolved').length,
      open: incidents.filter((i) => i.status === 'Open').length,
      resolved: incidents.filter((i) => i.status === 'Resolved').length,
      total: incidents.length,
    }),
    [incidents]
  );

  const visibleIncidents =
    activeTab === 'dashboard' ? filteredIncidents.slice(0, 8) : filteredIncidents;

  if (loading && incidents.length === 0 && students.length === 0) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2">
          <RefreshCw size={15} className="animate-spin text-[#1A6EC4]" />
          Loading discipline records...
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* CampusGrid Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <Shield size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              Discipline Cell
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              {activeTab === 'students'
                ? 'Student Directory Lookup & Conduct Profiles'
                : 'Monitor Conduct & Manage Student Incidents'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
            title="Refresh discipline data"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('add')}
            className="px-3.5 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <PlusCircle size={15} /> Report Incident
          </button>
        </div>
      </div>

      {/* CampusGrid 4-Column KPI Row */}
      {activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title="Open Cases"
            value={`${stats.open} Active`}
            subtitle={`${stats.resolved} Resolved Total`}
            icon={Clock}
          />
          <KpiGradientCard
            variant="coral"
            title="Critical Alerts"
            value={`${stats.critical} Flagged`}
            subtitle="Immediate Attention"
            icon={AlertTriangle}
          />
          <KpiGradientCard
            variant="royal"
            title="DISCIPLINE CELL"
            description="Promoting positive campus conduct, student welfare, and timely resolution"
            icon={Shield}
          />
          <KpiGradientCard
            variant="amber"
            title={`Total Cases : ${stats.total}`}
            chartPoints={[8.9, 9.1, 9.0, 9.2]}
          />
        </div>
      )}

      {/* Incident Logs / Registry Tab */}
      {(activeTab === 'dashboard' || activeTab === 'incidents') && (
        <DashboardPanel
          title={
            activeTab === 'dashboard'
              ? `Recent Incident Logs (${filteredIncidents.length})`
              : `Incident Registry (${filteredIncidents.length})`
          }
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              {loading && (
                <span className="text-[11px] font-semibold text-[#1A6EC4] inline-flex items-center gap-1">
                  <RefreshCw size={12} className="animate-spin" /> Syncing...
                </span>
              )}
              <div className="relative w-44 sm:w-56">
                <Search
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  size={14}
                />
                <input
                  type="text"
                  placeholder="Search incidents or students..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white rounded border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12px] text-slate-700"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter by severity"
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 focus:border-[#1A6EC4] outline-none cursor-pointer"
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
              >
                <option value="All">All Severity</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
              <select
                aria-label="Filter by case status"
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] font-medium text-slate-700 focus:border-[#1A6EC4] outline-none cursor-pointer"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="All">All Status</option>
                <option value="Open">Open</option>
                <option value="Resolved">Resolved</option>
                <option value="Dismissed">Dismissed</option>
              </select>
            </div>
          }
        >
          {visibleIncidents.length > 0 ? (
            <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Student / Case</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Incident Details</th>
                    <th className="py-3 px-4">Status &amp; Action</th>
                    <th className="py-3 px-4">Reported By</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                  {visibleIncidents.map((inc) => (
                    <tr key={inc._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="space-y-1.5">
                          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#0A4A8F] bg-[#EBF3FC] px-2 py-0.5 rounded">
                            {inc.incidentType}
                          </span>
                          {inc.hasSides ? (
                            <div className="flex items-center gap-2.5">
                              <div>
                                <div className="flex -space-x-1.5">
                                  {inc.involvedStudents
                                    ?.filter((i) => i.side === 'Side A')
                                    .map((i, idx) => (
                                      <div
                                        key={i.student?._id || idx}
                                        className="w-6 h-6 rounded bg-rose-600 border border-white text-white flex items-center justify-center text-[10px] font-bold"
                                        title={i.student?.name}
                                      >
                                        {i.student?.name?.charAt(0) || '?'}
                                      </div>
                                    ))}
                                </div>
                                <div className="text-[9.5px] font-semibold text-rose-600 mt-0.5">
                                  Side A
                                </div>
                              </div>
                              <ArrowLeftRight size={12} className="text-slate-400 shrink-0" />
                              <div>
                                <div className="flex -space-x-1.5">
                                  {inc.involvedStudents
                                    ?.filter((i) => i.side === 'Side B')
                                    .map((i, idx) => (
                                      <div
                                        key={i.student?._id || idx}
                                        className="w-6 h-6 rounded bg-[#0A4A8F] border border-white text-white flex items-center justify-center text-[10px] font-bold"
                                        title={i.student?.name}
                                      >
                                        {i.student?.name?.charAt(0) || '?'}
                                      </div>
                                    ))}
                                </div>
                                <div className="text-[9.5px] font-semibold text-[#0A4A8F] mt-0.5">
                                  Side B
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <div className="flex -space-x-2">
                                {(inc.involvedStudents?.length > 0
                                  ? inc.involvedStudents
                                  : [{ student: inc.student }]
                                ).map((i, idx) => (
                                  <div
                                    key={i.student?._id || idx}
                                    className="w-7 h-7 rounded-md bg-[#0A4A8F] border border-white text-white flex items-center justify-center text-[11px] font-bold"
                                    title={i.student?.name}
                                  >
                                    {i.student?.name?.charAt(0) || '?'}
                                  </div>
                                ))}
                              </div>
                              <div>
                                <div className="font-semibold text-slate-800">
                                  {inc.involvedStudents?.length > 0
                                    ? `${inc.involvedStudents[0].student?.name || 'Unknown'}${
                                        inc.involvedStudents.length > 1
                                          ? ` +${inc.involvedStudents.length - 1}`
                                          : ''
                                      }`
                                    : inc.student?.name || 'Unknown Student'}
                                </div>
                                <div className="text-[11px] text-slate-400">Participants</div>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                            SEVERITY_BADGE[inc.severity] || SEVERITY_BADGE.Low
                          }`}
                        >
                          {inc.severity}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <p className="text-[12px] font-medium text-slate-700 line-clamp-2">
                          {inc.description}
                        </p>
                        <div className="inline-flex items-center gap-1 mt-1 text-[11px] text-slate-400">
                          <Calendar size={11} />
                          <span>{new Date(inc.date).toLocaleDateString('en-IN')}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                            STATUS_BADGE[inc.status] || STATUS_BADGE.Open
                          }`}
                        >
                          {inc.status}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {inc.actionTaken || 'Under Review'}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-700">
                          {inc.reportedBy?.name || 'Staff'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {inc.reportedBy?.role || 'Faculty'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openModal('edit', inc)}
                            title="Edit case file"
                            className="p-1.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(inc._id)}
                            title="Delete incident"
                            className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-14 text-center space-y-2">
              <Shield size={34} className="mx-auto text-slate-300" />
              <p className="text-[13.5px] font-semibold text-slate-600">
                No incident reports found
              </p>
              <p className="text-[12px] text-slate-400">
                Try adjusting your filters or click &quot;Report Incident&quot; to log a new
                case.
              </p>
            </div>
          )}
        </DashboardPanel>
      )}

      {/* Student Lookup Tab */}
      {activeTab === 'students' && (
        <DashboardPanel
          title={`Student Directory Lookup (${filteredDirectoryStudents.length})`}
          rightSlot={
            <div className="relative w-full sm:w-72">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                size={14}
              />
              <input
                type="text"
                placeholder="Search by name, roll no, or class..."
                className="w-full pl-8 pr-3 py-1.5 bg-white rounded border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12px] text-slate-700"
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
              />
            </div>
          }
        >
          {filteredDirectoryStudents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredDirectoryStudents.map((s) => {
                const caseCount = incidentCountByStudent[s._id] || 0;
                const classLabel =
                  s.sClass?.grade || s.sClass?.section || s.section
                    ? `${s.sClass?.grade || ''}-${s.section || s.sClass?.section || ''}`
                    : 'Unassigned';
                return (
                  <div
                    key={s._id}
                    className="p-3.5 bg-white rounded-md border border-slate-200/90 hover:border-[#1A6EC4] transition flex items-center gap-3 shadow-2xs"
                  >
                    <div className="w-10 h-10 rounded-md bg-[#EBF3FC] text-[#0A4A8F] flex items-center justify-center font-bold text-[14px] shrink-0">
                      {s.name?.charAt(0) || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[13px] font-bold text-slate-800 truncate">{s.name}</h3>
                      <p className="text-[11px] text-slate-500 tabular-nums truncate">
                        Roll: {s.rollNum || '—'} • Class {classLabel}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            caseCount > 0
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-[#26BFA3]/15 text-[#147a67] border-[#26BFA3]/30'
                          }`}
                        >
                          {caseCount === 0
                            ? 'Clear Record'
                            : `${caseCount} Case${caseCount === 1 ? '' : 's'}`}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal('add', null, s)}
                      title={`Report incident for ${s.name}`}
                      className="px-2.5 py-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white border border-rose-200 text-[11px] font-semibold transition inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <AlertTriangle size={13} /> Report
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <Search size={30} className="mx-auto text-slate-300" />
              <p className="text-[13px] font-semibold text-slate-600">
                No matching students found
              </p>
            </div>
          )}
        </DashboardPanel>
      )}

      {/* Report/Edit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
          onClick={() => !submitting && setShowModal(false)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight">
                  {modalType === 'add' ? 'New Incident Report' : 'Update Case File'}
                </h2>
                <p className="text-white/75 text-[11.5px]">
                  {modalType === 'add'
                    ? 'Formalize student misconduct documentation'
                    : `Tracking Case: ${
                        formData.involvedStudents[0]?.details?.name || 'Selected Students'
                      }${
                        formData.involvedStudents.length > 1
                          ? ` +${formData.involvedStudents.length - 1} Others`
                          : ''
                      }`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setShowModal(false)}
                aria-label="Close modal"
                className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Involved Students *
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, hasSides: !prev.hasSides }))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold transition cursor-pointer ${
                      formData.hasSides
                        ? 'bg-[#FFFBF0] border-[#F2A900] text-[#9a6b00]'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <ArrowLeftRight size={13} />
                    Two-Sided Incident
                  </button>
                </div>

                <div className="relative">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={14}
                  />
                  <input
                    type="text"
                    placeholder="Search and add students by name or roll number..."
                    className="w-full pl-8 pr-8 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={modalStudentSearch}
                    onChange={(e) => setModalStudentSearch(e.target.value)}
                  />
                  {modalStudentSearch && (
                    <button
                      type="button"
                      onClick={() => setModalStudentSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {modalStudentSearch.trim() && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2 bg-slate-50 rounded-md border border-slate-200/80">
                    {modalMatchingStudents.map((s) => {
                      const isSelected = formData.involvedStudents.some(
                        (i) => i.student === s._id
                      );
                      return (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => toggleStudent(s)}
                          className={`flex items-center gap-2.5 p-2 rounded-md border text-left transition cursor-pointer ${
                            isSelected
                              ? 'border-[#0A4A8F] bg-[#EBF3FC] text-[#0A4A8F]'
                              : 'border-slate-200/80 bg-white hover:border-[#1A6EC4]/50'
                          }`}
                        >
                          <div className="w-7 h-7 rounded bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-[11px] shrink-0">
                            {s.name?.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12px] font-semibold truncate">{s.name}</div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {s.rollNum}
                            </div>
                          </div>
                          {isSelected ? (
                            <CheckCircle className="text-[#0A4A8F] shrink-0" size={14} />
                          ) : (
                            <Plus className="text-slate-400 shrink-0" size={14} />
                          )}
                        </button>
                      );
                    })}
                    {modalMatchingStudents.length === 0 && (
                      <div className="col-span-full py-3 text-center text-[12px] text-slate-400">
                        No students match your search.
                      </div>
                    )}
                  </div>
                )}

                {formData.involvedStudents.length > 0 && (
                  <div className="space-y-2 p-3 bg-slate-50 rounded-md border border-slate-200/80">
                    <h4 className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wide">
                      Selected Participants ({formData.involvedStudents.length})
                    </h4>
                    <div className="space-y-1.5">
                      {formData.involvedStudents.map((item) => (
                        <div
                          key={item.student}
                          className="flex items-center justify-between bg-white px-3 py-2 rounded border border-slate-200/80 gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded bg-[#0A4A8F] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                              {item.details?.name?.charAt(0) || '?'}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[12px] font-semibold text-slate-800 truncate">
                                {item.details?.name || 'Selected Student'}
                              </div>
                              <div className="text-[10px] text-slate-400 tabular-nums">
                                {item.details?.rollNum || ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {formData.hasSides ? (
                              <div className="flex bg-slate-100 p-0.5 rounded border border-slate-200">
                                <button
                                  type="button"
                                  onClick={() => updateStudentSide(item.student, 'Side A')}
                                  className={`px-2 py-0.5 rounded text-[10.5px] font-semibold transition cursor-pointer ${
                                    item.side === 'Side A'
                                      ? 'bg-rose-600 text-white'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  Side A
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateStudentSide(item.student, 'Side B')}
                                  className={`px-2 py-0.5 rounded text-[10.5px] font-semibold transition cursor-pointer ${
                                    item.side === 'Side B'
                                      ? 'bg-[#0A4A8F] text-white'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  Side B
                                </button>
                              </div>
                            ) : (
                              <select
                                className="bg-slate-50 border border-slate-200 rounded text-[11px] font-medium px-2 py-1 outline-none cursor-pointer"
                                value={item.side}
                                onChange={(e) => updateStudentSide(item.student, e.target.value)}
                              >
                                <option value="Side A">Participant</option>
                                <option value="Neutral">Neutral</option>
                                <option value="Witness">Witness</option>
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={() => removeStudentById(item.student)}
                              title="Remove participant"
                              className="p-1 hover:bg-rose-50 text-rose-500 rounded transition cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Incident Category
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={formData.incidentType}
                    onChange={(e) =>
                      setFormData({ ...formData, incidentType: e.target.value })
                    }
                  >
                    {['Misconduct', 'Bullying', 'Truancy', 'Academic Dishonesty', 'Other'].map(
                      (opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Severity Matrix
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={formData.severity}
                    onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
                  >
                    {['Low', 'Medium', 'High', 'Critical'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-slate-700">
                  Detailed Description *
                </label>
                <textarea
                  required
                  rows={3}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[12.5px] resize-y"
                  placeholder="Provide a factual account of the incident..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Primary Action Taken
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    placeholder="e.g. Warning Issued, Suspension"
                    value={formData.actionTaken}
                    onChange={(e) => setFormData({ ...formData, actionTaken: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Case Status
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    {['Open', 'Resolved', 'Dismissed'].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {modalType === 'edit' && (
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Cell Internal Comments
                  </label>
                  <textarea
                    rows={2}
                    className="w-full px-3 py-2 bg-[#EBF3FC]/50 border border-[#1A6EC4]/30 rounded-md focus:border-[#1A6EC4] outline-none text-[12.5px] resize-y"
                    placeholder="Internal notes for cell members..."
                    value={formData.teacherComment}
                    onChange={(e) =>
                      setFormData({ ...formData, teacherComment: e.target.value })
                    }
                  />
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[12.5px] rounded-md transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white font-semibold text-[12.5px] rounded-md shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : modalType === 'add'
                    ? 'Finalize Report'
                    : 'Save Updates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DisciplineCellDashboard;
