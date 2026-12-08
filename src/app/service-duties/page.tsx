'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import {
  Calendar,
  Clock,
  MapPin,
  AlertCircle,
  Music,
  BookOpen,
  Tv,
  Sparkles,
  RefreshCw,
  Users,
  ListChecks,
} from 'lucide-react';

export interface RunSheetItem {
  id?: string;
  order?: number;
  program: string;
  responsiblePerson?: string;
  responsibleMemberId?: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  category?: string;
}

export interface LiveServicePlan {
  id: string;
  serviceTitle: string;
  serviceType?: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  preacher?: string;
  theme?: string;
  status?: string;
  totalDurationMinutes?: number;
  assignments?: Record<string, string>;
  assignmentMemberIds?: Record<string, string>;
  runSheet: RunSheetItem[];
  setlist?: Array<{
    title: string;
    key?: string;
    leadSinger?: string;
  }>;
}

const BAND_SLOTS = [
  { emoji: '🎹', role: 'KEYBOARD', key: 'role_keyboard' },
  { emoji: '🥁', role: 'DRUMS', key: 'role_drums' },
  { emoji: '🎸', role: 'BASS GUITAR', key: 'role_bass' },
  { emoji: '🎸', role: 'ACOUSTIC GUITAR', key: 'role_acoustic' },
  { emoji: '⚡', role: 'ELECTRIC GUITAR', key: 'role_electric' },
  { emoji: '🎧', role: 'SOUND / AUDIO', key: 'role_sound' },
];

const CATEGORY_BADGE_MAP: Record<string, string> = {
  preparation: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  starting_prayer: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  opening_song: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300',
  worship_songs: 'bg-pink-100 text-pink-800 dark:bg-pink-500/20 dark:text-pink-300',
  music: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300',
  bible_reading: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  offering: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  announcements: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  sermon: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300',
  communion: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-300',
  special_performance: 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300',
  closing_prayer: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  benediction: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  break: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  other: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function formatDateMonthYear(raw?: string): string {
  if (!raw) return 'Upcoming Service';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatTime12Hour(raw?: string): string {
  if (!raw) return '';
  if (/am|pm/i.test(raw)) return raw;
  const parts = raw.split(':');
  if (parts.length < 2) return raw;
  const h = parseInt(parts[0], 10);
  const m = parts[1].slice(0, 2);
  if (isNaN(h)) return raw;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${m} ${suffix}`;
}

function resolveActivityAssignment(
  item: RunSheetItem,
  plan: LiveServicePlan,
  memberId?: string,
  memberName?: string
) {
  const pLower = (item.program || '').toLowerCase();
  const cat = (item.category || '').toLowerCase();

  const isWorship =
    cat === 'worship_songs' ||
    cat === 'music' ||
    cat === 'opening_song' ||
    cat === 'special_performance' ||
    pLower.includes('worship') ||
    pLower.includes('praise') ||
    pLower.includes('devotional') ||
    pLower.includes('setlist');

  const isSermon = cat === 'sermon' || pLower.includes('sermon') || pLower.includes('message');

  if (isWorship) {
    const bandRoster = [
      {
        role: 'Worship Leader',
        name: plan.assignments?.['role_worship_leader'] || plan.assignments?.['worship_leader'] || '',
        emoji: '🎤',
        key: 'role_worship_leader',
      },
      {
        role: 'Keyboard / Piano',
        name: plan.assignments?.['role_keyboard'] || plan.assignments?.['keyboard'] || '',
        emoji: '🎹',
        key: 'role_keyboard',
      },
      {
        role: 'Drums',
        name: plan.assignments?.['role_drums'] || plan.assignments?.['drums'] || '',
        emoji: '🥁',
        key: 'role_drums',
      },
      {
        role: 'Bass Guitar',
        name: plan.assignments?.['role_bass'] || plan.assignments?.['bass'] || '',
        emoji: '🎸',
        key: 'role_bass',
      },
      {
        role: 'Acoustic Guitar',
        name: plan.assignments?.['role_acoustic'] || plan.assignments?.['acoustic'] || '',
        emoji: '🎸',
        key: 'role_acoustic',
      },
      {
        role: 'Electric Guitar',
        name: plan.assignments?.['role_electric'] || plan.assignments?.['electric'] || '',
        emoji: '⚡',
        key: 'role_electric',
      },
      {
        role: 'Sound / Audio',
        name: plan.assignments?.['role_sound'] || plan.assignments?.['sound'] || '',
        emoji: '🎧',
        key: 'role_sound',
      },
    ];

    const activeBand = bandRoster
      .filter((b) => b.name && b.name.trim().length > 0)
      .map((b) => {
        const isYou =
          Boolean(memberId && plan.assignmentMemberIds?.[b.key] === memberId) ||
          Boolean(
            memberName &&
              b.name &&
              memberName.toLowerCase().trim() === b.name.toLowerCase().trim()
          );
        return { ...b, isYou };
      });

    const isMyServing =
      activeBand.some((b) => b.isYou) ||
      Boolean(memberId && item.responsibleMemberId === memberId) ||
      Boolean(
        memberName &&
          item.responsiblePerson &&
          memberName.toLowerCase().trim() === item.responsiblePerson.toLowerCase().trim()
      );

    return {
      assignedName: activeBand.length > 0 ? `${activeBand.length} Musicians Assigned` : 'Not Assigned',
      isAssigned: activeBand.length > 0,
      isMyServing,
      bandMusicians: activeBand,
    };
  }

  if (isSermon) {
    const preacher =
      (plan.preacher &&
      plan.preacher.trim() &&
      plan.preacher.trim().toLowerCase() !== 'bro. y. rajesh'
        ? plan.preacher.trim()
        : plan.assignments?.['duty_preacher'] || plan.assignments?.['role_preacher'] || '') ||
      item.responsiblePerson ||
      '';
    const isAssigned = preacher.trim().length > 0;
    const isMyServing =
      Boolean(
        memberName &&
          preacher &&
          memberName.toLowerCase().trim() === preacher.toLowerCase().trim()
      ) || Boolean(memberId && item.responsibleMemberId === memberId);

    return {
      assignedName: isAssigned ? preacher.trim() : 'Not Assigned',
      isAssigned,
      isMyServing,
      bandMusicians: [] as Array<{ role: string; name: string; emoji: string; key: string; isYou: boolean }>,
    };
  }

  const assigned = item.responsiblePerson?.trim() || '';
  const isAssigned = assigned.length > 0 && assigned.toLowerCase() !== 'not assigned';
  const isMyServing =
    Boolean(memberId && item.responsibleMemberId === memberId) ||
    Boolean(memberName && assigned && memberName.toLowerCase().trim() === assigned.toLowerCase().trim());

  return {
    assignedName: isAssigned ? assigned : 'Not Assigned',
    isAssigned,
    isMyServing,
    bandMusicians: [] as Array<{ role: string; name: string; emoji: string; key: string; isYou: boolean }>,
  };
}

export default function ServiceRosterPage() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const memberId = user?.uid || '';
  const memberName = user?.displayName || '';

  const [plans, setPlans] = useState<LiveServicePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<LiveServicePlan | null>(null);

  useEffect(() => {
    async function loadServicePlans() {
      try {
        setLoading(true);
        setError(null);

        const colRef = collection(db, 'Rhema Church', 'rhema', 'servicePlans');
        const snap = await getDocs(colRef);

        const list: LiveServicePlan[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            serviceTitle: d.serviceTitle || d.title || 'Church Worship Service',
            serviceType: d.serviceType || 'sunday_worship',
            date: d.date || d.serviceDate || '',
            startTime: d.startTime || d.serviceStartTime || '06:30',
            endTime: d.endTime || d.serviceEndTime || '08:00',
            location: d.location || d.venue || 'Church Sanctuary',
            preacher: d.preacher || d.speaker || '',
            theme: d.theme || '',
            status: d.status || 'published',
            totalDurationMinutes: d.totalDurationMinutes || 120,
            assignments: d.assignments || {},
            assignmentMemberIds: d.assignmentMemberIds || {},
            runSheet: Array.isArray(d.runSheet) ? d.runSheet : [],
            setlist: Array.isArray(d.setlist) ? d.setlist : [],
          });
        });

        // Sort published plans first and by date
        list.sort((a, b) => {
          if (a.status === 'published' && b.status !== 'published') return -1;
          if (a.status !== 'published' && b.status === 'published') return 1;
          return (b.date || '').localeCompare(a.date || '');
        });

        setPlans(list);
        if (list.length > 0) {
          setSelectedPlan(list[0]);
        }
      } catch (err: unknown) {
        console.warn('Failed to load service plans:', err);
        setError('Unable to load service roster from church database. Please verify your connection.');
      } finally {
        setLoading(false);
      }
    }

    loadServicePlans();
  }, []);

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#18221B] dark:text-white tracking-tight">
              {language === 'en' ? 'Service Roster' : t('nav.serviceRoster')}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-400 mt-0.5">
              Upcoming worship band assignments, order of service, and stage responsibilities
            </p>
          </div>

          <Link
            href="/service-duties/live-hud"
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition-transform active:scale-95 shadow-xs"
          >
            <Tv size={15} />
            <span>Launch Stage Live HUD</span>
          </Link>
        </div>

        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-2xl flex items-start gap-3 text-xs text-red-700 dark:text-red-200">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Service Selector Pills (if multiple plans exist) */}
        {!loading && plans.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {plans.map((p) => {
              const isSelected = selectedPlan?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950 border-transparent'
                      : 'bg-white dark:bg-[#131C27] text-[#334155] dark:text-slate-300 border-[#EBE6DC] dark:border-[#222F3E]'
                  }`}
                >
                  {p.serviceTitle} · {formatDateMonthYear(p.date)}
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="py-14 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-3">
            <RefreshCw size={28} className="animate-spin text-emerald-600 mx-auto" />
            <p className="text-xs text-[#5C665F] dark:text-slate-400">
              Loading service roster from church database...
            </p>
          </div>
        ) : !selectedPlan ? (
          <div className="py-14 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-2">
            <Calendar size={32} className="text-slate-400 mx-auto" />
            <h3 className="text-sm font-bold text-[#18221B] dark:text-slate-300">
              No Service Plans Scheduled
            </h3>
            <p className="text-xs text-[#5C665F] dark:text-slate-500 max-w-sm mx-auto">
              The church worship team and coordinators have not published an upcoming service roster yet.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* 1. UPCOMING SERVICE SUMMARY CARD */}
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  UPCOMING SERVICE
                </span>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300">
                  <Calendar size={13} />
                  {formatDateMonthYear(selectedPlan.date)}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[#18221B] dark:text-white tracking-tight">
                {selectedPlan.serviceTitle}
              </h2>

              <div className="space-y-1.5 text-xs text-[#5C665F] dark:text-slate-400">
                <div className="flex items-center gap-2 font-semibold text-[#18221B] dark:text-slate-200">
                  <Clock size={14} className="text-slate-400 shrink-0" />
                  <span>
                    {formatTime12Hour(selectedPlan.startTime)} - {formatTime12Hour(selectedPlan.endTime)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin size={14} className="text-slate-400 shrink-0" />
                  <span>{selectedPlan.location}</span>
                </div>
                {selectedPlan.preacher &&
                  selectedPlan.preacher.trim().toLowerCase() !== 'bro. y. rajesh' && (
                    <div className="flex items-center gap-2">
                      <BookOpen size={14} className="text-slate-400 shrink-0" />
                      <span>
                        Preacher / Speaker:{' '}
                        <strong className="text-[#18221B] dark:text-white">
                          {selectedPlan.preacher.trim()}
                        </strong>
                      </span>
                    </div>
                  )}
                {selectedPlan.theme && (
                  <div className="flex items-center gap-2 font-semibold text-amber-600 dark:text-amber-400">
                    <Sparkles size={14} className="shrink-0" />
                    <span>Theme: {selectedPlan.theme}</span>
                  </div>
                )}
              </div>
            </div>

            {/* 2. SERVICE WORSHIP BAND & MUSICIANS */}
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-4">
              <div className="flex items-center gap-2.5">
                <Music size={18} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#18221B] dark:text-white">
                    SERVICE WORSHIP BAND &amp; MUSICIANS
                  </h3>
                  <p className="text-[11px] text-[#5C665F] dark:text-slate-400">
                    Assigned for the entire service and all setlist songs
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BAND_SLOTS.map((inst) => {
                  const assignedName =
                    selectedPlan.assignments?.[inst.key] ||
                    selectedPlan.assignments?.[inst.key.replace('role_', '')] ||
                    '';
                  const assignedId =
                    selectedPlan.assignmentMemberIds?.[inst.key] ||
                    selectedPlan.assignmentMemberIds?.[inst.key.replace('role_', '')];
                  const isMyRole =
                    Boolean(assignedId && memberId && assignedId === memberId) ||
                    Boolean(
                      memberName &&
                        assignedName &&
                        memberName.toLowerCase().trim() === assignedName.toLowerCase().trim()
                    );

                  return (
                    <div
                      key={inst.role}
                      className={`p-3 rounded-2xl border flex items-center gap-3 ${
                        isMyRole
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500'
                          : 'bg-[#F8FAFC] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E]'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-[#EBE6DC] dark:border-slate-700 flex items-center justify-center text-base shrink-0">
                        {inst.emoji}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                            {inst.role}
                          </span>
                          {isMyRole && (
                            <span className="text-[9px] font-extrabold text-emerald-600 dark:text-emerald-400">
                              YOU
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-xs font-bold mt-0.5 truncate ${
                            assignedName
                              ? 'text-[#18221B] dark:text-white'
                              : 'text-slate-400 dark:text-slate-500 font-medium'
                          }`}
                        >
                          {assignedName || 'Not Assigned'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {(selectedPlan.assignments?.['role_worship_leader'] ||
                selectedPlan.assignments?.['worship_leader']) && (
                <div className="p-3 rounded-2xl border bg-[#F8FAFC] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-[#EBE6DC] dark:border-slate-700 flex items-center justify-center text-base shrink-0">
                    🎤
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400 block">
                      WORSHIP LEADER
                    </span>
                    <span className="text-xs font-bold text-[#18221B] dark:text-white">
                      {selectedPlan.assignments?.['role_worship_leader'] ||
                        selectedPlan.assignments?.['worship_leader']}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* 3. ORDER OF SERVICE & RESPONSIBILITIES */}
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <ListChecks size={18} />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#18221B] dark:text-white">
                    ORDER OF SERVICE &amp; RESPONSIBILITIES
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5C665F] dark:text-slate-400 mt-0.5">
                    <span>{selectedPlan.runSheet.length} Scheduled Items</span>
                    <span>•</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <Clock size={11} />
                      {formatTime12Hour(selectedPlan.startTime)} –{' '}
                      {formatTime12Hour(selectedPlan.endTime)}
                    </span>
                  </div>
                </div>
              </div>

              {selectedPlan.runSheet.length === 0 ? (
                <p className="text-xs italic text-[#5C665F] dark:text-slate-400 py-4">
                  Order of service details will appear here once finalized by coordinators.
                </p>
              ) : (
                <div className="space-y-0">
                  {selectedPlan.runSheet.map((item, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === selectedPlan.runSheet.length - 1;
                    const catKey = (item.category || 'other').toLowerCase();
                    const catBadge =
                      CATEGORY_BADGE_MAP[catKey] || CATEGORY_BADGE_MAP['other'];
                    const assignment = resolveActivityAssignment(
                      item,
                      selectedPlan,
                      memberId,
                      memberName
                    );
                    const isHighlighted = assignment.isMyServing;

                    return (
                      <div key={item.id || `run_${idx}`} className="flex items-stretch gap-3">
                        {/* Vertical Timeline Node */}
                        <div className="flex flex-col items-center w-7 shrink-0">
                          <div
                            className={`w-0.5 h-3 ${
                              isFirst ? 'bg-transparent' : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                          />
                          <div
                            className={`w-6 h-6 rounded-full border text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                              isHighlighted
                                ? 'bg-emerald-500 border-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {item.order || idx + 1}
                          </div>
                          <div
                            className={`w-0.5 flex-1 ${
                              isLast ? 'bg-transparent' : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                          />
                        </div>

                        {/* Timeline Card */}
                        <div
                          className={`flex-1 mb-3 p-4 rounded-2xl border space-y-2 ${
                            isHighlighted
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-500'
                              : 'bg-[#FAFAF9] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${catBadge}`}
                              >
                                {(item.category || 'other').replace(/_/g, ' ').toUpperCase()}
                              </span>
                              {isHighlighted && (
                                <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-emerald-600 text-white">
                                  YOU&apos;RE SERVING
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#18221B] dark:text-slate-200">
                              {(item.startTime || item.endTime) && (
                                <span className="flex items-center gap-1">
                                  <Clock size={11} className="text-slate-400" />
                                  {formatTime12Hour(item.startTime)}
                                  {item.endTime ? ` - ${formatTime12Hour(item.endTime)}` : ''}
                                </span>
                              )}
                              {item.durationMinutes && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[10px] text-[#5C665F] dark:text-slate-400">
                                  {item.durationMinutes}m
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-sm sm:text-base font-bold text-[#18221B] dark:text-white">
                            {item.program}
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-[#5C665F] dark:text-slate-400">
                            <Users size={13} className="shrink-0" />
                            <span>
                              Assigned:{' '}
                              {assignment.isAssigned ? (
                                <strong
                                  className={
                                    isHighlighted
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-[#18221B] dark:text-white'
                                  }
                                >
                                  {assignment.assignedName}
                                </strong>
                              ) : (
                                <em className="text-slate-400">Not Assigned</em>
                              )}
                            </span>
                          </div>

                          {/* Nested Worship Team & Musicians */}
                          {assignment.bandMusicians.length > 0 && (
                            <div className="mt-2 p-3 rounded-xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] space-y-2">
                              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                <Music size={11} />
                                <span>WORSHIP TEAM &amp; MUSICIANS</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {assignment.bandMusicians.map((b) => (
                                  <span
                                    key={b.key}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                      b.isYou
                                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-[#18221B] dark:text-slate-200'
                                    }`}
                                  >
                                    <span>{b.emoji}</span>
                                    <span>
                                      {b.role.split(' ')[0]}: {b.name}
                                    </span>
                                    {b.isYou && (
                                      <span className="px-1 py-0.5 rounded bg-emerald-600 text-white text-[8px] font-extrabold">
                                        YOU
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
