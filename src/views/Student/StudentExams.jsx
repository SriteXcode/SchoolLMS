'use client';

import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/axios';
import { useOutletContext } from '@/lib/routerCompat';
import { FaCalendarAlt, FaPoll, FaClipboardList, FaCheckCircle, FaExclamationCircle, FaIdCard, FaClock, FaTimes, FaPrint, FaEye } from 'react-icons/fa';
import {
  Calendar,
  Award,
  TrendingUp,
  ClipboardList,
  ArrowRight,
  Copy,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import DocumentHeader, { DocumentWatermark } from '@/components/DocumentHeader';
import {
  getDocumentHeaderHtml,
  getWatermarkHtml,
  printDocumentElement,
} from '@/utils/documentPrint';

const StudentExams = () => {
  const { student } = useOutletContext();
  const [activeTab, setActiveTab] = useState('scheduled'); 
  const [exams, setExams] = useState([]);
  const [marksData, setMarksData] = useState({}); 
  const [loading, setLoading] = useState(true);
  const [viewingAdmitCard, setViewingAdmitCard] = useState(null); // { name, subjects }
  const [viewingSyllabus, setViewingSyllabus] = useState(null); // { subject, syllabus }
  const [previewSide, setPreviewSide] = useState('front'); // 'front' | 'back'
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterSubject, setFilterSubject] = useState('All');
  const [schoolConfig, setSchoolConfig] = useState(null);
  const [classSyllabi, setClassSyllabi] = useState([]);
  const [showReportCard, setShowReportCard] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!student || !student.sClass) return;
      setLoading(true);
      try {
        // Fetch School Config (logo, name, address)
        try {
            const schoolRes = await api.get('/management/school/config');
            setSchoolConfig(schoolRes.data);
        } catch (schoolErr) {
            console.error("Failed to load school config:", schoolErr);
        }

        // 1. Get All Exams for the class
        const [examRes, syllabusRes] = await Promise.all([
          api.get(`/exam/${student.sClass._id}`),
          api.get(`/syllabus/class/${student.sClass._id}`).catch(() => ({ data: [] })),
        ]);
        const allExams = examRes.data;
        setClassSyllabi(Array.isArray(syllabusRes.data) ? syllabusRes.data : []);
        
        // Sort exams by date (newest first for results, but let's just keep them)
        const sortedExams = allExams.sort((a, b) => new Date(b.date) - new Date(a.date));
        setExams(sortedExams);

        // 2. Get Marks for each exam
        const marksMap = {};
        await Promise.all(sortedExams.map(async (exam) => {
            try {
                const marksRes = await api.get(`/marks/${exam._id}/${student._id}`);
                marksMap[exam._id] = marksRes.data;
            } catch {
                marksMap[exam._id] = [];
            }
        }));
        
        setMarksData(marksMap);
      } catch (e) {
        console.error("Error fetching exam data:", e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [student]);

  const now = new Date();
  const scheduledExams = exams.filter(exam => new Date(exam.date) >= now);

  const getDaysRemaining = (examDate) => {
    const diffTime = new Date(examDate) - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    return `${diffDays} Days Left`;
  };
  
  // Group scheduled exams by exam name (e.g. "Midterm 2026")
  const groupedExams = scheduledExams.reduce((acc, exam) => {
    if (!acc[exam.name]) acc[exam.name] = [];
    acc[exam.name].push(exam);
    return acc;
  }, {});

  const calculateTotal = (marksArray) => {
      if (!marksArray) return 0;
      return marksArray.reduce((acc, curr) => acc + curr.score, 0);
  };

  const getEffectiveSyllabusText = (sub) => {
    if (sub?.syllabus && String(sub.syllabus).trim()) return sub.syllabus;
    const match = classSyllabi.find(
      (s) =>
        String(s.subject || '').trim().toLowerCase() ===
        String(sub?.subject || '').trim().toLowerCase()
    );
    if (!match || !Array.isArray(match.chapters) || match.chapters.length === 0) {
      return '';
    }
    return match.chapters
      .map((ch) => {
        const chName = ch.title || `Chapter ${ch.chapterNo || ''}`.trim();
        const topicNames = (ch.topics || []).map((t) => t.name).filter(Boolean);
        return topicNames.length > 0 ? `${chName} - ${topicNames.join(', ')}` : chName;
      })
      .join('; ');
  };

  const parseSyllabus = (syllabusStr) => {
    if (!syllabusStr) return [];
    // Split by semicolon or newline
    const sections = syllabusStr.split(/[;\n]/).filter(s => s.trim());
    
    return sections.map(section => {
        if (section.includes('-')) {
            const [topic, subtopicsStr] = section.split('-');
            const subtopics = subtopicsStr.split(/[,~]/).filter(s => s.trim()).map(s => s.trim());
            return { topic: topic.trim(), subtopics };
        }
        return { topic: section.trim(), subtopics: [] };
    });
  };

  const SyllabusRenderer = ({ syllabus }) => {
      const parsed = parseSyllabus(syllabus);
      if (parsed.length === 0) return <p className="text-slate-400 italic">Refer to class notes and curriculum documents.</p>;

      return (
          <div className="space-y-4">
              {parsed.map((item, idx) => (
                  <div key={idx} className="space-y-1.5">
                      <h4 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                          <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                          {item.topic}
                      </h4>
                      {item.subtopics.length > 0 && (
                          <div className="ml-4 flex flex-wrap gap-x-4 gap-y-1">
                              {item.subtopics.map((sub, sIdx) => (
                                  <div key={sIdx} className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                                      <span className="text-indigo-300">•</span>
                                      {sub}
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>
              ))}
          </div>
      );
  };

  const AdmitCardTemplate = ({ examName, subjects, side = 'front' }) => {
    if (side === 'front') {
        return (
            <div className="text-slate-900 h-full flex flex-col bg-white">
                <div className="mb-8">
                    <DocumentHeader
                        schoolConfig={schoolConfig}
                        docType="ADMIT CARD"
                        docNumber={`ROLL #${student.rollNum}`}
                        docDate={new Date().toLocaleDateString()}
                        statusLabel={examName}
                        statusTone="teal"
                    />
                </div>

                <div className="flex gap-8 mb-8 items-start px-2">
                    <div className="w-32 h-40 bg-[#F2F5F8] rounded-md border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0">
                        {student.profileImage ? (
                            <img src={student.profileImage} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <span className="text-slate-400 font-black text-[10px] uppercase text-center p-4">Student Photo</span>
                        )}
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-y-5 gap-x-8 bg-[#F2F5F8] p-4 rounded-md border border-slate-200">
                        <div>
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Student Name</label>
                            <p className="text-base font-black text-slate-900 truncate">{student.name.toUpperCase()}</p>
                        </div>
                        <div>
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Roll Number</label>
                            <p className="text-base font-black text-[#0A4A8F] font-mono">#{student.rollNum}</p>
                        </div>
                        <div>
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Class & Section</label>
                            <p className="text-base font-black text-slate-900">{student.sClass?.grade}-{student.sClass?.section}</p>
                        </div>
                        <div>
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Examination</label>
                            <p className="text-base font-black text-[#1A6EC4] uppercase">{examName}</p>
                        </div>
                    </div>
                </div>

                <div className="flex-1 px-2">
                    <table className="w-full border-collapse border border-slate-200">
                        <thead>
                            <tr className="text-left bg-[#0A4A8F] text-white">
                                <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest">Date</th>
                                <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest">Subject</th>
                                <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-center">Time</th>
                                <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-right">Invigilator</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {subjects.map((sub, sIdx) => (
                                <tr key={sIdx}>
                                    <td className="py-3.5 px-4 font-bold text-xs">{new Date(sub.date).toLocaleDateString()}</td>
                                    <td className="py-3.5 px-4 font-black text-[#0A4A8F] uppercase text-xs">{sub.subject}</td>
                                    <td className="py-3.5 px-4 font-bold text-slate-600 text-center text-xs">{sub.time || "09:00 AM"}</td>
                                    <td className="py-3.5 px-4 border-b border-slate-200"></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="mt-8 p-5 bg-[#F2F5F8] rounded-md border border-slate-200 mx-2">
                    <h5 className="text-[9px] font-black text-[#0A4A8F] uppercase tracking-widest mb-2">Examination Directives</h5>
                    <ul className="text-[9px] text-slate-600 font-bold space-y-1 list-disc pl-4 leading-relaxed">
                        <li>Report 30 minutes prior to session commencement.</li>
                        <li>Possession of this card and Student ID is mandatory.</li>
                        <li>Prohibited: Digital watches, calculators, and communication devices.</li>
                        <li>Any form of academic dishonesty will result in disqualification.</li>
                    </ul>
                </div>

                <div className="mt-auto pt-10 flex justify-between items-end px-8 pb-6">
                    <div className="text-center">
                        <div className="w-40 border-b border-slate-900 mb-2"></div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Student Signature</p>
                    </div>
                    <div className="text-center">
                        <div className="w-44 border-b border-slate-900 mb-2"></div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Controller of Exams / Principal</p>
                    </div>
                </div>
            </div>
        );
    } else {
        return (
            <div className="text-slate-900 h-full flex flex-col bg-white relative overflow-hidden">
                <DocumentWatermark schoolConfig={schoolConfig} />

                <div className="relative z-10 mb-6">
                    <DocumentHeader
                        schoolConfig={schoolConfig}
                        docType="EXAMINATION SYLLABUS"
                        docNumber={examName.toUpperCase()}
                        statusLabel="BACK SIDE REFERENCE"
                        statusTone="teal"
                        compact
                    />
                </div>

                <div className="relative z-10 grid grid-cols-1 gap-5 px-4 overflow-y-auto max-h-[175mm] flex-1 pb-4">
                    {subjects.map((sub, sIdx) => (
                        <div key={sIdx} className="bg-white/85 backdrop-blur-[1px] p-5 rounded-md border border-slate-200 shadow-xs">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                                <h3 className="text-base font-black text-[#0A4A8F] uppercase">{sub.subject}</h3>
                                <span className="text-[10px] font-bold text-slate-500 uppercase">
                                    {new Date(sub.date).toLocaleDateString()} • {sub.time || '09:00 AM'}
                                </span>
                            </div>
                            <SyllabusRenderer syllabus={getEffectiveSyllabusText(sub)} />
                        </div>
                    ))}
                </div>

                <div className="relative z-10 mt-auto py-6 border-t border-slate-200 flex items-center justify-between px-4 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                    <span>{schoolConfig?.name || 'Academic Institution'} — Admit Card Reverse</span>
                    <span>For Academic Reference Only</span>
                </div>
            </div>
        );
    }
  };

  const handleUnifiedPrint = (examData) => {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
          toast.error("Popup blocked! Please allow popups for this site to print.");
          return;
      }
      
      const parseSyllabus = (syllabusStr) => {
          if (!syllabusStr) return [];
          const sections = syllabusStr.split(/[;\n]/).filter(s => s.trim());
          return sections.map(section => {
              if (section.includes('-')) {
                  const [topic, subtopicsStr] = section.split('-');
                  const subtopics = subtopicsStr.split(/[,~]/).filter(s => s.trim()).map(s => s.trim());
                  return { topic: topic.trim(), subtopics };
              }
              return { topic: section.trim(), subtopics: [] };
          });
      };

      const syllabusHtmlForSubject = (syllabusStr) => {
          const parsed = parseSyllabus(syllabusStr);
          if (parsed.length === 0) return `<p class="text-slate-400 italic text-xs">Refer to class notes and curriculum documents.</p>`;
          return `
              <div class="space-y-3">
                  ${parsed.map(item => `
                      <div class="space-y-1">
                          <h4 class="text-xs font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                              <span class="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                              ${item.topic}
                          </h4>
                          ${item.subtopics.length > 0 ? `
                              <div class="ml-4 flex flex-wrap gap-x-4 gap-y-1">
                                  ${item.subtopics.map(sub => `
                                      <div class="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                          <span class="text-indigo-300">•</span>
                                          ${sub}
                                      </div>
                                  `).join('')}
                              </div>
                          ` : ''}
                      </div>
                  `).join('')}
              </div>
          `;
      };

      const studentNameUpper = student?.name ? student.name.toUpperCase() : '';
      const rollNum = student?.rollNum || '';
      const gradeSection = student?.sClass ? `${student.sClass.grade}-${student.sClass.section}` : '';
      const profileImageHtml = student?.profileImage ? 
          `<img src="${student.profileImage}" alt="Profile" class="w-full h-full object-cover" />` : 
          `<span class="text-slate-300 font-black text-[10px] uppercase text-center p-4">Student Photo</span>`;

      const examRowsHtml = examData.subjects.map(sub => `
          <tr>
              <td class="py-3.5 px-4 font-bold text-xs">${new Date(sub.date).toLocaleDateString()}</td>
              <td class="py-3.5 px-4 font-black text-xs uppercase" style="color:#0A4A8F;">${sub.subject}</td>
              <td class="py-3.5 px-4 font-bold text-slate-600 text-center text-xs">${sub.time || "09:00 AM"}</td>
              <td class="py-3.5 px-4 border-b border-slate-200"></td>
          </tr>
      `).join('');

      const syllabusCardsHtml = examData.subjects.map(sub => `
          <div class="syllabus-card p-5 rounded-md border border-slate-200 shadow-sm" style="position:relative;z-index:10;background:rgba(255,255,255,0.88);">
              <div class="flex items-center justify-between border-b pb-2 mb-3">
                  <h3 class="text-base font-black uppercase" style="color:#0A4A8F;">${sub.subject}</h3>
                  <span class="text-xs font-bold text-slate-500">${new Date(sub.date).toLocaleDateString()} • ${sub.time || "09:00 AM"}</span>
              </div>
              ${syllabusHtmlForSubject(getEffectiveSyllabusText(sub))}
          </div>
      `).join('');

      const frontHeaderHtml = getDocumentHeaderHtml(schoolConfig, {
          docType: 'ADMIT CARD',
          docNumber: `ROLL #${rollNum}`,
          docDate: new Date().toLocaleDateString(),
          statusLabel: examData.name,
      });

      const backHeaderHtml = getDocumentHeaderHtml(schoolConfig, {
          docType: 'EXAMINATION SYLLABUS',
          docNumber: examData.name,
          statusLabel: 'BACK SIDE REFERENCE',
      });

      const watermarkHtml = getWatermarkHtml(schoolConfig);

      printWindow.document.write(`
        <html>
            <head>
                <title>Admit Card - ${examData.name}</title>
                <style>
                    @page { size: A4; margin: 0; }
                    body { margin: 0; padding: 0; font-family: sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    .page-front { 
                        width: 210mm; 
                        height: 297mm; 
                        padding: 18mm; 
                        box-sizing: border-box; 
                        background: white; 
                        page-break-after: always; 
                        display: flex;
                        flex-direction: column;
                        position: relative;
                    }
                    .page-back { 
                        width: 210mm; 
                        min-height: 297mm; 
                        padding: 18mm; 
                        box-sizing: border-box; 
                        background: white; 
                        page-break-after: always; 
                        display: flex;
                        flex-direction: column;
                        position: relative;
                        overflow: hidden;
                    }
                    .syllabus-card {
                        page-break-inside: avoid;
                        break-inside: avoid;
                        margin-bottom: 16px;
                    }
                </style>
                <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">
            </head>
            <body>
                <div class="page-front text-slate-900 bg-white">
                    ${frontHeaderHtml}

                    <div class="flex gap-8 mb-8 items-start mt-4">
                        <div class="w-32 h-40 bg-slate-100 rounded-md border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0">
                            ${profileImageHtml}
                        </div>
                        <div class="flex-1 grid grid-cols-2 gap-y-5 gap-x-8 bg-slate-50 p-4 rounded-md border border-slate-200">
                            <div>
                                <label class="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Student Name</label>
                                <p class="text-base font-black text-slate-900 truncate">${studentNameUpper}</p>
                            </div>
                            <div>
                                <label class="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Roll Number</label>
                                <p class="text-base font-black font-mono" style="color:#0A4A8F;">#${rollNum}</p>
                            </div>
                            <div>
                                <label class="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Class & Section</label>
                                <p class="text-base font-black text-slate-900">${gradeSection}</p>
                            </div>
                            <div>
                                <label class="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Examination</label>
                                <p class="text-base font-black uppercase" style="color:#1A6EC4;">${examData.name}</p>
                            </div>
                        </div>
                    </div>

                    <div class="flex-1">
                        <table class="w-full border-collapse border border-slate-200">
                            <thead>
                                <tr class="text-left text-white" style="background:#0A4A8F;">
                                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest">Date</th>
                                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest">Subject</th>
                                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-center">Time</th>
                                    <th class="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-right">Invigilator</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-200">
                                ${examRowsHtml}
                            </tbody>
                        </table>
                    </div>

                    <div class="mt-8 p-5 bg-slate-50 rounded-md border border-slate-200">
                        <h5 class="text-[9px] font-black uppercase tracking-widest mb-2" style="color:#0A4A8F;">Examination Directives</h5>
                        <ul class="text-[9px] text-slate-600 font-bold space-y-1 list-disc pl-4 leading-relaxed">
                            <li>Report 30 minutes prior to session commencement.</li>
                            <li>Possession of this card and Student ID is mandatory.</li>
                            <li>Prohibited: Digital watches, calculators, and communication devices.</li>
                            <li>Any form of academic dishonesty will result in disqualification.</li>
                        </ul>
                    </div>

                    <div class="mt-auto pt-10 flex justify-between items-end px-6 pb-6">
                        <div class="text-center">
                            <div class="w-40 border-b border-slate-900 mb-2"></div>
                            <p class="text-[9px] font-black text-slate-500 uppercase tracking-widest">Student Signature</p>
                        </div>
                        <div class="text-center">
                            <div class="w-44 border-b border-slate-900 mb-2"></div>
                            <p class="text-[9px] font-black text-slate-500 uppercase tracking-widest">Controller of Exams / Principal</p>
                        </div>
                    </div>
                </div>

                <div class="page-back text-slate-900 bg-white">
                    ${watermarkHtml}
                    <div style="position:relative;z-index:10;">
                        ${backHeaderHtml}
                    </div>

                    <div class="grid grid-cols-1 gap-4 mt-4" style="position:relative;z-index:10;flex:1;">
                        ${syllabusCardsHtml}
                    </div>

                    <div class="mt-auto pt-6 border-t border-slate-200 flex justify-between text-[9px] font-bold text-slate-400 uppercase tracking-widest" style="position:relative;z-index:10;">
                        <span>${schoolConfig?.name || 'Academic Institution'} — Admit Card Reverse</span>
                        <span>For Academic Reference Only</span>
                    </div>
                </div>
                <script>
                    window.onload = () => {
                        var imgs = Array.prototype.slice.call(document.images || []);
                        Promise.all(imgs.map(function (img) {
                            if (img.complete) return Promise.resolve();
                            return new Promise(function (resolve) { img.onload = resolve; img.onerror = resolve; });
                        })).then(function () {
                            setTimeout(() => {
                                window.print();
                                window.close();
                            }, 350);
                        });
                    }
                </script>
            </body>
        </html>
      `);
      printWindow.document.close();
  };

  const copyToClipboard = (text) => {
      navigator.clipboard.writeText(text);
      toast.success("Syllabus copied to clipboard!");
  };

  const overallStats = useMemo(() => {
    const graded = exams.filter((e) => (marksData[e._id] || []).length > 0);
    const totalObtained = graded.reduce(
      (sum, e) => sum + calculateTotal(marksData[e._id]),
      0
    );
    const totalMax = graded.reduce((sum, e) => sum + Number(e.maxMarks || 0), 0);
    const percentage =
      totalMax > 0 ? ((totalObtained / totalMax) * 100).toFixed(1) : '0.0';
    return { gradedCount: graded.length, totalObtained, totalMax, percentage };
  }, [exams, marksData]);

  const filteredResults = useMemo(() => {
    return exams.filter((e) => {
      const categoryMatch = filterCategory === 'All' || e.type === filterCategory;
      const subjectMatch = filterSubject === 'All' || e.subject === filterSubject;
      return categoryMatch && subjectMatch;
    });
  }, [exams, filterCategory, filterSubject]);

  const SyllabusModal = ({ subject, syllabus, onClose }) => (
    <div className="fixed inset-0 z-[150] flex justify-center modal-overlay-safe bg-slate-900/55 backdrop-blur-[2px]" onClick={onClose}>
        <div className="bg-white w-full max-w-md rounded-md shadow-2xl border border-slate-200 overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex items-center justify-between gap-3">
                <div className="min-w-0 text-left">
                    <h3 className="text-sm font-bold truncate">{subject}</h3>
                    <p className="text-[11px] text-white/75">Examination Syllabus</p>
                </div>
                <button type="button" onClick={onClose} className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0">
                    <X size={14} />
                </button>
            </div>
            <div className="p-5 space-y-4">
                <div className="bg-[#F2F5F8] rounded-md p-4 overflow-y-auto max-h-[45vh] border border-slate-200 text-left">
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{syllabus || "No syllabus details available for this test."}</p>
                </div>
                <div className="flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md text-xs font-semibold cursor-pointer"
                    >
                        Close
                    </button>
                    <button
                        type="button"
                        onClick={() => { copyToClipboard(syllabus); onClose(); }}
                        className="px-4 py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <Copy size={12} /> Copy Syllabus
                    </button>
                </div>
            </div>
        </div>
    </div>
  );

  if (loading) return <Loader message="Syncing Academic Assessments..." />;

  return (
    <div className="space-y-4 pb-12">
        {/* CampusGrid Top KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiGradientCard
                variant="teal"
                title="Upcoming Exams"
                value={scheduledExams.length}
                subtitle="Scheduled assessment papers"
                icon={Calendar}
                chartPoints={[
                    Math.max(scheduledExams.length - 2, 0),
                    Math.max(scheduledExams.length - 1, 0),
                    scheduledExams.length,
                    scheduledExams.length || 1,
                ]}
                onClick={() => setActiveTab('scheduled')}
            />

            <KpiGradientCard
                variant="coral"
                title="Admit Hall Tickets"
                value={Object.keys(groupedExams).length}
                subtitle="Ready to preview & print"
                icon={ClipboardList}
                chartPoints={[
                    Math.max(Object.keys(groupedExams).length - 1, 0),
                    Object.keys(groupedExams).length,
                    Object.keys(groupedExams).length || 1,
                    Object.keys(groupedExams).length || 1,
                ]}
                onClick={() => setActiveTab('admit-card')}
            />

            <KpiGradientCard
                variant="royal"
                title="ACADEMIC ASSESSMENTS"
                description={
                    student?.sClass
                        ? `Exams, Results & Credentials for Grade ${student.sClass.grade}-${student.sClass.section} • click to open your printable Report Card.`
                        : 'Exams, Results & Credentials — view schedules, watermarked admit cards, and progress reports.'
                }
                icon={Award}
                onClick={() => setShowReportCard(true)}
            />

            <KpiGradientCard
                variant="amber"
                title="Overall Score"
                value={`${overallStats.percentage}%`}
                subtitle={`${overallStats.gradedCount} Evaluated Papers`}
                icon={TrendingUp}
                chartPoints={[60, 72, 80, Number(overallStats.percentage) || 82]}
                onClick={() => setActiveTab('results')}
            />
        </div>

        {/* Admit Card Preview Modal */}
        {viewingAdmitCard && (
            <div className="fixed inset-0 z-[120] flex justify-center modal-overlay-safe bg-slate-900/80 backdrop-blur-sm" onClick={e => e.stopPropagation()}>
                <div className="relative flex flex-col items-center max-w-full" onClick={e => e.stopPropagation()}>
                    <div className="flex flex-col md:flex-row justify-between items-center w-full gap-3 mb-3 px-1">
                        <div className="text-white px-3 py-1 rounded bg-[#0A4A8F] text-[10.5px] font-bold uppercase tracking-wider self-center">
                            Hall Ticket Preview
                        </div>

                        {/* Interactive Side Selector Toggle */}
                        <div className="flex bg-white/15 backdrop-blur-md p-0.5 rounded-md border border-white/20">
                            <button
                                type="button"
                                onClick={() => setPreviewSide('front')}
                                className={`px-3.5 py-1.5 rounded text-[11px] font-semibold transition cursor-pointer ${previewSide === 'front' ? 'bg-white text-[#0A4A8F]' : 'text-white/80 hover:text-white'}`}
                            >
                                Front (Admit Card)
                            </button>
                            <button
                                type="button"
                                onClick={() => setPreviewSide('back')}
                                className={`px-3.5 py-1.5 rounded text-[11px] font-semibold transition cursor-pointer ${previewSide === 'back' ? 'bg-white text-[#0A4A8F]' : 'text-white/80 hover:text-white'}`}
                            >
                                Back (Syllabus)
                            </button>
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => handleUnifiedPrint(viewingAdmitCard)}
                                className="bg-[#26BFA3] hover:opacity-90 px-3.5 py-1.5 rounded text-white transition flex items-center gap-1.5 font-semibold text-xs cursor-pointer"
                            >
                                <FaPrint size={11} /> Print Both Sides
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewingAdmitCard(null)}
                                className="bg-white/15 hover:bg-white/25 p-2 rounded text-white transition border border-white/20 cursor-pointer"
                            >
                                <FaTimes size={12} />
                            </button>
                        </div>
                    </div>

                    {/* A4 Container with fixed aspect ratio and responsive scaling */}
                    <div className="bg-white shadow-2xl overflow-hidden relative flex items-center justify-center rounded-md border border-slate-200"
                         style={{
                            height: '80vh',
                            aspectRatio: '210/297',
                            maxHeight: 'calc(95vw * 297/210)',
                            maxWidth: '95vw'
                         }}>
                        <div className="origin-center" style={{
                            transform: 'scale(calc(min(80vh, 95vw * 297/210) / 297mm))',
                            width: '210mm',
                            height: '297mm',
                            flexShrink: 0
                        }}>
                             <div className="p-[15mm] h-full bg-white">
                                <AdmitCardTemplate examName={viewingAdmitCard.name} subjects={viewingAdmitCard.subjects} side={previewSide} />
                             </div>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* Main CampusGrid Panel */}
        <DashboardPanel
            title="Academic Assessments — Exams, Results & Credentials"
            rightSlot={
                <div className="flex bg-[#F2F5F8] p-0.5 rounded-md border border-slate-200">
                    {[
                        { id: 'scheduled', label: `Scheduled (${scheduledExams.length})` },
                        { id: 'admit-card', label: `Admit Cards (${Object.keys(groupedExams).length})` },
                        { id: 'results', label: `Results (${overallStats.gradedCount})` },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-3 py-1 rounded text-[11.5px] font-semibold transition cursor-pointer whitespace-nowrap ${
                                activeTab === tab.id
                                    ? 'bg-[#0A4A8F] text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            }
        >
            <div className="p-4">
                {activeTab === 'scheduled' ? (
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A4A8F]">
                            <FaCalendarAlt /> Schedule Timeline
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {scheduledExams.length > 0 ? (
                                scheduledExams.map(exam => {
                                    const daysRemaining = getDaysRemaining(exam.date);
                                    const isUrgent = daysRemaining === "Today" || daysRemaining === "Tomorrow" || parseInt(daysRemaining) <= 3;

                                    return (
                                        <div
                                            key={exam._id}
                                            onClick={() => setViewingSyllabus({ subject: exam.subject, syllabus: getEffectiveSyllabusText(exam) })}
                                            className={`bg-white border border-slate-200 border-t-[3px] ${isUrgent ? 'border-t-rose-500' : 'border-t-[#0A4A8F]'} rounded-md overflow-hidden hover:border-[#1A6EC4]/60 hover:shadow-md transition-all group flex flex-col cursor-pointer`}
                                        >
                                            <div className="px-4 py-2.5 bg-[#F2F5F8] border-b border-slate-200 flex items-center justify-between gap-2">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0A4A8F] bg-[#F0F7FF] border border-[#CFE4FB] px-2 py-0.5 rounded">
                                                    {exam.type || 'Scheduled'}
                                                </span>
                                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${isUrgent ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]'}`}>
                                                    {daysRemaining}
                                                </span>
                                            </div>

                                            <div className="p-4 space-y-2.5 flex-1 text-left">
                                                <div>
                                                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#0A4A8F] transition-colors">
                                                        {exam.name}
                                                    </h3>
                                                    <p className="text-[11px] font-semibold text-[#1A6EC4] mt-0.5">
                                                        {exam.subject} • {exam.time || '09:00 AM'}
                                                    </p>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                                                    <div>
                                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Date</span>
                                                        <span className="font-semibold text-slate-700">
                                                            {new Date(exam.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                                        </span>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Max Marks</span>
                                                        <span className="font-semibold text-slate-700">{exam.maxMarks} pts</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="px-4 py-2 bg-[#F2F5F8]/60 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#0A4A8F]">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <FaClipboardList size={11} /> View Syllabus
                                                </span>
                                                <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="col-span-full py-12 text-center bg-[#F2F5F8]/60 rounded-md border border-dashed border-slate-200">
                                    <FaExclamationCircle className="mx-auto text-3xl text-slate-300 mb-2" />
                                    <p className="text-xs font-semibold text-slate-500">No upcoming assessments scheduled.</p>
                                </div>
                            )}
                        </div>
                    </div>
                ) : activeTab === 'admit-card' ? (
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A4A8F]">
                            <FaIdCard /> Admit Hall Tickets (Front + Watermarked Syllabus Back)
                        </div>

                        {Object.keys(groupedExams).length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                {Object.entries(groupedExams).map(([examName, subjects], idx) => (
                                    <div key={idx} className="bg-white border border-slate-200 rounded-md overflow-hidden hover:border-[#1A6EC4]/60 hover:shadow-md transition-all flex flex-col justify-between">
                                        <div className="px-4 py-3 bg-[#F2F5F8] border-b border-slate-200 flex items-center gap-3">
                                            <div className="w-9 h-9 bg-[#0A4A8F] text-white rounded flex items-center justify-center text-sm font-bold shrink-0">
                                                {idx + 1}
                                            </div>
                                            <div className="min-w-0 text-left">
                                                <h3 className="text-sm font-bold text-slate-900 truncate">{examName}</h3>
                                                <p className="text-[11px] font-medium text-slate-500">
                                                    {subjects.length} {subjects.length === 1 ? 'Subject' : 'Subjects'} Included
                                                </p>
                                            </div>
                                        </div>

                                        <div className="p-4 flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPreviewSide('front');
                                                    setViewingAdmitCard({ name: examName, subjects });
                                                }}
                                                className="flex-1 py-2 bg-[#F2F5F8] hover:bg-slate-200 text-slate-700 border border-slate-200 rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                                            >
                                                <FaEye size={11} /> Preview
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleUnifiedPrint({ name: examName, subjects })}
                                                className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                                            >
                                                <FaPrint size={11} /> Print
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-12 text-center bg-[#F2F5F8]/60 rounded-md border border-dashed border-slate-200">
                                <FaExclamationCircle className="mx-auto text-3xl text-slate-300 mb-2" />
                                <p className="text-xs font-semibold text-slate-500">Admit cards will be available near exam dates.</p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F2F5F8] border border-slate-200 rounded-md p-3">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A4A8F]">
                                <FaPoll /> Performance Transcript
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={filterCategory}
                                    onChange={(e) => setFilterCategory(e.target.value)}
                                    className="bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
                                >
                                    <option value="All">All Types</option>
                                    <option value="Main Exam">Main Exam</option>
                                    <option value="Class Test">Class Test</option>
                                </select>

                                <select
                                    value={filterSubject}
                                    onChange={(e) => setFilterSubject(e.target.value)}
                                    className="bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#1A6EC4] cursor-pointer"
                                >
                                    <option value="All">All Subjects</option>
                                    {[...new Set(exams.map(e => e.subject))].sort().map(sub => (
                                        <option key={sub} value={sub}>{sub}</option>
                                    ))}
                                </select>

                                <button
                                    type="button"
                                    onClick={() => setShowReportCard(true)}
                                    className="px-3.5 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                                >
                                    <FaPrint size={11} /> Print Report Card
                                </button>
                            </div>
                        </div>

                        {filteredResults.length > 0 ? (
                            <div className="overflow-x-auto border border-slate-200 rounded-md">
                                <table className="w-full text-left border-collapse text-[12.5px]">
                                    <thead>
                                        <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                                            <th className="py-2.5 px-3.5">Subject</th>
                                            <th className="py-2.5 px-3.5">Assessment</th>
                                            <th className="py-2.5 px-3.5">Type</th>
                                            <th className="py-2.5 px-3.5 text-center">Date</th>
                                            <th className="py-2.5 px-3.5 text-right">Score</th>
                                            <th className="py-2.5 px-3.5 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {filteredResults.map(exam => {
                                            const examMarks = marksData[exam._id] || [];
                                            const hasResults = examMarks.length > 0;
                                            const score = calculateTotal(examMarks);
                                            const percentage = hasResults && exam.maxMarks > 0 ? (score / exam.maxMarks) * 100 : 0;

                                            return (
                                                <tr key={exam._id} className="hover:bg-[#F2F5F8]/70 transition-colors">
                                                    <td className="py-2.5 px-3.5 font-bold text-slate-900">{exam.subject}</td>
                                                    <td className="py-2.5 px-3.5 text-slate-600">{exam.name}</td>
                                                    <td className="py-2.5 px-3.5">
                                                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${exam.type === 'Main Exam' ? 'bg-[#F0F7FF] text-[#1A6EC4] border-[#CFE4FB]' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                                                            {exam.type}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3.5 text-center text-xs text-slate-500">
                                                        {new Date(exam.date).toLocaleDateString()}
                                                    </td>
                                                    <td className="py-2.5 px-3.5 text-right">
                                                        {hasResults ? (
                                                            <div>
                                                                <span className="font-bold text-[#0A4A8F]">{score}</span>
                                                                <span className="text-slate-400"> / {exam.maxMarks}</span>
                                                                <span className="ml-2 text-[11px] font-semibold text-slate-500">({percentage.toFixed(1)}%)</span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-slate-400 italic">Awaiting</span>
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 px-3.5 text-right">
                                                        {hasResults ? (
                                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase ${percentage >= 40 ? 'bg-[#E6FAF6] text-[#0F766E] border-[#99E2D4]' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>
                                                                {percentage >= 40 ? <FaCheckCircle size={10} /> : <FaExclamationCircle size={10} />}
                                                                {percentage >= 40 ? 'Passed' : 'Failed'}
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold uppercase">
                                                                <FaClock size={9} /> Pending
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="py-12 text-center bg-[#F2F5F8]/60 rounded-md border border-dashed border-slate-200 space-y-3">
                                <FaPoll className="mx-auto text-3xl text-slate-300" />
                                <div>
                                    <h3 className="text-sm font-bold text-slate-700">No Results Found</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Adjust your filters to see more performance records.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setFilterCategory('All'); setFilterSubject('All'); }}
                                    className="px-4 py-1.5 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-xs font-semibold cursor-pointer"
                                >
                                    Reset All Filters
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </DashboardPanel>

        {viewingSyllabus && (
            <SyllabusModal 
                subject={viewingSyllabus.subject} 
                syllabus={viewingSyllabus.syllabus} 
                onClose={() => setViewingSyllabus(null)} 
            />
        )}

        {/* Official Student Academic Progress Report Modal */}
        {showReportCard && (
            <div
                className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-[130] flex justify-center modal-overlay-safe"
                onClick={() => setShowReportCard(false)}
            >
                <div
                    className="bg-white rounded-md shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden max-h-[calc(100vh-6.5rem)] flex flex-col"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div id="student-academic-report-content" className="p-6 space-y-5 text-left overflow-y-auto flex-1 bg-white">
                        {(() => {
                            const graded = exams.filter((e) => {
                                const categoryMatch = filterCategory === 'All' || e.type === filterCategory;
                                const subjectMatch = filterSubject === 'All' || e.subject === filterSubject;
                                return categoryMatch && subjectMatch && (marksData[e._id] || []).length > 0;
                            });
                            const totalObtained = graded.reduce((sum, e) => sum + calculateTotal(marksData[e._id]), 0);
                            const totalMax = graded.reduce((sum, e) => sum + Number(e.maxMarks || 0), 0);
                            const overallPct = totalMax > 0 ? ((totalObtained / totalMax) * 100).toFixed(1) : '0.0';
                            const passedAll = Number(overallPct) >= 40;

                            return (
                                <>
                                    <DocumentHeader
                                        schoolConfig={schoolConfig}
                                        docType="ACADEMIC PROGRESS REPORT"
                                        docNumber={`ROLL #${student.rollNum}`}
                                        docDate={new Date().toLocaleDateString()}
                                        statusLabel={graded.length > 0 ? (passedAll ? 'PASS' : 'NEEDS REVIEW') : 'PROVISIONAL'}
                                        statusTone={passedAll ? 'teal' : 'amber'}
                                    />

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F2F5F8] p-3.5 rounded border border-slate-200 text-[12px]">
                                        <div>
                                            <div className="text-[9.5px] font-bold uppercase text-slate-400">Student Name</div>
                                            <div className="font-bold text-slate-900">{student.name}</div>
                                        </div>
                                        <div>
                                            <div className="text-[9.5px] font-bold uppercase text-slate-400">Roll No.</div>
                                            <div className="font-mono font-bold text-[#0A4A8F]">#{student.rollNum}</div>
                                        </div>
                                        <div>
                                            <div className="text-[9.5px] font-bold uppercase text-slate-400">Class</div>
                                            <div className="font-bold text-slate-800">{student.sClass?.grade}-{student.sClass?.section}</div>
                                        </div>
                                        <div>
                                            <div className="text-[9.5px] font-bold uppercase text-slate-400">Aggregate</div>
                                            <div className="font-bold text-[#26BFA3]">{overallPct}%</div>
                                        </div>
                                    </div>

                                    <table className="w-full text-left border-collapse border border-slate-200 text-[12px]">
                                        <thead>
                                            <tr className="bg-[#0A4A8F] text-white text-[10.5px] uppercase tracking-wider">
                                                <th className="py-2 px-3">Assessment</th>
                                                <th className="py-2 px-3">Subject</th>
                                                <th className="py-2 px-3 text-right">Max</th>
                                                <th className="py-2 px-3 text-right">Obtained</th>
                                                <th className="py-2 px-3 text-right">% / Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {graded.length > 0 ? graded.map((ex) => {
                                                const sc = calculateTotal(marksData[ex._id]);
                                                const pct = ex.maxMarks > 0 ? ((sc / ex.maxMarks) * 100).toFixed(1) : '0.0';
                                                return (
                                                    <tr key={ex._id}>
                                                        <td className="py-2 px-3 text-slate-600">{ex.name}</td>
                                                        <td className="py-2 px-3 font-semibold text-slate-900">{ex.subject}</td>
                                                        <td className="py-2 px-3 text-right">{ex.maxMarks}</td>
                                                        <td className="py-2 px-3 text-right font-bold text-[#0A4A8F]">{sc}</td>
                                                        <td className="py-2 px-3 text-right font-semibold">
                                                            {pct}% ({Number(pct) >= 40 ? 'Pass' : 'Fail'})
                                                        </td>
                                                    </tr>
                                                );
                                            }) : (
                                                <tr>
                                                    <td colSpan="5" className="py-6 text-center text-slate-400 italic">
                                                        No evaluated marks available yet for the selected filters.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>

                                    <div className="grid grid-cols-3 gap-3 text-center">
                                        <div className="p-2.5 border border-slate-200 rounded bg-white">
                                            <div className="text-[10px] uppercase text-slate-400 font-bold">Grand Total</div>
                                            <div className="text-[15px] font-extrabold text-[#0A4A8F]">{totalObtained} / {totalMax}</div>
                                        </div>
                                        <div className="p-2.5 border border-slate-200 rounded bg-white">
                                            <div className="text-[10px] uppercase text-slate-400 font-bold">Percentage</div>
                                            <div className="text-[15px] font-extrabold text-[#26BFA3]">{overallPct}%</div>
                                        </div>
                                        <div className="p-2.5 border border-slate-200 rounded bg-white">
                                            <div className="text-[10px] uppercase text-slate-400 font-bold">Result Status</div>
                                            <div className="text-[15px] font-extrabold text-slate-800">{passedAll ? 'PROMOTED' : 'PENDING'}</div>
                                        </div>
                                    </div>

                                    <div className="pt-8 border-t border-slate-200 flex justify-between items-end text-[10.5px] text-slate-500">
                                        <div>
                                            <div className="w-32 border-b border-slate-400 mb-1" />
                                            <span>Class Teacher</span>
                                        </div>
                                        <div className="text-center">
                                            <div className="w-32 border-b border-slate-400 mb-1 mx-auto" />
                                            <span>Parent / Guardian</span>
                                        </div>
                                        <div className="text-right">
                                            <div className="w-36 border-b border-slate-400 mb-1 ml-auto" />
                                            <span>Principal / Seal</span>
                                        </div>
                                    </div>
                                </>
                            );
                        })()}
                    </div>

                    <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => printDocumentElement('student-academic-report-content', `Report-Card-${student.rollNum}`)}
                            className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <FaPrint size={13} /> Print / Save Report Card PDF
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowReportCard(false)}
                            className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

export default StudentExams;