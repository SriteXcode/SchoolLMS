'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams, safeStorage } from '@/lib/routerCompat';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import { 
    Users, DollarSign, Bus, Settings, Image, 
    Mail, Plus, Save, Trash2, Edit, CheckCircle, 
    X, Search, Calendar, Award, Layout, ChevronRight,
    TrendingUp, Shield, MapPin, Phone, Info, Star, FileText, Clock, RotateCcw
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Loader from '@/components/Loader';
import { TableSkeleton } from '@/components/Skeleton';
import ImageUpload from '@/components/ImageUpload';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import DocumentHeader from '@/components/DocumentHeader';
import { printDocumentElement, setCachedSchoolConfig } from '@/utils/documentPrint';

const ParticipationFormsManager = dynamic(
  () => import('@/components/ParticipationFormsManager'),
  { loading: () => <TableSkeleton rows={6} /> }
);
const MapPickerModal = dynamic(() => import('@/components/MapPickerModal'), {
  loading: () => <Loader fullScreen text="Loading Map..." />,
});

const ManagementCellDashboard = () => {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'staff';
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Data State
  const [staffList, setStaffList] = useState({ teachers: [], otherStaff: [] });
  const [buses, setBuses] = useState([]);
  const [schoolConfig, setSchoolConfig] = useState({});
  const [messages, setMessages] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [phases, setPhases] = useState([]);
  const [leaves, setLeaves] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [staffRes, busRes, configRes, msgRes, salaryRes, studentRes, classRes, phaseRes, leaveRes] = await Promise.all([
          axios.get('/management/staff/all'),
          axios.get('/management/bus/all'),
          axios.get('/management/school/config'),
          axios.get('/management/messages'),
          axios.get('/management/salary/all'),
          axios.get('/student/getall'),
          axios.get('/class/getall'),
          axios.get('/management/schedule/phase/all'),
          axios.get('/management/leave/all')
      ]);
      setStaffList(staffRes.data);
      setBuses(busRes.data);
      setSchoolConfig(configRes.data);
      setMessages(msgRes.data);
      setSalaries(salaryRes.data);
      setStudents(studentRes.data);
      setClasses(classRes.data);
      setPhases(phaseRes.data);
      setLeaves(leaveRes.data);
    } catch {
      toast.error("Error fetching management data");
    } finally {
      setLoading(false);
    }
  };

  const menuItems = [
      { id: 'staff', label: 'Personal', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
      { id: 'salary', label: 'Payroll & HR', icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
      { id: 'leave', label: 'Leave Requests', icon: FileText, color: 'text-rose-600', bg: 'bg-rose-50' },
      { id: 'phases', label: 'Schedule Phases', icon: Clock, color: 'text-indigo-600', bg: 'bg-indigo-50' },
      { id: 'timetable', label: 'Timetable Editor', icon: Calendar, color: 'text-indigo-600', bg: 'bg-indigo-50' },
      { id: 'transport', label: 'Fleet Manager', icon: Bus, color: 'text-amber-600', bg: 'bg-amber-50' },
      { id: 'media', label: 'CMS & Media', icon: Image, color: 'text-purple-600', bg: 'bg-purple-50' },
      { id: 'participation', label: 'Participation Forms', icon: FileText, color: 'text-teal-600', bg: 'bg-teal-50' },
      { id: 'config', label: 'Configurations', icon: Settings, color: 'text-slate-600', bg: 'bg-slate-50' },
      { id: 'inbox', label: 'Inbox', icon: Mail, color: 'text-rose-600', bg: 'bg-rose-50' },
  ];

  if (loading) return <Loader fullScreen text="Establishing Secure Management Protocols..." />;

  const totalStaffCount = (staffList.teachers?.length || 0) + (staffList.otherStaff?.length || 0);
  const pendingLeaveCount = leaves.filter(l => l.status === 'Pending').length;

  return (
    <div className="space-y-5 pb-12">
      {submitting && <Loader fullScreen text="Processing Administrative Change..." />}

      {/* Top 4 KPI Cards (Matching management-cell.png) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title="Total Staff"
            value={`${totalStaffCount} Active`}
            subtitle={`${staffList.teachers?.length || 0} Teachers • ${staffList.otherStaff?.length || 0} Support`}
            icon={Users}
          />
          <KpiGradientCard
            variant="coral"
            title="Fleet Status"
            value={`${buses.length} Buses`}
            subtitle={pendingLeaveCount > 0 ? `${pendingLeaveCount} Pending Leaves` : 'All Routes Active'}
            icon={Bus}
          />
          <KpiGradientCard
            variant="royal"
            title="MANAGEMENT CELL"
            description="Coordinating campus operations, timetables, transport fleet, and HR payroll"
            icon={Settings}
          />
          <KpiGradientCard
            variant="amber"
            title={`Salaries Logged : ${salaries.length}`}
            chartPoints={[8.2, 8.7, 8.3, 8.9]}
          />
      </div>
      
      <div className="bg-white px-5 py-3.5 rounded-md shadow-xs border border-slate-200/90 flex items-center justify-between gap-4">
          <div>
              <h1 className="text-[17px] font-semibold text-slate-800">
                  {menuItems.find(m => m.id === activeTab)?.label || 'Management'}
              </h1>
              <p className="text-slate-500 text-[11.5px] flex items-center gap-1.5 mt-0.5">
                  <Shield size={12} className="text-[#1A6EC4]" /> Administrative Command Center
              </p>
          </div>
      </div>

      {/* Content Switcher */}
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
          {activeTab === 'staff' && <StaffHub staffList={staffList} refresh={fetchDashboardData} />}
          {activeTab === 'salary' && <PayrollManager staffList={staffList} salaries={salaries} refresh={fetchDashboardData} />}
          {activeTab === 'leave' && <LeaveApprover leaves={leaves} refresh={fetchDashboardData} />}
          {(activeTab === 'phases' || activeTab === 'timetable') && <ScheduleManager classes={classes} phases={phases} teachers={staffList.teachers} refresh={fetchDashboardData} activeView={activeTab} setSubmitting={setSubmitting} />}
          {activeTab === 'transport' && <FleetManager buses={buses} otherStaff={staffList.otherStaff} students={students} refresh={fetchDashboardData} />}
          {activeTab === 'media' && <CMSMedia refresh={fetchDashboardData} />}
          {activeTab === 'participation' && <ParticipationFormsManager />}
          {activeTab === 'config' && <ConfigPanel config={schoolConfig} refresh={fetchDashboardData} />}
          {activeTab === 'inbox' && <InboxManager messages={messages} refresh={fetchDashboardData} />}
      </div>
    </div>
  );
};

const LeaveApprover = ({ leaves, refresh }) => {
    const [adminComment, setAdminComment] = useState('');

    const handleStatusUpdate = async (id, status) => {
        try {
            await axios.patch(`/management/leave/status/${id}`, { status, adminComment });
            toast.success(`Leave request ${status}`);
            setAdminComment('');
            refresh();
        } catch {
            toast.error("Failed to update status");
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <h2 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
                <FileText className="text-rose-600" size={32} /> Leave Registry
            </h2>

            <div className="grid grid-cols-1 gap-4">
                {leaves.map(l => (
                    <div key={l._id} className={`p-8 bg-white rounded-[2rem] border transition-all ${l.status === 'Pending' ? 'border-rose-200 shadow-lg shadow-rose-50' : 'border-gray-100 opacity-70 hover:opacity-100'}`}>
                        <div className="flex justify-between items-start mb-6">
                            <div className="flex items-center gap-4">
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg ${l.status === 'Pending' ? 'bg-rose-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                                    {l.teacher?.name?.charAt(0) || 'T'}
                                </div>
                                <div>
                                    <div className="font-black text-lg text-gray-800">{l.teacher?.name || 'Unknown Teacher'}</div>
                                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{l.leaveType} | Applied on {new Date(l.appliedDate).toLocaleDateString()}</div>
                                </div>
                            </div>
                            <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                                l.status === 'Approved' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                l.status === 'Rejected' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                'bg-amber-50 text-amber-600 border-amber-100'
                            }`}>
                                {l.status}
                            </div>
                        </div>

                        <div className="pl-18 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                                        <div className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Duration</div>
                                        <div className="text-xs font-black text-gray-700">
                                            {new Date(l.startDate).toLocaleDateString()} - {new Date(l.endDate).toLocaleDateString()}
                                        </div>
                                    </div>
                                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                                        <div className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Reason for Absence</div>
                                        <div className="text-xs font-bold text-gray-500 italic leading-relaxed">"{l.reason}"</div>
                                    </div>
                                </div>

                                {l.status === 'Pending' ? (
                                    <div className="space-y-4">
                                        <textarea 
                                            placeholder="Add administrative comment..."
                                            className="w-full p-4 bg-slate-50 rounded-2xl border-none font-bold text-xs focus:ring-4 focus:ring-indigo-50 min-h-[100px]"
                                            value={adminComment}
                                            onChange={(e) => setAdminComment(e.target.value)}
                                        />
                                        <div className="flex gap-3">
                                            <button 
                                                onClick={() => handleStatusUpdate(l._id, 'Approved')}
                                                className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-emerald-100 hover:opacity-90 transition"
                                            >Approve Request</button>
                                            <button 
                                                onClick={() => handleStatusUpdate(l._id, 'Rejected')}
                                                className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-rose-100 hover:opacity-90 transition"
                                            >Reject Request</button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-4 bg-indigo-50/30 rounded-2xl border border-indigo-100">
                                        <div className="text-[8px] font-black text-indigo-400 uppercase tracking-widest mb-1">Admin Resolution</div>
                                        <div className="text-xs font-bold text-indigo-700">{l.adminComment || "No comments provided."}</div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
                {leaves.length === 0 && <div className="p-20 text-center text-gray-300 font-black italic uppercase tracking-widest">No leave records found in the archive...</div>}
            </div>
        </div>
    );
};

// --- Sub-Components ---

const STAFF_CUSTOM_FIELDS_KEY = 'campusGrid_staffCustomFields';

const StaffHub = ({ staffList, refresh }) => {
    const [showAdd, setShowAdd] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [saving, setSaving] = useState(false);
    const [showFieldBuilder, setShowFieldBuilder] = useState(false);
    const [savingFields, setSavingFields] = useState(false);
    const [customValues, setCustomValues] = useState({});
    const [newFieldDraft, setNewFieldDraft] = useState({
        label: '',
        type: 'text',
        placeholder: '',
        optionsText: '',
        required: false,
    });
    const [customFields, setCustomFields] = useState(() => {
        try {
            const cached = safeStorage.getItem(STAFF_CUSTOM_FIELDS_KEY);
            return cached ? JSON.parse(cached) : [];
        } catch {
            return [];
        }
    });
    const [formData, setFormData] = useState({
        name: '', email: '', phone: '', password: '', role: 'Teacher',
        idNum: '', department: '', salary: '', address: '', dateOfJoining: ''
    });

    useEffect(() => {
        let mounted = true;
        const syncFormFields = async () => {
            try {
                const res = await axios.get('/management/staff/form-fields');
                if (!mounted) return;
                const serverCustom = Array.isArray(res.data?.customFields) ? res.data.customFields : [];
                let cachedCustom = [];
                try {
                    cachedCustom = JSON.parse(safeStorage.getItem(STAFF_CUSTOM_FIELDS_KEY) || '[]');
                } catch {
                    cachedCustom = [];
                }

                if (serverCustom.length === 0 && cachedCustom.length > 0) {
                    setCustomFields(cachedCustom);
                    axios.put('/management/staff/form-fields', { customFields: cachedCustom }).catch(() => {});
                } else {
                    setCustomFields(serverCustom);
                    try {
                        safeStorage.setItem(STAFF_CUSTOM_FIELDS_KEY, JSON.stringify(serverCustom));
                    } catch {
                        // ignore storage quota errors
                    }
                }
            } catch {
                // Keep cached localStorage fields if endpoint is unavailable
            }
        };
        syncFormFields();
        return () => { mounted = false; };
    }, []);

    const persistCustomFields = async (nextFields, successMsg) => {
        setCustomFields(nextFields);
        try {
            safeStorage.setItem(STAFF_CUSTOM_FIELDS_KEY, JSON.stringify(nextFields));
        } catch {
            // ignore storage quota errors
        }
        setSavingFields(true);
        try {
            const res = await axios.put('/management/staff/form-fields', { customFields: nextFields });
            const saved = Array.isArray(res.data?.customFields) ? res.data.customFields : nextFields;
            setCustomFields(saved);
            try {
                safeStorage.setItem(STAFF_CUSTOM_FIELDS_KEY, JSON.stringify(saved));
            } catch {
                // ignore
            }
            if (successMsg) toast.success(successMsg);
        } catch {
            if (successMsg) toast.success(`${successMsg} (saved locally)`);
        } finally {
            setSavingFields(false);
        }
    };

    const handleAddCustomField = async () => {
        const label = newFieldDraft.label.trim();
        if (!label) {
            toast.error('Please enter a field label');
            return;
        }
        const options = newFieldDraft.type === 'select'
            ? newFieldDraft.optionsText.split(',').map(o => o.trim()).filter(Boolean)
            : [];
        if (newFieldDraft.type === 'select' && options.length === 0) {
            toast.error('Please enter comma-separated options for dropdown');
            return;
        }

        const baseKey = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'field';
        const existingKeys = new Set(customFields.map(f => f.key));
        let key = baseKey;
        let suffix = 2;
        while (existingKeys.has(key)) {
            key = `${baseKey}_${suffix}`;
            suffix += 1;
        }

        const fieldObj = {
            key,
            label,
            type: newFieldDraft.type,
            placeholder: newFieldDraft.placeholder.trim(),
            options,
            required: Boolean(newFieldDraft.required),
        };

        await persistCustomFields([...customFields, fieldObj], `Added "${label}" field`);
        setNewFieldDraft({ label: '', type: 'text', placeholder: '', optionsText: '', required: false });
    };

    const handleDeleteCustomField = async (key, label) => {
        const nextFields = customFields.filter(f => f.key !== key);
        setCustomValues((prev) => {
            const copy = { ...prev };
            delete copy[key];
            return copy;
        });
        await persistCustomFields(nextFields, `Removed "${label}" field`);
    };

    const teachers = Array.isArray(staffList?.teachers) ? staffList.teachers : [];
    const otherStaff = Array.isArray(staffList?.otherStaff) ? staffList.otherStaff : [];
    const q = searchTerm.trim().toLowerCase();

    const filteredTeachers = teachers.filter(t =>
        !q ||
        t.name?.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q) ||
        t.email?.toLowerCase().includes(q)
    );

    const filteredOtherStaff = otherStaff.filter(s =>
        !q ||
        s.name?.toLowerCase().includes(q) ||
        s.role?.toLowerCase().includes(q) ||
        s.department?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q)
    );

    const handleSubmit = async (e) => {
        e.preventDefault();
        const missingCustom = customFields.find(
            (f) => f.required && !String(customValues[f.key] || '').trim()
        );
        if (missingCustom) {
            toast.error(`Please fill in "${missingCustom.label}"`);
            return;
        }

        const customData = customFields
            .map((f) => ({
                key: f.key,
                label: f.label,
                value: customValues[f.key] !== undefined ? String(customValues[f.key]).trim() : '',
            }))
            .filter((item) => item.value !== '');

        try {
            setSaving(true);
            await axios.post('/management/staff/add', { ...formData, customData });
            toast.success("Staff member added!");
            setShowAdd(false);
            setFormData({
                name: '', email: '', phone: '', password: '', role: 'Teacher',
                idNum: '', department: '', salary: '', address: '', dateOfJoining: ''
            });
            setCustomValues({});
            refresh();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to add staff");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* CampusGrid Action Bar */}
            <div className="bg-white px-4 md:px-5 py-3 rounded-md border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <h2 className="text-[16px] font-bold text-slate-800 tracking-tight truncate">
                        Staff Hub
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums shrink-0">
                        {filteredTeachers.length + filteredOtherStaff.length} staff
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:w-64 sm:flex-initial">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search name, role, or subject..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-[12.5px] text-slate-700 focus:bg-white focus:border-[#1A6EC4] outline-none"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowAdd(true)}
                        className="px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] transition flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                    >
                        <Plus size={15} /> Add New Personnel
                    </button>
                </div>
            </div>

            {/* 2-Column Staff Directory */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <DashboardPanel
                    title="Faculty Members"
                    rightSlot={
                        <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums">
                            {filteredTeachers.length}
                        </span>
                    }
                >
                    {filteredTeachers.length > 0 ? (
                        <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                            {filteredTeachers.map(t => (
                                <div
                                    key={t._id}
                                    className="flex items-center justify-between gap-3 p-3 bg-slate-50/70 hover:bg-white border border-slate-200/80 hover:border-[#C7DDF7] rounded-md transition"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-9 h-9 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center font-bold text-[13px] shrink-0">
                                            {t.name?.charAt(0) || 'T'}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="font-semibold text-[13.5px] text-slate-800 truncate">{t.name}</div>
                                            <div className="text-[11px] text-slate-500 truncate">
                                                {t.subject ? `${t.subject} Specialist` : (t.qualification || 'Faculty Member')}
                                                {t.email ? ` • ${t.email}` : ''}
                                            </div>
                                        </div>
                                    </div>
                                    <span className="px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] text-[10.5px] font-semibold shrink-0">
                                        Faculty
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-12 text-center text-slate-400 space-y-1.5">
                            <Star size={26} className="mx-auto text-slate-300" />
                            <p className="text-[12.5px]">No faculty members match your search.</p>
                        </div>
                    )}
                </DashboardPanel>

                <DashboardPanel
                    title="Support & Services"
                    rightSlot={
                        <span className="px-2 py-0.5 rounded-full bg-[#26BFA3]/15 text-[#147a67] text-[11px] font-semibold tabular-nums">
                            {filteredOtherStaff.length}
                        </span>
                    }
                >
                    {filteredOtherStaff.length > 0 ? (
                        <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                            {filteredOtherStaff.map(s => (
                                <div
                                    key={s._id}
                                    className="p-3 bg-slate-50/70 hover:bg-white border border-slate-200/80 hover:border-[#26BFA3]/50 rounded-md transition space-y-2"
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-9 h-9 rounded-md bg-[#26BFA3] text-white flex items-center justify-center font-bold text-[13px] shrink-0">
                                                {s.name?.charAt(0) || 'S'}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-semibold text-[13.5px] text-slate-800 truncate">{s.name}</div>
                                                <div className="text-[11px] text-slate-500 truncate">
                                                    {s.department || 'General'}
                                                    {s.phone ? ` • ${s.phone}` : ''}
                                                </div>
                                            </div>
                                        </div>
                                        <span className="px-2 py-0.5 rounded bg-[#26BFA3]/15 text-[#147a67] text-[10.5px] font-semibold shrink-0">
                                            {s.role}
                                        </span>
                                    </div>
                                    {Array.isArray(s.customData) && s.customData.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pl-12">
                                            {s.customData.filter((d) => d.value).map((d, i) => (
                                                <span
                                                    key={d.key || i}
                                                    className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10.5px] text-slate-600"
                                                >
                                                    <span className="font-semibold text-slate-700">{d.label}:</span> {d.value}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-12 text-center text-slate-400 space-y-1.5">
                            <Users size={26} className="mx-auto text-slate-300" />
                            <p className="text-[12.5px]">No support staff match your search.</p>
                        </div>
                    )}
                </DashboardPanel>
            </div>

            {showAdd && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
                    onClick={() => !saving && setShowAdd(false)}
                >
                    <div
                        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center gap-3">
                            <div>
                                <h2 className="text-[16px] font-bold tracking-tight">Onboard New Personnel</h2>
                                <p className="text-white/75 text-[11.5px]">Create a faculty or support staff account</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowFieldBuilder((prev) => !prev)}
                                    className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                                >
                                    <Plus size={13} />
                                    {showFieldBuilder ? 'Hide Builder' : 'Add Custom Field'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => !saving && setShowAdd(false)}
                                    aria-label="Close modal"
                                    className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
                            {/* Collapsible Custom Field Builder (matches Student Admission) */}
                            {showFieldBuilder && (
                                <div className="bg-[#F0F7FF] border border-[#CFE4FB] rounded-md p-3.5 space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-[12.5px] font-bold text-[#0A4A8F]">Add Custom Input Field</h3>
                                            <p className="text-[11px] text-slate-500">Added fields stay in this form until you delete them.</p>
                                        </div>
                                        <span className="text-[11px] font-semibold text-[#0A4A8F] bg-white px-2 py-0.5 rounded border border-[#CFE4FB] tabular-nums">
                                            {customFields.length} custom
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Field Label *</label>
                                            <input
                                                type="text"
                                                value={newFieldDraft.label}
                                                onChange={(e) => setNewFieldDraft({ ...newFieldDraft, label: e.target.value })}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleAddCustomField();
                                                    }
                                                }}
                                                placeholder="e.g. Aadhaar Number"
                                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Input Type</label>
                                            <select
                                                value={newFieldDraft.type}
                                                onChange={(e) => setNewFieldDraft({ ...newFieldDraft, type: e.target.value })}
                                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none cursor-pointer"
                                            >
                                                <option value="text">Text</option>
                                                <option value="number">Number</option>
                                                <option value="date">Date</option>
                                                <option value="select">Dropdown Select</option>
                                                <option value="textarea">Long Text</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                {newFieldDraft.type === 'select' ? 'Options (comma-sep) *' : 'Placeholder'}
                                            </label>
                                            {newFieldDraft.type === 'select' ? (
                                                <input
                                                    type="text"
                                                    value={newFieldDraft.optionsText}
                                                    onChange={(e) => setNewFieldDraft({ ...newFieldDraft, optionsText: e.target.value })}
                                                    placeholder="e.g. A+, B+, O+"
                                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                                                />
                                            ) : (
                                                <input
                                                    type="text"
                                                    value={newFieldDraft.placeholder}
                                                    onChange={(e) => setNewFieldDraft({ ...newFieldDraft, placeholder: e.target.value })}
                                                    placeholder="Hint text..."
                                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                                                />
                                            )}
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-700 cursor-pointer whitespace-nowrap">
                                                <input
                                                    type="checkbox"
                                                    checked={newFieldDraft.required}
                                                    onChange={(e) => setNewFieldDraft({ ...newFieldDraft, required: e.target.checked })}
                                                />
                                                Required
                                            </label>
                                            <button
                                                type="button"
                                                disabled={savingFields}
                                                onClick={handleAddCustomField}
                                                className="px-3 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer shrink-0"
                                            >
                                                <Plus size={13} /> Add
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Full Name *</label>
                                    <input type="text" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Designation / Role *</label>
                                    <select className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})}>
                                        <option value="Teacher">Teacher</option>
                                        <option value="BusDriver">Bus Driver</option>
                                        <option value="LabAssistant">Lab Assistant</option>
                                        <option value="CleaningStaff">Cleaning Staff</option>
                                        <option value="AdmissionCell">Admission Officer</option>
                                        <option value="ManagementCell">Management Admin</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Email Address *</label>
                                    <input type="email" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Contact Phone *</label>
                                    <input type="text" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.phone} onChange={(e) => setFormData({...formData, phone: e.target.value})} />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Staff ID / Payroll ID</label>
                                    <input type="text" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.idNum} onChange={(e) => setFormData({...formData, idNum: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Base Salary *</label>
                                    <input type="number" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.salary} onChange={(e) => setFormData({...formData, salary: e.target.value})} />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Initial Password *</label>
                                <input type="password" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})} />
                            </div>

                            {/* Rendered Custom Fields */}
                            {customFields.length > 0 && (
                                <div className="pt-3 border-t border-slate-200 space-y-3">
                                    <div className="text-[11px] font-bold text-[#0A4A8F] uppercase tracking-wide">
                                        Additional Personnel Fields ({customFields.length})
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                        {customFields.map((field) => (
                                            <div
                                                key={field.key}
                                                className={`space-y-1 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <label className="text-[11.5px] font-semibold text-slate-700 truncate">
                                                        {field.label} {field.required ? '*' : ''}
                                                    </label>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteCustomField(field.key, field.label)}
                                                        title={`Delete "${field.label}" field`}
                                                        className="p-0.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer shrink-0"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                                {field.type === 'select' ? (
                                                    <select
                                                        required={field.required}
                                                        value={customValues[field.key] || ''}
                                                        onChange={(e) => setCustomValues({ ...customValues, [field.key]: e.target.value })}
                                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                                    >
                                                        <option value="">-- Select {field.label} --</option>
                                                        {(field.options || []).map((opt) => (
                                                            <option key={opt} value={opt}>{opt}</option>
                                                        ))}
                                                    </select>
                                                ) : field.type === 'textarea' ? (
                                                    <textarea
                                                        required={field.required}
                                                        rows={2}
                                                        placeholder={field.placeholder || ''}
                                                        value={customValues[field.key] || ''}
                                                        onChange={(e) => setCustomValues({ ...customValues, [field.key]: e.target.value })}
                                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none resize-y"
                                                    />
                                                ) : (
                                                    <input
                                                        type={field.type || 'text'}
                                                        required={field.required}
                                                        placeholder={field.placeholder || ''}
                                                        value={customValues[field.key] || ''}
                                                        onChange={(e) => setCustomValues({ ...customValues, [field.key]: e.target.value })}
                                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                                    />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                                <button type="button" disabled={saving} onClick={() => setShowAdd(false)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[12.5px] rounded-md transition cursor-pointer">Cancel</button>
                                <button type="submit" disabled={saving} className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white font-semibold text-[12.5px] rounded-md shadow-xs transition cursor-pointer disabled:opacity-60">
                                    {saving ? 'Saving...' : 'Confirm Onboarding'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const PAYROLL_MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

const PayrollManager = ({ staffList, salaries, refresh }) => {
    const [selectedStaff, setSelectedStaff] = useState(null);
    const [viewHistory, setViewHistory] = useState(null); // Staff object for history
    const [viewReceipt, setViewReceipt] = useState(null); // Salary record for receipt
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('All');
    const [processing, setProcessing] = useState(false);
    const [formData, setFormData] = useState({
        month: 'April', year: new Date().getFullYear(), bonus: 0, increment: 0, hike: 0, status: 'Paid', paymentMethod: 'Bank Transfer'
    });

    const teachers = Array.isArray(staffList?.teachers) ? staffList.teachers : [];
    const otherStaff = Array.isArray(staffList?.otherStaff) ? staffList.otherStaff : [];
    const salaryList = Array.isArray(salaries) ? salaries : [];

    const getPaidMonths = (staffId, year) =>
        new Set(
            salaryList
                .filter(
                    (s) =>
                        (s.staff?._id || s.staff) === staffId &&
                        Number(s.year) === Number(year) &&
                        s.status === 'Paid'
                )
                .map((s) => s.month)
        );

    const openPayModal = (staff) => {
        const year = Number(formData.year) || new Date().getFullYear();
        const paidSet = getPaidMonths(staff._id, year);
        const firstUnpaid = PAYROLL_MONTHS.find((m) => !paidSet.has(m)) || '';
        setFormData((prev) => ({ ...prev, year, month: firstUnpaid }));
        setSelectedStaff(staff);
    };

    const handleYearChange = (nextYear) => {
        const yr = Number(nextYear) || new Date().getFullYear();
        if (selectedStaff) {
            const paidSet = getPaidMonths(selectedStaff._id, yr);
            const nextMonth = !formData.month || paidSet.has(formData.month)
                ? (PAYROLL_MONTHS.find((m) => !paidSet.has(m)) || '')
                : formData.month;
            setFormData((prev) => ({ ...prev, year: yr, month: nextMonth }));
        } else {
            setFormData((prev) => ({ ...prev, year: yr }));
        }
    };

    const paidMonthsForSelected = selectedStaff
        ? getPaidMonths(selectedStaff._id, formData.year)
        : new Set();
    const allMonthsPaidForSelected = selectedStaff && paidMonthsForSelected.size >= PAYROLL_MONTHS.length;

    const allStaff = [
        ...teachers.map(t => ({ ...t, role: t.role || 'Teacher', model: 'Teacher' })),
        ...otherStaff.map(s => ({ ...s, model: 'Staff' }))
    ];

    const q = searchTerm.trim().toLowerCase();
    const filteredStaff = allStaff.filter((s) => {
        const matchesSearch = !q ||
            s.name?.toLowerCase().includes(q) ||
            s.role?.toLowerCase().includes(q) ||
            s.department?.toLowerCase().includes(q);
        const matchesRole = roleFilter === 'All' ||
            (roleFilter === 'Faculty' ? s.model === 'Teacher' : s.model !== 'Teacher');
        return matchesSearch && matchesRole;
    });

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.month || paidMonthsForSelected.has(formData.month)) {
            toast.error(`Salary for ${formData.month || 'this month'} ${formData.year} is already paid`);
            return;
        }
        try {
            setProcessing(true);
            await axios.post('/management/salary/save', {
                staffId: selectedStaff._id,
                staffModel: selectedStaff.model,
                baseSalary: selectedStaff.salary || 30000,
                ...formData
            });
            toast.success(`Payroll processed for ${selectedStaff.name}`);
            setSelectedStaff(null);
            refresh();
        } catch (err) {
            toast.error(err.response?.data?.message || "Payroll processing failed");
        } finally {
            setProcessing(false);
        }
    };

    const getLastPaid = (staffId) => {
        const staffSalaries = salaryList.filter(s => (s.staff?._id || s.staff) === staffId && s.status === 'Paid');
        if (staffSalaries.length === 0) return 'Never';
        const last = staffSalaries[0];
        return `${last.month} ${last.year}`;
    };

    const totalBaseCommitment = allStaff.reduce((sum, s) => sum + Number(s.salary || 30000), 0);
    const totalDisbursed = salaryList
        .filter((s) => s.status === 'Paid')
        .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);

    return (
        <div className="space-y-4">
            {/* CampusGrid Summary Strip */}
            <div className="bg-white px-4 md:px-5 py-3 rounded-md border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
                        <DollarSign size={18} />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-[16px] font-bold text-slate-800 tracking-tight truncate">Payroll &amp; HR</h2>
                        <p className="text-[11.5px] text-slate-500 truncate">
                            Monthly Base: <strong className="text-slate-700 tabular-nums">₹{totalBaseCommitment.toLocaleString('en-IN')}</strong>
                            {' • '}
                            Disbursed: <strong className="text-[#147a67] tabular-nums">₹{totalDisbursed.toLocaleString('en-IN')}</strong>
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:w-56 sm:flex-initial">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search staff name or role..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-[12.5px] text-slate-700 focus:bg-white focus:border-[#1A6EC4] outline-none"
                        />
                    </div>
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md border border-slate-200/80">
                        {['All', 'Faculty', 'Support'].map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setRoleFilter(tab)}
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer ${
                                    roleFilter === tab
                                        ? 'bg-[#0A4A8F] text-white'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Process Staff Payments Table */}
            <DashboardPanel
                title="Process Staff Payments"
                rightSlot={
                    <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums">
                        {filteredStaff.length} staff
                    </span>
                }
            >
                {filteredStaff.length > 0 ? (
                    <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                                    <th className="py-3 px-4">Personnel</th>
                                    <th className="py-3 px-4">Base Salary</th>
                                    <th className="py-3 px-4">Last Paid</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                                {filteredStaff.map(staff => {
                                    const lastPaid = getLastPaid(staff._id);
                                    return (
                                        <tr key={staff._id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="py-3 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`w-8 h-8 rounded-md text-white font-bold text-[12px] flex items-center justify-center shrink-0 ${
                                                        staff.model === 'Teacher' ? 'bg-[#0A4A8F]' : 'bg-[#26BFA3]'
                                                    }`}>
                                                        {staff.name?.charAt(0) || 'S'}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-slate-800 truncate">{staff.name}</div>
                                                        <div className="text-[11px] text-slate-500">{staff.role}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 font-bold text-[#0A4A8F] tabular-nums whitespace-nowrap">
                                                ₹{Number(staff.salary || 30000).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-3 px-4 whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                                    lastPaid === 'Never'
                                                        ? 'bg-slate-100 text-slate-500'
                                                        : 'bg-[#26BFA3]/15 text-[#147a67]'
                                                }`}>
                                                    {lastPaid}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setViewHistory(staff)}
                                                    className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-md text-[11.5px] font-semibold hover:bg-slate-200 transition cursor-pointer"
                                                >
                                                    History
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => openPayModal(staff)}
                                                    className="px-3 py-1.5 bg-[#0A4A8F] text-white rounded-md text-[11.5px] font-semibold hover:bg-[#1A6EC4] transition cursor-pointer"
                                                >
                                                    Pay Now
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="py-12 text-center text-slate-400 space-y-1.5">
                        <Users size={28} className="mx-auto text-slate-300" />
                        <p className="text-[13px]">No staff members match your search.</p>
                    </div>
                )}
            </DashboardPanel>

            {/* Salary History Modal */}
            {viewHistory && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
                    onClick={() => setViewHistory(null)}
                >
                    <div
                        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                            <div>
                                <h2 className="text-[16px] font-bold tracking-tight">Payment History</h2>
                                <p className="text-white/75 text-[11.5px]">{viewHistory.name} ({viewHistory.role})</p>
                            </div>
                            <button type="button" onClick={() => setViewHistory(null)} className="p-1.5 hover:bg-white/15 rounded cursor-pointer"><X size={18} /></button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
                            {salaryList.filter(s => (s.staff?._id || s.staff) === viewHistory._id).map(record => (
                                <div key={record._id} className="flex items-center justify-between gap-3 p-3.5 bg-slate-50/80 rounded-md border border-slate-200/80 hover:border-[#C7DDF7] transition">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-md bg-[#EBF3FC] text-[#0A4A8F] flex items-center justify-center font-bold text-[11px] uppercase shrink-0">
                                            {record.month?.slice(0, 3)}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="font-semibold text-slate-800 text-[13.5px]">{record.month} {record.year}</div>
                                            <div className="text-[11px] text-slate-500">{record.status} via {record.paymentMethod || 'Bank Transfer'}</div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <div className="text-right">
                                            <div className="font-bold text-[#147a67] text-[13.5px] tabular-nums">₹{Number(record.totalAmount || 0).toLocaleString('en-IN')}</div>
                                            <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Paid</div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setViewReceipt(record)}
                                            title="View salary slip"
                                            className="px-2.5 py-1.5 bg-[#EBF3FC] text-[#0A4A8F] border border-[#C7DDF7] rounded-md text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                                        >
                                            <FileText size={13} /> Slip
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {salaryList.filter(s => (s.staff?._id || s.staff) === viewHistory._id).length === 0 && (
                                <div className="text-center py-12 text-slate-400 text-[13px]">No payment records found for this staff member.</div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Receipt Modal */}
            {viewReceipt && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[130] flex justify-center modal-overlay-safe" onClick={() => setViewReceipt(null)}>
                    <div className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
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
                                    <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">Payee</div>
                                    <div className="font-bold text-slate-900">{viewReceipt.staff?.name || viewHistory?.name}</div>
                                    <div className="text-[11px] font-semibold text-slate-500">{viewReceipt.staff?.role || viewHistory?.role}</div>
                                </div>
                                <div className="text-right">
                                    <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">Payment Period</div>
                                    <div className="font-bold text-slate-900">{viewReceipt.month} {viewReceipt.year}</div>
                                    <div className="text-[11px] text-slate-500">Paid on {new Date(viewReceipt.paymentDate).toLocaleDateString()}</div>
                                </div>
                            </div>

                            <div className="border border-slate-200 rounded overflow-hidden">
                                <div className="bg-[#0A4A8F] text-white px-3.5 py-2 flex justify-between text-[10.5px] font-bold uppercase tracking-wider">
                                    <span>Particulars</span>
                                    <span>Amount (₹)</span>
                                </div>
                                <div className="p-3.5 space-y-2.5 bg-white text-[13px]">
                                    <div className="flex justify-between font-semibold text-slate-700">
                                        <span>Base Component</span>
                                        <span className="tabular-nums">₹{viewReceipt.baseSalary}</span>
                                    </div>
                                    {viewReceipt.bonus > 0 && (
                                        <div className="flex justify-between font-semibold text-emerald-600">
                                            <span>Bonus / Incentives</span>
                                            <span className="tabular-nums">+ ₹{viewReceipt.bonus}</span>
                                        </div>
                                    )}
                                    {viewReceipt.increment > 0 && (
                                        <div className="flex justify-between font-semibold text-[#1A6EC4]">
                                            <span>Salary Increment</span>
                                            <span className="tabular-nums">+ ₹{viewReceipt.increment}</span>
                                        </div>
                                    )}
                                    {viewReceipt.deductions?.map((d, i) => (
                                        <div key={i} className="flex justify-between font-semibold text-rose-600">
                                            <span>{d.name || 'Deduction'}</span>
                                            <span className="tabular-nums">- ₹{d.amount}</span>
                                        </div>
                                    ))}
                                    <div className="pt-3 border-t border-slate-200 flex justify-between items-center bg-[#F2F5F8] -mx-3.5 -mb-3.5 px-3.5 py-3">
                                        <span className="text-xs font-bold text-[#0A4A8F] uppercase tracking-wider">Total Net Paid</span>
                                        <span className="text-lg font-extrabold text-[#0A4A8F] tabular-nums">₹{viewReceipt.totalAmount}</span>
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
                                onClick={() =>
                                    printDocumentElement(
                                        'salary-receipt',
                                        `Salary-Slip-${viewReceipt?.month || ''}-${viewReceipt?.year || ''}`
                                    )
                                }
                                className="flex-1 py-2 bg-[#0A4A8F] text-white rounded font-semibold text-xs hover:bg-[#1A6EC4] transition flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Plus size={14} /> Print Receipt
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewReceipt(null)}
                                className="px-5 py-2 bg-white text-slate-600 rounded font-semibold text-xs border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
                            >Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Process Salary Modal */}
            {selectedStaff && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
                    onClick={() => !processing && setSelectedStaff(null)}
                >
                    <div
                        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                            <div>
                                <h2 className="text-[16px] font-bold tracking-tight">Process Salary</h2>
                                <p className="text-white/75 text-[11.5px]">{selectedStaff.name} ({selectedStaff.role})</p>
                            </div>
                            <button type="button" onClick={() => !processing && setSelectedStaff(null)} className="p-1.5 hover:bg-white/15 rounded cursor-pointer"><X size={18} /></button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Billing Month</label>
                                    <select
                                        required
                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none disabled:bg-slate-50"
                                        value={formData.month}
                                        disabled={allMonthsPaidForSelected}
                                        onChange={(e) => setFormData({...formData, month: e.target.value})}
                                    >
                                        {allMonthsPaidForSelected ? (
                                            <option value="">All months paid for {formData.year}</option>
                                        ) : (
                                            PAYROLL_MONTHS.map((m) => {
                                                const isPaid = paidMonthsForSelected.has(m);
                                                return (
                                                    <option key={m} value={m} disabled={isPaid}>
                                                        {m}{isPaid ? ' (Already Paid)' : ''}
                                                    </option>
                                                );
                                            })
                                        )}
                                    </select>
                                    {paidMonthsForSelected.size > 0 && (
                                        <p className="text-[10.5px] text-slate-500">
                                            {paidMonthsForSelected.size} of 12 months already paid in {formData.year} (disabled)
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Billing Year</label>
                                    <select
                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                        value={formData.year}
                                        onChange={(e) => handleYearChange(e.target.value)}
                                    >
                                        {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                                            <option key={yr} value={yr}>{yr}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Bonus / Incentive (₹)</label>
                                    <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.bonus} onChange={(e) => setFormData({...formData, bonus: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Increment / Hike (₹)</label>
                                    <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.increment} onChange={(e) => setFormData({...formData, increment: e.target.value})} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Payment Method</label>
                                    <select className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.paymentMethod} onChange={(e) => setFormData({...formData, paymentMethod: e.target.value})}>
                                        <option>Bank Transfer</option>
                                        <option>Cash</option>
                                        <option>Cheque</option>
                                    </select>
                                </div>
                            </div>
                            <div className="p-3.5 bg-[#EBF3FC] rounded-md border border-[#C7DDF7] flex justify-between items-center">
                                <span className="font-bold text-[12.5px] text-[#0A4A8F] uppercase">Total Payable</span>
                                <span className="text-[20px] font-bold text-[#0A4A8F] tabular-nums">₹{(Number(selectedStaff.salary || 30000) + Number(formData.bonus || 0) + Number(formData.increment || 0)).toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button type="button" disabled={processing} onClick={() => setSelectedStaff(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[12.5px] font-semibold cursor-pointer">Cancel</button>
                                <button type="submit" disabled={processing || allMonthsPaidForSelected || !formData.month} className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] shadow-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                                    {processing ? 'Processing...' : allMonthsPaidForSelected ? 'All Months Paid' : 'Authorize Payment'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const FleetManager = ({ buses, otherStaff, students, refresh }) => {
    const [showAdd, setShowAdd] = useState(false);
    const [editingBus, setEditingBus] = useState(null);
    const [assigningTo, setAssigningTo] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedStudents, setSelectedStudents] = useState([]);
    const [selectedStopForBulk, setSelectedStopForBulk] = useState('');
    const [batchJoiningDate, setBatchJoiningDate] = useState(new Date().toISOString().split('T')[0]);
    const [showNewStopInput, setShowNewStopInput] = useState(false);
    const [newStop, setNewStop] = useState({ stopName: '', fee: 0, lat: '', lng: '' });
    const [individualDrafts, setIndividualDrafts] = useState({});
    const [pinningStopIndex, setPinningStopIndex] = useState(null);

    const defaultBusForm = {
        busNumber: '',
        route: '',
        capacity: 40,
        driver: '',
        status: 'Active',
        stops: [{ stopName: '', fee: 0, lat: null, lng: null, pickupTime: '', dropTime: '' }]
    };

    const [formData, setFormData] = useState(defaultBusForm);

    const busList = Array.isArray(buses) ? buses : [];
    const staffList = Array.isArray(otherStaff) ? otherStaff : [];
    const studentList = Array.isArray(students) ? students : [];

    const drivers = staffList.filter(s => s.role === 'BusDriver');
    const unassignedStudents = studentList.filter(s => !s.bus);

    const q = searchTerm.trim().toLowerCase();
    const filteredUnassigned = unassignedStudents.filter(s =>
        !q ||
        s.name?.toLowerCase().includes(q) ||
        (s.rollNum && s.rollNum.toString().toLowerCase().includes(q))
    );

    const totalAssigned = studentList.filter(s => Boolean(s.bus)).length;

    const handleAddStop = () => {
        setFormData({
            ...formData,
            stops: [...formData.stops, { stopName: '', fee: 0, lat: null, lng: null, pickupTime: '', dropTime: '' }]
        });
    };

    const handleRemoveStop = (index) => {
        const newStops = formData.stops.filter((_, i) => i !== index);
        setFormData({ ...formData, stops: newStops });
    };

    const handleStopChange = (index, field, value) => {
        setFormData((prev) => ({
            ...prev,
            stops: prev.stops.map((s, i) => (i === index ? { ...s, [field]: value } : s))
        }));
    };

    const openRegisterBus = () => {
        setEditingBus(null);
        setFormData(defaultBusForm);
        setShowAdd(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const payload = {
            ...formData,
            driver: formData.driver ? formData.driver : null,
            capacity: formData.capacity === '' || formData.capacity === null ? null : Number(formData.capacity),
            stops: (formData.stops || []).map((s) => ({
                ...s,
                stopName: (s.stopName || '').trim(),
                fee: Number(s.fee) || 0,
                lat: s.lat === '' || s.lat === null || s.lat === undefined || !Number.isFinite(Number(s.lat)) ? null : Number(Number(s.lat).toFixed(6)),
                lng: s.lng === '' || s.lng === null || s.lng === undefined || !Number.isFinite(Number(s.lng)) ? null : Number(Number(s.lng).toFixed(6)),
            })),
        };
        try {
            if (editingBus) {
                await axios.put(`/management/bus/${editingBus._id}`, payload);
                toast.success("Bus details updated");
            } else {
                await axios.post('/management/bus/add', payload);
                toast.success("Bus added to fleet");
            }
            setShowAdd(false);
            setEditingBus(null);
            setFormData(defaultBusForm);
            refresh();
        } catch (error) {
            toast.error(error.response?.data?.message || (editingBus ? "Update failed" : "Failed to add bus"));
        }
    };

    const handleEditBus = (bus) => {
        setEditingBus(bus);
        setFormData({
            busNumber: bus.busNumber || '',
            route: bus.route || '',
            capacity: bus.capacity ?? '',
            driver: bus.driver?._id || bus.driver || '',
            status: bus.status || 'Active',
            stops: bus.stops && bus.stops.length > 0
                ? bus.stops.map(s => ({
                    stopName: s.stopName || '',
                    fee: s.fee || 0,
                    lat: s.lat ?? null,
                    lng: s.lng ?? null,
                    pickupTime: s.pickupTime || '',
                    dropTime: s.dropTime || '',
                }))
                : [{ stopName: '', fee: 0, lat: null, lng: null, pickupTime: '', dropTime: '' }]
        });
        setShowAdd(true);
    };

    const handleAssign = async (studentId, busId, busStop, busJoiningDate) => {
        if (!busStop) return toast.error("Please select a stop");
        try {
            await axios.post('/management/bus/assign-student', {
                studentId,
                busId,
                busStop,
                busJoiningDate: busJoiningDate || new Date()
            });
            toast.success("Student assigned!");
            refresh();
        } catch (error) {
            toast.error(error.response?.data?.message || "Assignment failed");
        }
    };

    const handleBulkAssign = async () => {
        if (selectedStudents.length === 0) return toast.error("No students selected");
        if (!selectedStopForBulk) return toast.error("Please select a stop for bulk assignment");

        try {
            await Promise.all(selectedStudents.map(id =>
                axios.post('/management/bus/assign-student', {
                    studentId: id,
                    busId: assigningTo._id,
                    busStop: selectedStopForBulk,
                    busJoiningDate: batchJoiningDate
                })
            ));
            toast.success(`${selectedStudents.length} students assigned to ${selectedStopForBulk}`);
            setSelectedStudents([]);
            refresh();
        } catch {
            toast.error("Bulk assignment failed");
        }
    };

    const handleAddNewStopToBus = async () => {
        if (!String(newStop.stopName || '').trim()) return toast.error("Stop name is required");
        try {
            const toCoord = (v, min, max) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) || Number(v) < min || Number(v) > max ? null : Number(Number(v).toFixed(6)));
            const sanitizedNewStop = { stopName: String(newStop.stopName).trim(), fee: Number(newStop.fee) || 0, lat: toCoord(newStop.lat, -90, 90), lng: toCoord(newStop.lng, -180, 180) };
            const updatedStops = [...(assigningTo.stops || []), sanitizedNewStop];
            await axios.put(`/management/bus/${assigningTo._id}`, { stops: updatedStops });
            toast.success("New stop created");
            setAssigningTo({ ...assigningTo, stops: updatedStops });
            setShowNewStopInput(false);
            setNewStop({ stopName: '', fee: 0, lat: '', lng: '' });
            refresh();
        } catch {
            toast.error("Failed to add stop");
        }
    };

    const toggleStudentSelection = (id) => {
        setSelectedStudents(prev =>
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    const handleUnassign = async (studentId) => {
        try {
            await axios.post('/management/bus/assign-student', { studentId, busId: null });
            toast.success("Student removed from bus");
            refresh();
        } catch {
            toast.error("Unassignment failed");
        }
    };

    return (
        <div className="space-y-4">
            {/* CampusGrid Action Bar */}
            <div className="bg-white px-4 md:px-5 py-3 rounded-md border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
                        <Bus size={18} />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-[16px] font-bold text-slate-800 tracking-tight truncate">Fleet Manager</h2>
                        <p className="text-[11.5px] text-slate-500 truncate tabular-nums">
                            {busList.length} {busList.length === 1 ? 'vehicle' : 'vehicles'} • {totalAssigned} assigned students • {unassignedStudents.length} unassigned
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={openRegisterBus}
                    className="px-3.5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] transition flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
                >
                    <Plus size={15} /> Register Vehicle
                </button>
            </div>

            {busList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                    {busList.map(bus => {
                        const assignedCount = studentList.filter(s => s.bus?._id === bus._id || s.bus === bus._id).length;
                        const cap = Math.max(1, Number(bus.capacity) || 40);
                        const occPct = Math.min(100, Math.round((assignedCount / cap) * 100));
                        return (
                            <section
                                key={bus._id}
                                className="bg-white rounded-md border border-slate-200/90 shadow-xs overflow-hidden flex flex-col"
                            >
                                {/* Card Header */}
                                <div className="bg-gradient-to-b from-slate-50 to-slate-100/80 px-4 py-2.5 border-b border-slate-200/80 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-bold text-[14px] text-[#0A4A8F] truncate">#{bus.busNumber}</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                            bus.status === 'Active'
                                                ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                                : 'bg-[#F2A900]/20 text-[#9a6b00]'
                                        }`}>
                                            {bus.status || 'Active'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        {bus.liveTrip?.isLive && (
                                            <span className="px-2 py-0.5 rounded-full bg-[#26BFA3] text-white text-[10px] font-bold inline-flex items-center gap-1 animate-pulse">
                                                LIVE {bus.liveTrip.tripType}
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => handleEditBus(bus)}
                                            title="Edit bus details"
                                            className="p-1.5 text-slate-500 hover:text-[#0A4A8F] hover:bg-[#EBF3FC] rounded transition cursor-pointer"
                                        >
                                            <Edit size={14} />
                                        </button>
                                    </div>
                                </div>

                                {/* Card Body */}
                                <div className="p-4 space-y-3 flex-1 flex flex-col">
                                    <div>
                                        <h4 className="font-bold text-slate-800 text-[14.5px] leading-snug">{bus.route}</h4>
                                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                                            <MapPin size={12} className="text-[#1A6EC4] shrink-0" />
                                            <span className="truncate">{bus.route?.split('-').length > 1 ? bus.route : 'Active Route Hub'}</span>
                                        </div>
                                    </div>

                                    {/* Occupancy */}
                                    <div className="space-y-1">
                                        <div className="flex justify-between text-[11px] font-semibold">
                                            <span className="text-slate-500">Occupancy</span>
                                            <span className="text-slate-700 tabular-nums">{assignedCount} / {bus.capacity} ({occPct}%)</span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-[#26BFA3] to-[#1A6EC4]"
                                                style={{ width: `${occPct}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Stops */}
                                    {bus.stops && bus.stops.length > 0 && (
                                        <div className="p-2.5 bg-slate-50/80 rounded-md space-y-1 border border-slate-200/70 max-h-[150px] overflow-y-auto">
                                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide flex justify-between pb-1 border-b border-slate-200/70">
                                                <span>Stops ({bus.stops.length})</span>
                                                <span>Fee</span>
                                            </div>
                                            {bus.stops.map((stop, idx) => (
                                                <div key={idx} className="flex justify-between items-center text-[11.5px] text-slate-700 gap-2">
                                                    <span className="truncate pr-1 inline-flex items-center gap-1">
                                                        {stop.stopName}
                                                        {stop.lat != null && stop.lng != null && (
                                                            <MapPin size={10} className="text-[#26BFA3] shrink-0" title="GPS coordinates pinned" />
                                                        )}
                                                    </span>
                                                    <span className="font-semibold text-[#0A4A8F] tabular-nums shrink-0">₹{stop.fee}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 mt-auto">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <div className="w-7 h-7 rounded bg-[#EBF3FC] text-[#0A4A8F] flex items-center justify-center font-bold text-[11px] shrink-0">
                                                {bus.driver?.name?.charAt(0) || '?'}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-[12px] font-semibold text-slate-800 flex items-center gap-1 truncate">
                                                    <span className="truncate">{bus.driver?.name || 'No Driver'}</span>
                                                    {bus.driver && <CheckCircle size={12} className="text-[#26BFA3] shrink-0" />}
                                                </div>
                                                <div className="text-[10px] text-slate-400">Operator</div>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setAssigningTo(bus)}
                                        className="w-full py-2 bg-[#EBF3FC] hover:bg-[#0A4A8F] text-[#0A4A8F] hover:text-white border border-[#C7DDF7] rounded-md font-semibold text-[12px] transition flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Users size={14} /> Manage Assignment
                                    </button>
                                </div>
                            </section>
                        );
                    })}
                </div>
            ) : (
                <DashboardPanel title="Fleet Vehicles">
                    <div className="py-14 text-center space-y-2">
                        <Bus size={34} className="mx-auto text-slate-300" />
                        <p className="text-[13.5px] font-semibold text-slate-600">No buses registered yet</p>
                        <p className="text-[12px] text-slate-400">Click "Register Vehicle" above to add routes and stops.</p>
                    </div>
                </DashboardPanel>
            )}

            {/* Assignment Modal */}
            {assigningTo && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
                    onClick={() => setAssigningTo(null)}
                >
                    <div
                        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                            <div>
                                <h2 className="text-[16px] font-bold tracking-tight">Fleet Assignment</h2>
                                <p className="text-white/75 text-[11.5px]">Bus #{assigningTo.busNumber} • {assigningTo.route}</p>
                            </div>
                            <button type="button" onClick={() => setAssigningTo(null)} className="p-1.5 hover:bg-white/15 rounded cursor-pointer"><X size={18} /></button>
                        </div>

                        {/* Assignment Header Tools */}
                        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2.5 items-center justify-between">
                            <div className="relative flex-1 min-w-[200px] max-w-sm">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <input
                                    type="text"
                                    placeholder="Search student by name or roll..."
                                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-[12.5px] focus:border-[#1A6EC4] outline-none"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>

                            <div className="flex flex-wrap gap-2 items-center">
                                {selectedStudents.length > 0 && (
                                    <div className="flex flex-wrap gap-2 items-center">
                                        <input
                                            type="date"
                                            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-[11.5px] outline-none"
                                            value={batchJoiningDate}
                                            onChange={(e) => setBatchJoiningDate(e.target.value)}
                                        />
                                        <select
                                            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-[11.5px] outline-none"
                                            value={selectedStopForBulk}
                                            onChange={(e) => setSelectedStopForBulk(e.target.value)}
                                        >
                                            <option value="">Choose Stop</option>
                                            {assigningTo.stops?.map((s, i) => (
                                                <option key={i} value={s.stopName}>{s.stopName}</option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            onClick={handleBulkAssign}
                                            className="px-3 py-1.5 bg-[#26BFA3] text-white rounded-md text-[11.5px] font-semibold hover:opacity-90 transition cursor-pointer"
                                        >
                                            Assign {selectedStudents.length} Selected
                                        </button>
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={() => setShowNewStopInput(!showNewStopInput)}
                                    className="px-3 py-1.5 bg-[#EBF3FC] text-[#0A4A8F] border border-[#C7DDF7] rounded-md hover:bg-[#0A4A8F] hover:text-white transition flex items-center gap-1.5 text-[11.5px] font-semibold cursor-pointer"
                                >
                                    <Plus size={14} /> {showNewStopInput ? 'Cancel Stop' : 'Create New Stop'}
                                </button>
                            </div>
                        </div>

                        {showNewStopInput && (
                            <div className="px-5 py-3 bg-[#EBF3FC]/70 border-b border-[#C7DDF7] flex flex-wrap gap-2 items-center">
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="Latitude (or Lat, Lng)"
                                    className="w-32 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-[12px] font-mono outline-none focus:border-[#1A6EC4] order-3"
                                    value={newStop.lat ?? ''}
                                    onChange={(e) => {
                                        const raw = e.target.value;
                                        const pair = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
                                        if (pair) setNewStop((prev) => ({ ...prev, lat: pair[1], lng: pair[2] }));
                                        else setNewStop((prev) => ({ ...prev, lat: raw }));
                                    }}
                                />
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="Longitude"
                                    className="w-28 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-[12px] font-mono outline-none focus:border-[#1A6EC4] order-4"
                                    value={newStop.lng ?? ''}
                                    onChange={(e) => setNewStop((prev) => ({ ...prev, lng: e.target.value }))}
                                />
                                <button
                                    type="button"
                                    onClick={() => setPinningStopIndex('new')}
                                    className={`px-3 py-1.5 rounded-md border text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer order-5 ${newStop.lat !== '' && newStop.lat != null && newStop.lng !== '' && newStop.lng != null ? 'bg-[#26BFA3]/15 border-[#26BFA3] text-[#147a67]' : 'bg-white border-slate-200 text-[#0A4A8F] hover:bg-[#EBF3FC]'}`}
                                >
                                    <MapPin size={12} /> {newStop.lat !== '' && newStop.lng !== '' ? 'Pinned' : 'Pin Map'}
                                </button>
                                <input
                                    type="text"
                                    placeholder="New Stop Name"
                                    className="flex-1 min-w-[180px] px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[12.5px] outline-none focus:border-[#1A6EC4]"
                                    value={newStop.stopName}
                                    onChange={(e) => setNewStop({ ...newStop, stopName: e.target.value })}
                                />
                                <input
                                    type="number"
                                    placeholder="Fee (₹)"
                                    className="w-28 px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[12.5px] outline-none focus:border-[#1A6EC4]"
                                    value={newStop.fee}
                                    onChange={(e) => setNewStop({ ...newStop, fee: Number(e.target.value) })}
                                />
                                <button
                                    type="button"
                                    onClick={handleAddNewStopToBus}
                                    className="px-4 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-[12px] font-semibold cursor-pointer order-6"
                                >
                                    Confirm Stop
                                </button>
                            </div>
                        )}

                        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                            {/* Currently Assigned */}
                            <div className="w-full md:w-1/2 p-5 border-b md:border-b-0 md:border-r border-slate-200 overflow-y-auto">
                                <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600 mb-3 flex items-center gap-1.5">
                                    <CheckCircle size={15} className="text-[#26BFA3]" /> Assigned Students
                                    ({studentList.filter(s => s.bus?._id === assigningTo._id || s.bus === assigningTo._id).length})
                                </h3>
                                <div className="space-y-2">
                                    {studentList.filter(s => s.bus?._id === assigningTo._id || s.bus === assigningTo._id).map(student => (
                                        <div key={student._id} className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border border-slate-200/80 rounded-md">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-8 h-8 rounded bg-[#26BFA3]/15 text-[#147a67] flex items-center justify-center font-bold text-[12px] shrink-0">
                                                    {student.name?.charAt(0)}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[12.5px] font-semibold text-slate-800 truncate">{student.name}</div>
                                                    <div className="text-[11px] text-slate-500 truncate">Stop: {student.busStop || 'Not set'}</div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleUnassign(student._id)}
                                                title="Remove from bus"
                                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded transition cursor-pointer shrink-0"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    ))}
                                    {studentList.filter(s => s.bus?._id === assigningTo._id || s.bus === assigningTo._id).length === 0 && (
                                        <div className="text-center py-10 text-slate-400 text-[12.5px]">No students assigned yet.</div>
                                    )}
                                </div>
                            </div>

                            {/* Unassigned Pool */}
                            <div className="w-full md:w-1/2 p-5 bg-slate-50/50 overflow-y-auto">
                                <div className="flex justify-between items-center mb-3">
                                    <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
                                        <Users size={15} className="text-[#1A6EC4]" /> Available ({filteredUnassigned.length})
                                    </h3>
                                    {filteredUnassigned.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setSelectedStudents(selectedStudents.length === filteredUnassigned.length ? [] : filteredUnassigned.map(s => s._id))}
                                            className="text-[11px] font-semibold text-[#1A6EC4] hover:underline cursor-pointer"
                                        >
                                            {selectedStudents.length === filteredUnassigned.length ? 'Deselect All' : 'Select All'}
                                        </button>
                                    )}
                                </div>
                                <div className="space-y-2.5">
                                    {filteredUnassigned.map(student => {
                                        const draft = individualDrafts[student._id] || {
                                            stop: '',
                                            joiningDate: new Date().toISOString().split('T')[0]
                                        };
                                        const isChecked = selectedStudents.includes(student._id);
                                        return (
                                            <div key={student._id} className={`p-3 bg-white rounded-md border transition space-y-2.5 ${isChecked ? 'border-[#1A6EC4] bg-[#EBF3FC]/40' : 'border-slate-200/80'}`}>
                                                <div className="flex items-center gap-2.5">
                                                    <input
                                                        type="checkbox"
                                                        className="w-4 h-4 rounded border-slate-300 text-[#0A4A8F] cursor-pointer"
                                                        checked={isChecked}
                                                        onChange={() => toggleStudentSelection(student._id)}
                                                    />
                                                    <div className="w-7 h-7 rounded bg-[#EBF3FC] text-[#0A4A8F] flex items-center justify-center font-bold text-[11px] shrink-0">
                                                        {student.name?.charAt(0)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="text-[12.5px] font-semibold text-slate-800 truncate">{student.name}</div>
                                                        <div className="text-[10.5px] text-slate-500">{student.sClass?.name || 'No Class'} • Roll: {student.rollNum || 'N/A'}</div>
                                                    </div>
                                                </div>
                                                {!isChecked && (
                                                    <div className="flex flex-col gap-2">
                                                        <div className="grid grid-cols-2 gap-2">
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="Latitude (or Lat, Lng)"
                                                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-mono outline-none focus:border-[#1A6EC4]"
                                                    value={stop.lat ?? ''}
                                                    onChange={(e) => {
                                                        const raw = e.target.value;
                                                        const pair = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
                                                        if (pair) {
                                                            setFormData((prev) => ({
                                                                ...prev,
                                                                stops: prev.stops.map((s, i) => (i === index ? { ...s, lat: pair[1], lng: pair[2] } : s)),
                                                            }));
                                                        } else {
                                                            handleStopChange(index, 'lat', raw);
                                                        }
                                                    }}
                                                />
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="Longitude (e.g. 77.2090)"
                                                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-mono outline-none focus:border-[#1A6EC4]"
                                                    value={stop.lng ?? ''}
                                                    onChange={(e) => handleStopChange(index, 'lng', e.target.value)}
                                                />
                                                            <input
                                                                type="date"
                                                                className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11.5px] outline-none"
                                                                value={draft.joiningDate}
                                                                onChange={(e) => setIndividualDrafts(prev => ({
                                                                    ...prev,
                                                                    [student._id]: { ...draft, joiningDate: e.target.value }
                                                                }))}
                                                            />
                                                            <select
                                                                className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11.5px] outline-none"
                                                                value={draft.stop}
                                                                onChange={(e) => setIndividualDrafts(prev => ({
                                                                    ...prev,
                                                                    [student._id]: { ...draft, stop: e.target.value }
                                                                }))}
                                                            >
                                                                <option value="">Select Stop</option>
                                                                {assigningTo.stops?.map((s, i) => (
                                                                    <option key={i} value={s.stopName}>{s.stopName} (₹{s.fee})</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleAssign(student._id, assigningTo._id, draft.stop, draft.joiningDate)}
                                                            className="w-full py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-[11.5px] font-semibold transition cursor-pointer"
                                                        >
                                                            Assign Individual
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    {filteredUnassigned.length === 0 && (
                                        <div className="text-center py-10 text-slate-400 text-[12.5px]">No students matching search criteria.</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Register / Update Vehicle Modal */}
            {showAdd && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex justify-center modal-overlay-safe"
                    onClick={() => { setShowAdd(false); setEditingBus(null); }}
                >
                    <div
                        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                            <div>
                                <h2 className="text-[16px] font-bold tracking-tight">{editingBus ? 'Update Vehicle' : 'Register Bus'}</h2>
                                <p className="text-white/75 text-[11.5px]">Configure bus details, driver, and route stops</p>
                            </div>
                            <button type="button" onClick={() => { setShowAdd(false); setEditingBus(null); }} className="p-1.5 hover:bg-white/15 rounded cursor-pointer"><X size={18} /></button>
                        </div>
                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Bus Number *</label>
                                    <input type="text" required placeholder="MH-12-AB-1234" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.busNumber} onChange={(e) => setFormData({ ...formData, busNumber: e.target.value })} />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Capacity</label>
                                    <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.capacity} onChange={(e) => setFormData({ ...formData, capacity: e.target.value })} />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Route Details *</label>
                                <input type="text" required placeholder="Downtown - School Suburb" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.route} onChange={(e) => setFormData({ ...formData, route: e.target.value })} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Assign Driver</label>
                                <select className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={formData.driver} onChange={(e) => setFormData({ ...formData, driver: e.target.value })}>
                                    <option value="">Select Driver</option>
                                    {drivers.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                                </select>
                            </div>

                            <div className="space-y-2.5">
                                <div className="flex justify-between items-center">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Route Stops &amp; Fees</label>
                                    <button type="button" onClick={handleAddStop} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[11px] font-semibold transition cursor-pointer">
                                        <Plus size={13} /> Add Stop
                                    </button>
                                </div>
                                <div className="space-y-2.5">
                                    {formData.stops.map((stop, index) => {
                                        const isPinned = stop.lat !== null && stop.lat !== undefined && stop.lng !== null && stop.lng !== undefined;
                                        return (
                                        <div key={index} className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-md space-y-2">
                                            <div className="flex flex-wrap gap-2 items-center">
                                                <input
                                                    type="text"
                                                    placeholder="Stop Name *"
                                                    required
                                                    className="flex-1 min-w-[140px] px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] focus:border-[#1A6EC4] outline-none"
                                                    value={stop.stopName}
                                                    onChange={(e) => handleStopChange(index, 'stopName', e.target.value)}
                                                />
                                                <input
                                                    type="number"
                                                    placeholder="Fee ₹"
                                                    required
                                                    className="w-20 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] focus:border-[#1A6EC4] outline-none"
                                                    value={stop.fee}
                                                    onChange={(e) => handleStopChange(index, 'fee', Number(e.target.value))}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setPinningStopIndex(index)}
                                                    className={`px-2.5 py-1.5 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${isPinned ? 'bg-[#26BFA3]/15 border-[#26BFA3] text-[#147a67]' : 'bg-white border-slate-200 text-[#0A4A8F] hover:bg-[#EBF3FC]'}`}
                                                >
                                                    <MapPin size={12} /> {isPinned ? 'GPS Pinned' : 'Pin GPS'}
                                                </button>
                                                {formData.stops.length > 1 && (
                                                    <button type="button" onClick={() => handleRemoveStop(index)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded transition cursor-pointer">
                                                        <Trash2 size={14} />
                                                    </button>
                                                )}
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="Latitude (or Lat, Lng)"
                                                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-mono outline-none focus:border-[#1A6EC4]"
                                                    value={stop.lat ?? ''}
                                                    onChange={(e) => {
                                                        const raw = e.target.value;
                                                        const pair = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
                                                        if (pair) {
                                                            setFormData((prev) => ({
                                                                ...prev,
                                                                stops: prev.stops.map((s, i) => (i === index ? { ...s, lat: pair[1], lng: pair[2] } : s)),
                                                            }));
                                                        } else {
                                                            handleStopChange(index, 'lat', raw);
                                                        }
                                                    }}
                                                />
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="Longitude (e.g. 77.2090)"
                                                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-mono outline-none focus:border-[#1A6EC4]"
                                                    value={stop.lng ?? ''}
                                                    onChange={(e) => handleStopChange(index, 'lng', e.target.value)}
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Pickup Time (e.g. 07:35 AM)"
                                                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] outline-none"
                                                    value={stop.pickupTime || ''}
                                                    onChange={(e) => handleStopChange(index, 'pickupTime', e.target.value)}
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Drop Time (e.g. 02:15 PM)"
                                                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-[11.5px] outline-none"
                                                    value={stop.dropTime || ''}
                                                    onChange={(e) => handleStopChange(index, 'dropTime', e.target.value)}
                                                />
                                            </div>
                                        </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                                <button type="button" onClick={() => { setShowAdd(false); setEditingBus(null); }} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[12.5px] font-semibold cursor-pointer">Cancel</button>
                                <button type="submit" className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] shadow-xs transition cursor-pointer">
                                    {editingBus ? 'Save Changes' : 'Deploy Vehicle'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {pinningStopIndex === 'new' && (
                <MapPickerModal
                    initialCoords={
                        String(newStop.lat ?? '').trim() !== '' && String(newStop.lng ?? '').trim() !== ''
                            ? { lat: Number(newStop.lat), lng: Number(newStop.lng) }
                            : null
                    }
                    stopLabel={newStop.stopName || 'New Bus Stop'}
                    onSelect={({ coords }) => {
                        setNewStop((prev) => ({ ...prev, lat: coords.lat, lng: coords.lng }));
                        setPinningStopIndex(null);
                        toast.success('Stop GPS coordinates pinned!');
                    }}
                    onClose={() => setPinningStopIndex(null)}
                />
            )}

            {pinningStopIndex !== null && pinningStopIndex !== 'new' && (
                <MapPickerModal
                    initialCoords={
                        formData.stops[pinningStopIndex]?.lat != null && formData.stops[pinningStopIndex]?.lng != null
                            ? {
                                lat: formData.stops[pinningStopIndex].lat,
                                lng: formData.stops[pinningStopIndex].lng,
                            }
                            : null
                    }
                    stopLabel={formData.stops[pinningStopIndex]?.stopName || `Stop #${pinningStopIndex + 1}`}
                    onSelect={({ coords }) => {
                        setFormData((prev) => ({
                            ...prev,
                            stops: prev.stops.map((s, idx) =>
                                idx === pinningStopIndex ? { ...s, lat: coords.lat, lng: coords.lng } : s
                            ),
                        }));
                        setPinningStopIndex(null);
                        toast.success('Stop GPS coordinates pinned!');
                    }}
                    onClose={() => setPinningStopIndex(null)}
                />
            )}
        </div>
    );
};

const CMSMedia = ({ refresh }) => {
    const [activeSub, setActiveSub] = useState('gallery');
    const [publishing, setPublishing] = useState(false);
    const [formData, setFormData] = useState({
        title: '', subtitle: '', category: 'Event', image: '', type: 'Achievement', description: '', images: []
    });

    const handleAdd = async (endpoint) => {
        let dataToSend = { ...formData };

        if (endpoint === 'gallery') {
            if (!formData.title.trim()) {
                toast.error("Gallery title is required");
                return;
            }
            const validImages = (formData.images || []).filter(Boolean);
            if (validImages.length === 0) {
                toast.error("Please upload at least one image");
                return;
            }
            dataToSend.images = validImages;
        } else if (endpoint === 'achievement') {
            if (!formData.title.trim()) {
                toast.error("Achievement header is required");
                return;
            }
            if (!formData.description.trim()) {
                toast.error("Detailed description is required");
                return;
            }
            if (!formData.image) {
                toast.error("Please upload an accolade photo");
                return;
            }
        } else if (endpoint === 'carousel') {
            if (!formData.image) {
                toast.error("Please upload a carousel slide image");
                return;
            }
        }

        try {
            setPublishing(true);
            await axios.post(`/management/${endpoint}/add`, dataToSend);
            toast.success("Content published to academic hub!");
            setFormData({ title: '', subtitle: '', category: 'Event', image: '', type: 'Achievement', description: '', images: [] });
            refresh();
        } catch (error) {
            const errorMsg = error.response?.data?.message || "Deployment failed";
            toast.error(errorMsg);
        } finally {
            setPublishing(false);
        }
    };

    const panelTitle =
        activeSub === 'gallery'
            ? 'Publish Gallery Album'
            : activeSub === 'achievement'
            ? 'Record Institutional Achievement'
            : 'Add Homepage Carousel Slide';

    return (
        <div className="space-y-4">
            {/* CampusGrid Action Bar */}
            <div className="bg-white px-4 md:px-5 py-3 rounded-md border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
                        <Image size={18} />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-[16px] font-bold text-slate-800 tracking-tight truncate">CMS &amp; Media</h2>
                        <p className="text-[11.5px] text-slate-500 truncate">
                            Publish gallery albums, achievements, and homepage carousel slides
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md border border-slate-200/80 shrink-0 self-start sm:self-auto">
                    {[
                        { id: 'gallery', label: 'Gallery' },
                        { id: 'achievement', label: 'Achievement' },
                        { id: 'carousel', label: 'Carousel' },
                    ].map(t => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveSub(t.id)}
                            className={`px-3 py-1.5 rounded text-[12px] font-semibold transition cursor-pointer ${
                                activeSub === t.id
                                    ? 'bg-[#0A4A8F] text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            <DashboardPanel title={panelTitle}>
                {activeSub === 'gallery' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Gallery Title *</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Annual Sports Day 2026"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Classification</label>
                                <select
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                    value={formData.category}
                                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                >
                                    <option>Event</option>
                                    <option>Celebration</option>
                                    <option>Activity</option>
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[11.5px] font-semibold text-slate-700">Event Photography (Multiple Support) *</label>
                            <ImageUpload
                                multiple={true}
                                label="Upload Gallery Assets"
                                onUploadSuccess={(urls) => setFormData(prev => ({ ...prev, images: [...prev.images, ...urls] }))}
                            />
                            {formData.images.length > 0 && (
                                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5 pt-2">
                                    {formData.images.map((url, i) => (
                                        <div key={i} className="relative aspect-square rounded-md overflow-hidden border border-slate-200 bg-slate-100">
                                            <img src={url} alt={`Upload ${i + 1}`} className="w-full h-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => setFormData(prev => ({ ...prev, images: prev.images.filter((_, idx) => idx !== i) }))}
                                                aria-label="Remove image"
                                                className="absolute top-1 right-1 p-1 bg-rose-600 hover:bg-rose-700 text-white rounded cursor-pointer shadow-xs"
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex justify-end">
                            <button
                                type="button"
                                disabled={publishing}
                                onClick={() => handleAdd('gallery')}
                                className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] shadow-xs transition cursor-pointer disabled:opacity-60"
                            >
                                {publishing ? 'Publishing...' : 'Publish to Public Gallery'}
                            </button>
                        </div>
                    </div>
                )}

                {activeSub === 'achievement' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Achievement Header *</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Gold Medal in Olympiad"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Archive Location</label>
                                <select
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                    value={formData.type}
                                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                >
                                    <option value="Achievement">General Achievement</option>
                                    <option value="WallOfFame">Wall of Fame</option>
                                </select>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11.5px] font-semibold text-slate-700">Detailed Description *</label>
                            <textarea
                                placeholder="Summarize the achievement..."
                                rows={3}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none resize-y"
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[11.5px] font-semibold text-slate-700">Accolade Photo *</label>
                            <ImageUpload
                                preview={formData.image}
                                label="Upload Award Media"
                                onUploadSuccess={(url) => setFormData(prev => ({ ...prev, image: url }))}
                            />
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex justify-end">
                            <button
                                type="button"
                                disabled={publishing}
                                onClick={() => handleAdd('achievement')}
                                className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] shadow-xs transition cursor-pointer disabled:opacity-60"
                            >
                                {publishing ? 'Publishing...' : 'Record to Institution Archive'}
                            </button>
                        </div>
                    </div>
                )}

                {activeSub === 'carousel' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Slide Title</label>
                                <input
                                    type="text"
                                    placeholder="Featured Event Title"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Subtitle / Context</label>
                                <input
                                    type="text"
                                    placeholder="Short descriptive caption"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none"
                                    value={formData.subtitle}
                                    onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[11.5px] font-semibold text-slate-700">Slide Visual (High Res Recommended) *</label>
                            <ImageUpload
                                preview={formData.image}
                                label="Upload Carousel Slide"
                                onUploadSuccess={(url) => setFormData(prev => ({ ...prev, image: url }))}
                            />
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex justify-end">
                            <button
                                type="button"
                                disabled={publishing}
                                onClick={() => handleAdd('carousel')}
                                className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] shadow-xs transition cursor-pointer disabled:opacity-60"
                            >
                                {publishing ? 'Deploying...' : 'Deploy to Homepage'}
                            </button>
                        </div>
                    </div>
                )}
            </DashboardPanel>
        </div>
    );
};

const ConfigPanel = ({ config, refresh }) => {
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        establishedYear: 2000,
        sessionStart: '',
        sessionEnd: '',
        email: '',
        phone: '',
        address: '',
        logo: ''
    });

    useEffect(() => {
        if (config) {
            setFormData({
                name: config.name || '',
                establishedYear: config.establishedYear || 2000,
                sessionStart: config.sessionStart ? config.sessionStart.split('T')[0] : '',
                sessionEnd: config.sessionEnd ? config.sessionEnd.split('T')[0] : '',
                email: config.email || '',
                phone: config.phone || '',
                address: config.address || '',
                logo: config.logo || ''
            });
        }
    }, [config]);

    const handleUpdate = async (e) => {
        e.preventDefault();
        if (formData.sessionStart && formData.sessionEnd && formData.sessionEnd < formData.sessionStart) {
            toast.error("Session end date cannot be earlier than start date");
            return;
        }
        try {
            setSaving(true);
            const res = await axios.put('/management/school/config', formData);
            const updatedSchool = res.data?.school || formData;
            setCachedSchoolConfig(updatedSchool);
            toast.success("Academic configuration updated");
            refresh();
        } catch {
            toast.error("Update failed");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* CampusGrid Action Bar */}
            <div className="bg-white px-4 md:px-5 py-3 rounded-md border border-slate-200/90 shadow-xs flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
                    <Settings size={18} />
                </div>
                <div className="min-w-0">
                    <h2 className="text-[16px] font-bold text-slate-800 tracking-tight truncate">Configurations</h2>
                    <p className="text-[11.5px] text-slate-500 truncate">
                        Manage institutional identity, branding, contact details, and academic session
                    </p>
                </div>
            </div>

            <DashboardPanel title="Institutional Profile & Session Settings">
                <form onSubmit={handleUpdate} className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div className="space-y-1">
                            <label className="text-[11.5px] font-semibold text-slate-700">Institutional Name *</label>
                            <input
                                type="text"
                                required
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11.5px] font-semibold text-slate-700">Established Year</label>
                            <input
                                type="number"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                value={formData.establishedYear}
                                onChange={(e) => setFormData({ ...formData, establishedYear: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[11.5px] font-semibold text-slate-700">Institution Logo</label>
                        <ImageUpload
                            label="Upload School Branding"
                            preview={formData.logo}
                            compact
                            onUploadSuccess={(url) => setFormData(prev => ({ ...prev, logo: url }))}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div className="space-y-1">
                            <label className="text-[11.5px] font-semibold text-slate-700">Official Email</label>
                            <input
                                type="email"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11.5px] font-semibold text-slate-700">Contact Phone</label>
                            <input
                                type="text"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-[11.5px] font-semibold text-slate-700">Mailing Address</label>
                        <textarea
                            rows={3}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none resize-y"
                            value={formData.address}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                        />
                    </div>

                    <div className="p-4 bg-[#F2F5F8] rounded-md border border-slate-200/90 space-y-3">
                        <h4 className="font-bold text-[#0A4A8F] uppercase text-[11px] tracking-wide flex items-center gap-1.5">
                            <Calendar size={14} /> Academic Session Period
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div className="space-y-1">
                                <label className="text-[11px] font-semibold text-slate-600">Session Start Date</label>
                                <input
                                    type="date"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                    value={formData.sessionStart}
                                    onChange={(e) => setFormData({ ...formData, sessionStart: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11px] font-semibold text-slate-600">Session End Date</label>
                                <input
                                    type="date"
                                    min={formData.sessionStart || undefined}
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                    value={formData.sessionEnd}
                                    onChange={(e) => setFormData({ ...formData, sessionEnd: e.target.value })}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex justify-end">
                        <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[13px] shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                            <Save size={15} /> {saving ? 'Synchronizing...' : 'Synchronize Configuration'}
                        </button>
                    </div>
                </form>
            </DashboardPanel>
        </div>
    );
};

const InboxManager = ({ messages, refresh }) => {
    let user = {};
    try {
        user = JSON.parse(safeStorage.getItem('user')) || {};
    } catch {
        user = {};
    }
    const [filter, setFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    const msgList = Array.isArray(messages) ? messages : [];

    const handleStatusUpdate = async (id, status) => {
        try {
            await axios.put(`/management/messages/${id}/read`, { status });
            toast.success(`Message marked as ${status}`);
            refresh();
        } catch {
            toast.error("Failed to update status");
        }
    };

    const filteredMessages = msgList.filter(msg => {
        const matchesCategory = filter === 'All' ||
            (filter === 'Bus' && (msg.type === 'BusRequest' || msg.subject?.includes('BUS'))) ||
            (filter === 'Contact' && (msg.type === 'Contact' || msg.source === 'ContactForm'));

        const matchesStatus = statusFilter === 'All' || msg.status === statusFilter;
        return matchesCategory && matchesStatus;
    });

    const unreadCount = msgList.filter(m => m.status === 'Unread' || m.status === 'Pending').length;

    return (
        <div className="space-y-4">
            {/* CampusGrid Action Bar */}
            <div className="bg-white px-4 md:px-5 py-3 rounded-md border border-slate-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
                        <Mail size={18} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h2 className="text-[16px] font-bold text-slate-800 tracking-tight truncate">Communications Inbox</h2>
                            {unreadCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-[#F2A900]/20 text-[#9a6b00] text-[10.5px] font-bold tabular-nums shrink-0">
                                    {unreadCount} unread
                                </span>
                            )}
                        </div>
                        <p className="text-[11.5px] text-slate-500 truncate">
                            {user.role === 'ManagementCell' ? 'Website inquiries & transport requests' : 'All system communications'}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex bg-slate-100 p-1 rounded-md border border-slate-200/80">
                        {['All', 'Bus', 'Contact'].map(cat => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setFilter(cat)}
                                className={`px-3 py-1 rounded text-[11.5px] font-semibold transition cursor-pointer ${
                                    filter === cat
                                        ? 'bg-[#0A4A8F] text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                    <select
                        aria-label="Filter by status"
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[12px] font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                    >
                        <option value="All">All Status</option>
                        <option value="Unread">Unread</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Solved">Solved</option>
                        <option value="Read">Read</option>
                    </select>
                </div>
            </div>

            <DashboardPanel
                title="Messages"
                rightSlot={
                    <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums">
                        {filteredMessages.length}
                    </span>
                }
            >
                {filteredMessages.length > 0 ? (
                    <div className="space-y-3">
                        {filteredMessages.map(msg => {
                            const isUnread = msg.status === 'Unread' || msg.status === 'Pending';
                            return (
                                <div
                                    key={msg._id}
                                    className={`p-4 rounded-md border transition space-y-3 ${
                                        isUnread
                                            ? 'bg-[#F0F7FF]/60 border-[#C7DDF7] border-l-[3px] border-l-[#0A4A8F]'
                                            : 'bg-slate-50/60 border-slate-200/80 hover:bg-white'
                                    }`}
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={`w-9 h-9 rounded-md flex items-center justify-center font-bold text-[13px] shrink-0 ${
                                                isUnread ? 'bg-[#0A4A8F] text-white' : 'bg-slate-200 text-slate-600'
                                            }`}>
                                                {msg.name?.charAt(0) || '?'}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-semibold text-[13.5px] text-slate-800 truncate">{msg.name || 'Unknown'}</div>
                                                <div className="text-[11px] text-slate-500 truncate">{msg.email || '—'}</div>
                                            </div>
                                        </div>
                                        <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                msg.status === 'Approved'
                                                    ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                                    : msg.status === 'Solved' || msg.status === 'Resolved'
                                                    ? 'bg-[#EBF3FC] text-[#0A4A8F]'
                                                    : msg.status === 'Read'
                                                    ? 'bg-slate-200/80 text-slate-600'
                                                    : 'bg-[#F2A900]/20 text-[#9a6b00]'
                                            }`}>
                                                {msg.status || 'Unread'}
                                            </span>
                                            <span className="text-[10.5px] text-slate-400 tabular-nums">
                                                {msg.date ? new Date(msg.date).toLocaleString('en-IN') : ''}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="sm:pl-12 space-y-2.5">
                                        <div>
                                            <div className="text-[13px] font-semibold text-slate-800">{msg.subject || 'No Subject'}</div>
                                            <p className="text-[12.5px] text-slate-600 leading-relaxed mt-0.5">{msg.message}</p>
                                        </div>

                                        {(msg.locationLink || msg.attachment) && (
                                            <div className="flex flex-wrap gap-2">
                                                {msg.locationLink && (
                                                    <a
                                                        href={msg.locationLink}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#EBF3FC] text-[#0A4A8F] border border-[#C7DDF7] text-[11px] font-semibold hover:bg-[#0A4A8F] hover:text-white transition"
                                                    >
                                                        <MapPin size={12} /> View Stop Location
                                                    </a>
                                                )}
                                                {msg.attachment && (
                                                    <a
                                                        href={msg.attachment}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white text-slate-700 border border-slate-200 text-[11px] font-semibold hover:bg-slate-100 transition"
                                                    >
                                                        <Image size={12} /> View Attachment
                                                    </a>
                                                )}
                                            </div>
                                        )}

                                        {isUnread && (
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {msg.type === 'BusRequest' || msg.subject?.includes("BUS") ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStatusUpdate(msg._id, 'Approved')}
                                                        className="px-3.5 py-1.5 bg-[#26BFA3] text-white rounded-md font-semibold text-[11.5px] hover:opacity-90 transition cursor-pointer"
                                                    >
                                                        Approve Request
                                                    </button>
                                                ) : user.role === 'Admin' && (msg.type === 'Problem' || msg.type === 'Feedback') ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStatusUpdate(msg._id, 'Solved')}
                                                        className="px-3.5 py-1.5 bg-[#0A4A8F] text-white rounded-md font-semibold text-[11.5px] hover:bg-[#1A6EC4] transition cursor-pointer"
                                                    >
                                                        Mark as Solved
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStatusUpdate(msg._id, 'Read')}
                                                        className="px-3.5 py-1.5 bg-[#0A4A8F] text-white rounded-md font-semibold text-[11.5px] hover:bg-[#1A6EC4] transition cursor-pointer"
                                                    >
                                                        Mark as Read
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="py-14 text-center space-y-2">
                        <Mail size={32} className="mx-auto text-slate-300" />
                        <p className="text-[13px] font-medium text-slate-500">
                            No messages found matching your filters.
                        </p>
                    </div>
                )}
            </DashboardPanel>
        </div>
    );
};

const toDateKey = (value) => {
    if (!value) return '';
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        return value.slice(0, 10);
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getTodayKey = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getPhaseStatus = (phase) => {
    const startKey = toDateKey(phase?.startDate);
    const endKey = toDateKey(phase?.endDate);
    if (!startKey || !endKey) return 'Scheduled';
    const todayKey = getTodayKey();
    if (todayKey >= startKey && todayKey <= endKey) return 'Current Phase';
    if (todayKey < startKey) return 'Upcoming';
    return 'Past';
};

const ScheduleManager = ({ classes, phases, teachers, refresh, activeView, setSubmitting }) => {
    const [showAddPhase, setShowAddPhase] = useState(false);
    const [editingPhaseId, setEditingPhaseId] = useState(null);
    const [selectedClass, setSelectedClass] = useState('');
    const [selectedPhase, setSelectedPhase] = useState('');
    const [timetableData, setTimetableData] = useState([]);
    const [editingSlot, setEditingSlot] = useState(null); // { day, slotIndex }

    const defaultPhaseForm = {
        name: '', startDate: '', endDate: '',
        reportingTime: '08:00', leavingTime: '14:00',
        slots: [{ label: 'Period 1', startTime: '08:00', endTime: '08:45', type: 'Period' }]
    };

    const [phaseForm, setPhasePhaseForm] = useState(defaultPhaseForm);
    const [slotEditForm, setSlotEditForm] = useState({ subject: '', teacher: '' });

    useEffect(() => {
        if (!selectedClass || !selectedPhase) return;
        let mounted = true;
        const load = async () => {
            try {
                const res = await axios.get(`/management/schedule/timetable/${selectedClass}/${selectedPhase}`);
                if (mounted) setTimetableData(Array.isArray(res.data) ? res.data : []);
            } catch {
                if (mounted) toast.error("Failed to load timetable");
            }
        };
        load();
        return () => { mounted = false; };
    }, [selectedClass, selectedPhase]);

    const fetchTimetable = async () => {
        if (!selectedClass || !selectedPhase) return;
        try {
            const res = await axios.get(`/management/schedule/timetable/${selectedClass}/${selectedPhase}`);
            setTimetableData(Array.isArray(res.data) ? res.data : []);
        } catch {
            toast.error("Failed to load timetable");
        }
    };

    const handleAddSlot = () => {
        setPhasePhaseForm({
            ...phaseForm,
            slots: [...phaseForm.slots, { label: `Period ${phaseForm.slots.length + 1}`, startTime: '', endTime: '', type: 'Period' }]
        });
    };

    const updateSlotField = (idx, field, value) => {
        setPhasePhaseForm((prev) => ({
            ...prev,
            slots: prev.slots.map((s, i) => (i === idx ? { ...s, [field]: value } : s))
        }));
    };

    const validateSlots = () => {
        const { reportingTime, leavingTime, slots } = phaseForm;

        for (let i = 0; i < slots.length; i++) {
            const slot = slots[i];
            if (slot.startTime < reportingTime) {
                toast.error(`${slot.label} starts before reporting time (${reportingTime})`);
                return false;
            }
            if (slot.endTime > leavingTime) {
                toast.error(`${slot.label} ends after school leaving time (${leavingTime})`);
                return false;
            }
            if (slot.startTime >= slot.endTime) {
                toast.error(`${slot.label} start time must be before end time`);
                return false;
            }
            for (let j = i + 1; j < slots.length; j++) {
                const other = slots[j];
                if (slot.startTime < other.endTime && slot.endTime > other.startTime) {
                    toast.error(`Overlap detected between ${slot.label} and ${other.label}`);
                    return false;
                }
            }
        }
        return true;
    };

    const handlePhaseSubmit = async (e) => {
        e.preventDefault();
        if (phaseForm.startDate && phaseForm.endDate && phaseForm.endDate < phaseForm.startDate) {
            toast.error("Effective Until date cannot be earlier than Effective From date");
            return;
        }
        if (!validateSlots()) return;

        setSubmitting(true);
        try {
            if (editingPhaseId) {
                await axios.post(`/management/schedule/phase/update/${editingPhaseId}`, phaseForm);
                toast.success("Schedule phase updated");
            } else {
                await axios.post('/management/schedule/phase/add', phaseForm);
                toast.success("Schedule phase created");
            }
            setShowAddPhase(false);
            setEditingPhaseId(null);
            setPhasePhaseForm(defaultPhaseForm);
            refresh();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to save phase");
        } finally {
            setSubmitting(false);
        }
    };

    const openNewPhase = () => {
        setEditingPhaseId(null);
        setPhasePhaseForm(defaultPhaseForm);
        setShowAddPhase(true);
    };

    const openEditPhase = (phase) => {
        setPhasePhaseForm({
            name: phase.name,
            startDate: phase.startDate.split('T')[0],
            endDate: phase.endDate.split('T')[0],
            reportingTime: phase.reportingTime || '08:00',
            leavingTime: phase.leavingTime || '14:00',
            slots: phase.slots.map(s => ({ ...s }))
        });
        setEditingPhaseId(phase._id);
        setShowAddPhase(true);
    };

    const handleDeletePhase = async (id) => {
        if (!window.confirm("CRITICAL: Deleting a phase will PERMANENTLY remove ALL class timetables associated with it. Proceed?")) return;
        setSubmitting(true);
        try {
            await axios.delete(`/management/schedule/phase/${id}`);
            toast.success("Phase and linked schedules removed");
            refresh();
        } catch {
            toast.error("Cleanup failed");
        } finally {
            setSubmitting(false);
        }
    };

    const handleResetTimetable = async () => {
        if (!selectedClass || !selectedPhase) return;
        if (!window.confirm("Are you sure you want to reset the entire timetable for this class in this phase?")) return;

        setSubmitting(true);
        try {
            await axios.delete(`/management/schedule/timetable/${selectedClass}/${selectedPhase}`);
            toast.success("Timetable reset successful");
            fetchTimetable();
        } catch {
            toast.error("Reset failed");
        } finally {
            setSubmitting(false);
        }
    };

    const openSlotEditor = (day, slotIndex) => {
        const existing = timetableData.find(d => d.day === day)?.slots.find(s => s.slotIndex === slotIndex);
        setSlotEditForm({
            subject: existing?.subject || '',
            teacher: existing?.teacher?._id || existing?.teacher || ''
        });
        setEditingSlot({ day, slotIndex });
    };

    const getTeacherStats = (teacherId, day) => {
        if (!teacherId || !day) return { total: 0, isBusy: false };
        const daySlots = timetableData.find(d => d.day === day)?.slots || [];
        const countInThisClass = daySlots.filter(s => (s.teacher?._id || s.teacher) === teacherId).length;
        return { total: countInThisClass };
    };

    const handleSlotUpdate = async (e) => {
        e.preventDefault();
        const currentDayData = timetableData.find(d => d.day === editingSlot.day) || { day: editingSlot.day, slots: [] };

        let newSlots = [...currentDayData.slots];
        const existingIdx = newSlots.findIndex(s => s.slotIndex === editingSlot.slotIndex);

        if (existingIdx > -1) {
            newSlots[existingIdx] = { ...newSlots[existingIdx], ...slotEditForm };
        } else {
            newSlots.push({ slotIndex: editingSlot.slotIndex, ...slotEditForm });
        }

        setSubmitting(true);
        try {
            await axios.post('/management/schedule/timetable/update', {
                classId: selectedClass,
                phaseId: selectedPhase,
                day: editingSlot.day,
                slots: newSlots
            });
            toast.success("Slot updated");
            setEditingSlot(null);
            fetchTimetable();
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to update slot");
        } finally {
            setSubmitting(false);
        }
    };

    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const currentPhase = phases.find(p => p._id === selectedPhase);

    return (
        <div className="space-y-4">
            {/* CampusGrid Toolbar */}
            <div className="bg-white px-4 md:px-5 py-3 rounded-md border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
                        {activeView === 'phases' ? <Clock size={17} /> : <Calendar size={17} />}
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h2 className="text-[16px] font-bold text-slate-800 tracking-tight truncate">
                                {activeView === 'phases' ? 'Schedule Phases' : 'Timetable Editor'}
                            </h2>
                            <span className="px-2 py-0.5 rounded-full bg-[#0A4A8F]/10 text-[#0A4A8F] text-[11px] font-semibold tabular-nums shrink-0">
                                {phases.length} {phases.length === 1 ? 'phase' : 'phases'}
                            </span>
                        </div>
                        <p className="text-[11.5px] text-slate-500 truncate">
                            {activeView === 'phases'
                                ? 'Configure seasonal school timings and daily period slots'
                                : 'Assign subjects and faculty across weekly class periods'}
                        </p>
                    </div>
                </div>

                {activeView === 'phases' && (
                    <button
                        type="button"
                        onClick={openNewPhase}
                        className="px-3.5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] flex items-center gap-1.5 shadow-xs transition cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                        <Plus size={15} /> New Schedule Phase
                    </button>
                )}
            </div>

            {activeView === 'phases' && (
                phases.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                        {phases.map((phase) => {
                            const statusLabel = getPhaseStatus(phase);
                            const isCurrent = statusLabel === 'Current Phase';
                            return (
                                <section
                                    key={phase._id}
                                    className={`bg-white rounded-md border shadow-xs overflow-hidden flex flex-col ${
                                        isCurrent ? 'border-[#26BFA3]' : 'border-slate-200/90'
                                    }`}
                                >
                                    {/* Card Header */}
                                    <div className="bg-gradient-to-b from-slate-50 to-slate-100/80 px-4 py-2.5 border-b border-slate-200/80 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <h3 className="text-[14.5px] font-bold text-slate-800 truncate">
                                                {phase.name}
                                            </h3>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                    statusLabel === 'Current Phase'
                                                        ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                                        : statusLabel === 'Upcoming'
                                                        ? 'bg-[#EBF3FC] text-[#0A4A8F]'
                                                        : 'bg-slate-200/80 text-slate-600'
                                                }`}
                                            >
                                                {statusLabel}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openEditPhase(phase)}
                                                title="Edit phase"
                                                className="p-1.5 rounded text-slate-500 hover:bg-[#EBF3FC] hover:text-[#0A4A8F] transition cursor-pointer"
                                            >
                                                <Edit size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeletePhase(phase._id)}
                                                title="Delete phase"
                                                className="p-1.5 rounded text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Card Body */}
                                    <div className="p-4 space-y-3">
                                        <div className="text-[12px] font-medium text-slate-600 flex items-center gap-1.5">
                                            <Calendar size={13} className="text-[#1A6EC4] shrink-0" />
                                            <span className="tabular-nums">
                                                {new Date(phase.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                {' – '}
                                                {new Date(phase.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div className="px-3 py-2 bg-[#EBF3FC]/70 border border-[#C7DDF7] rounded-md">
                                                <div className="text-[10px] font-semibold text-slate-500 uppercase">Reporting</div>
                                                <div className="text-[13.5px] font-bold text-[#0A4A8F] tabular-nums mt-0.5">{phase.reportingTime || '08:00'}</div>
                                            </div>
                                            <div className="px-3 py-2 bg-[#F2F5F8] border border-slate-200/80 rounded-md">
                                                <div className="text-[10px] font-semibold text-slate-500 uppercase">Leaving</div>
                                                <div className="text-[13.5px] font-bold text-slate-800 tabular-nums mt-0.5">{phase.leavingTime || '14:00'}</div>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 pt-1">
                                            <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500 uppercase tracking-wide">
                                                <span>Time Configuration</span>
                                                <span className="tabular-nums">{phase.slots.length} slots</span>
                                            </div>
                                            <div className="space-y-1 max-h-[260px] overflow-y-auto pr-0.5">
                                                {phase.slots.map((slot, sIdx) => (
                                                    <div
                                                        key={sIdx}
                                                        className={`flex justify-between items-center px-2.5 py-1.5 rounded border text-[12px] ${
                                                            slot.type && slot.type !== 'Period'
                                                                ? 'bg-[#FFFBF0] border-[#F2A900]/30'
                                                                : 'bg-slate-50/70 border-slate-200/70'
                                                        }`}
                                                    >
                                                        <span className="font-semibold text-slate-700 truncate flex items-center gap-1.5">
                                                            {slot.label}
                                                            {slot.type && slot.type !== 'Period' && (
                                                                <span className="px-1.5 py-0.5 rounded bg-[#F2A900]/20 text-[#9a6b00] text-[9.5px] font-bold uppercase">
                                                                    {slot.type}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span className="text-[11px] font-semibold text-[#1A6EC4] tabular-nums shrink-0 ml-2">
                                                            {slot.startTime} – {slot.endTime}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                ) : (
                    <DashboardPanel title="Schedule Phases">
                        <div className="py-14 text-center space-y-2">
                            <Clock size={34} className="mx-auto text-slate-300" />
                            <p className="text-[13.5px] font-semibold text-slate-600">No schedule phases configured</p>
                            <p className="text-[12px] text-slate-400">Click "New Schedule Phase" above to set school timings and daily periods.</p>
                        </div>
                    </DashboardPanel>
                )
            )}

            {activeView === 'timetable' && (
                <div className="space-y-4">
                    <div className="bg-white p-4 rounded-md border border-slate-200/90 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-end">
                        <div className="flex-1 space-y-1">
                            <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">Select Target Class</label>
                            <select
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                value={selectedClass}
                                onChange={(e) => setSelectedClass(e.target.value)}
                            >
                                <option value="">Choose Class...</option>
                                {classes.map(c => <option key={c._id} value={c._id}>{c.grade}-{c.section}</option>)}
                            </select>
                        </div>
                        <div className="flex-1 space-y-1">
                            <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">Academic Phase</label>
                            <select
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] font-medium text-slate-800 focus:border-[#1A6EC4] outline-none"
                                value={selectedPhase}
                                onChange={(e) => setSelectedPhase(e.target.value)}
                            >
                                <option value="">Choose Phase...</option>
                                {phases.map((p) => {
                                    const statusLabel = getPhaseStatus(p);
                                    const timing = p.reportingTime && p.leavingTime ? ` (${p.reportingTime} – ${p.leavingTime})` : '';
                                    return (
                                        <option key={p._id} value={p._id}>
                                            {p.name}{timing} • {statusLabel === 'Current Phase' ? 'Current' : statusLabel}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                        {selectedClass && selectedPhase && (
                            <button
                                type="button"
                                onClick={handleResetTimetable}
                                className="px-3.5 py-2 text-rose-700 hover:bg-rose-100 font-semibold text-[12px] flex items-center justify-center gap-1.5 bg-rose-50 rounded-md border border-rose-200 transition cursor-pointer shrink-0"
                            >
                                <RotateCcw size={14} /> Reset Matrix
                            </button>
                        )}
                    </div>

                    {selectedClass && currentPhase ? (
                        <DashboardPanel
                            title={`${currentPhase.name} Phase — Timetable Editor`}
                            rightSlot={
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                                    {currentPhase.reportingTime && currentPhase.leavingTime && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 tabular-nums">
                                            <Clock size={11} className="text-[#0A4A8F]" />
                                            {currentPhase.reportingTime} – {currentPhase.leavingTime}
                                        </span>
                                    )}
                                    {(() => {
                                        const st = getPhaseStatus(currentPhase);
                                        return (
                                            <span
                                                className={`px-2 py-0.5 rounded-full ${
                                                    st === 'Current Phase'
                                                        ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                                        : st === 'Upcoming'
                                                        ? 'bg-[#EBF3FC] text-[#0A4A8F]'
                                                        : 'bg-slate-200/80 text-slate-600'
                                                }`}
                                            >
                                                {st}
                                            </span>
                                        );
                                    })()}
                                </div>
                            }
                        >
                            <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                                            <th className="py-3 px-4 border-r border-white/15 sticky left-0 bg-[#0A4A8F] z-10 min-w-[150px]">Time Slots</th>
                                            {days.map(day => (
                                                <th key={day} className="py-3 px-3 text-center border-r border-white/15 last:border-r-0 min-w-[150px]">{day}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/80">
                                        {currentPhase.slots.map((phaseSlot, idx) => (
                                            <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                                <td className="py-2.5 px-4 border-r border-slate-200/80 sticky left-0 bg-white z-10">
                                                    <div className="flex flex-col">
                                                        <span className="text-[12.5px] font-semibold text-slate-800">{phaseSlot.label}</span>
                                                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1 mt-0.5 tabular-nums">
                                                            <Clock size={11} className="text-[#1A6EC4]" /> {phaseSlot.startTime} – {phaseSlot.endTime}
                                                        </span>
                                                        {phaseSlot.type !== 'Period' && (
                                                            <span className="mt-1 px-1.5 py-0.5 bg-[#F2A900]/20 text-[#9a6b00] rounded text-[9.5px] font-bold uppercase w-fit">{phaseSlot.type}</span>
                                                        )}
                                                    </div>
                                                </td>
                                                {days.map(day => {
                                                    const slot = timetableData.find(d => d.day === day)?.slots.find(s => s.slotIndex === idx);
                                                    return (
                                                        <td key={day} className="p-2 border-r border-slate-200/70 last:border-r-0 align-middle">
                                                            {phaseSlot.type === 'Period' ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openSlotEditor(day, idx)}
                                                                    className={`w-full p-2.5 rounded-md border transition flex flex-col items-center justify-center gap-1 min-h-[76px] cursor-pointer ${
                                                                        slot
                                                                            ? 'bg-[#F0F7FF] border-[#C7DDF7] hover:border-[#1A6EC4]'
                                                                            : 'bg-slate-50 border-dashed border-slate-300 hover:border-[#1A6EC4] hover:bg-white'
                                                                    }`}
                                                                >
                                                                    {slot ? (
                                                                        <>
                                                                            <div className="text-[12px] font-bold text-[#0A4A8F] truncate max-w-full">{slot.subject}</div>
                                                                            <div className="text-[10.5px] text-slate-600 flex items-center gap-1 truncate max-w-full">
                                                                                <Users size={11} className="text-[#26BFA3] shrink-0" /> {slot.teacher?.name || 'Assigned'}
                                                                            </div>
                                                                        </>
                                                                    ) : (
                                                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                                                                            <Plus size={13} /> Assign
                                                                        </span>
                                                                    )}
                                                                </button>
                                                            ) : (
                                                                <div className="w-full py-3 text-center text-[10.5px] font-semibold uppercase tracking-widest text-slate-400 bg-[#FFFBF0] rounded">
                                                                    {phaseSlot.type}
                                                                </div>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </DashboardPanel>
                    ) : (
                        <DashboardPanel title="Timetable Blueprint">
                            <div className="py-16 text-center space-y-2">
                                <Calendar size={34} className="mx-auto text-slate-300" />
                                <p className="text-[13.5px] font-semibold text-slate-600">Select a class and academic phase</p>
                                <p className="text-[12px] text-slate-400">Choose both options above to view and edit the weekly matrix.</p>
                            </div>
                        </DashboardPanel>
                    )}
                </div>
            )}

            {/* Phase Creation / Edit Modal */}
            {showAddPhase && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex justify-center modal-overlay-safe"
                    onClick={() => { setShowAddPhase(false); setEditingPhaseId(null); }}
                >
                    <div
                        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                            <div>
                                <h2 className="text-[16px] font-bold tracking-tight">{editingPhaseId ? 'Edit Schedule Phase' : 'Configure Schedule Phase'}</h2>
                                <p className="text-white/75 text-[11.5px]">Define effective dates, school hours, and period slots</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setShowAddPhase(false); setEditingPhaseId(null); }}
                                aria-label="Close modal"
                                className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <form onSubmit={handlePhaseSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
                            <div className="space-y-3.5">
                                <div className="space-y-1">
                                    <label className="text-[11.5px] font-semibold text-slate-700">Phase Name *</label>
                                    <input type="text" placeholder="e.g. Summer 2026" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13.5px] font-semibold text-slate-800 focus:border-[#1A6EC4] outline-none" value={phaseForm.name} onChange={(e) => setPhasePhaseForm({ ...phaseForm, name: e.target.value })} />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="space-y-1">
                                        <label className="text-[11.5px] font-semibold text-slate-700">Effective From *</label>
                                        <input type="date" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={phaseForm.startDate} onChange={(e) => setPhasePhaseForm({ ...phaseForm, startDate: e.target.value })} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[11.5px] font-semibold text-slate-700">Effective Until *</label>
                                        <input type="date" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={phaseForm.endDate} onChange={(e) => setPhasePhaseForm({ ...phaseForm, endDate: e.target.value })} />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="space-y-1">
                                        <label className="text-[11.5px] font-semibold text-slate-700">School Reporting Time *</label>
                                        <input type="time" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={phaseForm.reportingTime} onChange={(e) => setPhasePhaseForm({ ...phaseForm, reportingTime: e.target.value })} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[11.5px] font-semibold text-slate-700">School Leaving Time *</label>
                                        <input type="time" required className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={phaseForm.leavingTime} onChange={(e) => setPhasePhaseForm({ ...phaseForm, leavingTime: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2.5">
                                <div className="flex justify-between items-center">
                                    <h3 className="font-bold text-slate-700 uppercase text-[11px] tracking-wide">Daily Slots Configuration</h3>
                                    <button type="button" onClick={handleAddSlot} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[11px] font-semibold transition cursor-pointer">
                                        <Plus size={13} /> Add Slot
                                    </button>
                                </div>
                                <div className="space-y-2">
                                    {phaseForm.slots.map((slot, idx) => (
                                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_115px_115px_110px_auto] gap-2 items-end bg-slate-50 p-2.5 rounded-md border border-slate-200/80">
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-semibold text-slate-500 uppercase">Label</label>
                                                <input type="text" placeholder="Label" className="w-full bg-white border border-slate-200 px-2.5 py-1.5 rounded text-[12px] font-medium focus:border-[#1A6EC4] outline-none" value={slot.label} onChange={(e) => updateSlotField(idx, 'label', e.target.value)} />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-semibold text-slate-500 uppercase">Start</label>
                                                <input type="time" className="w-full bg-white border border-slate-200 px-2 py-1.5 rounded text-[12px] font-medium focus:border-[#1A6EC4] outline-none" value={slot.startTime} onChange={(e) => updateSlotField(idx, 'startTime', e.target.value)} />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-semibold text-slate-500 uppercase">End</label>
                                                <input type="time" className="w-full bg-white border border-slate-200 px-2 py-1.5 rounded text-[12px] font-medium focus:border-[#1A6EC4] outline-none" value={slot.endTime} onChange={(e) => updateSlotField(idx, 'endTime', e.target.value)} />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[10px] font-semibold text-slate-500 uppercase">Type</label>
                                                <select className="w-full bg-white border border-slate-200 px-2 py-1.5 rounded text-[12px] font-medium focus:border-[#1A6EC4] outline-none" value={slot.type} onChange={(e) => updateSlotField(idx, 'type', e.target.value)}>
                                                    <option value="Period">Period</option>
                                                    <option value="Lunch">Lunch</option>
                                                    <option value="Prayer">Prayer</option>
                                                </select>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setPhasePhaseForm({ ...phaseForm, slots: phaseForm.slots.filter((_, i) => i !== idx) })}
                                                title="Remove slot"
                                                className="p-2 text-rose-500 hover:bg-rose-50 rounded transition cursor-pointer justify-self-end"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => { setShowAddPhase(false); setEditingPhaseId(null); }}
                                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-semibold text-[12.5px] transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] shadow-xs transition cursor-pointer"
                                >
                                    {editingPhaseId ? 'Update Schedule Phase' : 'Initialize Schedule Phase'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Slot Editor Modal */}
            {editingSlot && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex justify-center modal-overlay-safe"
                    onClick={() => setEditingSlot(null)}
                >
                    <div
                        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                            <div>
                                <h3 className="text-[16px] font-bold tracking-tight">{editingSlot.day}</h3>
                                <p className="text-white/75 text-[11.5px]">{currentPhase?.slots?.[editingSlot.slotIndex]?.label} ({currentPhase?.slots?.[editingSlot.slotIndex]?.startTime})</p>
                            </div>
                            <button type="button" onClick={() => setEditingSlot(null)} className="p-1.5 hover:bg-white/15 rounded transition cursor-pointer"><X size={18} /></button>
                        </div>
                        <form onSubmit={handleSlotUpdate} className="p-5 space-y-4">
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Academic Subject *</label>
                                <input type="text" required placeholder="e.g. Mathematics" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={slotEditForm.subject} onChange={(e) => setSlotEditForm({ ...slotEditForm, subject: e.target.value })} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11.5px] font-semibold text-slate-700">Assign Faculty</label>
                                <select className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] focus:border-[#1A6EC4] outline-none" value={slotEditForm.teacher} onChange={(e) => setSlotEditForm({ ...slotEditForm, teacher: e.target.value })}>
                                    <option value="">Select Instructor</option>
                                    {teachers.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
                                </select>
                            </div>

                            {slotEditForm.teacher && (
                                <div className="p-3 bg-[#EBF3FC] rounded-md border border-[#C7DDF7] space-y-1.5">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10.5px] font-semibold text-[#0A4A8F] uppercase">Availability Audit</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getTeacherStats(slotEditForm.teacher, editingSlot.day).total >= 4 ? 'bg-[#F2A900]/20 text-[#9a6b00]' : 'bg-[#26BFA3]/15 text-[#147a67]'}`}>
                                            {getTeacherStats(slotEditForm.teacher, editingSlot.day).total} Daily Periods
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-700 leading-relaxed">
                                        {getTeacherStats(slotEditForm.teacher, editingSlot.day).total >= 4
                                            ? "Instructor has reached high-load status for this day. Consider break distribution."
                                            : "Faculty availability confirmed for this time slot. Load is within normal range."}
                                    </p>
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button type="button" onClick={() => setEditingSlot(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[12.5px] font-semibold cursor-pointer">Cancel</button>
                                <button type="submit" className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-[12.5px] shadow-xs transition cursor-pointer">Commit Assignment</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManagementCellDashboard;
