'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from '@/lib/routerCompat';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  FaCheck,
  FaTimes,
  FaEnvelope,
  FaExclamationCircle,
} from 'react-icons/fa';
import {
  UserCheck,
  MessageSquare,
  ShieldAlert,
  Bell,
  Search,
  RefreshCw,
  ArrowRight,
  MapPin,
  ExternalLink,
  Paperclip,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const AdminInbox = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('requests'); // requests | messages | incidents
  const [filter, setFilter] = useState('All'); // All | Report | Feedback | Bus
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [pendingUsers, setPendingUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [usersRes, msgsRes, incidentsRes] = await Promise.all([
        api.get('/admin/users/pending'),
        api.get('/admin/comms/all'),
        api.get('/cells/discipline/all'),
      ]);
      setPendingUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
      setMessages(Array.isArray(msgsRes.data) ? msgsRes.data : []);
      setIncidents(Array.isArray(incidentsRes.data) ? incidentsRes.data : []);
    } catch {
      toast.error('Failed to load Admin Control Center data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return pendingUsers;
    return pendingUsers.filter((u) =>
      `${u.name || ''} ${u.email || ''} ${u.role || ''} ${u.phone || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [pendingUsers, searchTerm]);

  const filteredMessages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return messages.filter((msg) => {
      const matchesCategory =
        filter === 'All' ||
        (filter === 'Report' && msg.type === 'Problem') ||
        (filter === 'Feedback' && msg.type === 'Feedback') ||
        (filter === 'Bus' && msg.type === 'BusRequest');

      const matchesStatus =
        statusFilter === 'All' || msg.status === statusFilter;

      if (!matchesCategory || !matchesStatus) return false;
      if (!q) return true;
      return `${msg.displayName || ''} ${msg.user?.name || msg.name || ''} ${
        msg.message || ''
      } ${msg.type || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [messages, filter, statusFilter, searchTerm]);

  const filteredIncidents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return incidents;
    return incidents.filter((inc) =>
      `${inc.student?.name || ''} ${inc.student?.rollNum || ''} ${
        inc.incidentType || ''
      } ${inc.description || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [incidents, searchTerm]);

  const handleUserStatus = async (id, status) => {
    setSubmitting(true);
    try {
      await api.put('/admin/users/status', { id, status });
      toast.success(`User ${status}`);
      fetchData();
    } catch {
      toast.error('Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMessageStatus = async (id, status) => {
    setSubmitting(true);
    try {
      await api.put(`/management/messages/${id}/read`, { status });
      toast.success(`Marked as ${status}`);
      fetchData();
    } catch {
      toast.error('Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingMessagesCount = useMemo(
    () =>
      messages.filter((m) => m.status === 'Pending' || m.status === 'Unread')
        .length,
    [messages]
  );

  const openIncidentsCount = useMemo(
    () => incidents.filter((i) => i.status === 'Open').length,
    [incidents]
  );

  if (loading && pendingUsers.length === 0 && messages.length === 0 && incidents.length === 0) {
    return <Loader message="Connecting to Admin Control Center..." />;
  }

  return (
    <div className="space-y-4">
      {submitting && <Loader fullScreen text="Updating Action Queue..." />}

      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Access Requests"
          value={pendingUsers.length}
          subtitle="Pending portal approvals"
          icon={UserCheck}
          chartPoints={[
            Math.max(pendingUsers.length - 2, 0),
            Math.max(pendingUsers.length - 1, 0),
            pendingUsers.length,
            pendingUsers.length || 1,
          ]}
          onClick={() => setActiveTab('requests')}
        />

        <KpiGradientCard
          variant="coral"
          title="Pending Feed Logs"
          value={pendingMessagesCount}
          subtitle={`${messages.length} total communications`}
          icon={MessageSquare}
          chartPoints={[
            Math.max(pendingMessagesCount - 2, 0),
            Math.max(pendingMessagesCount - 1, 0),
            pendingMessagesCount,
            messages.length || 1,
          ]}
          onClick={() => setActiveTab('messages')}
        />

        <KpiGradientCard
          variant="royal"
          title="CONTROL CENTER"
          description="Admin Control Center — manage onboarding approvals, institutional communications, and open student discipline reports."
          icon={Bell}
          onClick={fetchData}
        />

        <KpiGradientCard
          variant="amber"
          title="Open Student Reports"
          value={openIncidentsCount}
          subtitle={`${incidents.length} total discipline logs`}
          icon={ShieldAlert}
          chartPoints={[
            Math.max(openIncidentsCount - 1, 0),
            openIncidentsCount,
            incidents.length || 1,
            incidents.length || 1,
          ]}
          onClick={() => setActiveTab('incidents')}
        />
      </div>

      {/* Main CampusGrid Control Center Panel */}
      <DashboardPanel
        title="Admin Control Center"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Tab Control */}
            <div className="flex bg-[#F2F5F8] border border-slate-200 rounded-md p-0.5 overflow-x-auto">
              {[
                {
                  id: 'requests',
                  label: `Access Requests (${pendingUsers.length})`,
                },
                {
                  id: 'messages',
                  label: `Institutional Feed (${pendingMessagesCount})`,
                },
                {
                  id: 'incidents',
                  label: `Student Reports (${openIncidentsCount})`,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#0A4A8F] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={fetchData}
              title="Refresh Queue"
              className="p-1.5 rounded-md bg-[#F2F5F8] border border-slate-200 text-slate-600 hover:text-[#0A4A8F] hover:bg-white transition cursor-pointer"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        }
      >
        <div className="p-4 space-y-4">
          {/* Toolbar: Search + Tab-specific Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F2F5F8] border border-slate-200 rounded-md p-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  activeTab === 'requests'
                    ? 'Search pending users...'
                    : activeTab === 'messages'
                    ? 'Search messages or sender...'
                    : 'Search student or incident...'
                }
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4]"
              />
            </div>

            {activeTab === 'messages' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-white p-0.5 rounded-md border border-slate-200">
                  {['All', 'Report', 'Feedback', 'Bus'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilter(cat)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer ${
                        filter === cat
                          ? 'bg-[#1A6EC4] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <select
                  className="bg-white px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="All">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Approved">Approved</option>
                </select>
              </div>
            )}
          </div>

          {/* Tab 1: Access Requests */}
          {activeTab === 'requests' && (
            <div className="space-y-3">
              {filteredUsers.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-14 text-center">
                  <FaEnvelope className="mx-auto text-slate-300 text-3xl mb-2.5" />
                  <p className="text-xs font-semibold text-slate-500">
                    No pending access requests.
                  </p>
                </div>
              ) : (
                filteredUsers.map((user) => (
                  <div
                    key={user._id}
                    className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-4 border border-slate-200 rounded-md bg-white hover:border-[#1A6EC4]/50 transition"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded bg-[#0A4A8F] flex items-center justify-center text-white text-base font-bold shrink-0">
                        {(user.name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-800 text-sm truncate">
                          {user.name}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">
                          {user.email}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          <span className="text-[10px] font-bold text-[#1A6EC4] bg-[#F0F7FF] border border-[#CFE4FB] px-2 py-0.5 rounded uppercase">
                            {user.role}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 bg-[#F2F5F8] border border-slate-200 px-2 py-0.5 rounded">
                            {user.phone || 'No Phone'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 w-full md:w-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => handleUserStatus(user._id, 'Approved')}
                        className="flex-1 md:flex-none px-4 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FaCheck size={11} /> Grant Access
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUserStatus(user._id, 'Rejected')}
                        className="flex-1 md:flex-none px-4 py-1.5 bg-white text-rose-600 border border-rose-200 rounded text-xs font-semibold hover:bg-rose-50 transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FaTimes size={11} /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 2: Institutional Feed */}
          {activeTab === 'messages' && (
            <div className="space-y-3">
              {filteredMessages.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-14 text-center">
                  <FaEnvelope className="mx-auto text-slate-300 text-3xl mb-2.5" />
                  <p className="text-xs font-semibold text-slate-500">
                    No matching communications found.
                  </p>
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const isOpen =
                    msg.status === 'Pending' || msg.status === 'Unread';
                  return (
                    <div
                      key={msg._id}
                      className={`p-4 border rounded-md transition ${
                        isOpen
                          ? 'bg-white border-slate-200 border-l-4 border-l-[#1A6EC4]'
                          : 'bg-[#F2F5F8]/50 border-slate-200 opacity-80'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                        <div className="flex-1 min-w-0 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                                msg.type === 'Problem'
                                  ? 'bg-rose-50 text-rose-600 border-rose-200'
                                  : msg.type === 'Feedback'
                                  ? 'bg-[#F0F7FF] text-[#1A6EC4] border-[#CFE4FB]'
                                  : msg.type === 'BusRequest'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {msg.type} Log
                            </span>
                            {msg.recipient && (
                              <span className="text-[11px] font-medium text-slate-500">
                                To: {msg.recipient.name} ({msg.recipient.role})
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400">
                              • {new Date(msg.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-8 h-8 rounded flex items-center justify-center text-xs font-bold shrink-0 ${
                                msg.isAnonymous
                                  ? 'bg-[#F2A900] text-white'
                                  : 'bg-[#0A4A8F] text-white'
                              }`}
                            >
                              {(msg.user?.name || msg.name || 'U')
                                .charAt(0)
                                .toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                <span className="truncate">
                                  {msg.displayName || msg.user?.name || msg.name}
                                </span>
                                {msg.isAnonymous && (
                                  <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-semibold">
                                    Anonymous Mode
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {msg.user?.email || msg.email} •{' '}
                                {msg.user?.role || 'External'}
                              </div>
                            </div>
                          </div>

                          <p className="text-slate-700 text-xs leading-relaxed p-3 bg-[#F2F5F8] rounded border border-slate-200/70">
                            &ldquo;{msg.message}&rdquo;
                          </p>

                          {(msg.locationLink || msg.attachment) && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              {msg.locationLink && (
                                <a
                                  href={msg.locationLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#F0F7FF] border border-[#CFE4FB] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[11px] font-semibold transition"
                                >
                                  <MapPin size={11} /> View Stop Location on Map <ExternalLink size={10} />
                                </a>
                              )}
                              {msg.attachment && (
                                <a
                                  href={msg.attachment}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 text-[11px] font-semibold transition"
                                >
                                  <Paperclip size={11} /> View Attachment
                                </a>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="shrink-0">
                          {isOpen ? (
                            <div className="flex gap-2">
                              {msg.type === 'BusRequest' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleMessageStatus(msg._id, 'Approved')
                                  }
                                  className="px-3.5 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-xs font-semibold cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleMessageStatus(msg._id, 'Solved')}
                                className="px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold cursor-pointer"
                              >
                                Solve
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                                msg.status === 'Approved'
                                  ? 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]'
                                  : 'bg-[#F0F7FF] text-[#1A6EC4] border-[#CFE4FB]'
                              }`}
                            >
                              <FaCheck size={10} /> {msg.status}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 3: Student Reports (Discipline Cases) */}
          {activeTab === 'incidents' && (
            <div className="space-y-3">
              {filteredIncidents.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-14 text-center">
                  <FaExclamationCircle className="mx-auto text-slate-300 text-3xl mb-2.5" />
                  <p className="text-xs font-semibold text-slate-500">
                    No discipline incidents reported.
                  </p>
                </div>
              ) : (
                filteredIncidents.map((incident) => (
                  <div
                    key={incident._id}
                    className={`p-4 border rounded-md transition ${
                      incident.status === 'Open'
                        ? 'bg-white border-slate-200 border-l-4 border-l-rose-500'
                        : 'bg-[#F2F5F8]/50 border-slate-200 opacity-80'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                      <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                              incident.severity === 'Critical'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : incident.severity === 'High'
                                ? 'bg-rose-50 text-rose-600 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {incident.incidentType} • {incident.severity}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Reported by:{' '}
                            <strong className="text-slate-700">
                              {incident.reportedBy?.name || 'Staff'}
                            </strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded bg-rose-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
                            {(incident.student?.name || 'S').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-800 text-sm">
                              {incident.student?.name || 'Student'}
                            </h4>
                            <p className="text-[11px] font-medium text-slate-500">
                              Roll #{incident.student?.rollNum || 'N/A'}
                            </p>
                          </div>
                        </div>

                        <p className="text-slate-700 text-xs leading-relaxed p-3 bg-[#F2F5F8] rounded border border-slate-200/70">
                          {incident.description}
                        </p>

                        {incident.teacherComment && (
                          <div className="p-2.5 bg-[#F0F7FF] rounded border border-[#CFE4FB]">
                            <p className="text-[10px] font-bold text-[#0A4A8F] uppercase">
                              Administrative Note
                            </p>
                            <p className="text-xs font-medium text-[#1A6EC4] italic mt-0.5">
                              &ldquo;{incident.teacherComment}&rdquo;
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex md:flex-col items-center md:items-end gap-2 shrink-0">
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                            incident.status === 'Open'
                              ? 'bg-rose-50 text-rose-600 border-rose-200'
                              : 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]'
                          }`}
                        >
                          {incident.status} Case
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate('/cell/discipline/dashboard')}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold transition cursor-pointer"
                        >
                          Detailed Review <ArrowRight size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </DashboardPanel>
    </div>
  );
};

export default AdminInbox;
