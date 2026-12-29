'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  Clock,
  HelpCircle,
  Music,
  Play,
  Search,
  X,
} from 'lucide-react';
import {
  type KidsBibleStory,
  type KidsCurriculumConfig,
  type KidsCurriculumLesson,
  type KidsQuiz,
  type KidsWorshipSong,
  formatCurriculumDateDisplay,
  getCurriculumWeekDate,
  resolveActiveCurriculumLesson,
  splitCurriculumLessons,
} from '@/types/kids';

export type KidsExploreCategory = 'stories' | 'quizzes' | 'songs' | 'lessons';

interface Props {
  open: boolean;
  category: KidsExploreCategory | null;
  stories: KidsBibleStory[];
  quizzes: KidsQuiz[];
  songs: KidsWorshipSong[];
  curriculum: KidsCurriculumLesson[];
  curriculumConfig: KidsCurriculumConfig | null;
  onSelectStory: (story: KidsBibleStory) => void;
  onSelectQuiz: (quiz: KidsQuiz) => void;
  onSelectSong: (song: KidsWorshipSong) => void;
  onSelectLesson: (lesson: KidsCurriculumLesson, scheduledDate?: string | null) => void;
  onClose: () => void;
}

const STORY_PASTELS = [
  'bg-[#C8F3DD] border-[#86EFAC] dark:bg-emerald-950/40 dark:border-emerald-800',
  'bg-[#FCE6D0] border-[#FDBA74] dark:bg-orange-950/40 dark:border-orange-800',
  'bg-[#C9EBFF] border-[#7DD3FC] dark:bg-sky-950/40 dark:border-sky-800',
  'bg-[#FCDCD4] border-[#FDA4AF] dark:bg-rose-950/40 dark:border-rose-800',
  'bg-[#E7DEFE] border-[#C4B5FD] dark:bg-violet-950/40 dark:border-violet-800',
];

const CATEGORY_META: Record<
  KidsExploreCategory,
  { title: string; subtitle: string; iconSrc: string; iconAlt: string }
> = {
  stories: {
    title: 'Bible Stories',
    subtitle: 'Bilingual illustrated stories for kids',
    iconSrc: '/images/kids_cat_stories.png',
    iconAlt: 'Bible Stories',
  },
  quizzes: {
    title: 'Kids Quizzes',
    subtitle: 'Test Scripture knowledge & earn stars',
    iconSrc: '/images/kids_cat_quizzes.png',
    iconAlt: 'Kids Quizzes',
  },
  songs: {
    title: 'Action Songs',
    subtitle: 'Joyful Telugu & English worship songs',
    iconSrc: '/images/kids_cat_songs.png',
    iconAlt: 'Action Songs',
  },
  lessons: {
    title: 'Weekly Lessons',
    subtitle: 'Sunday School curriculum & memory verses',
    iconSrc: '/images/kids_cat_lessons.png',
    iconAlt: 'Weekly Lessons',
  },
};

export function KidsExploreCategoryModal({
  open,
  category,
  stories,
  quizzes,
  songs,
  curriculum,
  curriculumConfig,
  onSelectStory,
  onSelectQuiz,
  onSelectSong,
  onSelectLesson,
  onClose,
}: Props) {
  const [search, setSearch] = useState('');
  const [lessonFilter, setLessonFilter] = useState<'all' | '52_week' | 'custom'>('all');

  const activeResolution = useMemo(
    () => resolveActiveCurriculumLesson({ config: curriculumConfig, lessons: curriculum }),
    [curriculumConfig, curriculum]
  );
  const { fiftyTwoWeekLessons, customLessons } = useMemo(
    () => splitCurriculumLessons(curriculum),
    [curriculum]
  );

  if (!open || !category) return null;

  const meta = CATEGORY_META[category];
  const q = search.trim().toLowerCase();

  const filteredStories = stories.filter(
    (s) =>
      !q ||
      s.title.toLowerCase().includes(q) ||
      (s.titleTelugu || '').toLowerCase().includes(q) ||
      (s.scriptureRef || '').toLowerCase().includes(q)
  );

  const filteredQuizzes = quizzes.filter(
    (qz) =>
      !q ||
      qz.title.toLowerCase().includes(q) ||
      (qz.titleTelugu || '').toLowerCase().includes(q) ||
      (qz.scriptureRef || '').toLowerCase().includes(q)
  );

  const filteredSongs = songs.filter(
    (sg) =>
      !q ||
      sg.title.toLowerCase().includes(q) ||
      (sg.titleTelugu || '').toLowerCase().includes(q)
  );

  const lessonPool =
    lessonFilter === '52_week'
      ? fiftyTwoWeekLessons
      : lessonFilter === 'custom'
      ? customLessons
      : curriculum;

  const filteredLessons = lessonPool.filter(
    (ls) =>
      !q ||
      ls.title.toLowerCase().includes(q) ||
      (ls.titleTelugu || '').toLowerCase().includes(q) ||
      (ls.scriptureRef || '').toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl h-full sm:h-auto sm:max-h-[90vh] bg-[#FFFDF9] dark:bg-[#0B0F19] sm:rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Bar matching Mobile KidsExploreCategoryModal */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#131C27] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <img src={meta.iconSrc} alt={meta.iconAlt} className="w-9 h-9 object-contain shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-white truncate">
                {meta.title}
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                {meta.subtitle}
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

        {/* Search Input */}
        <div className="px-4 sm:px-5 pt-3.5 pb-2 bg-[#FFFDF9] dark:bg-[#0B0F19] shrink-0 space-y-2.5">
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#E5DEC9] dark:border-[#222F3E]">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${meta.title.toLowerCase()}...`}
              className="flex-1 bg-transparent text-xs sm:text-sm font-medium text-[#0F172A] dark:text-white focus:outline-hidden"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {category === 'lessons' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: 'all' as const, label: `All (${curriculum.length})` },
                { id: '52_week' as const, label: `52-Week Plan (${fiftyTwoWeekLessons.length})` },
                { id: 'custom' as const, label: `Custom Lessons (${customLessons.length})` },
              ].map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => setLessonFilter(tb.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap cursor-pointer ${
                    lessonFilter === tb.id
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-transparent'
                      : 'bg-white dark:bg-[#131C27] border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tb.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {category === 'stories' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredStories.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectStory(st)}
                  className={`rounded-2xl border p-4 text-left flex items-center justify-between gap-3 hover:shadow-md transition cursor-pointer ${
                    STORY_PASTELS[idx % STORY_PASTELS.length]
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-white/85 dark:bg-slate-900/70 flex items-center justify-center text-3xl overflow-hidden shrink-0">
                      {st.coverImageUrl ? (
                        <img src={st.coverImageUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        st.coverEmoji || '📖'
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                        {st.scriptureRef || 'Bible Story'}
                      </span>
                      <h3 className="font-extrabold text-sm text-[#0F172A] dark:text-white truncate">
                        {st.title}
                      </h3>
                      {st.titleTelugu && (
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {st.titleTelugu}
                        </p>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-600 dark:text-slate-400 mt-1">
                        <Clock size={11} /> {st.readTime || '4 min read'}
                      </span>
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white flex items-center justify-center shrink-0 shadow-xs">
                    <ArrowUpRight size={16} />
                  </span>
                </button>
              ))}
              {filteredStories.length === 0 && (
                <p className="sm:col-span-2 text-center py-10 text-xs text-slate-500">
                  No stories matching your search.
                </p>
              )}
            </div>
          )}

          {category === 'quizzes' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredQuizzes.map((qz) => (
                <button
                  key={qz.id}
                  type="button"
                  onClick={() => onSelectQuiz(qz)}
                  className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#E5DEC9] dark:border-[#222F3E] p-4 text-left flex items-center justify-between gap-3 hover:border-indigo-400 hover:shadow-md transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center text-2xl shrink-0">
                      {qz.coverEmoji || '🏆'}
                    </div>
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300">
                        <Award size={11} /> +{qz.pointsReward || 50} Stars ·{' '}
                        {qz.questions?.length || 0} Qs
                      </span>
                      <h3 className="font-extrabold text-sm text-[#0F172A] dark:text-white truncate">
                        {qz.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        {qz.scriptureRef || 'Bible Trivia'}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-full bg-indigo-600 text-white text-xs font-extrabold shrink-0">
                    Play
                  </span>
                </button>
              ))}
              {filteredQuizzes.length === 0 && (
                <p className="sm:col-span-2 text-center py-10 text-xs text-slate-500">
                  No quizzes matching your search.
                </p>
              )}
            </div>
          )}

          {category === 'songs' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredSongs.map((sg) => (
                <button
                  key={sg.id}
                  type="button"
                  onClick={() => onSelectSong(sg)}
                  className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#E5DEC9] dark:border-[#222F3E] p-4 text-left flex items-center justify-between gap-3 hover:border-pink-400 hover:shadow-md transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-pink-50 dark:bg-pink-950/40 flex items-center justify-center text-2xl shrink-0">
                      {sg.coverEmoji || '🎵'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-sm text-[#0F172A] dark:text-white truncate">
                        {sg.title}
                      </h3>
                      {sg.titleTelugu && (
                        <p className="text-[11px] font-semibold text-pink-600 dark:text-pink-300 truncate">
                          {sg.titleTelugu}
                        </p>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                        <Music size={11} /> {sg.duration || '3:00'}
                      </span>
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-pink-600 text-white flex items-center justify-center shrink-0">
                    <Play size={15} className="ml-0.5" />
                  </span>
                </button>
              ))}
              {filteredSongs.length === 0 && (
                <p className="sm:col-span-2 text-center py-10 text-xs text-slate-500">
                  No worship songs matching your search.
                </p>
              )}
            </div>
          )}

          {category === 'lessons' && (
            <div className="space-y-2.5">
              {filteredLessons.map((ls) => {
                const isActive = activeResolution.lesson?.id === ls.id;
                const scheduledDate =
                  ls.type === 'custom'
                    ? ls.scheduledDate
                    : curriculumConfig?.officialLaunchDate
                    ? getCurriculumWeekDate(curriculumConfig.officialLaunchDate, ls.weekNumber)
                    : null;
                return (
                  <button
                    key={ls.id}
                    type="button"
                    onClick={() => onSelectLesson(ls, scheduledDate)}
                    className={`w-full rounded-2xl border p-4 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF6FF] dark:bg-sky-950/30 border-sky-300 dark:border-sky-800'
                        : 'bg-white dark:bg-[#131C27] border-[#E5DEC9] dark:border-[#222F3E] hover:border-sky-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/50 text-[#0284C7] dark:text-sky-300 text-[10px] font-extrabold">
                          {ls.type === 'custom' ? 'Custom Lesson' : `Week ${ls.weekNumber}`}
                        </span>
                        {scheduledDate && (
                          <span className="text-[10.5px] font-bold text-slate-500 inline-flex items-center gap-1">
                            <Calendar size={11} /> {formatCurriculumDateDisplay(scheduledDate)}
                          </span>
                        )}
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9.5px] font-black uppercase">
                            This Sunday
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-sm text-[#0F172A] dark:text-white truncate">
                        {ls.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {ls.scriptureRef} · {ls.bigIdea}
                      </p>
                    </div>
                    <span className="px-3 py-1.5 rounded-full bg-[#0284C7] text-white text-xs font-extrabold shrink-0 inline-flex items-center gap-1">
                      <BookOpen size={12} /> Open
                    </span>
                  </button>
                );
              })}
              {filteredLessons.length === 0 && (
                <p className="text-center py-10 text-xs text-slate-500">
                  No lessons matching your search.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
