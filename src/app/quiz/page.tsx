'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, orderBy, limit, doc, getDoc } from 'firebase/firestore';
import {
  HelpCircle,
  Trophy,
  Flame,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  ArrowRight,
  Clock,
  Sparkles,
  Award,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';

export interface QuizQuestionItem {
  id: string;
  order?: number;
  question: string;
  questionTelugu?: string;
  options: string[];
  optionsTelugu?: string[];
  correctAnswer?: string | string[] | number;
  explanation?: string;
  bibleReference?: string;
  marks?: number;
}

export interface LiveBibleQuiz {
  id: string;
  title: string;
  topic?: string;
  description: string;
  category?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  timeLimitMinutes?: number;
  totalMarks?: number;
  status?: string;
  questions: QuizQuestionItem[];
}

export default function QuizPage() {
  const [quizzes, setQuizzes] = useState<LiveBibleQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active quiz session
  const [activeQuiz, setActiveQuiz] = useState<LiveBibleQuiz | null>(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(0);

  // Tabs & Language
  const [hubTab, setHubTab] = useState<'quizzes' | 'attempts' | 'leaderboard'>('quizzes');
  const [quizLang, setQuizLang] = useState<'en' | 'te'>('en');
  const [leaderboard, setLeaderboard] = useState<Array<{
    id: string;
    memberName: string;
    quizTitle: string;
    score: number;
    total: number;
    percentage: number;
  }>>([]);

  // Stored attempt records (local storage only, in compliance with security mandate)
  const [attemptHistory, setAttemptHistory] = useState<Array<{
    quizId: string;
    quizTitle: string;
    score: number;
    total: number;
    percentage: number;
    date: string;
  }>>([]);

  // Fetch live published quizzes from canonical path: Rhema Church/rhema/bibleQuizzes
  useEffect(() => {
    async function loadQuizzes() {
      try {
        setLoading(true);
        setError(null);

        const colRef = collection(db, 'Rhema Church', 'rhema', 'bibleQuizzes');
        const snap = await getDocs(colRef);

        const loaded: LiveBibleQuiz[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          // Filter published or active quizzes
          const st = String(data.status || 'published').toLowerCase().trim();
          if (st === 'published' || st === 'active' || !data.status) {
            const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
            const parsedQuestions: QuizQuestionItem[] = rawQuestions.map((q: any, idx: number) => ({
              id: q.id || `q-${idx}`,
              order: q.order || idx + 1,
              question: q.question || q.text || '',
              questionTelugu: q.questionTelugu,
              options: Array.isArray(q.options) ? q.options : [],
              optionsTelugu: q.optionsTelugu,
              correctAnswer: q.correctAnswer ?? q.correctIndex ?? 0,
              explanation: q.explanation || '',
              bibleReference: q.bibleReference || q.reference || '',
              marks: q.marks || 1,
            }));

            loaded.push({
              id: docSnap.id,
              title: data.title || data.topic || 'Scripture Quiz',
              topic: data.topic,
              description: data.description || 'Test your biblical understanding and knowledge.',
              category: data.category || 'General Scripture',
              difficulty: data.difficulty || 'medium',
              timeLimitMinutes: data.timeLimitMinutes || 5,
              totalMarks: data.totalMarks || parsedQuestions.length,
              status: data.status,
              questions: parsedQuestions,
            });
          }
        });

        setQuizzes(loaded);

        // Fetch read-only leaderboard attempts from Firestore if available
        try {
          const lbSnap = await getDocs(
            query(collection(db, 'Rhema Church', 'rhema', 'quizAttempts'), orderBy('score', 'desc'), limit(20))
          );
          const lbList: Array<{
            id: string;
            memberName: string;
            quizTitle: string;
            score: number;
            total: number;
            percentage: number;
          }> = [];
          lbSnap.forEach((d) => {
            const ld = d.data() as any;
            const sc = Number(ld.score ?? ld.points ?? 0);
            const tot = Number(ld.total ?? ld.totalQuestions ?? 10);
            lbList.push({
              id: d.id,
              memberName: ld.memberName || ld.userName || 'Member',
              quizTitle: ld.quizTitle || 'Bible Quiz',
              score: sc,
              total: tot,
              percentage: Number(ld.percentage ?? Math.round((sc / (tot || 1)) * 100)),
            });
          });
          setLeaderboard(lbList);
        } catch {
          // Leaderboard optional if collection empty/restricted
        }
      } catch (err: unknown) {
        console.warn('Failed to fetch quizzes from Firestore:', err);
        setError('Unable to load live quizzes from church database. Please verify your connection.');
      } finally {
        setLoading(false);
      }
    }

    loadQuizzes();

    // Load local attempts
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('@rhema_quiz_attempts');
        if (stored) {
          setAttemptHistory(JSON.parse(stored));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Timer logic for active quiz
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (activeQuiz && !isSubmitted && timerSeconds > 0) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeQuiz, isSubmitted, timerSeconds]);

  const startQuiz = (quiz: LiveBibleQuiz) => {
    setActiveQuiz(quiz);
    setCurrentQuestionIdx(0);
    setSelectedAnswers({});
    setIsSubmitted(false);
    setScore(0);
    setTimerSeconds((quiz.timeLimitMinutes || 5) * 60);
  };

  const handleSelectOption = (optionValue: string) => {
    if (isSubmitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQuestionIdx]: optionValue,
    }));
  };

  const handleAutoSubmit = () => {
    submitQuizAnswers();
  };

  const submitQuizAnswers = () => {
    if (!activeQuiz) return;

    let computedScore = 0;
    activeQuiz.questions.forEach((q, idx) => {
      const selected = selectedAnswers[idx];
      let correct = false;

      if (typeof q.correctAnswer === 'number') {
        const correctText = q.options[q.correctAnswer];
        if (selected === correctText || selected === String(q.correctAnswer)) {
          correct = true;
        }
      } else if (typeof q.correctAnswer === 'string') {
        if (selected?.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
          correct = true;
        }
      } else if (Array.isArray(q.correctAnswer)) {
        if (q.correctAnswer.includes(selected)) {
          correct = true;
        }
      }

      if (correct) {
        computedScore += (q.marks || 1);
      }
    });

    setScore(computedScore);
    setIsSubmitted(true);

    // Save attempt to localStorage in accordance with security mandate:
    // "Store attempts locally for now. Do not write quiz attempts to production Firestore
    // until secure server-side score validation and ownership enforcement are available."
    const totalPossible = activeQuiz.questions.reduce((sum, q) => sum + (q.marks || 1), 0);
    const percentage = Math.round((computedScore / (totalPossible || 1)) * 100);

    const newRecord = {
      quizId: activeQuiz.id,
      quizTitle: activeQuiz.title,
      score: computedScore,
      total: totalPossible,
      percentage,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    };

    const updatedHistory = [newRecord, ...attemptHistory.slice(0, 9)];
    setAttemptHistory(updatedHistory);
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('@rhema_quiz_attempts', JSON.stringify(updatedHistory));
      }
    } catch {
      // ignore
    }
  };

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const totalPoints = attemptHistory.reduce((acc, a) => acc + (a.score || 0), 0);
  const avgAccuracy =
    attemptHistory.length > 0
      ? Math.round(attemptHistory.reduce((acc, a) => acc + (a.percentage || 0), 0) / attemptHistory.length)
      : 0;

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <HelpCircle size={24} />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold font-serif text-[#18221B] dark:text-white tracking-tight">
                Bible Quiz Hub
              </h1>
              <p className="text-xs text-[#5C665F] dark:text-slate-400">
                Grow in God&apos;s Word through interactive scripture quizzes &amp; leaderboards
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeQuiz ? (
              <button
                onClick={() => setActiveQuiz(null)}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-xs font-bold text-[#18221B] dark:text-white hover:border-[#1E6F43] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} /> Back to All Quizzes
              </button>
            ) : (
              <div className="bg-[#FAF8F4] dark:bg-[#18181B] border border-[#EBE6DC] dark:border-[#27272A] rounded-2xl p-1 inline-flex items-center gap-1">
                {[
                  { id: 'quizzes', label: `Quizzes (${quizzes.length})` },
                  { id: 'attempts', label: `My Attempts (${attemptHistory.length})` },
                  { id: 'leaderboard', label: 'Leaderboard' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setHubTab(t.id as any)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      hubTab === t.id
                        ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-xs'
                        : 'text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Stats Row (Points, Accuracy, Completed, Streak) */}
        {!activeQuiz && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Trophy size={18} />
              </div>
              <div>
                <div className="text-lg font-extrabold text-[#18221B] dark:text-white">{totalPoints}</div>
                <div className="text-[11px] font-semibold text-[#5C665F] dark:text-slate-400">Total Points</div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#1E6F43] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <div className="text-lg font-extrabold text-[#18221B] dark:text-white">{avgAccuracy}%</div>
                <div className="text-[11px] font-semibold text-[#5C665F] dark:text-slate-400">Accuracy</div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Award size={18} />
              </div>
              <div>
                <div className="text-lg font-extrabold text-[#18221B] dark:text-white">{attemptHistory.length}</div>
                <div className="text-[11px] font-semibold text-[#5C665F] dark:text-slate-400">Completed</div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Flame size={18} />
              </div>
              <div>
                <div className="text-lg font-extrabold text-[#18221B] dark:text-white">
                  {attemptHistory.length > 0 ? 1 : 0}d
                </div>
                <div className="text-[11px] font-semibold text-[#5C665F] dark:text-slate-400">Streak</div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-red-950/60 border border-rose-200 dark:border-red-800 rounded-2xl flex items-start gap-3 text-xs text-rose-700 dark:text-red-200">
            <AlertCircle size={18} className="text-rose-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Active Quiz Player */}
        {activeQuiz ? (
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EBE6DC] dark:border-[#222F3E]">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    {activeQuiz.category || 'Scripture Quiz'}
                  </span>
                  <h2 className="text-xl font-bold text-[#18221B] dark:text-white mt-1">{activeQuiz.title}</h2>
                  <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-1">{activeQuiz.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setQuizLang('en')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                        quizLang === 'en' ? 'bg-[#1E6F43] text-white' : 'text-[#5C665F] dark:text-slate-400'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuizLang('te')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                        quizLang === 'te' ? 'bg-[#1E6F43] text-white' : 'text-[#5C665F] dark:text-slate-400'
                      }`}
                    >
                      తెలుగు
                    </button>
                  </div>

                  {!isSubmitted && (
                    <div className="px-3.5 py-1.5 rounded-xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] flex items-center gap-2 font-mono text-amber-600 dark:text-amber-400 text-sm font-bold">
                      <Clock size={16} />
                      <span>{formatTimer(timerSeconds)}</span>
                    </div>
                  )}
                </div>
              </div>

              {!isSubmitted ? (
                <div className="space-y-6">
                  {activeQuiz.questions.length > 0 ? (
                    (() => {
                      const q = activeQuiz.questions[currentQuestionIdx];
                      const selected = selectedAnswers[currentQuestionIdx];
                      const qText = quizLang === 'te' && q.questionTelugu ? q.questionTelugu : q.question;
                      const opts = quizLang === 'te' && q.optionsTelugu?.length ? q.optionsTelugu : q.options;

                      return (
                        <div className="space-y-5">
                          <div className="flex items-center justify-between text-xs text-[#5C665F] dark:text-slate-400 font-mono">
                            <span>
                              Question {currentQuestionIdx + 1} of {activeQuiz.questions.length}
                            </span>
                            {q.bibleReference && (
                              <span className="text-[#1E6F43] dark:text-amber-400 font-bold flex items-center gap-1">
                                <BookOpen size={12} /> {q.bibleReference}
                              </span>
                            )}
                          </div>

                          <h3 className="text-base sm:text-lg font-bold text-[#18221B] dark:text-white leading-relaxed">
                            {qText}
                          </h3>

                          <div className="grid grid-cols-1 gap-3">
                            {opts.map((opt, optIdx) => {
                              const canonicalVal = q.options[optIdx] ?? opt;
                              const isOptionSelected = selected === canonicalVal;
                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  onClick={() => handleSelectOption(canonicalVal)}
                                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between text-sm cursor-pointer ${
                                    isOptionSelected
                                      ? 'bg-emerald-50 dark:bg-amber-500/20 border-[#1E6F43] dark:border-amber-500 text-[#18221B] dark:text-white font-bold shadow-xs'
                                      : 'bg-[#FBF9F4] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E] text-[#18221B] dark:text-slate-300 hover:border-[#1E6F43]/50'
                                  }`}
                                >
                                  <span>{opt}</span>
                                  <div
                                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ml-3 ${
                                      isOptionSelected
                                        ? 'border-[#1E6F43] bg-[#1E6F43] text-white font-bold text-xs'
                                        : 'border-slate-300 dark:border-slate-700'
                                    }`}
                                  >
                                    {isOptionSelected && '✓'}
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between pt-4 border-t border-[#EBE6DC] dark:border-[#222F3E]">
                            <button
                              type="button"
                              disabled={currentQuestionIdx === 0}
                              onClick={() => setCurrentQuestionIdx((prev) => Math.max(0, prev - 1))}
                              className="px-4 py-2 rounded-xl text-xs font-bold text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              Previous Question
                            </button>

                            {currentQuestionIdx < activeQuiz.questions.length - 1 ? (
                              <button
                                type="button"
                                onClick={() => setCurrentQuestionIdx((prev) => prev + 1)}
                                className="px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>Next</span>
                                <ChevronRight size={14} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={submitQuizAnswers}
                                className="px-6 py-2.5 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
                              >
                                <Award size={16} />
                                <span>Complete &amp; Submit Quiz</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No questions configured for this quiz yet.
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6 text-center py-4">
                  <div className="w-16 h-16 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                    <Trophy size={36} />
                  </div>

                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Quiz Completed
                    </span>
                    <h3 className="text-2xl font-black text-[#18221B] dark:text-white mt-2">
                      Score: {score} / {activeQuiz.questions.reduce((sum, q) => sum + (q.marks || 1), 0)}
                    </h3>
                    <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-1">
                      {Math.round((score / (activeQuiz.questions.length || 1)) * 100)}% Correct &bull; Well done steward of the Word!
                    </p>
                  </div>

                  <div className="text-left space-y-4 max-w-xl mx-auto pt-4 border-t border-[#EBE6DC] dark:border-[#222F3E]">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                      Review Answers &amp; Scriptural Explanations
                    </h4>

                    {activeQuiz.questions.map((q, idx) => {
                      const userAns = selectedAnswers[idx];
                      let isCorrect = false;
                      if (typeof q.correctAnswer === 'number') {
                        isCorrect = userAns === q.options[q.correctAnswer] || userAns === String(q.correctAnswer);
                      } else if (typeof q.correctAnswer === 'string') {
                        isCorrect = userAns?.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                      }

                      return (
                        <div key={idx} className="p-4 rounded-2xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] space-y-2 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-[#18221B] dark:text-white">
                              {idx + 1}. {q.question}
                            </span>
                            {isCorrect ? (
                              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold shrink-0">
                                <CheckCircle2 size={14} /> Correct
                              </span>
                            ) : (
                              <span className="text-rose-600 dark:text-red-400 flex items-center gap-1 font-bold shrink-0">
                                <XCircle size={14} /> Missed
                              </span>
                            )}
                          </div>

                          <div className="text-[#5C665F] dark:text-slate-400 text-[11px] space-y-0.5">
                            <div>
                              Your answer:{' '}
                              <span className={isCorrect ? 'text-emerald-600 dark:text-emerald-300 font-semibold' : 'text-rose-600 dark:text-red-300 font-semibold'}>
                                {userAns || 'None selected'}
                              </span>
                            </div>
                            {q.explanation && (
                              <p className="text-amber-800 dark:text-amber-200/80 pt-1 italic border-t border-[#EBE6DC] dark:border-slate-800/60 mt-1">
                                &ldquo;{q.explanation}&rdquo; {q.bibleReference ? `(${q.bibleReference})` : ''}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-4 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => startQuiz(activeQuiz)}
                      className="px-5 py-2.5 rounded-xl bg-[#FBF9F4] dark:bg-slate-800 border border-[#EBE6DC] dark:border-slate-700 text-[#18221B] dark:text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw size={14} /> Retake Quiz
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveQuiz(null)}
                      className="px-5 py-2.5 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Explore More Quizzes</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {hubTab === 'quizzes' && (
              <div className="space-y-4">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E6F43] dark:text-amber-400 flex items-center gap-2">
                  <Sparkles size={16} /> Available Church Quizzes
                </h2>

                {loading ? (
                  <div className="py-12 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-3">
                    <RefreshCw size={28} className="animate-spin text-[#1E6F43] mx-auto" />
                    <p className="text-xs text-[#5C665F] dark:text-slate-400">Loading scripture quizzes...</p>
                  </div>
                ) : quizzes.length === 0 ? (
                  <div className="py-12 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-2">
                    <BookOpen size={32} className="text-slate-400 mx-auto" />
                    <h3 className="text-sm font-bold text-[#18221B] dark:text-slate-300">No Published Quizzes</h3>
                    <p className="text-xs text-[#5C665F] dark:text-slate-500 max-w-sm mx-auto">
                      No active quizzes are published in the church collection at this time.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {quizzes.map((quiz) => {
                      const prevAttempt = attemptHistory.find((a) => a.quizId === quiz.id);
                      return (
                        <div
                          key={quiz.id}
                          className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-[#1E6F43] rounded-3xl p-6 transition-all duration-200 flex flex-col justify-between space-y-4 shadow-xs"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300">
                                {quiz.category || 'Scripture'}
                              </span>
                              <span className="text-[11px] font-mono text-[#5C665F] dark:text-slate-400 flex items-center gap-1">
                                <Clock size={12} /> {quiz.timeLimitMinutes || 5}m
                              </span>
                            </div>

                            <h3 className="text-base font-bold text-[#18221B] dark:text-white">{quiz.title}</h3>
                            <p className="text-xs text-[#5C665F] dark:text-slate-400 line-clamp-2 leading-relaxed">
                              {quiz.description}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-[#F0EDE6] dark:border-[#222F3E] flex items-center justify-between">
                            <div className="text-xs text-[#5C665F] dark:text-slate-400 font-semibold">
                              <span>
                                {quiz.questions.length} Question{quiz.questions.length === 1 ? '' : 's'}
                              </span>
                              {prevAttempt && (
                                <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-bold">
                                  · {prevAttempt.percentage}%
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => startQuiz(quiz)}
                              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                            >
                              <span>{prevAttempt ? 'Retake' : 'Start Quiz'}</span>
                              <ArrowRight size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {hubTab === 'attempts' && (
              <div className="space-y-3">
                {attemptHistory.length === 0 ? (
                  <div className="py-12 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center text-xs text-[#5C665F] dark:text-slate-400">
                    No quiz attempts recorded yet. Start a quiz to see your score history here.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {attemptHistory.map((att, idx) => (
                      <div
                        key={idx}
                        className="p-4 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-2xl flex items-center justify-between text-xs shadow-xs"
                      >
                        <div>
                          <div className="font-bold text-[#18221B] dark:text-white truncate max-w-[180px]">
                            {att.quizTitle}
                          </div>
                          <div className="text-[11px] text-[#5C665F] dark:text-slate-400">{att.date}</div>
                        </div>
                        <div className="text-right">
                          <span className="font-extrabold text-[#1E6F43] dark:text-emerald-400 font-mono text-sm">
                            {att.percentage}%
                          </span>
                          <div className="text-[10px] text-[#5C665F] dark:text-slate-400 font-mono">
                            {att.score}/{att.total} pts
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {hubTab === 'leaderboard' && (
              <div className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-5 shadow-xs space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E6F43] dark:text-amber-400 flex items-center gap-2">
                  <Trophy size={16} /> Church Quiz Leaderboard
                </h2>
                {leaderboard.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#5C665F] dark:text-slate-400">
                    No leaderboard entries published yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F0EDE6] dark:divide-[#222F3E]">
                    {leaderboard.map((entry, idx) => (
                      <div key={entry.id} className="py-3 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-extrabold flex items-center justify-center">
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="font-bold text-[#18221B] dark:text-white">{entry.memberName}</div>
                            <div className="text-[11px] text-[#5C665F] dark:text-slate-400">{entry.quizTitle}</div>
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-extrabold text-[#1E6F43] dark:text-emerald-400">{entry.score} pts</div>
                          <div className="text-[10px] text-[#5C665F] dark:text-slate-400">{entry.percentage}%</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
