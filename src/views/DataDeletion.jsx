'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Trash2,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Send,
  ShieldAlert,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function DataDeletionView() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('code') || '';

  const [lookupCode, setLookupCode] = useState(initialCode);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [statusRecord, setStatusRecord] = useState(null);

  const [formData, setFormData] = useState({
    requesterName: '',
    email: '',
    phone: '',
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);

  const fetchStatus = async (codeToCheck) => {
    const trimmed = String(codeToCheck || '').trim();
    if (!trimmed) return;
    setLookupLoading(true);
    setLookupError('');
    setStatusRecord(null);

    try {
      const res = await fetch(
        `/api/whatsapp/data-deletion?code=${encodeURIComponent(trimmed)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data?.error || 'Request not found.');
      } else {
        setStatusRecord(data);
      }
    } catch {
      setLookupError('Unable to check deletion status right now.');
    } finally {
      setLookupLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setLookupCode(initialCode);
      fetchStatus(initialCode);
    }
  }, [initialCode]);

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    if (!lookupCode.trim()) {
      toast.error('Enter a confirmation code');
      return;
    }
    fetchStatus(lookupCode);
  };

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email.trim() && !formData.phone.trim()) {
      toast.error('Please enter your email or WhatsApp phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/privacy/data-deletion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || 'Submission failed');
        return;
      }

      setCreatedResult(data);
      setLookupCode(data.confirmationCode);
      fetchStatus(data.confirmationCode);
      setFormData({ requesterName: '', email: '', phone: '', reason: '' });
      toast.success('Data deletion request submitted.');
    } catch {
      toast.error('Network error while submitting request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F5F8] text-slate-800 flex flex-col">
      {/* Banner */}
      <section className="bg-[#0A4A8F] text-white border-b-4 border-[#F2A900]">
        <div className="max-w-4xl mx-auto px-6 py-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#F2A900] text-xs font-semibold uppercase tracking-wider mb-3">
            <Trash2 size={14} /> Meta &amp; WhatsApp Compliance
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            User Data Deletion &amp; Status Portal
          </h1>
          <p className="text-sm text-white/80 mt-2 max-w-2xl leading-relaxed">
            Instructions for deleting your personal and WhatsApp messaging data from
            EduManage Pro, plus real-time confirmation code tracking.
          </p>
        </div>
      </section>

      <main className="max-w-4xl w-full mx-auto px-6 py-8 space-y-6 flex-1">
        {/* Status Checker */}
        <section className="bg-white rounded-md border border-slate-200 p-6 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <Search size={18} className="text-[#1A6EC4]" />
            <h2 className="text-base md:text-lg font-bold text-slate-900">
              Check Data Deletion Status
            </h2>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            If you initiated deletion via Meta/WhatsApp settings or this portal, enter
            your confirmation code below.
          </p>
          <form onSubmit={handleLookupSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="e.g. DEL-A1B2C3D4E5F6"
              className="flex-1 px-3.5 py-2 rounded border border-slate-300 text-sm focus:outline-none focus:border-[#1A6EC4]"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2 rounded bg-[#0A4A8F] hover:bg-[#1A6EC4] disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {lookupLoading ? 'Checking...' : 'Check Status'}
            </button>
          </form>

          {lookupError && (
            <div className="mt-4 p-3.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{lookupError}</span>
            </div>
          )}

          {statusRecord && (
            <div className="mt-4 p-4 rounded bg-[#F0F7FF] border border-[#CFE4FB] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  Confirmation Code:{' '}
                  <span className="text-slate-900 font-bold">
                    {statusRecord.confirmationCode}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white border border-[#CFE4FB] text-[#0A4A8F] capitalize">
                  {statusRecord.status === 'completed' ? (
                    <CheckCircle2 size={14} className="text-emerald-600" />
                  ) : (
                    <Clock size={14} className="text-amber-600" />
                  )}
                  {statusRecord.status}
                </span>
              </div>
              <p className="text-xs text-slate-700">{statusRecord.notes}</p>
              <div className="text-[11px] text-slate-500 flex flex-wrap gap-4 pt-1">
                <span>
                  Requested:{' '}
                  {new Date(statusRecord.requestedAt).toLocaleString()}
                </span>
                <span>
                  Source:{' '}
                  {statusRecord.source === 'meta_callback'
                    ? 'Meta / WhatsApp Callback'
                    : 'Self-Service Portal'}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Instructions */}
        <section className="bg-white rounded-md border border-slate-200 p-6 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert size={18} className="text-[#1A6EC4]" />
            <h2 className="text-base md:text-lg font-bold text-slate-900">
              How to Delete Your Data
            </h2>
          </div>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-slate-600 leading-relaxed">
            <li>
              <strong>Via Meta / Facebook / WhatsApp Account Settings:</strong> Go to
              your Meta Account Settings → Apps and Websites → select{' '}
              <strong>EduManage Pro</strong> → click <strong>Remove</strong> and
              select <strong>Send Data Deletion Request</strong>. Meta automatically
              calls our Data Deletion Callback URL and provides you a status link and
              confirmation code.
            </li>
            <li>
              <strong>Via Self-Service Form (Below):</strong> Submit your registered
              email or WhatsApp phone number below to queue removal of your WhatsApp
              contact logs and non-statutory portal profile data.
            </li>
            <li>
              <strong>Processing Timeline:</strong> Verified deletion requests are
              processed within <strong>7 business days</strong>, except where
              school academic or financial records must be retained under applicable
              education regulations.
            </li>
          </ol>
        </section>

        {/* Self-Service Form */}
        <section className="bg-white rounded-md border border-slate-200 p-6 shadow-2xs">
          <h2 className="text-base md:text-lg font-bold text-slate-900 mb-1">
            Submit a Data Deletion Request
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Provide your registered email address and/or WhatsApp phone number.
          </p>

          {createdResult && (
            <div className="mb-4 p-4 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1">
              <div className="font-bold">
                Request Queued — Confirmation Code: {createdResult.confirmationCode}
              </div>
              <div>
                Save this code to track your deletion status at any time on this
                page.
              </div>
            </div>
          )}

          <form onSubmit={handleRequestSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={formData.requesterName}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, requesterName: e.target.value }))
                  }
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded border border-slate-300 text-sm focus:outline-none focus:border-[#1A6EC4]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp Phone Number
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3 py-2 rounded border border-slate-300 text-sm focus:outline-none focus:border-[#1A6EC4]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Email Address
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded border border-slate-300 text-sm focus:outline-none focus:border-[#1A6EC4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Details / Scope of Deletion
              </label>
              <textarea
                rows={3}
                value={formData.reason}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, reason: e.target.value }))
                }
                placeholder="e.g. Delete my WhatsApp messaging history and portal contact record"
                className="w-full px-3 py-2 rounded border border-slate-300 text-sm focus:outline-none focus:border-[#1A6EC4]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#0A4A8F] hover:bg-[#1A6EC4] disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              <Send size={14} />
              {submitting ? 'Submitting...' : 'Submit Deletion Request'}
            </button>
          </form>
        </section>
      </main>

      <footer className="bg-[#0A4A8F] text-white/80 py-5 px-6 text-center text-xs border-t-4 border-[#F2A900]">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 EduManage School Management System</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-white transition">
              Home
            </Link>
            <Link href="/privacy-policy" className="hover:text-white transition">
              Privacy Policy
            </Link>
            <Link href="/data-deletion" className="text-white font-semibold">
              Data Deletion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
