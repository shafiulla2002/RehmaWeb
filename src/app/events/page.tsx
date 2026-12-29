'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { GridSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { EmptyState } from '@/components/ui/EmptyState';
import { getLiveEvents } from '@/lib/firestoreService';
import { Calendar, Clock, MapPin, ChevronRight, Search } from 'lucide-react';

interface EventItem {
  id: string;
  title: string;
  titleTe?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  time?: string;
  location?: string;
  address?: string;
  coverImageUrl?: string;
  description?: string;
  type?: string;
}

function parseEventDate(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  const parts = clean.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    const y = Number(parts[0]);
    const m = Number(parts[1]) - 1;
    const d = Number(parts[2].split('T')[0]);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) return new Date(y, m, d);
  }
  const parsed = new Date(clean);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function formatEventTime(rawTime?: string, startTime?: string, endTime?: string): string {
  const formatSingle = (val?: string): string => {
    if (!val) return '';
    const s = val.trim();
    const match = s.match(/^(\d{2}):(\d{2})/);
    if (match && (s.includes('.000Z') || s.length === 5 || s.length === 8)) {
      let h = parseInt(match[1], 10);
      const m = match[2];
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
    }
    return s;
  };
  const start = formatSingle(startTime || rawTime);
  const end = formatSingle(endTime);
  if (start && end && start !== end) return `${start} – ${end}`;
  return start || 'TBA';
}

export default function EventsPage() {
  const { t, language } = useLanguage();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [activeTab, setActiveTab] = useState<'this_week' | 'upcoming' | 'past'>('upcoming');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadEvents() {
      setIsLoading(true);
      setError(null);
      try {
        const raw = await getLiveEvents(100);
        const list: EventItem[] = raw.map((e) => ({
          id: e.id,
          title: e.title || 'Church Gathering',
          titleTe: e.titleTe || '',
          date: e.date,
          startTime: e.startTime,
          endTime: e.endTime,
          time: e.time,
          location: e.location,
          address: e.address,
          coverImageUrl: e.bannerUrl,
          description: e.description,
          type: e.type,
        }));

        if (!isCancelled) {
          setEvents(list);
        }
      } catch (err: any) {
        if (!isCancelled) {
          console.error('Failed to load church events:', err);
          setError('Unable to load church gatherings. Please check your connection.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadEvents();
    return () => {
      isCancelled = true;
    };
  }, []);

  const filteredEvents = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const oneWeekLater = new Date(today);
    oneWeekLater.setDate(oneWeekLater.getDate() + 7);
    const term = searchTerm.toLowerCase().trim();

    const list = events.filter((e) => {
      const matchesSearch =
        !term ||
        e.title.toLowerCase().includes(term) ||
        (e.titleTe && e.titleTe.toLowerCase().includes(term)) ||
        (e.location && e.location.toLowerCase().includes(term));

      if (!matchesSearch) return false;

      const d = parseEventDate(e.date);
      if (!d) return activeTab === 'upcoming';
      d.setHours(0, 0, 0, 0);

      if (activeTab === 'this_week') return d >= today && d <= oneWeekLater;
      if (activeTab === 'upcoming') return d >= today;
      if (activeTab === 'past') return d < today;
      return true;
    });

    if (activeTab === 'past') {
      return [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }
    return [...list].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }, [events, activeTab, searchTerm]);

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
          <div>
            <h1 className="text-2xl font-extrabold font-serif text-[#18221B] dark:text-white tracking-tight">
              {language === 'en' ? 'Church Events' : t('events.title')}
            </h1>
            <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-0.5">
              {language === 'en' ? 'Worship services, fasting prayers, youth gatherings, and special meetings' : t('events.subtitle')}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={language === 'en' ? 'Search event or venue...' : `${t('common.search')}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-xs rounded-full pl-9 pr-4 py-2 text-[#18221B] dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#227FFF]/40 shadow-xs"
            />
          </div>
        </div>

        {/* Mobile Segmented Pill Tabs with Blue Gradient Active Pill */}
        <div className="bg-[#FAF8F4] dark:bg-[#18181B] border border-[#EBE6DC] dark:border-[#27272A] rounded-full p-1.5 flex items-center gap-1 max-w-md shadow-xs">
          {[
            { id: 'this_week', label: language === 'en' ? 'This Week' : t('events.thisWeek') },
            { id: 'upcoming', label: language === 'en' ? 'Upcoming' : t('events.upcoming') },
            { id: 'past', label: language === 'en' ? 'Past' : t('events.past') },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-2 px-4 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-b from-[#227FFF] to-[#62B2FF] text-white shadow-sm'
                    : 'text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {error && <ErrorBanner message={error} />}

        {isLoading ? (
          <GridSkeleton count={4} />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            icon="📅"
            title="No events found"
            subtitle={
              activeTab === 'this_week'
                ? 'No events scheduled for the next 7 days. Check Upcoming or Past gatherings.'
                : 'No church events currently listed in this category.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredEvents.map((e) => {
              const d = parseEventDate(e.date);
              const dateText = d
                ? d.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : e.date || 'Upcoming';
              const timeText = formatEventTime(e.time, e.startTime, e.endTime);
              const isPast = activeTab === 'past';

              return (
                <Link
                  key={e.id}
                  href={`/events/${encodeURIComponent(e.id)}`}
                  className={`relative group bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-3.5 shadow-xs hover:shadow-md hover:border-[#227FFF]/50 transition-all flex items-stretch gap-3.5 overflow-hidden ${
                    isPast ? 'opacity-85' : ''
                  }`}
                >
                  {/* Left: Event Poster / Fallback Sanctuary Image */}
                  <div className="w-24 sm:w-28 h-32 sm:h-36 rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] shrink-0 flex items-center justify-center">
                    {e.coverImageUrl ? (
                      <img
                        src={e.coverImageUrl}
                        alt={e.title}
                        className="w-full h-full object-contain bg-slate-950/90 group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <img
                        src="https://images.unsplash.com/photo-1438232992991-995b7058bbb3?q=80&w=800"
                        alt={e.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                  </div>

                  {/* Right Details Column */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between pb-6">
                    <div>
                      <h3 className="font-bold text-sm sm:text-base text-[#18221B] dark:text-white line-clamp-2 group-hover:text-[#1E6F43] dark:group-hover:text-emerald-400 transition-colors">
                        {e.title}
                        {e.titleTe ? ` · ${e.titleTe}` : ''}
                      </h3>

                      {/* Date & Time */}
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                          <Calendar size={13} className="shrink-0" />
                          <span className="truncate">{dateText}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                          <Clock size={13} className="shrink-0" />
                          <span className="truncate">{timeText}</span>
                        </div>
                      </div>
                    </div>

                    {/* Location */}
                    <div className="flex items-start gap-1.5 text-xs text-[#5C665F] dark:text-slate-400 mt-2">
                      <MapPin size={13} className="text-[#E11D48] dark:text-rose-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">
                        {e.location || e.address || 'Church Main Hall'}
                      </span>
                    </div>
                  </div>

                  {/* Bottom-right Curved Dotted Cutout + View Details */}
                  <div className="absolute bottom-0 right-0 flex items-center justify-end pointer-events-none">
                    <svg width="114" height="34" viewBox="0 0 114 34" className="block">
                      <path
                        d="M 114 0 L 40 0 C 16 0, 0 15, 0 34 L 114 34 Z"
                        className="fill-[#FBF9F4] dark:fill-[#0D141D]"
                      />
                      <path
                        d="M 114 0 L 40 0 C 16 0, 0 15, 0 34"
                        fill="none"
                        stroke="currentColor"
                        className="text-slate-600 dark:text-slate-300"
                        strokeWidth="1.75"
                        strokeDasharray="5, 3"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute right-3 bottom-1.5 inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#228B22] dark:text-emerald-400">
                      <span>View Details</span>
                      <ChevronRight size={12} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
