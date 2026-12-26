'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useOutletContext } from '@/lib/routerCompat';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  FileCheck2,
  Clock,
  Play,
  Award,
  Trophy,
  BarChart3,
  CheckCircle2,
  XCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const CertificateModal = dynamic(() => import('@/components/CertificateModal'), {
  loading: () => <Loader fullScreen text="Loading Certificate..." />,
});

const formatTimer = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

const formatDateTime = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const StudentMockTests = () => {
  const { student } = useOutletContext() || {};

  const [tab, setTab] = useState('available'); // 'available' | 'history' | 'rewards'
  const [tests, setTests] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  // Active Timed Runner State
  const [runner, setRunner] = useState(null); // { attempt, test }
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answersMap, setAnswersMap] = useState({}); // { [qId]: number[] }
  const [markedSet, setMarkedSet] = useState({}); // { [qId]: boolean }
  const [submitting, setSubmitting] = useState(false);

  // Instant Result & Solutions View State
  const [resultView, setResultView] = useState(null);
  const [certPreview, setCertPreview] = useState(null);

  const answersRef = useRef({});
  answersRef.current = answersMap;
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    const loadList = async () => {
      try {
        setLoading(true);
        const res = await axios.get('/mock-tests/student/list');
        if (!mounted) return;
        setTests(Array.isArray(res.data?.tests) ? res.data.tests : []);
        setHistory(Array.isArray(res.data?.history) ? res.data.history : []);
      } catch {
        if (mounted) toast.error('Failed to load mock tests');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadList();
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  const executeSubmit = useCallback(
    async (attemptId, isAuto = false) => {
      if (!attemptId || submitting) return;
      setSubmitting(true);
      try {
        const answersArray = Object.entries(answersRef.current).map(
          ([questionId, selectedOptions]) => ({
            questionId,
            selectedOptions,
          })
        );
        const res = await axios.post(`/mock-tests/attempts/${attemptId}/submit`, {
          answers: answersArray,
          autoSubmitted: isAuto,
        });
        toast.success(
          isAuto ? 'Time expired — test auto-submitted!' : 'Test submitted! Viewing instant results.'
        );
        setRunner(null);
        setResultView(res.data);
        setRefreshTick((t) => t + 1);
      } catch (error) {
        toast.error(error.response?.data?.message || 'Submission failed');
      } finally {
        setSubmitting(false);
      }
    },
    [submitting]
  );

  // Live countdown timer while runner is open
  useEffect(() => {
    if (!runner) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            executeSubmit(runner.attempt._id, true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [runner, executeSubmit]);

  const handleStartTest = async (testId) => {
    try {
      const res = await axios.post(`/mock-tests/${testId}/start`);
      const { attempt, test, remainingSeconds } = res.data;
      const prefill = {};
      (attempt.answers || []).forEach((a) => {
        if (a.questionId && Array.isArray(a.selectedOptions)) {
          prefill[String(a.questionId)] = a.selectedOptions;
        }
      });
      autoSubmittedRef.current = false;
      setAnswersMap(prefill);
      setMarkedSet({});
      setCurrentIdx(0);
      setSecondsLeft(remainingSeconds || test.durationMinutes * 60);
      setResultView(null);
      setRunner({ attempt, test });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Cannot start test');
    }
  };

  const openAttemptResult = async (attemptId) => {
    try {
      const res = await axios.get(`/mock-tests/attempts/${attemptId}`);
      setResultView(res.data);
    } catch {
      toast.error('Failed to load result details');
    }
  };

  const toggleOption = (q, optIdx) => {
    const qId = String(q._id);
    setAnswersMap((prev) => {
      const curr = prev[qId] || [];
      let next;
      if (q.questionType === 'MultiSelect') {
        next = curr.includes(optIdx) ? curr.filter((x) => x !== optIdx) : [...curr, optIdx];
      } else {
        next = [optIdx];
      }
      const updated = { ...prev, [qId]: next };

      // Background draft save
      if (runner?.attempt?._id) {
        const payload = Object.entries(updated).map(([questionId, selectedOptions]) => ({
          questionId,
          selectedOptions,
        }));
        axios
          .patch(`/mock-tests/attempts/${runner.attempt._id}/progress`, { answers: payload })
          .catch(() => {});
      }
      return updated;
    });
  };

  const certList = useMemo(() => history.filter((h) => h.certificate?.issued), [history]);
  const rewardList = useMemo(() => history.filter((h) => h.reward?.eligible), [history]);

  // 1. Live Timed Test Runner
  if (runner) {
    const { attempt, test } = runner;
    const questions = test.questions || [];
    const activeQ = questions[currentIdx] || {};
    const activeQId = String(activeQ._id || '');
    const selectedForActive = answersMap[activeQId] || [];
    const answeredCount = Object.values(answersMap).filter((arr) => arr?.length > 0).length;

    return (
      <div className="space-y-4">
        {/* Timer Top Bar */}
        <div className="bg-white border border-slate-200 rounded-md shadow-xs px-4 md:px-5 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-14 z-20">
          <div>
            <h1 className="text-[16px] font-bold text-slate-800">{test.title}</h1>
            <p className="text-[11.5px] text-slate-500">
              {test.subject} • Question {currentIdx + 1} of {questions.length} • Answered{' '}
              {answeredCount}/{questions.length}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={`px-3.5 py-1.5 rounded-md font-mono font-bold text-[15px] inline-flex items-center gap-1.5 border ${
                secondsLeft <= 60
                  ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                  : secondsLeft <= 180
                  ? 'bg-[#FFFBF0] text-[#9a6b00] border-[#F2A900]'
                  : 'bg-[#EBF3FC] text-[#0A4A8F] border-[#1A6EC4]/30'
              }`}
            >
              <Clock size={15} /> {formatTimer(secondsLeft)}
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                if (
                  window.confirm(
                    `Submit test now? You answered ${answeredCount} of ${questions.length} questions.`
                  )
                ) {
                  executeSubmit(attempt._id, false);
                }
              }}
              className="px-4 py-2 bg-[#26BFA3] hover:bg-[#20a78e] text-white rounded-md text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Finish & Submit'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Question Card */}
          <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-md shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-[#0A4A8F] text-white text-[11px] font-bold">
                  Q{currentIdx + 1}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] text-[10.5px] font-semibold">
                  {activeQ.questionType === 'MultiSelect'
                    ? 'Multiple Choice (Select all that apply)'
                    : activeQ.questionType === 'TrueFalse'
                    ? 'True / False'
                    : 'Single Choice MCQ'}
                </span>
                {activeQ.topic && (
                  <span className="text-[11px] text-slate-400">• {activeQ.topic}</span>
                )}
              </div>
              <div className="text-[11.5px] font-semibold text-slate-600">
                +{activeQ.marks} marks
                {activeQ.negativeMarks > 0 ? ` / -${activeQ.negativeMarks}` : ''}
              </div>
            </div>

            <div className="text-[15px] font-semibold text-slate-800 leading-relaxed whitespace-pre-line">
              {activeQ.questionText}
            </div>

            <div className="space-y-2.5 pt-1">
              {(activeQ.options || []).map((opt, optIdx) => {
                const isSelected = selectedForActive.includes(optIdx);
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => toggleOption(activeQ, optIdx)}
                    className={`w-full text-left px-4 py-3 rounded-md border flex items-center gap-3 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#EBF3FC] border-[#0A4A8F] text-[#0A4A8F] font-semibold'
                        : 'bg-white border-slate-200 hover:border-[#1A6EC4]/60 text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full border flex items-center justify-center text-[11.5px] font-bold shrink-0 ${
                        isSelected
                          ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                          : 'bg-slate-50 text-slate-500 border-slate-300'
                      }`}
                    >
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="text-[13.5px]">{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMarkedSet((prev) => ({ ...prev, [activeQId]: !prev[activeQId] }))
                  }
                  className={`px-3 py-1.5 rounded border text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    markedSet[activeQId]
                      ? 'bg-[#FFFBF0] border-[#F2A900] text-[#9a6b00]'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Flag size={13} /> {markedSet[activeQId] ? 'Marked' : 'Mark Review'}
                </button>
                <button
                  type="button"
                  onClick={() => setAnswersMap((prev) => ({ ...prev, [activeQId]: [] }))}
                  className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-[12px] font-semibold cursor-pointer"
                >
                  Clear Answer
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="px-3 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={14} /> Previous
                </button>
                <button
                  type="button"
                  disabled={currentIdx >= questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="px-3.5 py-1.5 rounded bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Question Palette */}
          <DashboardPanel title="Question Palette" className="lg:col-span-4">
            <div className="space-y-3">
              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const id = String(q._id);
                  const answered = (answersMap[id] || []).length > 0;
                  const marked = Boolean(markedSet[id]);
                  const isCurrent = idx === currentIdx;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`py-2 rounded text-[12px] font-bold border transition cursor-pointer ${
                        isCurrent
                          ? 'bg-[#0A4A8F] text-white border-[#0A4A8F] ring-2 ring-[#1A6EC4]/40'
                          : marked
                          ? 'bg-[#FFFBF0] text-[#9a6b00] border-[#F2A900]'
                          : answered
                          ? 'bg-[#26BFA3] text-white border-[#26BFA3]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-1.5 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#26BFA3]" /> Answered
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#FFFBF0] border border-[#F2A900]" /> Marked
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#0A4A8F]" /> Current
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-slate-100 border border-slate-200" /> Unvisited
                </div>
              </div>
            </div>
          </DashboardPanel>
        </div>
      </div>
    );
  }

  // 2. Instant Result, Analytics & Solutions Review View
  if (resultView) {
    const { attempt, test, rank, totalParticipants, solutionsUnlocked, questionReview, leaderboard } =
      resultView;
    const mins = Math.floor((attempt.timeTakenSeconds || 0) / 60);
    const secs = (attempt.timeTakenSeconds || 0) % 60;

    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setResultView(null)}
              className="p-2 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <ArrowLeft size={16} />
            </button>
            <div>
              <h1 className="text-[17px] font-bold text-slate-800">
                Instant Result &amp; Analysis — {test.title}
              </h1>
              <p className="text-[12px] text-slate-500">
                {test.subject} • Attempt #{attempt.attemptNumber} •{' '}
                {attempt.passed ? 'Qualified / Passed' : 'Needs Improvement'}
              </p>
            </div>
          </div>

          {attempt.certificate?.issued && (
            <button
              type="button"
              onClick={() =>
                setCertPreview({
                  studentName: attempt.student?.name || student?.name,
                  rollNum: attempt.student?.rollNum || student?.rollNum,
                  className: attempt.sClass
                    ? `${attempt.sClass.grade}-${attempt.sClass.section}`
                    : '',
                  testTitle: test.title,
                  subject: test.subject,
                  score: attempt.score,
                  maxScore: attempt.maxScore,
                  percentage: attempt.percentage,
                  rank,
                  certificateTitle: attempt.certificate.title,
                  serialNo: attempt.certificate.serialNo,
                  issuedAt: attempt.certificate.issuedAt,
                  authorityName: test.certificateConfig?.authorityName,
                  authorityRole: test.certificateConfig?.authorityRole,
                })
              }
              className="px-4 py-2 bg-[#F2A900] hover:opacity-95 text-slate-900 rounded-md text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Award size={15} /> Print Official Certificate
            </button>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title="Score Obtained"
            value={`${attempt.score} / ${attempt.maxScore}`}
            subtitle={`${attempt.correctCount} Correct • ${attempt.wrongCount} Wrong`}
            icon={CheckCircle2}
          />
          <KpiGradientCard
            variant="royal"
            title="Accuracy"
            value={`${attempt.percentage}%`}
            subtitle={attempt.passed ? 'Passed Threshold' : `Pass Mark: ${test.passingPercentage}%`}
            icon={BarChart3}
          />
          <KpiGradientCard
            variant="amber"
            title="Cohort Rank"
            value={rank ? `#${rank} of ${totalParticipants}` : '—'}
            subtitle={
              attempt.reward?.eligible
                ? `Reward: ${attempt.reward.tierLabel} (${attempt.reward.status})`
                : 'Performance Standing'
            }
            icon={Trophy}
          />
          <KpiGradientCard
            variant="coral"
            title="Time Taken"
            value={`${mins}m ${secs}s`}
            subtitle={`${attempt.unansweredCount} Skipped`}
            icon={Clock}
          />
        </div>

        {/* Topic Breakdown + Optional Leaderboard */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <DashboardPanel title="Topic-Wise Performance Analysis">
            <div className="space-y-3">
              {(attempt.topicBreakdown || []).map((tb) => (
                <div key={tb.topic} className="space-y-1">
                  <div className="flex justify-between text-[12.5px] font-semibold">
                    <span className="text-slate-700">{tb.topic}</span>
                    <span className="text-[#0A4A8F] tabular-nums">
                      {tb.correct}/{tb.total} ({tb.accuracyPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        tb.accuracyPct >= 70
                          ? 'bg-[#26BFA3]'
                          : tb.accuracyPct >= 40
                          ? 'bg-[#F2A900]'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${tb.accuracyPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </DashboardPanel>

          {leaderboard?.length > 0 && (
            <DashboardPanel title="Top Performers Leaderboard">
              <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase">
                      <th className="py-2.5 px-4">Rank</th>
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[12px]">
                    {leaderboard.map((row) => (
                      <tr key={`${row.rank}-${row.rollNum}`}>
                        <td className="py-2.5 px-4 font-bold text-[#0A4A8F]">#{row.rank}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-700">
                          {row.studentName}{' '}
                          <span className="text-[11px] text-slate-400">({row.className})</span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold tabular-nums">
                          {row.score}/{row.maxScore} ({row.percentage}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DashboardPanel>
          )}
        </div>

        {/* Solutions Review Section at Bottom */}
        <DashboardPanel title="Detailed Answer Key & Solutions">
          {!solutionsUnlocked ? (
            <div className="py-10 text-center text-[13px] text-slate-500">
              Solutions will unlock once the scheduled assessment window closes (
              {formatDateTime(test.scheduledEnd)}).
            </div>
          ) : (
            <div className="space-y-4">
              {questionReview.map((qr) => {
                const isSkipped = !qr.selectedOptions || qr.selectedOptions.length === 0;
                return (
                  <div
                    key={qr._id}
                    className={`p-4 rounded-md border space-y-3 ${
                      isSkipped
                        ? 'border-slate-200 bg-slate-50/60'
                        : qr.isCorrect
                        ? 'border-[#26BFA3]/40 bg-[#26BFA3]/5'
                        : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#0A4A8F] text-white text-[11px] font-bold">
                          Q{qr.index}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {qr.topic}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold inline-flex items-center gap-1 ${
                            isSkipped
                              ? 'bg-slate-200 text-slate-700'
                              : qr.isCorrect
                              ? 'bg-[#26BFA3]/20 text-[#147a67]'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {isSkipped ? (
                            'Skipped'
                          ) : qr.isCorrect ? (
                            <>
                              <CheckCircle2 size={12} /> Correct
                            </>
                          ) : (
                            <>
                              <XCircle size={12} /> Incorrect
                            </>
                          )}
                        </span>
                      </div>
                      <span className="text-[12px] font-bold tabular-nums text-slate-700">
                        {qr.marksAwarded > 0 ? `+${qr.marksAwarded}` : qr.marksAwarded} / {qr.marks}{' '}
                        marks
                      </span>
                    </div>

                    <div className="text-[13.5px] font-semibold text-slate-800">
                      {qr.questionText}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(qr.options || []).map((opt, idx) => {
                        const isTrueAns = (qr.correctAnswers || []).includes(idx);
                        const wasPicked = (qr.selectedOptions || []).includes(idx);
                        return (
                          <div
                            key={idx}
                            className={`px-3 py-2 rounded border text-[12.5px] flex items-center justify-between gap-2 ${
                              isTrueAns
                                ? 'bg-[#26BFA3]/15 border-[#26BFA3] text-[#0e5c4d] font-semibold'
                                : wasPicked && !isTrueAns
                                ? 'bg-rose-50 border-rose-300 text-rose-700 font-semibold'
                                : 'bg-white border-slate-200 text-slate-600'
                            }`}
                          >
                            <span>
                              <b>{String.fromCharCode(65 + idx)}.</b> {opt}
                            </span>
                            {isTrueAns && (
                              <span className="text-[10px] uppercase font-bold">Correct</span>
                            )}
                            {wasPicked && !isTrueAns && (
                              <span className="text-[10px] uppercase font-bold">Your Pick</span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {qr.solution && (
                      <div className="p-3 bg-[#FFFBF0] border border-[#F2A900]/45 rounded text-[12.5px] text-slate-700 leading-relaxed">
                        <div className="text-[11px] font-bold text-[#9a6b00] uppercase mb-0.5 inline-flex items-center gap-1">
                          <BookOpen size={12} /> Solution Explanation
                        </div>
                        <p>{qr.solution}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </DashboardPanel>

        <CertificateModal
          open={Boolean(certPreview)}
          onClose={() => setCertPreview(null)}
          {...(certPreview || {})}
        />
      </div>
    );
  }

  // 3. Main Student Mock Tests Portal View
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs px-4 md:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-[#0A4A8F] text-white flex items-center justify-center shrink-0">
            <FileCheck2 size={19} />
          </div>
          <div>
            <h1 className="text-[18px] font-bold text-slate-800 tracking-tight">
              Mock Tests &amp; Quizzes
            </h1>
            <p className="text-[12px] text-slate-500">
              Attempt timed tests, view instant analytics &amp; solutions, and download certificates
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="p-2 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#1A6EC4]' : ''} />
          </button>
          <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
            {[
              { id: 'available', label: `Tests (${tests.length})` },
              { id: 'history', label: `Results (${history.length})` },
              { id: 'rewards', label: `Certificates (${certList.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded text-[12px] font-semibold cursor-pointer ${
                  tab === t.id ? 'bg-[#0A4A8F] text-white' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'available' && (
        <DashboardPanel title="Scheduled Online Mock Tests & Quizzes">
          {tests.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tests.map((t) => {
                const now = new Date();
                const started = now >= new Date(t.scheduledStart);
                const ended = t.scheduledEnd && now > new Date(t.scheduledEnd);
                const exhausted =
                  t.maxAttempts > 0 && t.completedAttemptsCount >= t.maxAttempts;
                const canStart =
                  t.status === 'Published' && started && !ended && (!exhausted || t.inProgressAttemptId);

                return (
                  <div
                    key={t._id}
                    className="bg-white rounded-md border border-slate-200/90 p-4 flex flex-col justify-between gap-3 hover:border-[#1A6EC4] transition shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#EBF3FC] text-[#0A4A8F] text-[10.5px] font-bold uppercase">
                          {t.category} • {t.subject}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            canStart
                              ? 'bg-[#26BFA3]/15 text-[#147a67]'
                              : !started
                              ? 'bg-[#FFFBF0] text-[#9a6b00]'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {t.inProgressAttemptId
                            ? 'In Progress'
                            : canStart
                            ? 'Live Now'
                            : !started
                            ? 'Upcoming'
                            : 'Closed'}
                        </span>
                      </div>
                      <h3 className="text-[15px] font-bold text-slate-800">{t.title}</h3>
                      <div className="text-[11.5px] text-slate-500 space-y-1">
                        <div>Starts: {formatDateTime(t.scheduledStart)}</div>
                        <div>
                          Duration: <b>{t.durationMinutes} mins</b> • {t.questionCount} Questions (
                          {t.totalMarks} marks)
                        </div>
                        {t.bestPercentage !== null && (
                          <div className="text-[#0A4A8F] font-semibold">
                            Best Score: {t.bestPercentage}% ({t.completedAttemptsCount} attempt
                            {t.completedAttemptsCount === 1 ? '' : 's'})
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canStart}
                      onClick={() => handleStartTest(t._id)}
                      className="w-full py-2 bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white rounded text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Play size={14} />
                      {t.inProgressAttemptId
                        ? 'Resume Test'
                        : exhausted
                        ? 'Attempts Completed'
                        : !started
                        ? 'Starts Soon'
                        : ended
                        ? 'Window Closed'
                        : 'Start Mock Test'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-[13px] text-slate-400">
              No mock tests or quizzes are scheduled for your class yet.
            </div>
          )}
        </DashboardPanel>
      )}

      {tab === 'history' && (
        <DashboardPanel title={`My Completed Attempts (${history.length})`}>
          {history.length > 0 ? (
            <div className="overflow-x-auto -mx-4 md:-mx-5 -my-4 md:-my-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11px] font-semibold uppercase">
                    <th className="py-3 px-4">Test / Quiz</th>
                    <th className="py-3 px-4">Submitted</th>
                    <th className="py-3 px-4">Score &amp; Accuracy</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Analysis &amp; Solutions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-[12.5px]">
                  {history.map((att) => (
                    <tr key={att._id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{att.mockTestTitle}</div>
                        <div className="text-[11px] text-slate-400">
                          {att.subject} • Attempt #{att.attemptNumber}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {formatDateTime(att.submittedAt)}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800 tabular-nums">
                        {att.score}/{att.maxScore} ({att.percentage}%)
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                            att.passed
                              ? 'bg-[#26BFA3]/15 text-[#147a67]'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {att.passed ? 'Passed' : 'Completed'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openAttemptResult(att._id)}
                          className="px-3 py-1.5 bg-[#EBF3FC] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white rounded text-[11.5px] font-semibold cursor-pointer"
                        >
                          View Analytics &amp; Solutions
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-[13px] text-slate-400">
              Complete a mock test or quiz to inspect your instant scorecard and solutions.
            </div>
          )}
        </DashboardPanel>
      )}

      {tab === 'rewards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <DashboardPanel title={`Earned Certificates (${certList.length})`}>
            {certList.length > 0 ? (
              <div className="space-y-2.5">
                {certList.map((att) => (
                  <div
                    key={att._id}
                    className="p-3 bg-[#FFFBF0] border border-[#F2A900]/40 rounded-md flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-[13px] text-slate-800">
                        {att.certificate.title}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {att.mockTestTitle} • {att.percentage}% • {att.certificate.serialNo}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCertPreview({
                          studentName: student?.name,
                          rollNum: student?.rollNum,
                          className: student?.sClass
                            ? `${student.sClass.grade}-${student.sClass.section}`
                            : '',
                          testTitle: att.mockTestTitle,
                          subject: att.subject,
                          score: att.score,
                          maxScore: att.maxScore,
                          percentage: att.percentage,
                          certificateTitle: att.certificate.title,
                          serialNo: att.certificate.serialNo,
                          issuedAt: att.certificate.issuedAt,
                          authorityName: att.certificateConfig?.authorityName,
                          authorityRole: att.certificateConfig?.authorityRole,
                        })
                      }
                      className="px-3 py-1.5 bg-[#0A4A8F] text-white rounded text-[11.5px] font-semibold cursor-pointer shrink-0"
                    >
                      Print
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center text-[13px] text-slate-400">
                Qualify in mock tests &amp; quizzes to unlock printable certificates.
              </div>
            )}
          </DashboardPanel>

          <DashboardPanel title={`Prizes & Rewards (${rewardList.length})`}>
            {rewardList.length > 0 ? (
              <div className="space-y-2.5">
                {rewardList.map((att) => (
                  <div
                    key={att._id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-[13px] text-slate-800">
                        {att.reward.rewardTitle || att.reward.tierLabel}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {att.mockTestTitle} • Badge: {att.reward.tierLabel}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                        att.reward.status === 'Distributed'
                          ? 'bg-[#26BFA3]/15 text-[#147a67]'
                          : 'bg-[#FFFBF0] text-[#9a6b00] border border-[#F2A900]/40'
                      }`}
                    >
                      {att.reward.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center text-[13px] text-slate-400">
                Top scorers and winners will see reward distribution updates here.
              </div>
            )}
          </DashboardPanel>
        </div>
      )}

      <CertificateModal
        open={Boolean(certPreview)}
        onClose={() => setCertPreview(null)}
        {...(certPreview || {})}
      />
    </div>
  );
};

export default StudentMockTests;
