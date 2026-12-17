'use client';

import React, { useState } from 'react';
import {
  X,
  BookOpen,
  HelpCircle,
  Music,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Trophy,
  Sparkles,
  Languages,
  Calendar,
  PlayCircle,
  ListChecks,
} from 'lucide-react';
import {
  KidsBibleStory,
  KidsCurriculumLesson,
  KidsQuiz,
  KidsWorshipSong,
  KidsClassTier,
  formatCurriculumDateDisplay,
} from '@/types/kids';

/* ───────────────────────────────────────────────────────────────
   1. BILINGUAL STORY READER MODAL
   ─────────────────────────────────────────────────────────────── */
export function KidsStoryReaderModal({
  story,
  onClose,
}: {
  story: KidsBibleStory | null;
  onClose: () => void;
}) {
  const [pageIdx, setPageIdx] = useState(0);
  const [lang, setLang] = useState<'bilingual' | 'en' | 'te'>('bilingual');

  if (!story) return null;

  const pages =
    story.pages && story.pages.length > 0
      ? story.pages
      : [
          {
            pageNumber: 1,
            heading: story.title,
            textEnglish: story.storyContent || story.summary,
            textTelugu: story.storyContentTelugu || story.summaryTelugu,
            illustrationEmoji: story.coverEmoji || '📖',
          },
        ];

  const current = pages[Math.min(pageIdx, pages.length - 1)];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-[#FFFDF8] w-full max-w-2xl rounded-3xl shadow-2xl border border-amber-200 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Top bar */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl shrink-0">{story.coverEmoji || '📖'}</span>
            <div className="min-w-0">
              <h3 className="font-bold text-base sm:text-lg truncate">{story.title}</h3>
              <p className="text-xs text-amber-100 truncate">
                {story.scriptureRef} • {story.readTime || '5 min'} • {story.titleTelugu}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setLang((prev) =>
                  prev === 'bilingual' ? 'en' : prev === 'en' ? 'te' : 'bilingual'
                )
              }
              className="px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold flex items-center gap-1"
            >
              <Languages className="w-3.5 h-3.5" />
              {lang === 'bilingual' ? 'EN + TE' : lang === 'en' ? 'English' : 'తెలుగు'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {story.audioNarrationUrl && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3">
              <PlayCircle className="w-5 h-5 text-amber-600 shrink-0" />
              <audio controls src={story.audioNarrationUrl} className="w-full h-8" />
            </div>
          )}

          <div className="rounded-3xl bg-white border border-amber-100 shadow-sm p-6 text-center space-y-4">
            {current.imageUrl ? (
              <img
                src={current.imageUrl}
                alt={current.heading}
                className="w-full max-h-56 object-cover rounded-2xl mx-auto"
              />
            ) : (
              <div className="w-24 h-24 rounded-3xl bg-amber-50 border border-amber-200 mx-auto flex items-center justify-center text-5xl shadow-inner">
                {current.illustrationEmoji || story.coverEmoji || '✨'}
              </div>
            )}

            <h4 className="text-lg font-extrabold text-slate-800">{current.heading}</h4>

            {(lang === 'bilingual' || lang === 'en') && current.textEnglish && (
              <p className="text-base leading-relaxed text-slate-700 font-medium">
                {current.textEnglish}
              </p>
            )}

            {(lang === 'bilingual' || lang === 'te') && current.textTelugu && (
              <p className="text-base leading-relaxed text-amber-900/90 bg-amber-50/70 p-3.5 rounded-2xl border border-amber-100">
                {current.textTelugu}
              </p>
            )}
          </div>

          {pageIdx === pages.length - 1 && story.reflectionQuestions?.length > 0 && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Family Reflection Questions
              </p>
              {story.reflectionQuestions.map((rq, idx) => (
                <div key={idx} className="text-sm text-emerald-950 space-y-0.5">
                  <p className="font-semibold">
                    {idx + 1}. {rq.questionEnglish}
                  </p>
                  {rq.questionTelugu && (
                    <p className="text-xs text-emerald-800 pl-4">{rq.questionTelugu}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Page Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-amber-100 flex items-center justify-between">
          <button
            type="button"
            disabled={pageIdx === 0}
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold text-slate-700"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <span className="text-xs font-bold text-slate-500">
            Page {pageIdx + 1} of {pages.length}
          </span>
          {pageIdx < pages.length - 1 ? (
            <button
              type="button"
              onClick={() => setPageIdx((p) => Math.min(pages.length - 1, p + 1))}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
            >
              Next Page <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <CheckCircle2 className="w-4 h-4" /> Finish Story
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   2. INTERACTIVE KIDS QUIZ PLAYER MODAL
   ─────────────────────────────────────────────────────────────── */
export function KidsQuizPlayerModal({
  quiz,
  onClose,
}: {
  quiz: KidsQuiz | null;
  onClose: () => void;
}) {
  const [qIdx, setQIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  if (!quiz) return null;

  const questions = quiz.questions || [];
  const current = questions[qIdx];

  const handleSelectOption = (idx: number) => {
    if (selectedIdx !== null) return;
    setSelectedIdx(idx);
    if (idx === current.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (qIdx + 1 < questions.length) {
      setQIdx((i) => i + 1);
      setSelectedIdx(null);
    } else {
      setFinished(true);
    }
  };

  const handleRetry = () => {
    setQIdx(0);
    setSelectedIdx(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-indigo-100 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl">{quiz.coverEmoji || '🏆'}</span>
            <div className="min-w-0">
              <h3 className="font-bold text-base truncate">{quiz.title}</h3>
              <p className="text-xs text-indigo-100 truncate">
                {quiz.scriptureRef} • {quiz.pointsReward} pts • {quiz.badgeReward}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {questions.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">
              No questions have been added to this quiz yet.
            </p>
          ) : finished ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-20 h-20 rounded-full bg-amber-100 text-amber-600 mx-auto flex items-center justify-center">
                <Trophy className="w-10 h-10" />
              </div>
              <div>
                <h4 className="text-2xl font-extrabold text-slate-900">
                  {score === questions.length ? 'Perfect Score! 🎉' : 'Great Effort! 🌟'}
                </h4>
                <p className="text-sm text-slate-600 mt-1">
                  You answered <span className="font-bold text-indigo-600">{score}</span> out of{' '}
                  <span className="font-bold">{questions.length}</span> correctly!
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold">
                Reward Unlocked: {quiz.badgeReward} (+{Math.round((score / questions.length) * quiz.pointsReward)} pts)
              </div>
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>
                  Question {qIdx + 1} of {questions.length}
                </span>
                <span className="text-indigo-600">Score: {score}</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 transition-all"
                  style={{ width: `${((qIdx + 1) / questions.length) * 100}%` }}
                />
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-1">
                <p className="text-base font-bold text-slate-900">{current.questionEnglish}</p>
                {current.questionTelugu && (
                  <p className="text-sm text-indigo-900/80">{current.questionTelugu}</p>
                )}
              </div>

              <div className="space-y-2.5">
                {current.options.map((opt, idx) => {
                  const isCorrect = idx === current.correctIndex;
                  const isChosen = selectedIdx === idx;
                  let cls =
                    'bg-white border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-slate-800';
                  if (selectedIdx !== null) {
                    if (isCorrect) {
                      cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold';
                    } else if (isChosen) {
                      cls = 'bg-red-50 border-red-400 text-red-900';
                    } else {
                      cls = 'bg-slate-50 border-slate-100 text-slate-400';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectOption(idx)}
                      disabled={selectedIdx !== null}
                      className={`w-full text-left px-4 py-3 rounded-2xl border-2 text-sm flex items-center justify-between transition ${cls}`}
                    >
                      <span>
                        <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                        {opt}
                      </span>
                      {selectedIdx !== null && isCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      )}
                      {selectedIdx !== null && isChosen && !isCorrect && (
                        <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedIdx !== null && current.explanation && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                  <span className="font-bold">Bible Note: </span>
                  {current.explanation}
                </div>
              )}

              {selectedIdx !== null && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    {qIdx + 1 < questions.length ? 'Next Question' : 'View Results'}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   3. ACTION & WORSHIP SONGS PLAYER MODAL
   ─────────────────────────────────────────────────────────────── */
export function KidsSongPlayerModal({
  song,
  onClose,
}: {
  song: KidsWorshipSong | null;
  onClose: () => void;
}) {
  if (!song) return null;

  const embedId = song.youtubeVideoId?.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-pink-100 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-pink-600 to-rose-500 text-white flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl">{song.coverEmoji || '🎵'}</span>
            <div className="min-w-0">
              <h3 className="font-bold text-base truncate">{song.title}</h3>
              <p className="text-xs text-pink-100 truncate">
                {song.titleTelugu} • {song.duration}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {embedId && (
            <div className="aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-md">
              <iframe
                src={`https://www.youtube.com/embed/${embedId}`}
                title={song.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {song.audioUrl && (
            <div className="p-3 rounded-2xl bg-pink-50 border border-pink-200 flex items-center gap-3">
              <Music className="w-5 h-5 text-pink-600 shrink-0" />
              <audio controls src={song.audioUrl} className="w-full h-9" />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                English Lyrics
              </p>
              <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                {song.lyricsEnglish || 'Lyrics will be updated soon.'}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-pink-50/70 border border-pink-200 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-pink-800">
                తెలుగు సాహిత్యం (Telugu)
              </p>
              <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                {song.lyricsTelugu || 'తెలుగు లిరిక్స్ త్వరలో చేర్చబడతాయి.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   4. SUNDAY CURRICULUM LESSON DETAIL MODAL
   ─────────────────────────────────────────────────────────────── */
export function KidsLessonDetailModal({
  lesson,
  scheduledDate,
  defaultTier = 'primary',
  onClose,
}: {
  lesson: KidsCurriculumLesson | null;
  scheduledDate?: string | null;
  defaultTier?: Exclude<KidsClassTier, 'mixed'>;
  onClose: () => void;
}) {
  const [activeTier, setActiveTier] =
    useState<Exclude<KidsClassTier, 'mixed'>>(defaultTier);

  if (!lesson) return null;

  const tiers: Array<{ key: Exclude<KidsClassTier, 'mixed'>; label: string }> = [
    { key: 'nursery', label: 'Nursery' },
    { key: 'beginners', label: 'Beginners' },
    { key: 'primary', label: 'Primary' },
    { key: 'junior', label: 'Junior' },
    { key: 'teens', label: 'Teens' },
  ];

  const guide = lesson.tierGuides?.[activeTier];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-[#14332C] to-emerald-700 text-white flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                Week {lesson.weekNumber} • {formatCurriculumDateDisplay(scheduledDate || lesson.scheduledDate)}
              </span>
            </div>
            <h3 className="font-bold text-base sm:text-lg truncate mt-0.5">{lesson.title}</h3>
            {lesson.titleTelugu && (
              <p className="text-xs text-emerald-100 truncate">{lesson.titleTelugu}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* Big Idea */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
              💡 Big Idea • {lesson.scriptureRef}
            </p>
            <p className="text-sm font-bold text-slate-900">{lesson.bigIdea}</p>
            {lesson.bigIdeaTelugu && (
              <p className="text-xs text-amber-900">{lesson.bigIdeaTelugu}</p>
            )}
          </div>

          {/* Memory Verse */}
          {lesson.memoryVerse && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                📜 Memory Verse ({lesson.memoryVerse.reference})
              </p>
              <p className="text-sm font-semibold italic text-slate-800">
                &ldquo;{lesson.memoryVerse.verseEnglish}&rdquo;
              </p>
              {lesson.memoryVerse.verseTelugu && (
                <p className="text-xs text-emerald-900">{lesson.memoryVerse.verseTelugu}</p>
              )}
            </div>
          )}

          {/* Age-Tier Guide Switcher */}
          <div className="space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <ListChecks className="w-4 h-4 text-emerald-600" /> Age-Tier Classroom Activity Guide
            </p>
            <div className="flex flex-wrap gap-1.5">
              {tiers.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTier(t.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    activeTier === t.key
                      ? 'bg-[#14332C] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {guide ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-sm">
                <p className="font-bold text-slate-900">
                  Objective: <span className="font-normal text-slate-700">{guide.objective}</span>
                </p>
                {guide.activityName && (
                  <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                    <p className="text-xs font-bold text-indigo-700">
                      🎨 Activity: {guide.activityName}
                    </p>
                    <p className="text-xs text-slate-700">{guide.activityInstructions}</p>
                  </div>
                )}
                {guide.discussionQuestions?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-600 mb-1">Discussion Prompts:</p>
                    <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {guide.discussionQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No age guide configured for this tier yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
