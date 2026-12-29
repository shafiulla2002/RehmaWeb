'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Loader2,
  Save,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { saveCurriculumLesson, saveQuiz, saveStory } from '@/lib/kidsService';
import type { KidsBibleStory, KidsQuiz } from '@/types/kids';

type AIMode = 'lesson' | 'quiz' | 'story' | 'verse_actions';

const SUGGESTION_CHIPS = [
  'David & Goliath',
  'Daniel in the Lions’ Den',
  'Armor of God (Ephesians 6)',
  'Fruit of the Spirit',
  'Noah’s Ark & Covenant',
  'Feeding 5,000 with 5 Loaves',
  'Good Samaritan: Love Neighbor',
  'Paul & Silas Midnight Praise',
];

interface Props {
  open: boolean;
  churchId: string;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export function AdminAIStudioModal({ open, churchId, onClose, onSaved }: Props) {
  const [mode, setMode] = useState<AIMode>('lesson');
  const [topic, setTopic] = useState('David and Goliath (1 Samuel 17)');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Record<string, any> | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/kids-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, topic: topic.trim() }),
      });
      const json = await res.json();
      if (!json?.success || !json.data) {
        throw new Error(json?.error || 'Generation failed');
      }
      setResult(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate content');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveResult = async () => {
    if (!result) return;
    setSaving(true);
    try {
      if (mode === 'lesson') {
        await saveCurriculumLesson(churchId, {
          type: 'custom',
          title: result.title || topic,
          titleTelugu: result.titleTelugu || '',
          scriptureRef: result.scriptureRef || '',
          scriptureRefTelugu: result.scriptureRefTelugu || '',
          bigIdea: result.bigIdea || '',
          bigIdeaTelugu: result.bigIdeaTelugu || '',
          memoryVerse: result.memoryVerse || undefined,
          teacherPrep: {
            prayerFocus: result.teacherPrayer?.english || '',
            prayerFocusTelugu: result.teacherPrayer?.telugu || '',
            suppliesNeeded: Array.isArray(result.suppliesNeeded) ? result.suppliesNeeded : [],
            schedule: Array.isArray(result.schedule) ? result.schedule : [],
          },
        });
        onSaved('Saved generated Lesson to Curriculum Bank!');
      } else if (mode === 'quiz') {
        await saveQuiz(churchId, result as Partial<KidsQuiz>);
        onSaved('Saved generated Quiz to Bible LMS!');
      } else if (mode === 'story') {
        await saveStory(churchId, result as Partial<KidsBibleStory>);
        onSaved('Saved generated Bible Story to Library!');
      } else {
        await navigator.clipboard?.writeText(JSON.stringify(result, null, 2)).catch(() => {});
        onSaved('Memory Verse Actions copied to clipboard!');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save generated item');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-[#EBE6DC] dark:border-[#222F3E] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A] dark:text-white">
                Rhema AI Studio
              </h2>
              <p className="text-[11px] text-slate-500">
                Create bilingual Sunday lessons, quizzes, stories &amp; memory verse actions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* 4 Modes matching Mobile AdminAICopilotModal */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'lesson' as AIMode, label: 'Sunday Lesson', icon: Calendar },
              { id: 'quiz' as AIMode, label: 'Kids Quiz', icon: Trophy },
              { id: 'story' as AIMode, label: 'Bible Story', icon: BookOpen },
              { id: 'verse_actions' as AIMode, label: 'Verse Actions', icon: Zap },
            ].map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMode(m.id);
                    setResult(null);
                  }}
                  className={`p-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    active
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-transparent'
                      : 'bg-[#F8FAFC] dark:bg-slate-800/60 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon size={14} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <label className="block font-extrabold text-[#0F172A] dark:text-white">
              Bible Topic or Scripture Passage
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. David and Goliath (1 Samuel 17)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium text-[#0F172A] dark:text-white focus:outline-hidden"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerate}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>{loading ? 'Creating...' : 'Create'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {SUGGESTION_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setTopic(chip)}
                  className="px-2.5 py-1 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[11px] font-semibold cursor-pointer hover:bg-purple-100"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold">
              {error}
            </div>
          )}

          {result && (
            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/70 border border-[#E2E8F0] dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-600">
                  <CheckCircle2 size={15} /> Preview Ready
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveResult}
                  className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={13} />
                  <span>
                    {saving
                      ? 'Saving...'
                      : mode === 'verse_actions'
                      ? 'Copy Actions'
                      : 'Save to Library'}
                  </span>
                </button>
              </div>

              {result.title && (
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                    {result.title}
                  </h3>
                  {result.titleTelugu && (
                    <p className="text-xs font-semibold text-purple-600">{result.titleTelugu}</p>
                  )}
                </div>
              )}

              {result.bigIdea && (
                <p className="text-slate-600 dark:text-slate-300">{result.bigIdea}</p>
              )}

              {result.memoryVerse?.verseEnglish && (
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-0.5">
                  <span className="text-[10px] font-extrabold uppercase text-sky-600">
                    Memory Verse · {result.memoryVerse.reference}
                  </span>
                  <p className="font-bold text-[#0F172A] dark:text-white">
                    “{result.memoryVerse.verseEnglish}”
                  </p>
                  {result.memoryVerse.verseTelugu && (
                    <p className="text-slate-500">{result.memoryVerse.verseTelugu}</p>
                  )}
                </div>
              )}

              {Array.isArray(result.questions) && (
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-700 dark:text-slate-200">
                    Generated Questions ({result.questions.length})
                  </p>
                  {result.questions.map((q: any, i: number) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <p className="font-semibold text-[#0F172A] dark:text-white">
                        {i + 1}. {q.questionEnglish}
                      </p>
                      <p className="text-[11px] text-emerald-600 mt-0.5">
                        Answer: {q.options?.[q.correctIndex || 0]}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(result.pages) && (
                <div className="space-y-1.5">
                  {result.pages.map((p: any, i: number) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <p className="font-bold text-[#0F172A] dark:text-white">
                        {p.emoji} Page {p.pageNumber}: {p.headerEnglish}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{p.textEnglish}</p>
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(result.handActions) && (
                <div className="space-y-1.5">
                  {result.handActions.map((h: any, i: number) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <strong className="text-purple-600">{h.word}:</strong> {h.gesture} (
                      {h.gestureTelugu})
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
