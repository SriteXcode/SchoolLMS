'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, safeStorage } from '@/lib/routerCompat';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  ClipboardList,
  Calendar,
  Clock,
  MapPin,
  Users,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  CreditCard,
  QrCode,
  Plus,
  Trash2,
  RefreshCw,
  LogIn,
} from 'lucide-react';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import { loadRazorpayScript } from '@/utils/razorpay';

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

const ParticipationPortal = () => {
  const { id: routeFormId } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      setUser(JSON.parse(safeStorage.getItem('user')) || null);
    } catch {
      setUser(null);
    }
  }, []);

  const [tab, setTab] = useState('browse'); // 'browse' | 'my'
  const [forms, setForms] = useState([]);
  const [myEntries, setMyEntries] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  // Selected form detail state
  const [activeFormPayload, setActiveFormPayload] = useState(null); // { form, eligibilityCheck, hasSubmitted, existingEntry, schoolConfig }
  const [requiresLoginMeta, setRequiresLoginMeta] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Submission Form State
  const [guestInfo, setGuestInfo] = useState({
    participantName: '',
    participantEmail: '',
    participantPhone: '',
    className: '',
    institutionName: '',
  });
  const [teamName, setTeamName] = useState('');
  const [teamMembers, setTeamMembers] = useState([{ name: '', rollOrClass: '', phone: '' }]);
  const [customResponses, setCustomResponses] = useState({});
  const [paymentMode, setPaymentMode] = useState('Razorpay'); // 'Razorpay' | 'UPI_QR'
  const [upiQrData, setUpiQrData] = useState(null);
  const [upiTransactionRef, setUpiTransactionRef] = useState('');
  const [loadingQr, setLoadingQr] = useState(false);

  const openSingleForm = async (formId) => {
    try {
      setLoading(true);
      setRequiresLoginMeta(null);
      setUpiQrData(null);
      setUpiTransactionRef('');
      const res = await axios.get(`/participation/forms/${formId}/public`);
      const payload = res.data;
      setActiveFormPayload(payload);

      const minTeam = Math.max(1, payload.form?.minTeamSize || 1);
      setTeamMembers(
        Array.from({ length: minTeam }, () => ({ name: '', rollOrClass: '', phone: '' }))
      );
      setTeamName('');
      setCustomResponses({});
      setPaymentMode(payload.form?.allowRazorpay !== false ? 'Razorpay' : 'UPI_QR');
    } catch (error) {
      if (error.response?.status === 401 && error.response?.data?.requiresLogin) {
        setRequiresLoginMeta(error.response.data);
        setActiveFormPayload(null);
      } else {
        toast.error(error.response?.data?.message || 'Unable to load participation form');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const loadFeed = async () => {
      if (routeFormId) {
        await openSingleForm(routeFormId);
        return;
      }
      try {
        setLoading(true);
        const requests = [axios.get('/participation/forms/public')];
        if (user) {
          requests.push(axios.get('/participation/my-submissions').catch(() => ({ data: [] })));
        }
        const [formsRes, myRes] = await Promise.all(requests);
        if (!mounted) return;
        setForms(Array.isArray(formsRes.data) ? formsRes.data : []);
        if (myRes) setMyEntries(Array.isArray(myRes.data) ? myRes.data : []);
      } catch {
        if (mounted) toast.error('Failed to load participation forms');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadFeed();
    return () => {
      mounted = false;
    };
  }, [routeFormId, refreshTick, user]);

  const filteredForms = useMemo(
    () => forms.filter((f) => categoryFilter === 'All' || f.category === categoryFilter),
    [forms, categoryFilter]
  );

  const handleCheckboxToggle = (fieldKey, opt) => {
    setCustomResponses((prev) => {
      const curr = Array.isArray(prev[fieldKey]) ? prev[fieldKey] : [];
      const next = curr.includes(opt) ? curr.filter((x) => x !== opt) : [...curr, opt];
      return { ...prev, [fieldKey]: next };
    });
  };

  const handleGenerateUpiQr = async () => {
    if (!activeFormPayload?.form?._id) return;
    setLoadingQr(true);
    try {
      const res = await axios.post(`/participation/forms/${activeFormPayload.form._id}/upi-qr`);
      setUpiQrData(res.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to generate UPI QR');
    } finally {
      setLoadingQr(false);
    }
  };

  const validateClientSubmission = (form) => {
    if (!user || user.role !== 'Student') {
      if (!guestInfo.participantName.trim()) {
        toast.error('Please enter participant full name');
        return false;
      }
    }
    if (form.participationMode === 'Team') {
      const filledMembers = teamMembers.filter((m) => m.name.trim());
      if (filledMembers.length < form.minTeamSize || filledMembers.length > form.maxTeamSize) {
        toast.error(`Please enter between ${form.minTeamSize} and ${form.maxTeamSize} team members`);
        return false;
      }
    }
    for (const cf of form.customFields || []) {
      const val = customResponses[cf.key];
      if (cf.type === 'checkbox') {
        if (cf.required && (!Array.isArray(val) || val.length === 0)) {
          toast.error(`Please select at least one option for "${cf.label}"`);
          return false;
        }
      } else if (cf.required && !String(val || '').trim()) {
        toast.error(`"${cf.label}" is required`);
        return false;
      }
    }
    return true;
  };

  const postEntrySubmission = async (form, extraPaymentPayload = {}) => {
    const res = await axios.post(`/participation/forms/${form._id}/submit`, {
      ...guestInfo,
      teamName,
      teamMembers: form.participationMode === 'Team' ? teamMembers.filter((m) => m.name.trim()) : [],
      customResponses,
      ...extraPaymentPayload,
    });
    toast.success('Participation registered successfully!');
    setActiveFormPayload((prev) =>
      prev ? { ...prev, hasSubmitted: true, existingEntry: res.data } : prev
    );
    setRefreshTick((t) => t + 1);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    const form = activeFormPayload?.form;
    if (!form) return;
    if (!validateClientSubmission(form)) return;

    if (!form.paymentRequired || form.feeAmount <= 0) {
      setSubmitting(true);
      try {
        await postEntrySubmission(form, { paymentMethod: 'Free' });
      } catch (error) {
        toast.error(error.response?.data?.message || 'Registration failed');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (paymentMode === 'UPI_QR') {
      if (!upiTransactionRef.trim() || upiTransactionRef.trim().length < 6) {
        toast.error('Enter the UPI Transaction / UTR Reference after scanning QR');
        return;
      }
      setSubmitting(true);
      try {
        await postEntrySubmission(form, {
          paymentMethod: 'UPI_QR',
          upiTransactionRef: upiTransactionRef.trim(),
        });
      } catch (error) {
        toast.error(error.response?.data?.message || 'Registration failed');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Razorpay Online Checkout
    setSubmitting(true);
    try {
      const sdkOk = await loadRazorpayScript();
      if (!sdkOk || !window.Razorpay) {
        toast.error('Unable to load Razorpay Checkout');
        setSubmitting(false);
        return;
      }

      const orderRes = await axios.post(`/participation/forms/${form._id}/razorpay-order`);
      const { orderId, amount, currency, keyId } = orderRes.data;

      const rzp = new window.Razorpay({
        key: keyId,
        amount,
        currency: currency || 'INR',
        name: activeFormPayload.schoolConfig?.name || 'Event Registration',
        description: `${form.title} (${form.category})`,
        order_id: orderId,
        prefill: {
          name: user?.name || guestInfo.participantName,
          email: user?.email || guestInfo.participantEmail,
          contact: user?.phone || guestInfo.participantPhone,
        },
        theme: { color: '#0A4A8F' },
        handler: async (response) => {
          try {
            await postEntrySubmission(form, {
              paymentMethod: 'Razorpay',
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
          } catch (err) {
            toast.error(err.response?.data?.message || 'Payment verification failed');
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      });
      rzp.open();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not initiate payment');
      setSubmitting(false);
    }
  };

  if (loading && !activeFormPayload && forms.length === 0 && !requiresLoginMeta) {
    return (
      <div className="min-h-[340px] flex items-center justify-center text-[13px] font-semibold text-slate-500">
        <RefreshCw size={16} className="animate-spin text-[#1A6EC4] mr-2" />
        Loading participation portal...
      </div>
    );
  }

  if (requiresLoginMeta) {
    return (
      <div className="max-w-lg mx-auto py-12 px-4">
        <DashboardPanel title="Student Login Required">
          <div className="text-center space-y-4 py-4">
            {requiresLoginMeta.logoUrl && (
              <img
                src={requiresLoginMeta.logoUrl}
                alt={requiresLoginMeta.title}
                className="w-16 h-16 rounded-md object-contain mx-auto border border-slate-200 p-1"
              />
            )}
            <h2 className="text-[16px] font-bold text-slate-800">{requiresLoginMeta.title}</h2>
            <p className="text-[12.5px] text-slate-500">
              {requiresLoginMeta.message}
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn size={15} /> Go to Login
            </button>
          </div>
        </DashboardPanel>
      </div>
    );
  }

  // Active Form Registration View
  if (activeFormPayload?.form) {
    const { form, eligibilityCheck, hasSubmitted, existingEntry } = activeFormPayload;
    const isBlocked = !eligibilityCheck?.eligible || hasSubmitted;

    return (
      <div className={routeFormId ? 'max-w-4xl mx-auto px-4 py-6 space-y-4' : 'space-y-4'}>
        {!routeFormId && (
          <button
            type="button"
            onClick={() => setActiveFormPayload(null)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0A4A8F] hover:underline cursor-pointer"
          >
            <ArrowLeft size={15} /> Back to All Participation Forms
          </button>
        )}

        <div className="bg-white rounded-md border border-slate-200/90 shadow-xs overflow-hidden">
          {form.posterUrl && (
            <div className="w-full max-h-64 overflow-hidden bg-slate-100 border-b border-slate-200">
              <img
                src={form.posterUrl}
                alt={form.title}
                className="w-full h-56 sm:h-64 object-cover"
              />
            </div>
          )}

          <div className="p-5 space-y-5">
            {/* Title & Logo Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3.5">
                {form.logoUrl && (
                  <img
                    src={form.logoUrl}
                    alt="Event Logo"
                    className="w-14 h-14 rounded-md object-contain border border-slate-200 p-1 bg-white shrink-0"
                  />
                )}
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] text-[10.5px] font-bold uppercase">
                      {form.category}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10.5px] font-semibold">
                      {form.participationMode}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                        eligibilityCheck?.eligible
                          ? 'bg-[#26BFA3]/15 text-[#147a67]'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      Last Date: {formatDisplayDate(form.lastDate)}
                    </span>
                  </div>
                  <h1 className="text-[20px] font-bold text-slate-800 mt-1">{form.title}</h1>
                  <div className="flex flex-wrap items-center gap-4 text-[12px] text-slate-500 mt-1.5">
                    {form.eventDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={13} /> {formatDisplayDate(form.eventDate)}
                      </span>
                    )}
                    {form.eventTime && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} /> {form.eventTime}
                      </span>
                    )}
                    {form.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} /> {form.venue}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <div className="text-[11px] font-semibold text-slate-400 uppercase">Entry Fee</div>
                <div className="text-[18px] font-bold text-[#0A4A8F]">
                  {form.paymentRequired ? `₹${form.feeAmount}` : 'Free'}
                </div>
                {eligibilityCheck?.remainingSeats !== null && (
                  <div className="text-[11px] text-slate-500">
                    {eligibilityCheck.remainingSeats} seats left
                  </div>
                )}
              </div>
            </div>

            {/* Eligibility & Instructions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="p-3.5 bg-[#EBF3FC]/60 rounded-md border border-[#1A6EC4]/25 space-y-1.5">
                <div className="text-[11px] font-bold text-[#0A4A8F] uppercase tracking-wide flex items-center gap-1.5">
                  <ShieldCheck size={14} /> Eligibility Requirements
                </div>
                <div className="text-[12px] text-slate-700 space-y-1">
                  <div>
                    <b>Classes:</b>{' '}
                    {form.eligibility?.eligibleClasses?.length > 0
                      ? form.eligibility.eligibleClasses
                          .map((c) => `${c.grade}-${c.section}`)
                          .join(', ')
                      : 'All Classes'}
                  </div>
                  <div>
                    <b>Gender:</b> {form.eligibility?.gender || 'All'} • <b>Age/Group:</b>{' '}
                    {form.eligibility?.ageGroup || 'Open / All'}
                  </div>
                  {form.eligibility?.customRequirement && (
                    <div>
                      <b>Note:</b> {form.eligibility.customRequirement}
                    </div>
                  )}
                </div>
              </div>

              {form.instructions && (
                <div className="p-3.5 bg-[#FFFBF0] rounded-md border border-[#F2A900]/40 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#9a6b00] uppercase tracking-wide">
                    Instructions &amp; Rules
                  </div>
                  <p className="text-[12px] text-slate-700 whitespace-pre-line leading-relaxed">
                    {form.instructions}
                  </p>
                </div>
              )}
            </div>

            {hasSubmitted ? (
              <div className="p-5 bg-[#26BFA3]/10 border border-[#26BFA3]/40 rounded-md flex items-start gap-3">
                <CheckCircle2 className="text-[#147a67] shrink-0 mt-0.5" size={20} />
                <div className="space-y-1 text-[12.5px]">
                  <div className="font-bold text-[#147a67]">Registration Confirmed!</div>
                  <p className="text-slate-600">
                    Submitted for <b>{existingEntry?.participantName}</b> — Approval Status:{' '}
                    <b>{existingEntry?.approvalStatus || 'Submitted'}</b>
                    {existingEntry?.payment?.required
                      ? ` • Payment: ${existingEntry.payment.status} (₹${existingEntry.payment.amount})`
                      : ''}
                  </p>
                </div>
              </div>
            ) : !eligibilityCheck?.eligible ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-md flex items-start gap-3 text-rose-700 text-[12.5px]">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <div>
                  <b>Registration Unavailable:</b> {eligibilityCheck?.reason}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitForm} className="space-y-4">
                {/* Guest Fields (shown for non-student Open entries) */}
                {(!user || user.role !== 'Student') && (
                  <div className="p-4 bg-slate-50 rounded-md border border-slate-200/80 space-y-3">
                    <div className="text-[11.5px] font-bold text-[#0A4A8F] uppercase">
                      Participant Information
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Full Name *"
                        className="px-3 py-2 bg-white border border-slate-200 rounded text-[13px] outline-none"
                        value={guestInfo.participantName}
                        onChange={(e) =>
                          setGuestInfo({ ...guestInfo, participantName: e.target.value })
                        }
                      />
                      <input
                        type="text"
                        required
                        placeholder="Phone Number *"
                        className="px-3 py-2 bg-white border border-slate-200 rounded text-[13px] outline-none"
                        value={guestInfo.participantPhone}
                        onChange={(e) =>
                          setGuestInfo({ ...guestInfo, participantPhone: e.target.value })
                        }
                      />
                      <input
                        type="email"
                        placeholder="Email Address"
                        className="px-3 py-2 bg-white border border-slate-200 rounded text-[13px] outline-none"
                        value={guestInfo.participantEmail}
                        onChange={(e) =>
                          setGuestInfo({ ...guestInfo, participantEmail: e.target.value })
                        }
                      />
                      <input
                        type="text"
                        placeholder="Class / School Name"
                        className="px-3 py-2 bg-white border border-slate-200 rounded text-[13px] outline-none"
                        value={guestInfo.institutionName}
                        onChange={(e) =>
                          setGuestInfo({ ...guestInfo, institutionName: e.target.value })
                        }
                      />
                    </div>
                  </div>
                )}

                {/* Team Details */}
                {form.participationMode === 'Team' && (
                  <div className="p-4 bg-slate-50 rounded-md border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-bold text-[#0A4A8F] uppercase">
                        Team Roster ({form.minTeamSize}–{form.maxTeamSize} Members)
                      </span>
                      {teamMembers.length < form.maxTeamSize && (
                        <button
                          type="button"
                          onClick={() =>
                            setTeamMembers((prev) => [
                              ...prev,
                              { name: '', rollOrClass: '', phone: '' },
                            ])
                          }
                          className="px-2.5 py-1 bg-[#EBF3FC] text-[#0A4A8F] rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus size={13} /> Add Member
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Team / Squad Name *"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded text-[13px] outline-none"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                    />
                    <div className="space-y-2">
                      {teamMembers.map((tm, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            required={idx < form.minTeamSize}
                            placeholder={`Member ${idx + 1} Name *`}
                            className="sm:col-span-5 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                            value={tm.name}
                            onChange={(e) =>
                              setTeamMembers((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row
                                )
                              )
                            }
                          />
                          <input
                            type="text"
                            placeholder="Roll No / Class"
                            className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                            value={tm.rollOrClass}
                            onChange={(e) =>
                              setTeamMembers((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, rollOrClass: e.target.value } : row
                                )
                              )
                            }
                          />
                          <input
                            type="text"
                            placeholder="Phone"
                            className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                            value={tm.phone}
                            onChange={(e) =>
                              setTeamMembers((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, phone: e.target.value } : row
                                )
                              )
                            }
                          />
                          {teamMembers.length > form.minTeamSize && (
                            <button
                              type="button"
                              onClick={() =>
                                setTeamMembers((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="sm:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dynamic Custom Input Fields */}
                {(form.customFields || []).length > 0 && (
                  <div className="space-y-3.5">
                    <div className="text-[11.5px] font-bold text-[#0A4A8F] uppercase tracking-wide">
                      Application Questions
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {form.customFields.map((cf) => (
                        <div
                          key={cf.key}
                          className={`space-y-1 ${
                            ['textarea', 'checkbox', 'radio'].includes(cf.type)
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <label className="text-[12px] font-semibold text-slate-700">
                            {cf.label} {cf.required ? '*' : ''}
                          </label>

                          {cf.type === 'select' ? (
                            <select
                              required={cf.required}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px] cursor-pointer"
                              value={customResponses[cf.key] || ''}
                              onChange={(e) =>
                                setCustomResponses({ ...customResponses, [cf.key]: e.target.value })
                              }
                            >
                              <option value="">-- Select {cf.label} --</option>
                              {(cf.options || []).map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : cf.type === 'radio' ? (
                            <div className="flex flex-wrap gap-2 pt-0.5">
                              {(cf.options || []).map((opt) => (
                                <label
                                  key={opt}
                                  className={`px-3 py-1.5 rounded border text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                                    customResponses[cf.key] === opt
                                      ? 'bg-[#EBF3FC] border-[#0A4A8F] text-[#0A4A8F] font-semibold'
                                      : 'bg-white border-slate-200 text-slate-700'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={cf.key}
                                    value={opt}
                                    checked={customResponses[cf.key] === opt}
                                    onChange={(e) =>
                                      setCustomResponses({
                                        ...customResponses,
                                        [cf.key]: e.target.value,
                                      })
                                    }
                                  />
                                  {opt}
                                </label>
                              ))}
                            </div>
                          ) : cf.type === 'checkbox' ? (
                            <div className="flex flex-wrap gap-2 pt-0.5">
                              {(cf.options || []).map((opt) => {
                                const checked =
                                  Array.isArray(customResponses[cf.key]) &&
                                  customResponses[cf.key].includes(opt);
                                return (
                                  <label
                                    key={opt}
                                    className={`px-3 py-1.5 rounded border text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                                      checked
                                        ? 'bg-[#EBF3FC] border-[#0A4A8F] text-[#0A4A8F] font-semibold'
                                        : 'bg-white border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => handleCheckboxToggle(cf.key, opt)}
                                    />
                                    {opt}
                                  </label>
                                );
                              })}
                            </div>
                          ) : cf.type === 'textarea' ? (
                            <textarea
                              rows={3}
                              required={cf.required}
                              placeholder={cf.placeholder || ''}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                              value={customResponses[cf.key] || ''}
                              onChange={(e) =>
                                setCustomResponses({ ...customResponses, [cf.key]: e.target.value })
                              }
                            />
                          ) : (
                            <input
                              type={cf.type || 'text'}
                              required={cf.required}
                              placeholder={cf.placeholder || ''}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md focus:border-[#1A6EC4] outline-none text-[13px]"
                              value={customResponses[cf.key] || ''}
                              onChange={(e) =>
                                setCustomResponses({ ...customResponses, [cf.key]: e.target.value })
                              }
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Payment Section if Required */}
                {form.paymentRequired && form.feeAmount > 0 && (
                  <div className="p-4 bg-[#FFFBF0] rounded-md border border-[#F2A900]/45 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <div className="text-[12px] font-bold text-[#9a6b00] uppercase">
                          Registration Fee Payment — ₹{form.feeAmount}
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Choose a payment method to complete your registration
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {form.allowRazorpay !== false && (
                          <button
                            type="button"
                            onClick={() => setPaymentMode('Razorpay')}
                            className={`px-3 py-1.5 rounded text-[11.5px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                              paymentMode === 'Razorpay'
                                ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            <CreditCard size={13} /> Razorpay Online
                          </button>
                        )}
                        {form.allowUpiQr !== false && (
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMode('UPI_QR');
                              if (!upiQrData) handleGenerateUpiQr();
                            }}
                            className={`px-3 py-1.5 rounded text-[11.5px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                              paymentMode === 'UPI_QR'
                                ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            <QrCode size={13} /> School UPI QR
                          </button>
                        )}
                      </div>
                    </div>

                    {paymentMode === 'UPI_QR' && (
                      <div className="p-3 bg-white rounded border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
                        {loadingQr ? (
                          <div className="text-[12px] text-slate-500">Generating QR...</div>
                        ) : upiQrData ? (
                          <>
                            <img
                              src={upiQrData.qrDataUrl}
                              alt="UPI QR"
                              className="w-36 h-36 border border-slate-200 rounded p-1 shrink-0"
                            />
                            <div className="flex-1 space-y-2 w-full">
                              <div className="text-[12px] font-semibold text-slate-700">
                                Scan &amp; Pay <b>₹{upiQrData.amount}</b> to{' '}
                                <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                                  {upiQrData.upiId}
                                </code>
                              </div>
                              <input
                                type="text"
                                placeholder="Enter 12-digit UPI Transaction / UTR Reference *"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                                value={upiTransactionRef}
                                onChange={(e) => setUpiTransactionRef(e.target.value)}
                              />
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={handleGenerateUpiQr}
                            className="px-3 py-1.5 bg-[#0A4A8F] text-white rounded text-[12px] font-semibold cursor-pointer"
                          >
                            Load UPI QR Code
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting || isBlocked}
                    className="px-6 py-2.5 bg-[#26BFA3] hover:bg-[#20a78e] text-white font-semibold text-[13px] rounded-md shadow-xs transition cursor-pointer disabled:opacity-60"
                  >
                    {submitting
                      ? 'Submitting...'
                      : form.paymentRequired && paymentMode === 'Razorpay'
                      ? `Pay ₹${form.feeAmount} & Register`
                      : 'Submit Participation Form'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Student / Browse Portal View
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <ClipboardList size={19} />
          </div>
          <div>
            <h1 className="text-[18px] font-bold text-slate-800 tracking-tight">
              Events, Quizzes &amp; Sports Participation
            </h1>
            <p className="text-[12px] text-slate-500">
              Browse open competitions, check eligibility, and submit your participation forms
            </p>
          </div>
        </div>
        <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-3 py-1.5 rounded text-[12px] font-semibold cursor-pointer ${
              tab === 'browse' ? 'bg-[#0A4A8F] text-white' : 'text-slate-600'
            }`}
          >
            Open Forms ({forms.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('my')}
            className={`px-3 py-1.5 rounded text-[12px] font-semibold cursor-pointer ${
              tab === 'my' ? 'bg-[#0A4A8F] text-white' : 'text-slate-600'
            }`}
          >
            My Registrations ({myEntries.length})
          </button>
        </div>
      </div>

      {tab === 'browse' ? (
        <DashboardPanel
          title="Available Participation Forms"
          rightSlot={
            <select
              aria-label="Filter forms by category"
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] outline-none cursor-pointer"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Event">Events</option>
              <option value="Quiz">Quizzes</option>
              <option value="Sports">Sports</option>
            </select>
          }
        >
          {filteredForms.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredForms.map((f) => (
                <div
                  key={f._id}
                  className="bg-white rounded-md border border-slate-200/90 overflow-hidden flex flex-col justify-between hover:border-[#1A6EC4] transition shadow-2xs"
                >
                  <div>
                    {f.posterUrl && (
                      <img
                        src={f.posterUrl}
                        alt={f.title}
                        className="w-full h-36 object-cover border-b border-slate-100"
                      />
                    )}
                    <div className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] text-[10px] font-bold uppercase">
                          {f.category}
                        </span>
                        <span className="text-[11px] font-bold text-[#0A4A8F]">
                          {f.paymentRequired ? `₹${f.feeAmount}` : 'Free'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {f.logoUrl && (
                          <img
                            src={f.logoUrl}
                            alt=""
                            className="w-8 h-8 rounded object-contain border border-slate-200 shrink-0"
                          />
                        )}
                        <h3 className="text-[14.5px] font-bold text-slate-800 line-clamp-2">
                          {f.title}
                        </h3>
                      </div>
                      <div className="text-[11.5px] text-slate-500 space-y-1">
                        <div>Last Date: {formatDisplayDate(f.lastDate)}</div>
                        {f.venue && <div>Venue: {f.venue}</div>}
                        <div>
                          Group: {f.eligibility?.ageGroup || 'Open'} • {f.participationMode}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                    {f.hasSubmitted ? (
                      <span className="text-[11.5px] font-semibold text-[#147a67]">
                        ✓ Already Registered
                      </span>
                    ) : !f.eligibilityCheck?.eligible ? (
                      <span className="text-[11px] font-semibold text-rose-600 truncate">
                        {f.eligibilityCheck?.reason}
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#147a67]">Eligible</span>
                    )}
                    <button
                      type="button"
                      onClick={() => openSingleForm(f._id)}
                      className="px-3 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-[11.5px] font-semibold shrink-0 cursor-pointer"
                    >
                      {f.hasSubmitted ? 'View Status' : 'Open Form'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-[13px] text-slate-400">
              No participation forms are currently open.
            </div>
          )}
        </DashboardPanel>
      ) : (
        <DashboardPanel title={`My Submitted Registrations (${myEntries.length})`}>
          {myEntries.length > 0 ? (
            <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Event / Form</th>
                    <th className="py-3 px-4">Submitted On</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                  {myEntries.map((entry) => (
                    <tr key={entry._id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">
                          {entry.form?.title || 'Event Form'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {entry.form?.category} {entry.teamName ? `• Team ${entry.teamName}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {formatDisplayDate(entry.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        {entry.payment?.required
                          ? `${entry.payment.status} (₹${entry.payment.amount})`
                          : 'Free'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EBF3FC] text-[#0A4A8F] text-[11px] font-semibold">
                          {entry.approvalStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-[13px] text-slate-400">
              You have not submitted any participation forms yet.
            </div>
          )}
        </DashboardPanel>
      )}
    </div>
  );
};

export default ParticipationPortal;
