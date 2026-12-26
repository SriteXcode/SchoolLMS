'use client';

import React, { useEffect, useState } from 'react';
import { Award, Printer, X } from 'lucide-react';
import { DocumentWatermark } from './DocumentHeader';
import { getCachedSchoolConfig, printDocumentElement } from '@/utils/documentPrint';

const CertificateModal = ({
  open,
  onClose,
  studentName,
  rollNum,
  className,
  testTitle,
  subject,
  score,
  maxScore,
  percentage,
  rank,
  certificateTitle = 'Certificate of Achievement',
  serialNo,
  issuedAt,
  authorityName = '',
  authorityRole = 'Controller of Examinations',
}) => {
  const [schoolConfig, setSchoolConfig] = useState(null);

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    getCachedSchoolConfig().then((cfg) => {
      if (mounted) setSchoolConfig(cfg);
    });
    return () => {
      mounted = false;
    };
  }, [open]);

  if (!open) return null;

  const schoolName = schoolConfig?.name || schoolConfig?.schoolName || 'Academic Institution';
  const schoolAddress = schoolConfig?.address || '';
  const formattedDate = issuedAt
    ? new Date(issuedAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });

  return (
    <div
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[180] flex justify-center modal-overlay-safe"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 bg-[#0A4A8F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[15px] font-bold">
            <Award size={18} className="text-[#F2A900]" />
            Official Certificate Preview
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                printDocumentElement(
                  'printable-mocktest-certificate',
                  `${studentName || 'Student'} - ${certificateTitle}`
                )
              }
              className="px-3.5 py-1.5 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={14} /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate preview"
              className="p-1.5 hover:bg-white/15 rounded cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 bg-slate-100">
          <div
            id="printable-mocktest-certificate"
            className="bg-white relative overflow-hidden p-8 md:p-10 mx-auto max-w-3xl border-[6px] border-[#0A4A8F] shadow-sm"
          >
            <div className="border-2 border-[#F2A900] p-6 md:p-8 relative">
              <DocumentWatermark schoolConfig={schoolConfig} />

              <div className="relative z-10 text-center space-y-5">
                {/* Institution Header */}
                <div className="flex flex-col items-center gap-2">
                  {schoolConfig?.logo && (
                    <img
                      src={schoolConfig.logo}
                      alt={schoolName}
                      className="w-16 h-16 object-contain rounded border border-slate-200 p-1 bg-white"
                    />
                  )}
                  <h2 className="text-[20px] font-extrabold tracking-wide text-[#0A4A8F] uppercase">
                    {schoolName}
                  </h2>
                  {schoolAddress && (
                    <p className="text-[11px] text-slate-500">{schoolAddress}</p>
                  )}
                </div>

                <div className="py-2 border-y border-slate-200">
                  <div className="text-[11px] font-bold tracking-[0.25em] uppercase text-[#9a6b00]">
                    This Proudly Certifies That
                  </div>
                  <h1 className="text-[26px] md:text-[30px] font-extrabold text-slate-900 mt-2 tracking-tight">
                    {certificateTitle}
                  </h1>
                </div>

                <div className="space-y-3 py-2">
                  <div className="text-[12px] text-slate-500 uppercase tracking-widest">
                    Awarded To
                  </div>
                  <div className="text-[26px] font-extrabold text-[#0A4A8F] underline decoration-[#F2A900] underline-offset-8">
                    {studentName || 'Student'}
                  </div>
                  <div className="text-[12.5px] font-semibold text-slate-600">
                    {className ? `Class ${className}` : ''}
                    {rollNum ? ` • Roll No: #${rollNum}` : ''}
                  </div>

                  <p className="text-[13.5px] text-slate-700 max-w-xl mx-auto leading-relaxed pt-2">
                    For outstanding performance in <b>{testTitle}</b>
                    {subject ? ` (${subject})` : ''}, achieving a score of{' '}
                    <b>
                      {score}/{maxScore} ({percentage}%)
                    </b>
                    {rank ? ` and securing Rank #${rank}` : ''}.
                  </p>
                </div>

                <div className="pt-8 flex flex-wrap items-end justify-between gap-6 border-t border-slate-200 text-left">
                  <div>
                    <div className="text-[10.5px] font-bold text-slate-400 uppercase">
                      Certificate Serial No
                    </div>
                    <div className="text-[12px] font-mono font-bold text-slate-800">
                      {serialNo || 'CERT-MT-VERIFIED'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Issued: {formattedDate}
                    </div>
                  </div>

                  <div className="text-center min-w-[180px]">
                    {authorityName && (
                      <div className="text-[13px] font-bold text-slate-800 mb-1">
                        {authorityName}
                      </div>
                    )}
                    <div className="border-t border-slate-700 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      {authorityRole}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CertificateModal;
