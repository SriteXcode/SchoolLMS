'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import { useNavigate } from '@/lib/routerCompat';
import {
  ClipboardList,
  PlusCircle,
  Search,
  Edit3,
  Trash2,
  Eye,
  X,
  Plus,
  Copy,
  CheckCircle,
  XCircle,
  Printer,
  Download,
  RefreshCw,
  Calendar,
  IndianRupee,
  Users,
  ShieldCheck,
  Image as ImageIcon,
  ArrowLeft,
} from 'lucide-react';
import ImageUpload from './ImageUpload';
import DocumentHeader from './DocumentHeader';
import { KpiGradientCard, DashboardPanel } from './DashboardWidgets';
import Pagination, { paginateItems } from './Pagination';
import { printDocumentElement } from '@/utils/documentPrint';

const toYmd = (dateValue) => {
  if (!dateValue) return '';
  if (typeof dateValue === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateValue)) {
    return dateValue.slice(0, 10);
  }
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

const formatDisplayDate = (dateValue) => {
  const ymd = toYmd(dateValue);
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getTodayYmd = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const INITIAL_FORM_STATE = {
  title: '',
  category: 'Event',
  linkedEventId: '',
  linkedEventType: 'None',
  eventDate: '',
  eventTime: '',
  venue: '',
  lastDate: '',
  isActive: true,
  posterUrl: '',
  logoUrl: '',
  audience: 'Students Only',
  participationMode: 'Individual',
  minTeamSize: 2,
  maxTeamSize: 4,
  maxParticipants: 0,
  eligibility: {
    eligibleClasses: [],
    gender: 'All',
    ageGroup: 'Open / All',
    customRequirement: '',
  },
  customFields: [],
  paymentRequired: false,
  feeAmount: 0,
  allowRazorpay: true,
  allowUpiQr: true,
  instructions: '',
};

const FIELD_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown (Select Options)' },
  { value: 'radio', label: 'Single Choice (Radio)' },
  { value: 'checkbox', label: 'Multiple Choice (Checkboxes)' },
  { value: 'textarea', label: 'Paragraph / Long Text' },
];

const AGE_GROUP_OPTIONS = [
  'Open / All',
  'Sub-Junior (Under-14)',
  'Junior (Under-17)',
  'Senior (Under-19)',
  'Primary (Classes 1-5)',
  'Middle (Classes 6-8)',
  'Secondary (Classes 9-12)',
];

const ParticipationFormsManager = ({
  standalone = false,
  initialMode = 'list',
  initialFormId = '',
}) => {
  const navigate = useNavigate();
  const [forms, setForms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [schoolEvents, setSchoolEvents] = useState([]);
  const [sportsEvents, setSportsEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [formsPage, setFormsPage] = useState(1);
  const [formsPageSize, setFormsPageSize] = useState(10);

  // Full-Page Editor State ('list' | 'editor')
  const [viewMode, setViewMode] = useState(
    initialMode === 'create' || initialMode === 'edit' ? 'editor' : 'list'
  );
  const [editingForm, setEditingForm] = useState(null);
  const [formState, setFormState] = useState(INITIAL_FORM_STATE);
  const [editLookupDone, setEditLookupDone] = useState(initialMode !== 'edit');

  // Responses Modal
  const [responsesData, setResponsesData] = useState(null); // { form, entries }
  const [loadingResponses, setLoadingResponses] = useState(false);
  const [schoolConfig, setSchoolConfig] = useState(null);

  useEffect(() => {
    let mounted = true;
    const loadAll = async () => {
      try {
        setLoading(true);
        const [formRes, classRes, evtRes, sportEvtRes, cfgRes] = await Promise.all([
          axios.get('/participation/forms/admin/all'),
          axios.get('/class/getall'),
          axios.get('/events/getall').catch(() => ({ data: [] })),
          axios.get('/cells/sports/events/all').catch(() => ({ data: [] })),
          axios.get('/management/school/config').catch(() => ({ data: null })),
        ]);
        if (!mounted) return;
        setForms(Array.isArray(formRes.data) ? formRes.data : []);
        setClasses(Array.isArray(classRes.data) ? classRes.data : []);
        setSchoolEvents(Array.isArray(evtRes.data) ? evtRes.data : []);
        setSportsEvents(Array.isArray(sportEvtRes.data) ? sportEvtRes.data : []);
        setSchoolConfig(cfgRes.data);
      } catch {
        if (mounted) toast.error('Failed to load participation forms');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadAll();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  const filteredForms = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return forms.filter((f) => {
      const matchesCat = categoryFilter === 'All' || f.category === categoryFilter;
      const matchesQ =
        !q ||
        f.title?.toLowerCase().includes(q) ||
        f.venue?.toLowerCase().includes(q) ||
        f.category?.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [forms, searchTerm, categoryFilter]);

  const stats = useMemo(() => {
    const today = getTodayYmd();
    return {
      totalForms: forms.length,
      activeForms: forms.filter((f) => f.isActive && toYmd(f.lastDate) >= today).length,
      totalEntries: forms.reduce((acc, f) => acc + (f.stats?.totalEntries || 0), 0),
      totalCollected: forms.reduce((acc, f) => acc + (f.stats?.paidTotal || 0), 0),
    };
  }, [forms]);

  useEffect(() => {
    setFormsPage(1);
  }, [searchTerm, categoryFilter]);

  const hydrateEditorFromForm = (form = null) => {
    if (form) {
      setEditingForm(form);
      setFormState({
        title: form.title || '',
        category: form.category || 'Event',
        linkedEventId: form.linkedEventId || '',
        linkedEventType: form.linkedEventType || 'None',
        eventDate: toYmd(form.eventDate),
        eventTime: form.eventTime || '',
        venue: form.venue || '',
        lastDate: toYmd(form.lastDate),
        isActive: form.isActive !== false,
        posterUrl: form.posterUrl || '',
        logoUrl: form.logoUrl || '',
        audience: form.audience || 'Students Only',
        participationMode: form.participationMode || 'Individual',
        minTeamSize: form.minTeamSize || 2,
        maxTeamSize: form.maxTeamSize || 4,
        maxParticipants: form.maxParticipants || 0,
        eligibility: {
          eligibleClasses: (form.eligibility?.eligibleClasses || []).map((c) => c._id || c),
          gender: form.eligibility?.gender || 'All',
          ageGroup: form.eligibility?.ageGroup || 'Open / All',
          customRequirement: form.eligibility?.customRequirement || '',
        },
        customFields: (form.customFields || []).map((cf) => ({
          ...cf,
          optionsText: Array.isArray(cf.options) ? cf.options.join(', ') : '',
        })),
        paymentRequired: Boolean(form.paymentRequired),
        feeAmount: form.feeAmount || 0,
        allowRazorpay: form.allowRazorpay !== false,
        allowUpiQr: form.allowUpiQr !== false,
        instructions: form.instructions || '',
      });
    } else {
      setEditingForm(null);
      setFormState(INITIAL_FORM_STATE);
    }
  };

  useEffect(() => {
    if (initialMode !== 'edit' || !initialFormId || loading) return;
    const match = forms.find((f) => f._id === initialFormId);
    if (match) {
      hydrateEditorFromForm(match);
    } else if (forms.length > 0) {
      toast.error('Participation form not found');
      if (standalone) navigate('/admin/participation-forms');
      else setViewMode('list');
    }
    setEditLookupDone(true);
  }, [initialMode, initialFormId, loading, forms, standalone, navigate]);

  const openFormPage = (form = null) => {
    if (standalone) {
      if (form?._id) {
        navigate(`/admin/participation-forms/${form._id}/edit`);
      } else {
        navigate('/admin/participation-forms/create');
      }
      return;
    }
    hydrateEditorFromForm(form);
    setViewMode('editor');
  };

  const closeFormPage = () => {
    if (standalone && (initialMode === 'create' || initialMode === 'edit')) {
      navigate('/admin/participation-forms');
      return;
    }
    setViewMode('list');
    setEditingForm(null);
    setFormState(INITIAL_FORM_STATE);
  };

  const handleLinkEventChange = (value) => {
    if (!value) {
      setFormState((prev) => ({ ...prev, linkedEventId: '', linkedEventType: 'None' }));
      return;
    }
    const [type, id] = value.split(':');
    if (type === 'SportsEvent') {
      const ev = sportsEvents.find((item) => item._id === id);
      if (ev) {
        setFormState((prev) => ({
          ...prev,
          linkedEventId: ev._id,
          linkedEventType: 'SportsEvent',
          category: 'Sports',
          title: prev.title || ev.title,
          eventDate: toYmd(ev.date),
          eventTime: ev.time || prev.eventTime,
          venue: ev.venue || prev.venue,
        }));
      }
    } else if (type === 'Event') {
      const ev = schoolEvents.find((item) => item._id === id);
      if (ev) {
        setFormState((prev) => ({
          ...prev,
          linkedEventId: ev._id,
          linkedEventType: 'Event',
          title: prev.title || ev.title,
          eventDate: toYmd(ev.date),
          eventTime: ev.time || prev.eventTime,
        }));
      }
    }
  };

  const toggleEligibleClass = (classId) => {
    setFormState((prev) => {
      const current = prev.eligibility.eligibleClasses;
      const next = current.includes(classId)
        ? current.filter((id) => id !== classId)
        : [...current, classId];
      return {
        ...prev,
        eligibility: { ...prev.eligibility, eligibleClasses: next },
      };
    });
  };

  const addCustomField = () => {
    setFormState((prev) => ({
      ...prev,
      customFields: [
        ...prev.customFields,
        {
          key: '',
          label: '',
          type: 'text',
          placeholder: '',
          optionsText: '',
          required: false,
        },
      ],
    }));
  };

  const updateCustomField = (idx, field, val) => {
    setFormState((prev) => ({
      ...prev,
      customFields: prev.customFields.map((cf, i) =>
        i === idx ? { ...cf, [field]: val } : cf
      ),
    }));
  };

  const removeCustomField = (idx) => {
    setFormState((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (!formState.title.trim() || !formState.lastDate) {
      toast.error('Form title and registration last date are required');
      return;
    }

    const preparedFields = formState.customFields
      .filter((cf) => cf.label.trim())
      .map((cf) => ({
        key: cf.key,
        label: cf.label.trim(),
        type: cf.type,
        placeholder: cf.placeholder || '',
        options: ['select', 'radio', 'checkbox'].includes(cf.type)
          ? String(cf.optionsText || '')
              .split(/[\n,]/)
              .map((o) => o.trim())
              .filter(Boolean)
          : [],
        required: Boolean(cf.required),
      }));

    const needsOptionsMissing = preparedFields.find(
      (f) => ['select', 'radio', 'checkbox'].includes(f.type) && f.options.length === 0
    );
    if (needsOptionsMissing) {
      toast.error(`Add at least one option for "${needsOptionsMissing.label}"`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formState,
        customFields: preparedFields,
        eventDate: formState.eventDate || null,
        feeAmount: formState.paymentRequired ? Number(formState.feeAmount) || 0 : 0,
      };
      if (editingForm) {
        await axios.put(`/participation/forms/${editingForm._id}`, payload);
        toast.success('Participation form updated');
      } else {
        await axios.post('/participation/forms', payload);
        toast.success('Participation form created');
      }
      if (standalone && (initialMode === 'create' || initialMode === 'edit')) {
        navigate('/admin/participation-forms');
      } else {
        setViewMode('list');
        setEditingForm(null);
        setFormState(INITIAL_FORM_STATE);
        setRefreshTick((t) => t + 1);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save form');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteForm = async (id) => {
    if (!window.confirm('Delete this participation form and all submitted responses?')) return;
    try {
      await axios.delete(`/participation/forms/${id}`);
      toast.success('Form deleted');
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Failed to delete form');
    }
  };

  const handleCopyShareLink = (formId) => {
    const shareUrl = `${window.location.origin}/participate/${formId}`;
    navigator.clipboard
      .writeText(shareUrl)
      .then(() => toast.success('Registration link copied to clipboard'))
      .catch(() => toast.success(`Share Link: /participate/${formId}`));
  };

  const openResponsesModal = async (formId) => {
    setLoadingResponses(true);
    try {
      const res = await axios.get(`/participation/forms/${formId}/responses`);
      setResponsesData(res.data);
    } catch {
      toast.error('Failed to load responses');
    } finally {
      setLoadingResponses(false);
    }
  };

  const handleEntryStatusUpdate = async (entryId, updates) => {
    try {
      const res = await axios.patch(`/participation/entries/${entryId}/status`, updates);
      setResponsesData((prev) =>
        prev
          ? {
              ...prev,
              entries: prev.entries.map((item) => (item._id === entryId ? res.data : item)),
            }
          : prev
      );
      toast.success('Entry updated');
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Failed to update entry');
    }
  };

  const handleExportCsv = () => {
    if (!responsesData) return;
    const { form, entries } = responsesData;
    const customCols = form.customFields || [];
    const headers = [
      'Participant Name',
      'Roll No',
      'Class',
      'Phone',
      'Email',
      'Team Name',
      'Payment Status',
      'UTR / Payment Ref',
      'Approval Status',
      ...customCols.map((c) => c.label),
    ];

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = entries.map((e) => [
      e.participantName,
      e.rollNum,
      e.className,
      e.participantPhone,
      e.participantEmail,
      e.teamName,
      e.payment?.required ? `${e.payment.status} (Rs.${e.payment.amount})` : 'Free',
      e.payment?.razorpayPaymentId || e.payment?.upiTransactionRef || '',
      e.approvalStatus,
      ...customCols.map((c) => {
        const val = e.customResponses?.[c.key];
        return Array.isArray(val) ? val.join('; ') : val;
      }),
    ]);

    const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${form.title.replace(/\s+/g, '_')}_participants.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const todayYmd = getTodayYmd();
  const paginatedForms = paginateItems(filteredForms, formsPage, formsPageSize);

  if (viewMode === 'editor') {
    if (initialMode === 'edit' && (loading || !editLookupDone)) {
      return (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-[13px] text-slate-500">
          Loading participation form details...
        </div>
      );
    }

    return (
      <div className="space-y-4 animate-page-enter">
        <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
              <ClipboardList size={19} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
                {editingForm ? 'Edit Participation Form' : 'Create Participation Form'}
              </h1>
              <p className="text-[12px] text-slate-500 truncate">
                Configure event &amp; quiz details, poster/logo, eligibility rules, custom fields &amp; optional payment
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={closeFormPage}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[12.5px] font-semibold transition inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft size={15} /> Back to Participation Forms
          </button>
        </div>

        <DashboardPanel
          title={editingForm ? `Editing: ${editingForm.title}` : 'New Event / Quiz / Sports Form'}
        >
          <form onSubmit={handleSaveForm} className="space-y-5">
              {/* Optional Link to Existing School/Sports Event */}
              <div className="p-3.5 bg-slate-50 rounded-md border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Link to Scheduled Event / Sports (Optional)
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px] outline-none cursor-pointer"
                    value={
                      formState.linkedEventType !== 'None' && formState.linkedEventId
                        ? `${formState.linkedEventType}:${formState.linkedEventId}`
                        : ''
                    }
                    onChange={(e) => handleLinkEventChange(e.target.value)}
                  >
                    <option value="">-- Standalone Form --</option>
                    {sportsEvents.map((ev) => (
                      <option key={ev._id} value={`SportsEvent:${ev._id}`}>
                        Sports: {ev.title} ({formatDisplayDate(ev.date)})
                      </option>
                    ))}
                    {schoolEvents.map((ev) => (
                      <option key={ev._id} value={`Event:${ev._id}`}>
                        Event: {ev.title} ({formatDisplayDate(ev.date)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Audience Access</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px] outline-none cursor-pointer"
                    value={formState.audience}
                    onChange={(e) => setFormState({ ...formState, audience: e.target.value })}
                  >
                    <option value="Students Only">School Students Only (Portal Login)</option>
                    <option value="Open">Open (Students &amp; External Guests via Share Link)</option>
                  </select>
                </div>
              </div>

              {/* Basic Details */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Form Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Inter-School GK Quiz 2026"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={formState.title}
                    onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Category *</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] outline-none cursor-pointer"
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                  >
                    <option value="Event">Event</option>
                    <option value="Quiz">Quiz</option>
                    <option value="Sports">Sports</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Last Date to Register *
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                    value={formState.lastDate}
                    onChange={(e) => setFormState({ ...formState, lastDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Event Date</label>
                  <input
                    type="date"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] outline-none"
                    value={formState.eventDate}
                    onChange={(e) => setFormState({ ...formState, eventDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Event Time</label>
                  <input
                    type="text"
                    placeholder="e.g. 10:00 AM"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] outline-none"
                    value={formState.eventTime}
                    onChange={(e) => setFormState({ ...formState, eventTime: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">Venue / Ground</label>
                  <input
                    type="text"
                    placeholder="e.g. Main Auditorium"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] outline-none"
                    value={formState.venue}
                    onChange={(e) => setFormState({ ...formState, venue: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Max Entries (0 = Unlim.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] outline-none"
                    value={formState.maxParticipants}
                    onChange={(e) =>
                      setFormState({ ...formState, maxParticipants: Number(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>

              {/* Poster & Logo Uploads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div className="space-y-1.5">
                  <label className="text-[11.5px] font-bold text-[#0A4A8F] uppercase tracking-wide">
                    Event Poster / Banner
                  </label>
                  <ImageUpload
                    compact
                    label="Upload Event Poster"
                    preview={formState.posterUrl}
                    onUploadSuccess={(url) => setFormState((prev) => ({ ...prev, posterUrl: url }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11.5px] font-bold text-[#0A4A8F] uppercase tracking-wide">
                    Event / Organizer Logo
                  </label>
                  <ImageUpload
                    compact
                    label="Upload Event Logo"
                    preview={formState.logoUrl}
                    onUploadSuccess={(url) => setFormState((prev) => ({ ...prev, logoUrl: url }))}
                  />
                </div>
              </div>

              {/* Participation Mode & Eligibility */}
              <div className="p-4 bg-slate-50 rounded-md border border-slate-200/80 space-y-3.5">
                <div className="text-[11.5px] font-bold text-[#0A4A8F] uppercase tracking-wide">
                  Eligibility Requirements &amp; Team Mode
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Entry Mode</label>
                    <select
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none cursor-pointer"
                      value={formState.participationMode}
                      onChange={(e) =>
                        setFormState({ ...formState, participationMode: e.target.value })
                      }
                    >
                      <option value="Individual">Individual</option>
                      <option value="Team">Team / Squad</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Gender Rule</label>
                    <select
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none cursor-pointer"
                      value={formState.eligibility.gender}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          eligibility: { ...formState.eligibility, gender: e.target.value },
                        })
                      }
                    >
                      <option value="All">All Genders</option>
                      <option value="Male">Boys Only</option>
                      <option value="Female">Girls Only</option>
                    </select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Age / Division Category
                    </label>
                    <select
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none cursor-pointer"
                      value={formState.eligibility.ageGroup}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          eligibility: { ...formState.eligibility, ageGroup: e.target.value },
                        })
                      }
                    >
                      {AGE_GROUP_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {formState.participationMode === 'Team' && (
                  <div className="grid grid-cols-2 gap-3 max-w-xs">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-700">Min Members</label>
                      <input
                        type="number"
                        min={1}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                        value={formState.minTeamSize}
                        onChange={(e) =>
                          setFormState({ ...formState, minTeamSize: Number(e.target.value) || 1 })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-700">Max Members</label>
                      <input
                        type="number"
                        min={formState.minTeamSize}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                        value={formState.maxTeamSize}
                        onChange={(e) =>
                          setFormState({ ...formState, maxTeamSize: Number(e.target.value) || 1 })
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Eligible Classes (Leave empty for All Classes)
                    </label>
                    {formState.eligibility.eligibleClasses.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormState({
                            ...formState,
                            eligibility: { ...formState.eligibility, eligibleClasses: [] },
                          })
                        }
                        className="text-[11px] font-semibold text-[#0A4A8F] hover:underline cursor-pointer"
                      >
                        Reset to All Classes
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {classes.map((cls) => {
                      const picked = formState.eligibility.eligibleClasses.includes(cls._id);
                      return (
                        <button
                          key={cls._id}
                          type="button"
                          onClick={() => toggleEligibleClass(cls._id)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition cursor-pointer ${
                            picked
                              ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#1A6EC4]'
                          }`}
                        >
                          {cls.grade}-{cls.section}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700">
                    Additional Eligibility Criteria Note
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. School ID mandatory; Minimum 75% attendance required"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                    value={formState.eligibility.customRequirement}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        eligibility: {
                          ...formState.eligibility,
                          customRequirement: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Dynamic Custom Input Fields */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[12px] font-bold text-[#0A4A8F] uppercase tracking-wide">
                      Custom Input Fields &amp; Dropdown Options
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Add text, number, date, dropdown select, radio, or checkbox questions for applicants
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addCustomField}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white rounded text-[11.5px] font-semibold transition cursor-pointer"
                  >
                    <Plus size={14} /> Add Input Field
                  </button>
                </div>

                <div className="space-y-2.5">
                  {formState.customFields.map((cf, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-md border border-slate-200/80 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <input
                          type="text"
                          placeholder="Field Label (e.g. T-Shirt Size, Topic)"
                          className="sm:col-span-4 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                          value={cf.label}
                          onChange={(e) => updateCustomField(idx, 'label', e.target.value)}
                        />
                        <select
                          className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none cursor-pointer"
                          value={cf.type}
                          onChange={(e) => updateCustomField(idx, 'type', e.target.value)}
                        >
                          {FIELD_TYPES.map((ft) => (
                            <option key={ft.value} value={ft.value}>
                              {ft.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Placeholder text"
                          className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] outline-none"
                          value={cf.placeholder}
                          onChange={(e) => updateCustomField(idx, 'placeholder', e.target.value)}
                        />
                        <div className="sm:col-span-2 flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cf.required}
                              onChange={(e) => updateCustomField(idx, 'required', e.target.checked)}
                            />
                            Req.
                          </label>
                          <button
                            type="button"
                            onClick={() => removeCustomField(idx)}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {['select', 'radio', 'checkbox'].includes(cf.type) && (
                        <input
                          type="text"
                          placeholder="Options (comma-separated, e.g. Small, Medium, Large, XL)"
                          className="w-full px-2.5 py-1.5 bg-white border border-[#1A6EC4]/40 rounded text-[12px] outline-none"
                          value={cf.optionsText || ''}
                          onChange={(e) => updateCustomField(idx, 'optionsText', e.target.value)}
                        />
                      )}
                    </div>
                  ))}
                  {formState.customFields.length === 0 && (
                    <div className="py-4 text-center text-[12px] text-slate-400 border border-dashed border-slate-200 rounded-md">
                      No custom fields added. Standard applicant details will still be collected.
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Configuration (Optional) */}
              <div className="p-4 bg-[#FFFBF0] rounded-md border border-[#F2A900]/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[12px] font-bold text-[#9a6b00] uppercase tracking-wide">
                      Registration Fee &amp; Payment (If Required)
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      Leave unchecked for free participation forms
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#F2A900]/50 rounded text-[12px] font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.paymentRequired}
                      onChange={(e) =>
                        setFormState({ ...formState, paymentRequired: e.target.checked })
                      }
                    />
                    Payment Required
                  </label>
                </div>

                {formState.paymentRequired && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Entry Fee Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-[13px] font-semibold"
                        value={formState.feeAmount}
                        onChange={(e) =>
                          setFormState({ ...formState, feeAmount: Number(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <label className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded text-[12px] font-semibold text-slate-700 cursor-pointer self-end">
                      <input
                        type="checkbox"
                        checked={formState.allowRazorpay}
                        onChange={(e) =>
                          setFormState({ ...formState, allowRazorpay: e.target.checked })
                        }
                      />
                      Allow Razorpay Online
                    </label>
                    <label className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded text-[12px] font-semibold text-slate-700 cursor-pointer self-end">
                      <input
                        type="checkbox"
                        checked={formState.allowUpiQr}
                        onChange={(e) =>
                          setFormState({ ...formState, allowUpiQr: e.target.checked })
                        }
                      />
                      Allow School UPI QR
                    </label>
                  </div>
                )}
              </div>

              {/* Instructions & Status */}
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-slate-700">
                    Instructions &amp; Guidelines for Participants
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Reporting time, kit/uniform dress code, required documents, rules..."
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px] outline-none resize-y"
                    value={formState.instructions}
                    onChange={(e) => setFormState({ ...formState, instructions: e.target.value })}
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isActive}
                    onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                  />
                  Form Active &amp; Accepting Registrations
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closeFormPage}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[12.5px] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white font-semibold text-[12.5px] rounded-md shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editingForm
                    ? 'Save Form Changes'
                    : 'Publish Participation Form'}
                </button>
              </div>
            </form>
        </DashboardPanel>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {standalone && (
        <>
          <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
                <ClipboardList size={19} />
              </div>
              <div className="min-w-0">
                <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
                  Event, Quiz &amp; Sports Participation Forms
                </h1>
                <p className="text-[12px] text-slate-500 truncate">
                  Create custom registration forms with posters, eligibility rules, and optional fee collection
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openFormPage(null)}
              className="px-3.5 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold transition inline-flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
            >
              <PlusCircle size={15} /> Create Participation Form
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiGradientCard
              variant="teal"
              title="Active Forms"
              value={`${stats.activeForms} Open`}
              subtitle={`${stats.totalForms} Total Created`}
              icon={ClipboardList}
            />
            <KpiGradientCard
              variant="royal"
              title="Total Registrations"
              value={stats.totalEntries}
              subtitle="Across All Events & Quizzes"
              icon={Users}
            />
            <KpiGradientCard
              variant="amber"
              title="Fee Collected"
              value={`₹${stats.totalCollected.toLocaleString('en-IN')}`}
              subtitle="Verified Event Fees"
              icon={IndianRupee}
            />
            <KpiGradientCard
              variant="coral"
              title="CATEGORIES"
              description="Manage Event, Quiz, and Sports registrations with eligibility checks"
              icon={ShieldCheck}
            />
          </div>
        </>
      )}

      <DashboardPanel
        title={`Participation Forms (${filteredForms.length})`}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              disabled={loading}
              className="p-1.5 border border-slate-200 bg-white rounded hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh forms"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            </button>
            <div className="relative w-44 sm:w-52">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                size={14}
              />
              <input
                type="text"
                placeholder="Search forms..."
                className="w-full pl-8 pr-3 py-1.5 bg-white rounded border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter forms by category"
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] text-slate-700 outline-none cursor-pointer"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Event">Event</option>
              <option value="Quiz">Quiz</option>
              <option value="Sports">Sports</option>
            </select>
            {!standalone && (
              <button
                type="button"
                onClick={() => openFormPage(null)}
                className="px-3 py-1.5 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <PlusCircle size={14} /> New Form
              </button>
            )}
          </div>
        }
      >
        {loading && forms.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-slate-500">
            Loading participation forms...
          </div>
        ) : filteredForms.length > 0 ? (
          <div className="overflow-x-auto custom-scrollbar -mx-4 md:-mx-5 -my-4 md:-my-5">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Form &amp; Branding</th>
                  <th className="py-3 px-4">Deadline &amp; Status</th>
                  <th className="py-3 px-4">Eligibility &amp; Mode</th>
                  <th className="py-3 px-4">Fee &amp; Fields</th>
                  <th className="py-3 px-4">Responses</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                {paginatedForms.items.map((f) => {
                  const isClosed = !f.isActive || toYmd(f.lastDate) < todayYmd;
                  const classCount = f.eligibility?.eligibleClasses?.length || 0;
                  return (
                    <tr key={f._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {f.logoUrl || f.posterUrl ? (
                            <img
                              src={f.logoUrl || f.posterUrl}
                              alt={f.title}
                              className="w-9 h-9 rounded-md object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-md bg-[#EBF3FC] text-[#0A4A8F] flex items-center justify-center shrink-0">
                              <ImageIcon size={16} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800">{f.title}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F]">
                                {f.category}
                              </span>
                              <span className="text-[10px] font-medium text-slate-500">
                                {f.audience}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 inline-flex items-center gap-1 tabular-nums">
                          <Calendar size={12} className="text-slate-400" />
                          Last: {formatDisplayDate(f.lastDate)}
                        </div>
                        <div>
                          <span
                            className={`inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              isClosed
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-[#26BFA3]/15 text-[#147a67]'
                            }`}
                          >
                            {!f.isActive ? 'Paused' : isClosed ? 'Closed' : 'Open'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[12px] font-medium text-slate-700">
                          {classCount > 0 ? `${classCount} Classes` : 'All Classes'} •{' '}
                          {f.eligibility?.gender || 'All'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {f.eligibility?.ageGroup || 'Open / All'} • {f.participationMode}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">
                          {f.paymentRequired ? `₹${f.feeAmount}` : 'Free'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {(f.customFields || []).length} Custom Field(s)
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openResponsesModal(f._id)}
                          disabled={loadingResponses}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[11.5px] font-semibold transition cursor-pointer"
                        >
                          <Eye size={13} /> {f.stats?.totalEntries || 0} Entries
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyShareLink(f._id)}
                            title="Copy registration link"
                            className="p-1.5 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openFormPage(f)}
                            title="Edit form"
                            className="p-1.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white transition cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteForm(f._id)}
                            title="Delete form"
                            className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination
              totalItems={filteredForms.length}
              currentPage={paginatedForms.currentPage}
              pageSize={formsPageSize}
              onPageChange={setFormsPage}
              onPageSizeChange={setFormsPageSize}
              itemLabel="forms"
            />
          </div>
        ) : (
          <div className="py-14 text-center space-y-2.5">
            <ClipboardList size={34} className="mx-auto text-slate-300" />
            <p className="text-[13.5px] font-semibold text-slate-600">
              No participation forms created yet
            </p>
            <p className="text-[12px] text-slate-400">
              Create custom forms for upcoming events, quizzes, or sports trials with eligibility and fee options.
            </p>
            <button
              type="button"
              onClick={() => openFormPage(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold cursor-pointer"
            >
              <PlusCircle size={15} /> Create Participation Form
            </button>
          </div>
        )}
      </DashboardPanel>

      {/* Responses & Roster Modal */}
      {responsesData && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[140] flex justify-center modal-overlay-safe"
          onClick={() => setResponsesData(null)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[16px] font-bold">
                  Responses — {responsesData.form.title} ({responsesData.entries.length})
                </h2>
                <p className="text-white/75 text-[11.5px]">
                  Review participant answers, verify UPI payments, export CSV, or print roster
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-2.5 py-1.5 bg-white/15 hover:bg-white/25 rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download size={13} /> CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printDocumentElement(
                      'printable-participation-roster',
                      `${responsesData.form.title} - Participant Roster`
                    )
                  }
                  className="px-2.5 py-1.5 bg-[#26BFA3] hover:bg-[#20a78e] rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer size={13} /> Print Roster
                </button>
                <button
                  type="button"
                  onClick={() => setResponsesData(null)}
                  className="p-1.5 hover:bg-white/15 rounded cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
              <div id="printable-participation-roster" className="space-y-4">
                <div className="hidden print:block">
                  <DocumentHeader
                    schoolConfig={schoolConfig}
                    docType="PARTICIPANT ROSTER"
                    docDate={new Date().toLocaleDateString()}
                    statusLabel={responsesData.form.category}
                  />
                </div>

                {responsesData.entries.length > 0 ? (
                  <div className="overflow-x-auto border border-slate-200 rounded-md">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                          <th className="py-2.5 px-3">Participant / Team</th>
                          <th className="py-2.5 px-3">Contact &amp; Class</th>
                          <th className="py-2.5 px-3">Custom Answers</th>
                          <th className="py-2.5 px-3">Payment</th>
                          <th className="py-2.5 px-3">Approval</th>
                          <th className="py-2.5 px-3 text-right no-print">Verify / Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80 text-[12px]">
                        {responsesData.entries.map((entry) => (
                          <tr key={entry._id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-800">
                                {entry.participantName}
                              </div>
                              {entry.teamName && (
                                <div className="text-[11px] text-[#0A4A8F] font-semibold">
                                  Team: {entry.teamName} ({(entry.teamMembers || []).length} members)
                                </div>
                              )}
                              {entry.institutionName && (
                                <div className="text-[10.5px] text-slate-400">
                                  {entry.institutionName}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="text-slate-700 font-medium">
                                {entry.className || 'Guest'} {entry.rollNum ? `• #${entry.rollNum}` : ''}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {entry.participantPhone || entry.participantEmail || '—'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap gap-1">
                                {(responsesData.form.customFields || []).map((cf) => {
                                  const raw = entry.customResponses?.[cf.key];
                                  const display = Array.isArray(raw) ? raw.join(', ') : raw;
                                  if (!display) return null;
                                  return (
                                    <span
                                      key={cf.key}
                                      className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10.5px]"
                                    >
                                      <b>{cf.label}:</b> {display}
                                    </span>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {entry.payment?.required ? (
                                <div>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                      entry.payment.status === 'Paid'
                                        ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                        : 'bg-[#FFFBF0] text-[#9a6b00] border border-[#F2A900]/40'
                                    }`}
                                  >
                                    {entry.payment.status} • ₹{entry.payment.amount}
                                  </span>
                                  <div className="text-[10px] text-slate-400 mt-0.5">
                                    {entry.payment.razorpayPaymentId ||
                                      entry.payment.upiTransactionRef ||
                                      entry.payment.method}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-500">Free</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                  entry.approvalStatus === 'Approved'
                                    ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                    : entry.approvalStatus === 'Rejected'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-[#EBF3FC] text-[#0A4A8F]'
                                }`}
                              >
                                {entry.approvalStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                              <div className="inline-flex items-center gap-1">
                                {entry.payment?.required && entry.payment.status !== 'Paid' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleEntryStatusUpdate(entry._id, {
                                        paymentStatus: 'Paid',
                                        approvalStatus: 'Approved',
                                      })
                                    }
                                    className="px-2 py-1 rounded bg-[#26BFA3]/15 text-[#147a67] hover:bg-[#26BFA3] hover:text-white text-[10.5px] font-semibold cursor-pointer"
                                  >
                                    Verify Paid
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleEntryStatusUpdate(entry._id, {
                                      approvalStatus: 'Approved',
                                    })
                                  }
                                  title="Approve entry"
                                  className="p-1 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white cursor-pointer"
                                >
                                  <CheckCircle size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleEntryStatusUpdate(entry._id, {
                                      approvalStatus: 'Rejected',
                                    })
                                  }
                                  title="Reject entry"
                                  className="p-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
                                >
                                  <XCircle size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-12 text-center text-[13px] text-slate-400">
                    No participants have submitted responses for this form yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParticipationFormsManager;
