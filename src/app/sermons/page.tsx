'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { GridSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { getLiveSermons } from '@/lib/firestoreService';
import { churchCol } from '@/lib/firestore';
import { doc, getDoc } from 'firebase/firestore';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MoreVertical,
  Play,
  Search,
  Video,
  FileText,
  Share2,
  X,
} from 'lucide-react';

interface SermonItem {
  id: string;
  title: string;
  titleTe?: string;
  speaker: string;
  category: string;
  categoriesRaw: string;
  date: string;
  duration: string;
  scripture?: string;
  youtubeId?: string;
  thumbnailUrl?: string;
  notesUrl?: string;
  status: string;
  description?: string;
}

const DEFAULT_CATEGORIES = [
  'All',
  'Bible Study',
  "Women's Fasting Prayer",
  'Second Saturday Prayer',
  'Sunday Service',
  'All-Night Prayer',
  'Youth Meeting',
  'Revival Meeting',
  'Special Messages',
  'Shorts',
  'Testimonies',
  'Uncategorized',
];

const SERMON_CARD_COLORS = [
  '#174A7E',
  '#FFB7A5',
  '#22543D',
  '#D8C3A5',
  '#5F4B8B',
  '#FAD02C',
  '#243342',
  '#86EFAC',
  '#FF6F61',
  '#5E4B3E',
  '#A3B899',
  '#9E472A',
  '#0284C7',
  '#E7E4DC',
  '#58111A',
  '#F5B041',
  '#2E5F52',
  '#A77B91',
  '#F97316',
  '#2C465E',
  '#FAF5E4',
  '#607D3B',
  '#D35400',
  '#121B28',
];

const MON = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function isColorLight(hex: string): boolean {
  const c = hex.replace('#', '');
  const r = parseInt(c.substring(0, 2), 16) || 0;
  const g = parseInt(c.substring(2, 4), 16) || 0;
  const b = parseInt(c.substring(4, 6), 16) || 0;
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

function parseSermonDate(dateStr?: string): Date {
  if (!dateStr) return new Date();
  const clean = dateStr.trim();
  const parts = clean.split('-').map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const d = new Date(clean);
  return isNaN(d.getTime()) ? new Date() : d;
}

function normalizeCategory(cat: string): string {
  return cat.trim().toLowerCase().replace(/['’]/g, '').replace(/\s+/g, ' ');
}

function isCategoryMatch(sermonCatsRaw: string, filterCat: string): boolean {
  if (filterCat === 'All') return true;
  const normF = normalizeCategory(filterCat).replace(/^women\b/, 'womens').replace(/s$/, '');
  const parts = sermonCatsRaw.split(';').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return filterCat === 'Uncategorized';
  return parts.some((p) => {
    const normS = normalizeCategory(p).replace(/^women\b/, 'womens').replace(/s$/, '');
    return normS === normF || normS.includes(normF) || normF.includes(normS);
  });
}

export default function SermonsPage() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [sermons, setSermons] = useState<SermonItem[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Mobile Month / Year / Day Filter
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [showAllDates, setShowAllDates] = useState<boolean>(false);
  const [monthModalOpen, setMonthModalOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(now.getFullYear());
  const [actionSermon, setActionSermon] = useState<SermonItem | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadSermons() {
      setIsLoading(true);
      setError(null);
      try {
        try {
          const catDoc = await getDoc(doc(churchCol('settings'), 'sermon_categories'));
          if (catDoc.exists()) {
            const catData = catDoc.data();
            if (Array.isArray(catData?.categories) && catData.categories.length > 0) {
              setCategories(['All', ...catData.categories]);
            }
          }
        } catch {
          // Use default categories
        }

        const raw = await getLiveSermons(100);
        const list: SermonItem[] = raw
          .filter((s) => {
            const st = String(s.status || 'Published').toLowerCase().trim();
            return st === 'published' || st === 'active';
          })
          .map((s) => ({
          id: s.id,
          title: s.title || 'Untitled Sermon',
          titleTe: s.titleTe || '',
          speaker: s.pastor || 'Rhema Ministry',
          category: s.categories ? s.categories.split(';')[0].trim() : 'Sunday Service',
          categoriesRaw: s.categories || '',
          date: s.date || new Date().toISOString().slice(0, 10),
          duration: s.duration || '45m',
          scripture: s.scripture || '',
          youtubeId: s.youtubeId,
          thumbnailUrl: s.thumbnailUrl,
          notesUrl: s.notesUrl,
          status: s.status || 'Published',
          description: s.description,
        }));

        if (!isCancelled) {
          setSermons(list);
          // Default to the latest sermon's month/year if current month has none
          if (list.length > 0) {
            const hasCurrentMonth = list.some((s) => {
              const d = parseSermonDate(s.date);
              return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
            });
            if (!hasCurrentMonth) {
              const latest = parseSermonDate(list[0].date);
              setSelectedYear(latest.getFullYear());
              setSelectedMonth(latest.getMonth());
              setPickerYear(latest.getFullYear());
            }
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          console.error('Failed to load sermons:', err);
          setError('Unable to load sermons. Please check your network connection.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadSermons();
    return () => {
      isCancelled = true;
    };
  }, []);

  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

  // Map days in current selectedMonth/Year that have sermons
  const daysWithSermon = useMemo(() => {
    const map: Record<number, boolean> = {};
    sermons.forEach((s) => {
      const d = parseSermonDate(s.date);
      if (d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
        map[d.getDate()] = true;
      }
    });
    return map;
  }, [sermons, selectedYear, selectedMonth]);

  const monthHasSermons = (yr: number, mo: number) =>
    sermons.some((s) => {
      const d = parseSermonDate(s.date);
      return d.getFullYear() === yr && d.getMonth() === mo;
    });

  const filteredSermons = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return sermons.filter((s) => {
      const d = parseSermonDate(s.date);
      if (!showAllDates) {
        if (d.getFullYear() !== selectedYear || d.getMonth() !== selectedMonth) return false;
        if (selectedDay !== null && d.getDate() !== selectedDay) return false;
      }
      if (!isCategoryMatch(s.categoriesRaw || s.category, activeCategory)) return false;
      if (term) {
        const matchTitle = s.title.toLowerCase().includes(term);
        const matchTe = (s.titleTe || '').toLowerCase().includes(term);
        const matchSpeaker = s.speaker.toLowerCase().includes(term);
        const matchScripture = (s.scripture || '').toLowerCase().includes(term);
        if (!matchTitle && !matchTe && !matchSpeaker && !matchScripture) return false;
      }
      return true;
    });
  }, [sermons, showAllDates, selectedYear, selectedMonth, selectedDay, activeCategory, searchTerm]);

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="space-y-0 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6">
        {/* Top Peach Gradient Header (Matching Mobile SermonsScreen) */}
        <div className="relative bg-gradient-to-b from-[#FFE4CC] via-[#FFD3AE] to-[#FFBF8C] pt-6 pb-14 px-4 sm:px-8 text-[#0F172A]">
          <div className="max-w-5xl mx-auto space-y-5">
            {/* Title & Search Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold font-serif tracking-tight text-[#0F172A]">
                  {t('sermons.title')}
                </h1>
                <p className="text-xs font-medium text-[#0F172A]/75 mt-0.5">
                  {language === 'en' ? 'Watch pulpit messages & synchronized pastoral study notes' : t('sermons.featuredTeaching')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    placeholder={language === 'en' ? 'Search title, preacher, scripture...' : `${t('common.search')}...`}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-white/90 border border-[#FA6203]/20 text-xs text-slate-900 placeholder-slate-500 rounded-full pl-9 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-[#FA6203]/40 shadow-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllDates((prev) => !prev)}
                  className={`px-3 py-2 rounded-full text-xs font-bold border transition-colors shrink-0 cursor-pointer ${
                    showAllDates
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white/80 text-[#0F172A] border-[#FA6203]/25 hover:bg-white'
                  }`}
                >
                  {showAllDates ? 'All Months' : 'By Month'}
                </button>
              </div>
            </div>

            {/* Month & Year Selector + Horizontal Date Strip */}
            {!showAllDates && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setPickerYear(selectedYear);
                    setMonthModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-lg font-extrabold text-[#0F172A] hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <span>
                    {MON[selectedMonth]} {selectedYear}
                  </span>
                  <ChevronDown size={20} className="text-[#FA6203]" />
                </button>

                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedDay(null)}
                    className={`shrink-0 min-w-[54px] px-3 py-2 rounded-2xl border text-center transition-all cursor-pointer ${
                      selectedDay === null
                        ? 'bg-[#FA6203] border-[#FA6203] text-white shadow-sm'
                        : 'bg-white/75 border-[#FA6203]/20 text-[#0F172A] hover:bg-white'
                    }`}
                  >
                    <div className="text-sm font-extrabold leading-tight">{t('sermons.categories.all')}</div>
                    <div className={`text-[10px] font-semibold ${selectedDay === null ? 'text-white/90' : 'text-slate-500'}`}>
                      days
                    </div>
                  </button>

                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                    const isSelected = selectedDay === d;
                    const hasDot = Boolean(daysWithSermon[d]);
                    const weekday = WK[new Date(selectedYear, selectedMonth, d).getDay()];
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelectedDay(d)}
                        className={`shrink-0 min-w-[48px] px-2.5 py-2 rounded-2xl border text-center transition-all flex flex-col items-center cursor-pointer ${
                          isSelected
                            ? 'bg-[#FA6203] border-[#FA6203] text-white shadow-sm'
                            : 'bg-white/75 border-[#FA6203]/20 text-[#0F172A] hover:bg-white'
                        }`}
                      >
                        <span className="text-sm font-extrabold leading-tight">{d}</span>
                        <span className={`text-[10px] font-semibold ${isSelected ? 'text-white/90' : 'text-slate-500'}`}>
                          {weekday}
                        </span>
                        <span
                          className={`mt-1 w-1.5 h-1.5 rounded-full ${
                            hasDot ? (isSelected ? 'bg-white' : 'bg-[#FA6203]') : 'bg-transparent'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Convex Curve Transition */}
          <div className="absolute bottom-0 left-0 right-0 overflow-hidden leading-none pointer-events-none">
            <svg viewBox="0 0 1440 48" className="w-full h-8 sm:h-10" preserveAspectRatio="none">
              <path
                d="M0,48 Q720,-16 1440,48 L1440,48 L0,48 Z"
                className="fill-[#FBF9F4] dark:fill-[#0D141D]"
              />
            </svg>
          </div>
        </div>

        {/* Main Content Panel */}
        <div className="px-4 sm:px-8 pt-2 pb-10 max-w-5xl mx-auto space-y-5">
          {/* Category Capsules Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => {
              const isSelected = activeCategory === cat;
              const catKeyMap: Record<string, string> = {
                All: 'sermons.categories.all',
                'Bible Study': 'sermons.categories.bibleStudy',
                "Women's Fasting Prayer": 'sermons.categories.womensFastingPrayer',
                'Second Saturday Prayer': 'sermons.categories.secondSaturdayPrayer',
                'Sunday Service': 'sermons.categories.sundayService',
                'All-Night Prayer': 'sermons.categories.allNightPrayer',
                'Youth Meeting': 'sermons.categories.youthMeeting',
                'Revival Meeting': 'sermons.categories.revivalMeeting',
                'Special Messages': 'sermons.categories.specialMessages',
                Shorts: 'sermons.categories.shorts',
                Testimonies: 'sermons.categories.testimonies',
              };
              const catLabel = language !== 'en' && catKeyMap[cat] ? t(catKeyMap[cat]) : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-bold border-[1.5px] transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#1E293B] dark:bg-white text-white dark:text-[#111827] border-[#1E293B] dark:border-white shadow-xs'
                      : 'bg-[#FAF6F0] dark:bg-white/10 text-[#1E293B] dark:text-slate-200 border-[#DCD3C5] dark:border-white/25 hover:border-[#1E293B]/50'
                  }`}
                >
                  {catLabel}
                </button>
              );
            })}
          </div>

          {/* Summary Counter Row */}
          <div className="flex items-center justify-between text-xs font-bold px-1">
            <span className="text-[#18221B] dark:text-white">
              {filteredSermons.length} {filteredSermons.length === 1 ? t('sermons.sermonCountSingular') : t('sermons.sermonsCountPlural')}
            </span>
            <span className="text-[#5C665F] dark:text-slate-400">
              {showAllDates
                ? 'All Months'
                : selectedDay === null
                ? `${MON[selectedMonth]} ${selectedYear}`
                : `${selectedDay} ${MON[selectedMonth].slice(0, 3)} ${selectedYear}`}
            </span>
          </div>

          {error && <ErrorBanner message={error} />}

          {isLoading ? (
            <GridSkeleton count={4} />
          ) : filteredSermons.length === 0 ? (
            <div className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-10 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
                <Video size={26} />
              </div>
              <h3 className="text-base font-bold text-[#18221B] dark:text-white">No sermons found</h3>
              <p className="text-xs text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
                {activeCategory !== 'All'
                  ? `No ${activeCategory} sermons found for ${MON[selectedMonth]} ${selectedYear}.`
                  : `No sermons found for ${MON[selectedMonth]} ${selectedYear}. Try selecting another month or switching to All Months.`}
              </p>
              {!showAllDates && (
                <button
                  type="button"
                  onClick={() => setShowAllDates(true)}
                  className="mt-2 inline-flex items-center px-4 py-2 rounded-full bg-[#1E6F43] text-white text-xs font-bold hover:bg-[#175835] transition-colors cursor-pointer"
                >
                  Show All Sermons
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSermons.map((s, idx) => {
                const cardColor = SERMON_CARD_COLORS[idx % SERMON_CARD_COLORS.length];
                const lightCard = isColorLight(cardColor);
                const titleColor = lightCard ? '#0F172A' : '#FFFFFF';
                const subColor = lightCard ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.85)';
                const d = parseSermonDate(s.date);
                const thumb =
                  s.thumbnailUrl ||
                  (s.youtubeId ? `https://img.youtube.com/vi/${s.youtubeId}/hqdefault.jpg` : '');

                return (
                  <div key={s.id} className="pb-4 border-b border-dashed border-slate-300/80 dark:border-slate-700/70 last:border-b-0">
                    <div className="flex items-stretch gap-3 sm:gap-4">
                      {/* Left Date Timeline */}
                      <div className="w-11 shrink-0 flex flex-col items-center justify-center text-center select-none">
                        <span className="text-lg font-extrabold text-[#18221B] dark:text-white leading-none">
                          {d.getDate()}
                        </span>
                        <span className="text-[11px] font-bold text-[#5C665F] dark:text-slate-400 mt-1">
                          {MON[d.getMonth()].slice(0, 3)}
                        </span>
                        <div className="flex flex-col gap-1 my-1.5">
                          <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                          <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                          <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                        </div>
                        <span className="text-[11px] font-bold text-[#5C665F] dark:text-slate-400">
                          {WK[d.getDay()]}
                        </span>
                      </div>

                      {/* Right Vibrant Folder Card */}
                      <div className="flex-1 min-w-0">
                        {/* Folder Tab Row + Duration */}
                        <div className="flex items-end justify-between">
                          <div className="flex items-end">
                            <div
                              style={{ backgroundColor: cardColor, color: titleColor }}
                              className="px-3.5 py-1 rounded-t-xl text-[11px] font-extrabold tracking-wide max-w-[200px] truncate"
                            >
                              {s.category || 'Sunday Service'}
                            </div>
                            <svg width="14" height="14" className="-ml-px shrink-0">
                              <path d="M0 0L0 14L14 14A14 14 0 0 1 0 0Z" fill={cardColor} />
                            </svg>
                          </div>

                          {s.duration && (
                            <div className="flex items-center gap-1 text-[11px] font-semibold text-[#5C665F] dark:text-slate-400 pb-1 pr-1">
                              <Clock size={12} />
                              <span>{s.duration}</span>
                            </div>
                          )}
                        </div>

                        {/* Folder Body */}
                        <div
                          onClick={() => router.push(`/sermons/${s.id}`)}
                          style={{ backgroundColor: cardColor }}
                          className="rounded-b-2xl rounded-tr-2xl p-3.5 sm:p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer flex items-center gap-3.5"
                        >
                          {/* Thumbnail + Play Overlay */}
                          <div className="relative w-24 h-16 sm:w-28 sm:h-20 rounded-xl overflow-hidden bg-black/25 shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <img src={thumb} alt={s.title} className="w-full h-full object-cover" />
                            ) : (
                              <Video size={22} className="text-white/70" />
                            )}
                            <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                              <span className="w-7 h-7 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-sm">
                                <Play size={13} className="ml-0.5 fill-current" />
                              </span>
                            </div>
                          </div>

                          {/* Details */}
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <h3
                              style={{ color: titleColor }}
                              className="font-bold text-sm sm:text-base truncate"
                            >
                              {s.title}
                            </h3>
                            {s.titleTe && (
                              <p
                                style={{ color: titleColor, opacity: 0.9 }}
                                className="text-xs font-medium truncate"
                              >
                                {s.titleTe}
                              </p>
                            )}
                            <p style={{ color: subColor }} className="text-xs font-semibold truncate">
                              {s.speaker}
                            </p>
                            {s.scripture && (
                              <p style={{ color: subColor }} className="text-[11px] truncate">
                                📖 {s.scripture}
                              </p>
                            )}
                          </div>

                          {/* 3-Dots Action Button */}
                          <button
                            type="button"
                            aria-label="Sermon options"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActionSermon(s);
                            }}
                            style={{
                              backgroundColor: lightCard ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.16)',
                              color: titleColor,
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
                          >
                            <MoreVertical size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Month & Year Picker Modal */}
      {monthModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setMonthModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPickerYear((y) => y - 1)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="text-base font-extrabold text-[#18221B] dark:text-white">{pickerYear}</span>
              <button
                type="button"
                onClick={() => setPickerYear((y) => y + 1)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {MON.map((name, idx) => {
                const isActive = pickerYear === selectedYear && idx === selectedMonth;
                const hasAny = monthHasSermons(pickerYear, idx);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setSelectedYear(pickerYear);
                      setSelectedMonth(idx);
                      setSelectedDay(null);
                      setMonthModalOpen(false);
                    }}
                    className={`py-2.5 px-2 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#D9F99D] border-[#D9F99D] text-[#0F172A]'
                        : 'bg-[#FBF9F4] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E] text-[#18221B] dark:text-white hover:border-[#1E6F43]'
                    }`}
                  >
                    <span>{name.slice(0, 3)}</span>
                    <span className={`w-1.5 h-1.5 rounded-full ${hasAny ? 'bg-[#1E6F43]' : 'bg-transparent'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sermon Card Actions Modal */}
      {actionSermon && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setActionSermon(null)}
        >
          <div
            className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-base text-[#18221B] dark:text-white truncate">
                  {actionSermon.title}
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-0.5">
                  {actionSermon.speaker} · {actionSermon.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActionSermon(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <Link
                href={`/sermons/${actionSermon.id}`}
                onClick={() => setActionSermon(null)}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#1E6F43] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#175835] transition-colors"
              >
                <Play size={14} />
                <span>Watch Sermon</span>
              </Link>

              {actionSermon.notesUrl && (
                <a
                  href={actionSermon.notesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-2xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-[#18221B] dark:text-white text-xs font-bold flex items-center justify-center gap-2 hover:border-[#1E6F43]"
                >
                  <FileText size={14} />
                  <span>Open Study Notes</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.share) {
                    navigator.share({
                      title: actionSermon.title,
                      url: `${window.location.origin}/sermons/${actionSermon.id}`,
                    }).catch(() => {});
                  } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    navigator.clipboard.writeText(`${window.location.origin}/sermons/${actionSermon.id}`).catch(() => {});
                  }
                  setActionSermon(null);
                }}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-[#18221B] dark:text-white text-xs font-bold flex items-center justify-center gap-2 hover:border-[#1E6F43] cursor-pointer"
              >
                <Share2 size={14} />
                <span>Share Sermon Link</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
