'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  FileCheck2,
  PlusCircle,
  Search,
  Edit3,
  Trash2,
  BarChart3,
  Award,
  Trophy,
  Clock,
  CheckCircle2,
  X,
  Plus,
  RefreshCw,
  ArrowLeft,
  Eye,
  Upload,
  Printer,
  Share2,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Loader from './Loader';
import { KpiGradientCard, DashboardPanel } from './DashboardWidgets';
import { getCachedSchoolConfig, printDocumentElement } from '@/utils/documentPrint';
import DocumentHeader from './DocumentHeader';

const CertificateModal = dynamic(() => import('./CertificateModal'), {
  loading: () => <Loader fullScreen text="Loading Certificate..." />,
});

const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
};

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const createEmptyQuestion = () => ({
  questionText: '',
  questionType: 'MCQ',
  options: ['', '', '', ''],
  correctAnswers: [0],
  marks: 1,
  negativeMarks: 0,
  topic: 'General',
  difficulty: 'Medium',
  solution: '',
});

const createInitialTestForm = () => ({
  title: '',
  category: 'Mock Test',
  subject: '',
  eligibleClasses: [],
  scheduledStart: toLocalDateTimeInput(new Date()),
  scheduledEnd: '',
  durationMinutes: 30,
  status: 'Published',
  maxAttempts: 1,
  resultPolicy: 'Instant',
  showLeaderboardToStudents: true,
  shuffleQuestions: false,
  passingPercentage: 40,
  instructions: '',
  questions: [createEmptyQuestion()],
  certificateConfig: {
    enabled: true,
    title: 'Certificate of Achievement',
    minPercentage: 50,
    authorityName: '',
    authorityRole: 'Controller of Examinations',
  },
  rewardTiers: [
    {
      rankFrom: 1,
      rankTo: 1,
      minPercentage: 60,
      badge: 'Gold Winner',
      rewardTitle: '1st Place Merit Prize',
      prizeDetails: 'Medal + Merit Recognition',
    },
  ],
});

const MockTestManager = ({ portalTitle = 'Online Mock Tests & Quizzes' }) => {
  const [tests, setTests] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Create / Edit Test Modal
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderTab, setBuilderTab] = useState('settings'); // 'settings' | 'questions' | 'rewards'
  const [editingTest, setEditingTest] = useState(null);
  const [testForm, setTestForm] = useState(createInitialTestForm);
  const [bulkText, setBulkText] = useState('');
  const [showBulkBox, setShowBulkBox] = useState(false);

  // Analytics & Rewards View
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [inspectAttempt, setInspectAttempt] = useState(null);
  const [certPreview, setCertPreview] = useState(null);
  const [schoolConfig, setSchoolConfig] = useState(null);

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      try {
        setLoading(true);
        const [tRes, cRes, cfg] = await Promise.all([
          axios.get('/mock-tests/manage/all'),
          axios.get('/class/getall'),
          getCachedSchoolConfig(),
        ]);
        if (!mounted) return;
        setTests(Array.isArray(tRes.data) ? tRes.data : []);
        setClasses(Array.isArray(cRes.data) ? cRes.data : []);
        setSchoolConfig(cfg);
      } catch {
        if (mounted) toast.error('Failed to load mock tests');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadData();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  const filteredTests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tests.filter((t) => {
      const matchesCat = categoryFilter === 'All' || t.category === categoryFilter;
      const matchesQ =
        !q ||
        t.title?.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [tests, searchTerm, categoryFilter]);

  const kpis = useMemo(
    () => ({
      totalTests: tests.length,
      totalAttempts: tests.reduce((acc, t) => acc + (t.stats?.attemptCount || 0), 0),
      certsIssued: tests.reduce((acc, t) => acc + (t.stats?.certificatesIssued || 0), 0),
      rewardsGiven: tests.reduce((acc, t) => acc + (t.stats?.rewardsDistributed || 0), 0),
    }),
    [tests]
  );

  const openBuilder = (test = null) => {
    setBuilderTab('settings');
    setShowBulkBox(false);
    setBulkText('');
    if (test) {
      setEditingTest(test);
      setTestForm({
        title: test.title || '',
        category: test.category || 'Mock Test',
        subject: test.subject || '',
        eligibleClasses: (test.eligibleClasses || []).map((c) => c._id || c),
        scheduledStart: toLocalDateTimeInput(test.scheduledStart),
        scheduledEnd: toLocalDateTimeInput(test.scheduledEnd),
        durationMinutes: test.durationMinutes || 30,
        status: test.status || 'Published',
        maxAttempts: test.maxAttempts ?? 1,
        resultPolicy: test.resultPolicy || 'Instant',
        showLeaderboardToStudents: test.showLeaderboardToStudents !== false,
        shuffleQuestions: Boolean(test.shuffleQuestions),
        passingPercentage: test.passingPercentage ?? 40,
        instructions: test.instructions || '',
        questions:
          test.questions?.length > 0
            ? test.questions.map((q) => ({ ...q, options: [...(q.options || [])] }))
            : [createEmptyQuestion()],
        certificateConfig: {
          enabled: test.certificateConfig?.enabled !== false,
          title: test.certificateConfig?.title || 'Certificate of Achievement',
          minPercentage: test.certificateConfig?.minPercentage ?? 50,
          authorityName: test.certificateConfig?.authorityName || '',
          authorityRole: test.certificateConfig?.authorityRole || 'Controller of Examinations',
        },
        rewardTiers: Array.isArray(test.rewardTiers) ? test.rewardTiers.map((r) => ({ ...r })) : [],
      });
    } else {
      setEditingTest(null);
      setTestForm(createInitialTestForm());
    }
    setShowBuilder(true);
  };

  const handleBulkImport = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const imported = [];
    for (const line of lines) {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length < 6) continue;
      const [qText, opt1, opt2, opt3, opt4, ansNum, topic, solution] = parts;
      const opts = [opt1, opt2, opt3, opt4].filter(Boolean);
      const ansIndices = String(ansNum)
        .split(',')
        .map((n) => Number(n.trim()) - 1)
        .filter((idx) => idx >= 0 && idx < opts.length);
      if (!qText || opts.length < 2 || ansIndices.length === 0) continue;

      imported.push({
        questionText: qText,
        questionType: ansIndices.length > 1 ? 'MultiSelect' : 'MCQ',
        options: opts,
        correctAnswers: ansIndices,
        marks: 1,
        negativeMarks: 0,
        topic: topic || 'General',
        difficulty: 'Medium',
        solution: solution || '',
      });
    }

    if (imported.length === 0) {
      toast.error(
        'Format: Question | Opt1 | Opt2 | Opt3 | Opt4 | CorrectNo(1-4) | Topic | Solution'
      );
      return;
    }

    setTestForm((prev) => ({
      ...prev,
      questions: [
        ...prev.questions.filter((q) => q.questionText.trim()),
        ...imported,
      ],
    }));
    setBulkText('');
    setShowBulkBox(false);
    toast.success(`Imported ${imported.length} questions`);
  };

  const updateQuestion = (qIdx, patch) => {
    setTestForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === qIdx ? { ...q, ...patch } : q)),
    }));
  };

  const toggleCorrectAnswer = (qIdx, optIdx) => {
    const q = testForm.questions[qIdx];
    if (q.questionType === 'MultiSelect') {
      const curr = q.correctAnswers || [];
      const next = curr.includes(optIdx)
        ? curr.filter((x) => x !== optIdx)
        : [...curr, optIdx];
      updateQuestion(qIdx, { correctAnswers: next });
    } else {
      updateQuestion(qIdx, { correctAnswers: [optIdx] });
    }
  };

  const handleSaveTest = async (e) => {
    e.preventDefault();
    if (!testForm.title.trim() || !testForm.subject.trim() || !testForm.scheduledStart) {
      toast.error('Fill title, subject, and scheduled start time');
      setBuilderTab('settings');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...testForm,
        scheduledStart: new Date(testForm.scheduledStart).toISOString(),
        scheduledEnd: testForm.scheduledEnd
          ? new Date(testForm.scheduledEnd).toISOString()
          : null,
      };
      if (editingTest) {
        await axios.put(`/mock-tests/manage/${editingTest._id}`, payload);
        toast.success('Mock test updated');
      } else {
        await axios.post('/mock-tests/manage', payload);
        toast.success('Mock test scheduled');
      }
      setShowBuilder(false);
      setRefreshTick((t) => t + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save mock test');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTest = async (id) => {
    if (!window.confirm('Delete this mock test and all student attempts?')) return;
    try {
      await axios.delete(`/mock-tests/manage/${id}`);
      toast.success('Mock test deleted');
      if (analyticsData?.test?._id === id) setAnalyticsData(null);
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Failed to delete mock test');
    }
  };

  const openAnalytics = async (testId) => {
    setLoadingAnalytics(true);
    try {
      const res = await axios.get(`/mock-tests/manage/${testId}/analytics`);
      setAnalyticsData(res.data);
    } catch {
      toast.error('Failed to load analytics');
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const handleRewardUpdate = async (attemptId, payload) => {
    try {
      await axios.patch(`/mock-tests/attempts/${attemptId}/reward`, payload);
      toast.success('Updated reward / certificate');
      if (analyticsData?.test?._id) {
        openAnalytics(analyticsData.test._id);
      }
      setRefreshTick((t) => t + 1);
    } catch {
      toast.error('Failed to update record');
    }
  };

  const handleInspectStudent = async (attemptId) => {
    try {
      const res = await axios.get(`/mock-tests/attempts/${attemptId}`);
      setInspectAttempt(res.data);
    } catch {
      toast.error('Failed to load student answer sheet');
    }
  };

  // Analytics & Rewards Sub-View
  if (analyticsData) {
    const { test, summary, questionStats, attempts } = analyticsData;
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setAnalyticsData(null)}
              className="p-2 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0"
              title="Back to tests"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-slate-800 truncate">
                Analytics &amp; Rewards — {test.title}
              </h2>
              <p className="text-[12px] text-slate-500">
                {test.subject} • {test.category} • {test.questions?.length || 0} Questions •{' '}
                {test.durationMinutes} mins
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              printDocumentElement('printable-mocktest-merit', `${test.title} - Merit Report`)
            }
            className="px-3.5 py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded-md text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Printer size={14} /> Print Merit Report
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title="Total Attempts"
            value={summary.totalAttempts}
            subtitle={`${summary.passedCount} Passed`}
            icon={FileCheck2}
          />
          <KpiGradientCard
            variant="royal"
            title="Average Accuracy"
            value={`${summary.avgPercentage}%`}
            subtitle={`Pass Mark: ${test.passingPercentage}%`}
            icon={BarChart3}
          />
          <KpiGradientCard
            variant="amber"
            title="Highest Score"
            value={summary.highestScore}
            subtitle="Top Rank Benchmark"
            icon={Trophy}
          />
          <KpiGradientCard
            variant="coral"
            title="Pass Rate"
            value={`${summary.passRate}%`}
            subtitle="Cohort Qualification"
            icon={Award}
          />
        </div>

        <div id="printable-mocktest-merit" className="space-y-4">
          <div className="hidden print:block">
            <DocumentHeader
              schoolConfig={schoolConfig}
              docType="ASSESSMENT MERIT REPORT"
              docDate={new Date().toLocaleDateString()}
              statusLabel={test.subject}
            />
          </div>

          <DashboardPanel title={`Student Leaderboard, Certificates & Rewards (${attempts.length})`}>
            {attempts.length > 0 ? (
              <div className="overflow-x-auto custom-scrollbar -mx-4 md:-mx-5 -my-4 md:-my-5">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Score &amp; Accuracy</th>
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">Certificate</th>
                      <th className="py-3 px-4">Reward Distribution</th>
                      <th className="py-3 px-4 text-right no-print">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[12px]">
                    {attempts.map((att) => (
                      <tr key={att._id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-bold text-[#0A4A8F] tabular-nums">
                          #{att.rank}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">
                            {att.student?.name || 'Student'}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Roll: {att.student?.rollNum || '—'} •{' '}
                            {att.sClass ? `${att.sClass.grade}-${att.sClass.section}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-slate-800 tabular-nums">
                            {att.score}/{att.maxScore} ({att.percentage}%)
                          </div>
                          <span
                            className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              att.passed
                                ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {att.passed ? 'Qualified' : 'Needs Review'}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-600 tabular-nums">
                          {Math.floor((att.timeTakenSeconds || 0) / 60)}m{' '}
                          {(att.timeTakenSeconds || 0) % 60}s
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {att.certificate?.issued ? (
                            <button
                              type="button"
                              onClick={() =>
                                setCertPreview({
                                  studentName: att.student?.name,
                                  rollNum: att.student?.rollNum,
                                  className: att.sClass
                                    ? `${att.sClass.grade}-${att.sClass.section}`
                                    : '',
                                  testTitle: test.title,
                                  subject: test.subject,
                                  score: att.score,
                                  maxScore: att.maxScore,
                                  percentage: att.percentage,
                                  rank: att.rank,
                                  certificateTitle: att.certificate.title,
                                  serialNo: att.certificate.serialNo,
                                  issuedAt: att.certificate.issuedAt,
                                  authorityName: test.certificateConfig?.authorityName,
                                  authorityRole: test.certificateConfig?.authorityRole,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FFFBF0] border border-[#F2A900]/40 text-[#9a6b00] text-[11px] font-semibold cursor-pointer"
                            >
                              <Award size={12} /> View Cert
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleRewardUpdate(att._id, { issueCertificate: true })
                              }
                              className="px-2 py-1 rounded bg-slate-100 hover:bg-[#EBF3FC] text-slate-600 hover:text-[#0A4A8F] text-[11px] font-semibold cursor-pointer no-print"
                            >
                              + Issue Cert
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                att.reward?.status === 'Distributed'
                                  ? 'bg-[#26BFA3]/15 text-[#147a67]'
                                  : att.reward?.status === 'Pending' ||
                                    att.reward?.status === 'Approved'
                                  ? 'bg-[#FFFBF0] text-[#9a6b00] border border-[#F2A900]/40'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {att.reward?.tierLabel
                                ? `${att.reward.tierLabel} (${att.reward.status})`
                                : att.reward?.status || 'None'}
                            </span>
                            {att.reward?.status !== 'Distributed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleRewardUpdate(att._id, {
                                    rewardStatus: 'Distributed',
                                    rewardTitle:
                                      att.reward?.rewardTitle || `Rank #${att.rank} Prize`,
                                    tierLabel: att.reward?.tierLabel || `Rank #${att.rank}`,
                                  })
                                }
                                className="px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[10.5px] font-semibold cursor-pointer no-print"
                              >
                                Distribute
                              </button>
                            )}
                            {!att.reward?.publishedToWall && att.rank <= 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleRewardUpdate(att._id, { publishToWall: true })
                                }
                                title="Publish top scorer to Wall of Fame"
                                className="p-1 rounded bg-[#FFFBF0] text-[#9a6b00] hover:bg-[#F2A900] hover:text-white cursor-pointer no-print"
                              >
                                <Share2 size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => handleInspectStudent(att._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Eye size={12} /> Answers
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-10 text-center text-[13px] text-slate-400">
                No students have completed this test yet.
              </div>
            )}
          </DashboardPanel>

          <DashboardPanel title="Question-by-Question Accuracy Analysis">
            <div className="space-y-2.5">
              {questionStats.map((qs) => (
                <div
                  key={qs.questionId}
                  className="p-3 rounded border border-slate-200/80 bg-slate-50/70 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-[12.5px] font-semibold text-slate-800">
                      Q{qs.index}. {qs.questionText}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                        {qs.topic}
                      </span>
                      <span className="font-bold text-[#0A4A8F] tabular-nums">
                        {qs.accuracyPct}% correct ({qs.correct}/{qs.attempted})
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        qs.accuracyPct >= 60
                          ? 'bg-[#26BFA3]'
                          : qs.accuracyPct >= 35
                          ? 'bg-[#F2A900]'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${qs.accuracyPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </DashboardPanel>
        </div>

        {/* Inspect Student Answer Sheet Modal */}
        {inspectAttempt && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[170] flex justify-center modal-overlay-safe"
            onClick={() => setInspectAttempt(null)}
          >
            <div
              className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
                <div>
                  <h3 className="text-[15.5px] font-bold">
                    {inspectAttempt.attempt.student?.name} — Detailed Analysis
                  </h3>
                  <p className="text-[11.5px] text-white/75">
                    Score: {inspectAttempt.attempt.score}/{inspectAttempt.attempt.maxScore} (
                    {inspectAttempt.attempt.percentage}%) • Rank #{inspectAttempt.rank}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectAttempt(null)}
                  className="p-1.5 hover:bg-white/15 rounded cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(inspectAttempt.attempt.topicBreakdown || []).map((tb) => (
                    <div
                      key={tb.topic}
                      className="p-2.5 rounded border border-slate-200 bg-slate-50 text-[12px]"
                    >
                      <div className="font-bold text-slate-800">{tb.topic}</div>
                      <div className="text-[11px] text-slate-500">
                        {tb.correct}/{tb.total} correct ({tb.accuracyPct}%)
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-2.5">
                  {inspectAttempt.questionReview.map((qr) => (
                    <div
                      key={qr._id}
                      className={`p-3 rounded border text-[12px] space-y-1.5 ${
                        qr.selectedOptions.length === 0
                          ? 'border-slate-200 bg-slate-50'
                          : qr.isCorrect
                          ? 'border-[#26BFA3]/40 bg-[#26BFA3]/5'
                          : 'border-rose-200 bg-rose-50/40'
                      }`}
                    >
                      <div className="flex justify-between gap-2 font-semibold text-slate-800">
                        <span>
                          Q{qr.index}. {qr.questionText}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {qr.marksAwarded > 0 ? `+${qr.marksAwarded}` : qr.marksAwarded} marks
                        </span>
                      </div>
                      <div className="text-[11.5px] text-slate-600">
                        <b>Student Answer:</b>{' '}
                        {qr.selectedOptions.length > 0
                          ? qr.selectedOptions.map((idx) => qr.options[idx]).join(', ')
                          : 'Unanswered'}{' '}
                        • <b>Correct:</b>{' '}
                        {qr.correctAnswers.map((idx) => qr.options[idx]).join(', ')}
                      </div>
                      {qr.solution && (
                        <div className="p-2 bg-white rounded border border-slate-200 text-[11.5px] text-slate-700">
                          <b>Solution:</b> {qr.solution}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <CertificateModal
          open={Boolean(certPreview)}
          onClose={() => setCertPreview(null)}
          {...(certPreview || {})}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <FileCheck2 size={19} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[19px] font-bold text-slate-800 tracking-tight truncate">
              {portalTitle}
            </h1>
            <p className="text-[12px] text-slate-500 truncate">
              Schedule timed MCQ quizzes, instant analytics, solutions, certificates &amp; rewards
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => openBuilder(null)}
            className="px-3.5 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <PlusCircle size={15} /> Create Mock Test / Quiz
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Scheduled Tests"
          value={kpis.totalTests}
          subtitle="Mock Tests & Quizzes"
          icon={FileCheck2}
        />
        <KpiGradientCard
          variant="royal"
          title="Student Attempts"
          value={kpis.totalAttempts}
          subtitle="Graded Instantly"
          icon={BarChart3}
        />
        <KpiGradientCard
          variant="amber"
          title="Certificates Issued"
          value={kpis.certsIssued}
          subtitle="Verified Credentials"
          icon={Award}
        />
        <KpiGradientCard
          variant="coral"
          title="Rewards Distributed"
          value={kpis.rewardsGiven}
          subtitle="Prizes & Honors"
          icon={Trophy}
        />
      </div>

      {/* Tests Table */}
      <DashboardPanel
        title={`Mock Tests & Quizzes (${filteredTests.length})`}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-44 sm:w-56">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                size={14}
              />
              <input
                type="text"
                placeholder="Search title or subject..."
                className="w-full pl-8 pr-3 py-1.5 bg-white rounded border border-slate-200 focus:border-[#1A6EC4] outline-none text-[12px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter by category"
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px] text-slate-700 outline-none cursor-pointer"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Types</option>
              <option value="Mock Test">Mock Test</option>
              <option value="Quiz">Quiz</option>
              <option value="Practice">Practice</option>
            </select>
          </div>
        }
      >
        {loading && tests.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-slate-500">Loading tests...</div>
        ) : filteredTests.length > 0 ? (
          <div className="overflow-x-auto custom-scrollbar -mx-4 md:-mx-5 -my-4 md:-my-5">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Test / Quiz Title</th>
                  <th className="py-3 px-4">Schedule &amp; Duration</th>
                  <th className="py-3 px-4">Questions &amp; Policy</th>
                  <th className="py-3 px-4">Attempts &amp; Avg</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                {filteredTests.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{t.title}</div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] text-[10px] font-semibold">
                          {t.category}
                        </span>
                        <span className="text-[11px] text-slate-500">{t.subject}</span>
                        <span className="text-[10.5px] text-slate-400">
                          •{' '}
                          {t.eligibleClasses?.length > 0
                            ? t.eligibleClasses.map((c) => `${c.grade}-${c.section}`).join(', ')
                            : 'All Classes'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800 tabular-nums">
                        {formatDateTime(t.scheduledStart)}
                      </div>
                      <div className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                        <Clock size={11} /> {t.durationMinutes} mins • {t.status}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-700">
                        {t.questions?.length || 0} Qs • Pass {t.passingPercentage}%
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.resultPolicy === 'Instant' ? 'Instant Result & Solutions' : 'After Window'}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800 tabular-nums">
                        {t.stats?.attemptCount || 0} attempts
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        Avg: {Math.round(t.stats?.avgPct || 0)}% • Certs:{' '}
                        {t.stats?.certificatesIssued || 0}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openAnalytics(t._id)}
                          disabled={loadingAnalytics}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white text-[11.5px] font-semibold cursor-pointer"
                        >
                          <BarChart3 size={13} /> Analytics
                        </button>
                        <button
                          type="button"
                          onClick={() => openBuilder(t)}
                          title="Edit mock test"
                          className="p-1.5 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTest(t._id)}
                          title="Delete mock test"
                          className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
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
          <div className="py-14 text-center space-y-2.5">
            <FileCheck2 size={34} className="mx-auto text-slate-300" />
            <p className="text-[13.5px] font-semibold text-slate-600">
              No mock tests or quizzes scheduled yet
            </p>
            <button
              type="button"
              onClick={() => openBuilder(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold cursor-pointer"
            >
              <PlusCircle size={15} /> Create First Mock Test
            </button>
          </div>
        )}
      </DashboardPanel>

      {/* Builder Modal */}
      {showBuilder && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[140] flex justify-center modal-overlay-safe"
          onClick={() => !submitting && setShowBuilder(false)}
        >
          <div
            className="bg-white rounded-md border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[calc(100vh-6.5rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[16px] font-bold">
                  {editingTest ? 'Edit Mock Test / Quiz' : 'Create & Schedule Mock Test / Quiz'}
                </h2>
                <p className="text-white/75 text-[11.5px]">
                  Configure timing, MCQ/Multi-Select questions with solutions, certificates &amp; rewards
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setShowBuilder(false)}
                className="p-1.5 hover:bg-white/15 rounded cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2 shrink-0">
              {[
                { id: 'settings', label: '1. Schedule & Rules' },
                { id: 'questions', label: `2. Questions & Solutions (${testForm.questions.length})` },
                { id: 'rewards', label: '3. Certificates & Rewards' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBuilderTab(t.id)}
                  className={`px-3.5 py-1.5 rounded text-[12px] font-semibold cursor-pointer ${
                    builderTab === t.id
                      ? 'bg-[#0A4A8F] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveTest} className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
              {builderTab === 'settings' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Test / Quiz Title *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Science Unit-1 Live Mock Quiz"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px] outline-none"
                        value={testForm.title}
                        onChange={(e) => setTestForm({ ...testForm, title: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">Category</label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px]"
                        value={testForm.category}
                        onChange={(e) => setTestForm({ ...testForm, category: e.target.value })}
                      >
                        <option value="Mock Test">Mock Test</option>
                        <option value="Quiz">Quiz</option>
                        <option value="Practice">Practice</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">Subject *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Mathematics"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px]"
                        value={testForm.subject}
                        onChange={(e) => setTestForm({ ...testForm, subject: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Start Date &amp; Time *
                      </label>
                      <input
                        type="datetime-local"
                        required
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px]"
                        value={testForm.scheduledStart}
                        onChange={(e) =>
                          setTestForm({ ...testForm, scheduledStart: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Close Date &amp; Time (Opt.)
                      </label>
                      <input
                        type="datetime-local"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px]"
                        value={testForm.scheduledEnd}
                        onChange={(e) =>
                          setTestForm({ ...testForm, scheduledEnd: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Timer Duration (Mins) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px]"
                        value={testForm.durationMinutes}
                        onChange={(e) =>
                          setTestForm({
                            ...testForm,
                            durationMinutes: Number(e.target.value) || 15,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Passing %
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px]"
                        value={testForm.passingPercentage}
                        onChange={(e) =>
                          setTestForm({
                            ...testForm,
                            passingPercentage: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Max Attempts (0 = Unlim.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px]"
                        value={testForm.maxAttempts}
                        onChange={(e) =>
                          setTestForm({ ...testForm, maxAttempts: Number(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">
                        Result &amp; Solutions
                      </label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px]"
                        value={testForm.resultPolicy}
                        onChange={(e) => setTestForm({ ...testForm, resultPolicy: e.target.value })}
                      >
                        <option value="Instant">Instant on Submit</option>
                        <option value="AfterWindow">After Window Closes</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11.5px] font-semibold text-slate-700">Status</label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[13px]"
                        value={testForm.status}
                        onChange={(e) => setTestForm({ ...testForm, status: e.target.value })}
                      >
                        <option value="Published">Published</option>
                        <option value="Draft">Draft</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11.5px] font-semibold text-slate-700">
                      Target Classes (Leave empty for All Classes)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {classes.map((cls) => {
                        const picked = testForm.eligibleClasses.includes(cls._id);
                        return (
                          <button
                            key={cls._id}
                            type="button"
                            onClick={() =>
                              setTestForm((prev) => ({
                                ...prev,
                                eligibleClasses: picked
                                  ? prev.eligibleClasses.filter((id) => id !== cls._id)
                                  : [...prev.eligibleClasses, cls._id],
                              }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                              picked
                                ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {cls.grade}-{cls.section}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 pt-1">
                    <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={testForm.shuffleQuestions}
                        onChange={(e) =>
                          setTestForm({ ...testForm, shuffleQuestions: e.target.checked })
                        }
                      />
                      Shuffle Question Order
                    </label>
                    <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={testForm.showLeaderboardToStudents}
                        onChange={(e) =>
                          setTestForm({
                            ...testForm,
                            showLeaderboardToStudents: e.target.checked,
                          })
                        }
                      />
                      Show Class Leaderboard to Students
                    </label>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11.5px] font-semibold text-slate-700">
                      Test Instructions
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Marking scheme, time rules, calculator/no-gadgets notice..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-[12.5px]"
                      value={testForm.instructions}
                      onChange={(e) => setTestForm({ ...testForm, instructions: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {builderTab === 'questions' && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[12px] text-slate-600">
                      Select correct answer(s) using the check button and add a detailed solution for student review.
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowBulkBox((v) => !v)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Upload size={13} /> Bulk Import
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTestForm((prev) => ({
                            ...prev,
                            questions: [...prev.questions, createEmptyQuestion()],
                          }))
                        }
                        className="px-3 py-1.5 bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={14} /> Add Question
                      </button>
                    </div>
                  </div>

                  {showBulkBox && (
                    <div className="p-3 bg-[#F0F7FF] border border-[#CFE4FB] rounded-md space-y-2">
                      <div className="text-[11px] font-semibold text-[#0A4A8F]">
                        Paste 1 question per line: Question | Opt1 | Opt2 | Opt3 | Opt4 | CorrectIndex(1-4) | Topic | Solution
                      </div>
                      <textarea
                        rows={4}
                        placeholder="What is H2O? | Water | Oxygen | Acid | Salt | 1 | Chemistry | H2O is the chemical formula for water."
                        className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded text-[12px]"
                        value={bulkText}
                        onChange={(e) => setBulkText(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={handleBulkImport}
                        className="px-3 py-1.5 bg-[#0A4A8F] text-white rounded text-[11.5px] font-semibold cursor-pointer"
                      >
                        Import Questions
                      </button>
                    </div>
                  )}

                  <div className="space-y-3">
                    {testForm.questions.map((q, qIdx) => (
                      <div
                        key={qIdx}
                        className="p-4 bg-slate-50 rounded-md border border-slate-200/90 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12px] font-bold text-[#0A4A8F]">
                            Question #{qIdx + 1}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              className="px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px]"
                              value={q.questionType}
                              onChange={(e) => {
                                const newType = e.target.value;
                                updateQuestion(qIdx, {
                                  questionType: newType,
                                  options:
                                    newType === 'TrueFalse'
                                      ? ['True', 'False']
                                      : q.options.length < 2
                                      ? ['', '', '', '']
                                      : q.options,
                                  correctAnswers: [0],
                                });
                              }}
                            >
                              <option value="MCQ">MCQ (Single)</option>
                              <option value="MultiSelect">Multi-Select (Optional)</option>
                              <option value="TrueFalse">True / False</option>
                            </select>
                            <input
                              type="text"
                              placeholder="Topic"
                              className="w-28 px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px]"
                              value={q.topic}
                              onChange={(e) => updateQuestion(qIdx, { topic: e.target.value })}
                            />
                            <input
                              type="number"
                              min={0.25}
                              step="0.25"
                              title="Marks"
                              className="w-16 px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px]"
                              value={q.marks}
                              onChange={(e) =>
                                updateQuestion(qIdx, { marks: Number(e.target.value) || 1 })
                              }
                            />
                            <input
                              type="number"
                              min={0}
                              step="0.25"
                              title="Negative Marks"
                              placeholder="-Neg"
                              className="w-16 px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px]"
                              value={q.negativeMarks}
                              onChange={(e) =>
                                updateQuestion(qIdx, {
                                  negativeMarks: Number(e.target.value) || 0,
                                })
                              }
                            />
                            {testForm.questions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setTestForm((prev) => ({
                                    ...prev,
                                    questions: prev.questions.filter((_, i) => i !== qIdx),
                                  }))
                                }
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>

                        <textarea
                          rows={2}
                          required
                          placeholder="Enter question statement..."
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                          value={q.questionText}
                          onChange={(e) => updateQuestion(qIdx, { questionText: e.target.value })}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = (q.correctAnswers || []).includes(optIdx);
                            return (
                              <div key={optIdx} className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => toggleCorrectAnswer(qIdx, optIdx)}
                                  title="Mark as correct answer"
                                  className={`p-1.5 rounded border shrink-0 cursor-pointer ${
                                    isCorrect
                                      ? 'bg-[#26BFA3] text-white border-[#26BFA3]'
                                      : 'bg-white text-slate-400 border-slate-200'
                                  }`}
                                >
                                  <CheckCircle2 size={14} />
                                </button>
                                <input
                                  type="text"
                                  required
                                  disabled={q.questionType === 'TrueFalse'}
                                  placeholder={`Option ${optIdx + 1}`}
                                  className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12px]"
                                  value={opt}
                                  onChange={(e) => {
                                    const nextOpts = [...q.options];
                                    nextOpts[optIdx] = e.target.value;
                                    updateQuestion(qIdx, { options: nextOpts });
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>

                        <textarea
                          rows={2}
                          placeholder="Solution Explanation (shown to students in final review)..."
                          className="w-full px-3 py-1.5 bg-[#FFFBF0] border border-[#F2A900]/40 rounded text-[12px] outline-none"
                          value={q.solution}
                          onChange={(e) => updateQuestion(qIdx, { solution: e.target.value })}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {builderTab === 'rewards' && (
                <div className="space-y-5">
                  <div className="p-4 bg-[#EBF3FC]/50 rounded-md border border-[#1A6EC4]/25 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[12.5px] font-bold text-[#0A4A8F] uppercase">
                          Automated Certificate Issuance
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Qualifying students receive an instant printable certificate with serial number
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-[12px] font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={testForm.certificateConfig.enabled}
                          onChange={(e) =>
                            setTestForm({
                              ...testForm,
                              certificateConfig: {
                                ...testForm.certificateConfig,
                                enabled: e.target.checked,
                              },
                            })
                          }
                        />
                        Enable Certificates
                      </label>
                    </div>

                    {testForm.certificateConfig.enabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div className="space-y-1 sm:col-span-2">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Certificate Heading
                          </label>
                          <input
                            type="text"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                            value={testForm.certificateConfig.title}
                            onChange={(e) =>
                              setTestForm({
                                ...testForm,
                                certificateConfig: {
                                  ...testForm.certificateConfig,
                                  title: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Min Qualifying % (0 = All)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                            value={testForm.certificateConfig.minPercentage}
                            onChange={(e) =>
                              setTestForm({
                                ...testForm,
                                certificateConfig: {
                                  ...testForm.certificateConfig,
                                  minPercentage: Number(e.target.value) || 0,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-700">
                            Signatory Role
                          </label>
                          <input
                            type="text"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px]"
                            value={testForm.certificateConfig.authorityRole}
                            onChange={(e) =>
                              setTestForm({
                                ...testForm,
                                certificateConfig: {
                                  ...testForm.certificateConfig,
                                  authorityRole: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[12.5px] font-bold text-[#9a6b00] uppercase">
                          Rewards &amp; Prize Distribution Tiers
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Match top ranks &amp; percentages automatically for prize tracking
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setTestForm((prev) => ({
                            ...prev,
                            rewardTiers: [
                              ...prev.rewardTiers,
                              {
                                rankFrom: 2,
                                rankTo: 3,
                                minPercentage: 50,
                                badge: 'Merit Badge',
                                rewardTitle: 'Top Ranker Prize',
                                prizeDetails: '',
                              },
                            ],
                          }))
                        }
                        className="px-2.5 py-1 bg-[#FFFBF0] border border-[#F2A900]/40 text-[#9a6b00] rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={13} /> Add Reward Tier
                      </button>
                    </div>

                    {testForm.rewardTiers.map((tier, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-slate-50 rounded border border-slate-200 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center"
                      >
                        <input
                          type="number"
                          min={1}
                          placeholder="From Rank"
                          title="From Rank"
                          className="px-2 py-1.5 bg-white border border-slate-200 rounded text-[12px]"
                          value={tier.rankFrom}
                          onChange={(e) =>
                            setTestForm((prev) => ({
                              ...prev,
                              rewardTiers: prev.rewardTiers.map((r, i) =>
                                i === idx ? { ...r, rankFrom: Number(e.target.value) || 1 } : r
                              ),
                            }))
                          }
                        />
                        <input
                          type="number"
                          min={1}
                          placeholder="To Rank"
                          title="To Rank"
                          className="px-2 py-1.5 bg-white border border-slate-200 rounded text-[12px]"
                          value={tier.rankTo}
                          onChange={(e) =>
                            setTestForm((prev) => ({
                              ...prev,
                              rewardTiers: prev.rewardTiers.map((r, i) =>
                                i === idx ? { ...r, rankTo: Number(e.target.value) || 1 } : r
                              ),
                            }))
                          }
                        />
                        <input
                          type="text"
                          placeholder="Badge (Gold Winner)"
                          className="px-2 py-1.5 bg-white border border-slate-200 rounded text-[12px]"
                          value={tier.badge}
                          onChange={(e) =>
                            setTestForm((prev) => ({
                              ...prev,
                              rewardTiers: prev.rewardTiers.map((r, i) =>
                                i === idx ? { ...r, badge: e.target.value } : r
                              ),
                            }))
                          }
                        />
                        <input
                          type="text"
                          placeholder="Reward Title"
                          className="sm:col-span-2 px-2 py-1.5 bg-white border border-slate-200 rounded text-[12px]"
                          value={tier.rewardTitle}
                          onChange={(e) =>
                            setTestForm((prev) => ({
                              ...prev,
                              rewardTiers: prev.rewardTiers.map((r, i) =>
                                i === idx ? { ...r, rewardTitle: e.target.value } : r
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setTestForm((prev) => ({
                              ...prev,
                              rewardTiers: prev.rewardTiers.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded justify-self-end cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowBuilder(false)}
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
                    : editingTest
                    ? 'Update Mock Test'
                    : 'Publish Mock Test'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MockTestManager;
