'use client';

import React, { useEffect, useState } from 'react';
import { FaPrint, FaTimes, FaCheckCircle } from 'react-icons/fa';
import {
  formatSessionLabel,
  getCachedSchoolConfig,
  peekCachedSchoolConfig,
  printDocumentElement,
  setCachedSchoolConfig,
} from '@/utils/documentPrint';

const useResolvedSchoolConfig = (passedConfig) => {
  const [fetchedConfig, setFetchedConfig] = useState(() => peekCachedSchoolConfig());

  useEffect(() => {
    if (passedConfig && (passedConfig.name || passedConfig.schoolName)) {
      setCachedSchoolConfig(passedConfig);
      return;
    }
    let mounted = true;
    getCachedSchoolConfig().then((data) => {
      if (mounted && data) setFetchedConfig(data);
    });
    const onConfigUpdate = (e) => {
      if (mounted && e?.detail) setFetchedConfig(e.detail);
    };
    window.addEventListener('schoolConfigUpdated', onConfigUpdate);
    return () => {
      mounted = false;
      window.removeEventListener('schoolConfigUpdated', onConfigUpdate);
    };
  }, [passedConfig]);

  if (passedConfig && (passedConfig.name || passedConfig.schoolName)) {
    return passedConfig;
  }
  return fetchedConfig;
};

export const DocumentWatermark = ({ schoolConfig }) => {
  const resolved = useResolvedSchoolConfig(schoolConfig);
  const name =
    resolved?.name || resolved?.schoolName || 'Academic Institution';

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none overflow-hidden z-0">
      <div className="-rotate-[22deg] flex flex-col items-center justify-center opacity-[0.08] text-center px-6">
        {resolved?.logo ? (
          <img
            src={resolved.logo}
            alt="Institution Watermark"
            className="w-40 h-40 object-contain grayscale mb-3"
          />
        ) : (
          <div className="w-36 h-36 mb-3">
            <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
              <path
                d="M32 5L54 13V30C54 44.5 44.2 55 32 59C19.8 55 10 44.5 10 30V13L32 5Z"
                fill="#0A4A8F"
                stroke="#F2A900"
                strokeWidth="2.5"
              />
              <path
                d="M21 24C25 22 28.5 22.5 32 25C35.5 22.5 39 22 43 24V40C39 38.5 35.5 39 32 41C28.5 39 25 38.5 21 40V24Z"
                fill="#FFFFFF"
              />
              <path d="M32 25V41" stroke="#0A4A8F" strokeWidth="2" />
              <circle cx="32" cy="16" r="3" fill="#F2A900" />
            </svg>
          </div>
        )}
        <div className="text-2xl sm:text-3xl font-black text-[#0A4A8F] uppercase tracking-[0.18em] max-w-md leading-tight">
          {name}
        </div>
      </div>
    </div>
  );
};

const DocumentHeader = ({
  schoolConfig,
  docType = '',
  docNumber = '',
  docDate = '',
  statusLabel = '',
  statusTone = 'teal',
  sessionLabel = '',
  compact = false,
}) => {
  const resolved = useResolvedSchoolConfig(schoolConfig);
  const name =
    resolved?.name || resolved?.schoolName || 'Academic Institution';
  const address = resolved?.address || 'Institutional Campus Address';
  const session = formatSessionLabel(resolved, sessionLabel);

  const badgeToneClasses =
    statusTone === 'amber'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : statusTone === 'rose'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]';

  return (
    <div className="w-full">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 ${
          compact ? 'pb-2.5' : 'pb-3'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`${
              compact ? 'w-12 h-12' : 'w-14 h-14'
            } shrink-0 rounded-md border border-slate-200 bg-white flex items-center justify-center p-1 overflow-hidden`}
          >
            {resolved?.logo ? (
              <img
                src={resolved.logo}
                alt={`${name} Logo`}
                className="w-full h-full object-contain"
              />
            ) : (
              <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
                <path
                  d="M32 5L54 13V30C54 44.5 44.2 55 32 59C19.8 55 10 44.5 10 30V13L32 5Z"
                  fill="#0A4A8F"
                  stroke="#F2A900"
                  strokeWidth="2.5"
                />
                <path
                  d="M21 24C25 22 28.5 22.5 32 25C35.5 22.5 39 22 43 24V40C39 38.5 35.5 39 32 41C28.5 39 25 38.5 21 40V24Z"
                  fill="#FFFFFF"
                />
                <path d="M32 25V41" stroke="#0A4A8F" strokeWidth="2" />
                <circle cx="32" cy="16" r="3" fill="#F2A900" />
              </svg>
            )}
          </div>

          <div className="min-w-0 text-left">
            <h2
              className={`${
                compact ? 'text-[14px] sm:text-[15.5px]' : 'text-[16px] sm:text-[18px]'
              } font-extrabold text-[#0A4A8F] uppercase tracking-tight leading-tight`}
            >
              {name}
            </h2>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5 leading-snug">
              {address}
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-semibold text-slate-500 mt-1">
              {resolved?.phone && <span>Tel: {resolved.phone}</span>}
              {resolved?.email && (
                <span>
                  {resolved?.phone ? '• ' : ''}
                  Email: {resolved.email}
                </span>
              )}
              {resolved?.establishedYear && (
                <span>• Estd. {resolved.establishedYear}</span>
              )}
              <span>• Session: {session}</span>
            </div>
          </div>
        </div>

        {(docType || docNumber || statusLabel || docDate) && (
          <div className="text-right shrink-0">
            {docType && (
              <div className="inline-block bg-[#0A4A8F] text-white text-[10px] font-extrabold tracking-wider uppercase px-2.5 py-1 rounded">
                {docType}
              </div>
            )}
            {statusLabel && (
              <div className="mt-1">
                <span
                  className={`inline-block border text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${badgeToneClasses}`}
                >
                  {statusLabel}
                </span>
              </div>
            )}
            {docNumber && (
              <div className="font-mono text-[11px] font-bold text-slate-700 mt-1">
                {docNumber}
              </div>
            )}
            {docDate && (
              <div className="text-[10px] text-slate-500 font-medium">
                Date: {docDate}
              </div>
            )}
          </div>
        )}
      </div>

      {/* CampusGrid Dual Accent Divider */}
      <div className="h-[3px] bg-[#0A4A8F] rounded-full" />
      <div className="h-[2px] bg-[#26BFA3] mt-0.5 rounded-full" />
    </div>
  );
};

export const AdmissionReceiptModal = ({
  student,
  schoolConfig,
  feeData = null,
  initialPayment = null,
  credentials = null,
  onClose,
}) => {
  const resolvedSchool = useResolvedSchoolConfig(schoolConfig);
  if (!student) return null;

  const aprilMonth =
    feeData?.monthlyFees?.find((m) => m.month === 'April') ||
    feeData?.monthlyFees?.[0] ||
    null;
  const charges = aprilMonth?.charges || [];
  const totalInitialBilled = charges.reduce(
    (sum, c) => sum + Number(c.amount || 0),
    0
  );
  const collectedAmount =
    initialPayment?.amount ??
    aprilMonth?.paidAmount ??
    feeData?.totalPaid ??
    0;
  const admissionChargeItem = charges.find((c) =>
    String(c.name || '')
      .toLowerCase()
      .includes('admission')
  );
  const admissionFeeAmt =
    admissionChargeItem?.amount ??
    student?.admissionFee ??
    student?.sClass?.feeStructure?.admissionFee ??
    0;
  const receiptDate = initialPayment?.date
    ? new Date(initialPayment.date).toLocaleDateString()
    : student?.createdAt
    ? new Date(student.createdAt).toLocaleDateString()
    : new Date().toLocaleDateString();

  const receiptNo = `ADM-${
    student.rollNum || student._id?.slice(-6).toUpperCase() || 'NEW'
  }`;

  const customEntries = student.customData
    ? Object.entries(
        student.customData instanceof Map
          ? Object.fromEntries(student.customData)
          : student.customData
      ).filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '')
    : [];

  return (
    <div
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-[130] flex justify-center modal-overlay-safe"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-md shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden max-h-[calc(100vh-6.5rem)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          id="official-admission-receipt-content"
          className="p-6 space-y-5 text-left overflow-y-auto flex-1 bg-white"
        >
          <DocumentHeader
            schoolConfig={resolvedSchool}
            docType="OFFICIAL ADMISSION RECEIPT"
            docNumber={receiptNo}
            docDate={receiptDate}
            statusLabel={
              Number(collectedAmount) > 0 ? 'ENROLLED & PAID' : 'ENROLLED'
            }
            statusTone="teal"
            sessionLabel={feeData?.academicYear}
          />

          {/* Student Admission Dossier Grid */}
          <div className="bg-[#F2F5F8] border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row gap-4 items-start">
            <div className="w-16 h-20 rounded border border-slate-300 bg-white overflow-hidden flex items-center justify-center shrink-0">
              {student.profileImage ? (
                <img
                  src={student.profileImage}
                  alt={student.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-lg font-extrabold text-[#0A4A8F]">
                  {(student.name || 'S').charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-[12px]">
              <div>
                <div className="text-[9.5px] font-bold uppercase text-slate-400">
                  Student Name
                </div>
                <div className="font-bold text-slate-900">{student.name}</div>
              </div>
              <div>
                <div className="text-[9.5px] font-bold uppercase text-slate-400">
                  Admission / Roll No.
                </div>
                <div className="font-mono font-bold text-[#0A4A8F]">
                  #{student.rollNum || 'Pending'}
                </div>
              </div>
              <div>
                <div className="text-[9.5px] font-bold uppercase text-slate-400">
                  Class & Division
                </div>
                <div className="font-bold text-slate-800">
                  {student.sClass?.grade
                    ? `Grade ${student.sClass.grade}-${student.sClass.section || 'A'}`
                    : 'Assigned Class'}
                </div>
              </div>
              <div>
                <div className="text-[9.5px] font-bold uppercase text-slate-400">
                  Guardian Name
                </div>
                <div className="font-semibold text-slate-700">
                  {student.guardianName || 'N/A'}
                </div>
              </div>
              <div>
                <div className="text-[9.5px] font-bold uppercase text-slate-400">
                  Contact Number
                </div>
                <div className="font-semibold text-slate-700">
                  {student.user?.phone || student.phone || 'N/A'}
                </div>
              </div>
              <div>
                <div className="text-[9.5px] font-bold uppercase text-slate-400">
                  Gender / Transport
                </div>
                <div className="font-semibold text-slate-700">
                  {student.gender || 'N/A'} • {student.transportMode || 'By Foot'}
                </div>
              </div>
            </div>
          </div>

          {customEntries.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 px-3 py-2.5 border border-slate-200 rounded bg-white text-[11.5px]">
              {customEntries.map(([key, val]) => (
                <div key={key}>
                  <span className="text-[9.5px] font-bold uppercase text-slate-400 block">
                    {key.replace(/_/g, ' ')}
                  </span>
                  <span className="font-semibold text-slate-700">
                    {String(val)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Admission & Initial Fee Schedule */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0A4A8F] mb-2">
              Admission & Initial Fee Particulars
            </div>
            <table className="w-full text-left border-collapse border border-slate-200 text-[12px]">
              <thead>
                <tr className="bg-[#0A4A8F] text-white text-[10.5px] uppercase tracking-wider">
                  <th className="py-2 px-3">Fee Component</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {charges.length > 0 ? (
                  charges.map((ch, idx) => (
                    <tr key={ch._id || idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold text-slate-800">
                        {ch.name}
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {String(ch.name || '').toLowerCase().includes('admission')
                          ? 'One-Time Enrollment'
                          : 'Session / Monthly Due'}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-900">
                        ₹{Number(ch.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-2 px-3 font-semibold text-slate-800">
                      Admission & Registration Fee
                    </td>
                    <td className="py-2 px-3 text-slate-500">
                      Enrollment Registration
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900">
                      ₹{Number(admissionFeeAmt || 0).toLocaleString()}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="border border-slate-200 rounded p-3 bg-slate-50 text-[11.5px] space-y-1">
              <div className="font-bold text-slate-700 uppercase text-[10px]">
                Enrollment Confirmation
              </div>
              <p className="text-slate-600 flex items-center gap-1.5">
                <FaCheckCircle className="text-[#26BFA3] shrink-0" />
                Student admitted into institutional registry.
              </p>
              {initialPayment?.paymentMethod && (
                <p className="text-slate-500">
                  Payment Mode:{' '}
                  <strong className="text-slate-700">
                    {initialPayment.paymentMethod}
                  </strong>
                </p>
              )}
              {(credentials?.username || student.user?.email) && (
                <p className="text-slate-500">
                  Portal ID:{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {credentials?.username || student.user?.email}
                  </span>
                </p>
              )}
            </div>

            <div className="border border-slate-200 rounded p-3 bg-[#F2F5F8] text-[12px] space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Initial Billed Total:</span>
                <span className="font-semibold">
                  ₹
                  {Number(
                    totalInitialBilled || admissionFeeAmt || 0
                  ).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Amount Paid on Admission:</span>
                <span>₹{Number(collectedAmount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#0A4A8F] font-bold border-t border-slate-300 pt-1.5 text-[13.5px]">
                <span>Initial Balance Pending:</span>
                <span>
                  ₹
                  {Math.max(
                    0,
                    Number(totalInitialBilled || admissionFeeAmt || 0) -
                      Number(collectedAmount || 0)
                  ).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-200 flex items-end justify-between text-[11px] text-slate-500">
            <div>
              <div className="w-40 border-b border-slate-400 mb-1" />
              <span className="font-semibold uppercase tracking-wider text-[10px]">
                Parent / Guardian Signature
              </span>
            </div>
            <div className="text-center text-[10px] text-slate-400 hidden sm:block">
              CampusGrid Official Record
            </div>
            <div className="text-right">
              <div className="w-44 border-b border-slate-400 mb-1 ml-auto" />
              <span className="font-semibold uppercase tracking-wider text-[10px]">
                Admission Officer / Principal
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              printDocumentElement(
                'official-admission-receipt-content',
                `Admission-Receipt-${student.rollNum || student.name}`
              )
            }
            className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FaPrint size={13} /> Print / Save Admission Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1"
          >
            <FaTimes size={12} /> Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentHeader;
