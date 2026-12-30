import Link from 'next/link';
import { ShieldCheck, MessageSquare, Lock, Database, Trash2, Mail } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy — EduManage Pro',
  description:
    'Privacy Policy for EduManage Pro School Management System, including WhatsApp Business Cloud API notifications, data handling, and user data deletion rights.',
};

const EFFECTIVE_DATE = 'December 30, 2026';

export default function PrivacyPolicyPage() {
  const contactEmail =
    process.env.WHATSAPP_PRIVACY_CONTACT_EMAIL || 'privacy@edumanage.local';

  return (
    <div className="min-h-screen bg-[#F2F5F8] text-slate-800 flex flex-col">
      {/* Header Banner */}
      <section className="bg-[#0A4A8F] text-white border-b-4 border-[#F2A900]">
        <div className="max-w-4xl mx-auto px-6 py-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#F2A900] text-xs font-semibold uppercase tracking-wider mb-3">
            <ShieldCheck size={14} /> Legal &amp; Compliance
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-white/80 mt-2 max-w-2xl leading-relaxed">
            This Privacy Policy explains how EduManage Pro collects, processes, and
            protects personal information across our school management portal and
            WhatsApp Business Cloud API integration.
          </p>
          <p className="text-xs text-white/65 mt-3">
            Effective Date: {EFFECTIVE_DATE}
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="max-w-4xl w-full mx-auto px-6 py-8 space-y-6 flex-1">
        <PolicySection
          icon={<Database size={18} className="text-[#1A6EC4]" />}
          title="1. Information We Collect"
        >
          <p>
            Depending on your role (Student, Parent/Guardian, Teacher, Staff, or
            Administrator), we collect information necessary to operate school
            academic and administrative services:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 mt-2">
            <li>
              <strong>Account &amp; Profile Details:</strong> Name, email address,
              phone number, role, class assignment, and address.
            </li>
            <li>
              <strong>Academic &amp; Administrative Records:</strong> Attendance
              logs, homework submissions, examination marks, fee ledgers, leave
              records, and event participation entries.
            </li>
            <li>
              <strong>WhatsApp Business Communication Data:</strong> Registered
              WhatsApp phone numbers, message delivery statuses (sent, delivered,
              read, failed), and replies sent to our official WhatsApp Business
              number via Meta&apos;s WhatsApp Cloud API.
            </li>
            <li>
              <strong>Technical &amp; Notification Data:</strong> Web push
              subscription tokens and essential session authentication tokens.
            </li>
          </ul>
        </PolicySection>

        <PolicySection
          icon={<MessageSquare size={18} className="text-[#1A6EC4]" />}
          title="2. How We Use Information &amp; WhatsApp Integration"
        >
          <p>We use collected information strictly for legitimate school operations:</p>
          <ul className="list-disc pl-5 space-y-1.5 mt-2">
            <li>
              Delivering academic updates, attendance alerts, fee payment reminders,
              school notices, and transport alerts via the portal and WhatsApp
              Business messaging.
            </li>
            <li>
              Verifying incoming WhatsApp webhook events and tracking delivery
              confirmations so critical parent/student notifications are reliable.
            </li>
            <li>
              Managing student admissions, examinations, payroll, and campus safety.
            </li>
          </ul>
          <p className="mt-2">
            We do <strong>not</strong> sell, rent, or trade your personal data or
            WhatsApp phone numbers to third-party advertisers or data brokers.
          </p>
        </PolicySection>

        <PolicySection
          icon={<Lock size={18} className="text-[#1A6EC4]" />}
          title="3. Data Security, Third-Party Processors &amp; Retention"
        >
          <p>
            We protect user data using encrypted HTTPS transport, hashed passwords,
            authenticated API access controls, and HMAC-SHA256 signature verification
            on Meta webhook payloads.
          </p>
          <p className="mt-2">
            Trusted infrastructure providers used to deliver the service include
            Meta Platforms, Inc. (WhatsApp Business Cloud API for messaging),
            MongoDB database hosting, and configured payment/media providers
            (such as Razorpay or Cloudinary when enabled by your institution).
          </p>
          <p className="mt-2">
            Data is retained only for as long as needed to fulfill educational,
            institutional, or statutory record-keeping obligations, or until a valid
            data deletion request is processed.
          </p>
        </PolicySection>

        <PolicySection
          icon={<Trash2 size={18} className="text-[#1A6EC4]" />}
          title="4. Your Rights &amp; User Data Deletion"
        >
          <p>
            You have the right to request access to, correction of, or deletion of
            your personal data and WhatsApp communication records associated with
            our app.
          </p>
          <div className="mt-3 p-4 rounded bg-[#F0F7FF] border border-[#CFE4FB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              Submit a deletion request or check an existing Meta/WhatsApp
              confirmation code on our dedicated Data Deletion page.
            </div>
            <Link
              href="/data-deletion"
              className="inline-flex items-center justify-center px-4 py-2 rounded bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-xs font-semibold shrink-0 transition"
            >
              Open Data Deletion Portal
            </Link>
          </div>
        </PolicySection>

        <PolicySection
          icon={<Mail size={18} className="text-[#1A6EC4]" />}
          title="5. Contact Us"
        >
          <p>
            For privacy questions, WhatsApp opt-out requests, or data protection
            inquiries, contact our data protection team at{' '}
            <a
              href={`mailto:${contactEmail}`}
              className="text-[#1A6EC4] font-semibold hover:underline"
            >
              {contactEmail}
            </a>
            .
          </p>
        </PolicySection>
      </main>

      <footer className="bg-[#0A4A8F] text-white/80 py-5 px-6 text-center text-xs border-t-4 border-[#F2A900]">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 EduManage School Management System</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-white transition">
              Home
            </Link>
            <Link href="/privacy-policy" className="text-white font-semibold">
              Privacy Policy
            </Link>
            <Link href="/data-deletion" className="hover:text-white transition">
              Data Deletion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function PolicySection({ icon, title, children }) {
  return (
    <section className="bg-white rounded-md border border-slate-200 p-6 shadow-2xs">
      <div className="flex items-center gap-2.5 mb-3">
        {icon}
        <h2 className="text-base md:text-lg font-bold text-slate-900">{title}</h2>
      </div>
      <div className="text-sm text-slate-600 leading-relaxed">{children}</div>
    </section>
  );
}
