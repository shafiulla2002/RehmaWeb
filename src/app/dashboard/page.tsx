'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/firebase';
import {
  collection,
  getDocs,
  onSnapshot,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  increment,
} from 'firebase/firestore';
import {
  getLivePromises,
  getTodayScheduledDailyVerses,
  getCurrentVersePeriod,
  getLiveEvents,
  getLiveSermons,
  formatFriendlyDate,
  type LiveDailyVerse,
} from '@/lib/firestoreService';
import { subscribeChurchProfile } from '@/lib/firebaseCrud';
import {
  Calendar as CalendarIcon,
  PlayCircle,
  HeartHandshake,
  Users,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Mic,
  Music,
  Heart,
  ClipboardCheck,
  FileText,
  Trophy,
  Sparkles,
  Tv,
  Camera,
  Layers,
  PartyPopper,
  Home,
  Bell,
  Menu,
  Share2,
  Shield,
  Baby,
} from 'lucide-react';

interface PromiseDoc {
  id: string;
  content?: string;
  contentTe?: string;
  reference?: string;
  referenceTe?: string;
  imageUrl?: string;
}

interface EventDoc {
  id: string;
  title: string;
  date?: string;
  time?: string;
  location?: string;
}

interface SermonDoc {
  id: string;
  title: string;
  speaker?: string;
  date?: string;
  duration?: string;
  coverUrl?: string;
}

interface PrayerDoc {
  id: string;
  memberName: string;
  memberPhoto?: string;
  isAnonymous?: boolean;
  request: string;
  prayCount: number;
  prayedBy: string[];
  timeAgo: string;
  createdAtMs: number;
}

function formatDashboardTime(raw?: string): string {
  if (!raw) return '10:00 AM';
  const s = raw.trim();
  const match = s.match(/^(\d{2}):(\d{2})/);
  if (match && (s.includes('.000Z') || s.length === 5 || s.length === 8)) {
    let h = parseInt(match[1], 10);
    const m = match[2];
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
  }
  return s;
}

function formatTimeAgo(ms: number): string {
  if (!ms) return 'Recently';
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

const QUICK_ACCESS_ITEMS = [
  { label: 'Sermons', labelKey: 'home.quickSermons', href: '/sermons', Icon: Mic, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/40' },
  { label: 'Events', labelKey: 'home.quickEvents', href: '/events', Icon: CalendarIcon, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' },
  { label: 'Songs', labelKey: 'home.quickSongs', href: '/songs', Icon: Music, color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-950/40' },
  { label: 'Give', labelKey: 'home.quickGiving', href: '/giving', Icon: Heart, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/40' },
  { label: 'Daily Verse', labelKey: 'home.quickDailyVerse', href: '/verse', Icon: BookOpen, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/40' },
  { label: 'Attendance', labelKey: 'nav.attendance', href: '/attendance', Icon: ClipboardCheck, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-950/40' },
  { label: 'Sermon Notes', labelKey: 'home.quickSermonNotes', href: '/notes', Icon: FileText, color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/40' },
  { label: 'Bible Quiz', labelKey: 'home.quickBibleQuiz', href: '/quiz', Icon: Trophy, color: 'text-yellow-600 dark:text-yellow-400', bg: 'bg-yellow-50 dark:bg-yellow-950/40' },
  { label: 'Daily Promise', labelKey: 'nav.promise', href: '/promises', Icon: Sparkles, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/40' },
  { label: 'Members', labelKey: 'home.quickMembers', href: '/profile', Icon: Users, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/40' },
  { label: 'Online Meetings', labelKey: 'home.quickMeetings', href: '/online-meetings', Icon: Tv, color: 'text-cyan-600 dark:text-cyan-400', bg: 'bg-cyan-50 dark:bg-cyan-950/40' },
  { label: 'Gallery', labelKey: 'home.gallery', href: '/gallery', Icon: Camera, color: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-50 dark:bg-pink-950/40' },
  { label: 'Service Roster', labelKey: 'nav.serviceRoster', href: '/service-duties', Icon: Layers, color: 'text-lime-700 dark:text-lime-400', bg: 'bg-lime-50 dark:bg-lime-950/40' },
  { label: 'Prayer Wall', labelKey: 'home.quickPrayer', href: '/prayer', Icon: HeartHandshake, color: 'text-green-600 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-950/40' },
  { label: 'Testimonies', labelKey: 'nav.testimonies', href: '/testimonies', Icon: PartyPopper, color: 'text-fuchsia-600 dark:text-fuchsia-400', bg: 'bg-fuchsia-50 dark:bg-fuchsia-950/40' },
  { label: 'Care Cells', href: '/care-cells', Icon: Home, color: 'text-amber-700 dark:text-amber-400', bg: 'bg-stone-100 dark:bg-stone-800/60' },
  { label: 'Rhema Kids', labelKey: 'nav.kidsMinistry', href: '/kids', Icon: Baby, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' },
];

export default function DashboardPage() {
  const { user, profile, role } = useAuth();
  const { t, language, setLanguage, availableLanguages } = useLanguage();
  const isAdmin = role === 'admin' || role === 'superadmin';
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const currentPeriod = getCurrentVersePeriod(nowDate);
  const greeting =
    currentPeriod === 'Morning'
      ? t('home.greetingMorning')
      : currentPeriod === 'Afternoon'
        ? t('home.greetingAfternoon')
        : currentPeriod === 'Evening'
          ? t('home.greetingEvening')
          : t('home.greetingNight');
  const [todayPromise, setTodayPromise] = useState<PromiseDoc | null>(null);
  const [scheduledVerses, setScheduledVerses] = useState<LiveDailyVerse[]>([]);

  // Select current verse matching active time-of-day slot (Morning/Afternoon/Evening/Night) 1:1 with Mobile
  const currentVerse = React.useMemo(() => {
    if (scheduledVerses.length === 0) return null;
    const slotOrder: Record<'Morning' | 'Afternoon' | 'Evening' | 'Night', number> = {
      Morning: 0,
      Afternoon: 1,
      Evening: 2,
      Night: 3,
    };
    const v =
      scheduledVerses.find((item) => item.slot === currentPeriod) ||
      scheduledVerses[slotOrder[currentPeriod]] ||
      scheduledVerses[0];
    if (!v) return null;

    const localizedByLang: Record<string, { text?: string; ref?: string }> = {
      te: { text: v.verseTe, ref: v.referenceTe },
      hi: { text: v.verseHi, ref: v.referenceHi },
      ta: { text: v.verseTa, ref: v.referenceTa },
      kn: { text: v.verseKn, ref: v.referenceKn },
      ml: { text: v.verseMl, ref: v.referenceMl },
      mr: { text: v.verseMr, ref: v.referenceMr },
    };
    const loc = localizedByLang[language];
    return {
      text: (language !== 'en' && loc?.text) || v.verseEn,
      textTe: language === 'en' ? v.verseTe : loc?.text || v.verseTe,
      ref: (language !== 'en' && loc?.ref) || v.referenceEn,
      refTe: language === 'en' ? v.referenceTe : loc?.ref || v.referenceTe,
    };
  }, [scheduledVerses, currentPeriod, language]);

  // Periodically refresh current clock & verses when crossing Morning/Afternoon/Evening/Night or midnight
  useEffect(() => {
    const syncClock = () => {
      const next = new Date();
      setNowDate((prev) => {
        if (prev.toDateString() !== next.toDateString()) {
          getTodayScheduledDailyVerses(next).then(setScheduledVerses).catch(() => {});
        }
        return next;
      });
    };
    const timer = setInterval(syncClock, 60000);
    const onFocus = () => syncClock();
    const onVis = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  const [serviceTimings, setServiceTimings] = useState<Array<{ title: string; time: string }>>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<EventDoc[]>([]);
  const [latestSermons, setLatestSermons] = useState<SermonDoc[]>([]);
  const [prayerRequests, setPrayerRequests] = useState<PrayerDoc[]>([]);
  const [attendancePct, setAttendancePct] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [celebrationModalOpen, setCelebrationModalOpen] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [verseSlide, setVerseSlide] = useState(0);
  const [quickScrolling, setQuickScrolling] = useState(false);
  const quickAccessRef = useRef<HTMLDivElement>(null);
  const quickScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerQuickScrollIndicator = () => {
    setQuickScrolling(true);
    if (quickScrollTimerRef.current) clearTimeout(quickScrollTimerRef.current);
    quickScrollTimerRef.current = setTimeout(() => {
      setQuickScrolling(false);
    }, 900);
  };

  const slideQuickAccess = (dir: 'left' | 'right') => {
    const el = quickAccessRef.current;
    if (!el) return;
    triggerQuickScrollIndicator();
    el.scrollBy({ left: dir === 'right' ? 320 : -320, behavior: 'smooth' });
  };

  const memberId = user?.uid || profile?.uid || '';
  const memberName = profile?.fullName || user?.displayName || 'Member';
  const memberFirstName = memberName.split(' ')[0];
  const [mobileVerseSlide, setMobileVerseSlide] = useState(0);
  const [copiedShare, setCopiedShare] = useState(false);

  const mobileMonthShort = nowDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  const mobileDayNum = nowDate.getDate();
  const mobileWeekdayShort = nowDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

  const handleMobileShare = async (text: string, refText: string) => {
    const msg = `"${text}"\n— ${refText}\nRhema Christian Ministry`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ text: msg });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(msg);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
      }
    } catch {
      // ignore cancel
    }
  };

  useEffect(() => {
    let isCancelled = false;

    async function loadDashboardData() {
      setIsLoading(true);
      setError(null);
      try {
        const [promisesRes, versesRes, eventsRes, sermonsRes] = await Promise.allSettled([
          getLivePromises(200),
          getTodayScheduledDailyVerses(new Date()),
          getLiveEvents(50),
          getLiveSermons(20),
        ]);

        if (isCancelled) return;

        if (promisesRes.status === 'fulfilled' && promisesRes.value.length > 0) {
          const now = new Date();
          const localTodayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
          const utcTodayStr = now.toISOString().slice(0, 10);
          const publishedPromises = promisesRes.value.filter(
            (p) => String(p.status || 'published').toLowerCase() !== 'draft'
          );
          const pool = publishedPromises.length > 0 ? publishedPromises : promisesRes.value;
          const found =
            pool.find((p) => p.date === localTodayStr) ||
            pool.find((p) => p.date === utcTodayStr) ||
            pool[0];
          setTodayPromise({
            id: found.id,
            content: found.verse || '',
            contentTe: found.verseTelugu || '',
            reference: found.reference || '',
            referenceTe: found.referenceTe || '',
            imageUrl: found.imageUrl || '',
          });
        }

        if (versesRes.status === 'fulfilled' && versesRes.value.length > 0) {
          setScheduledVerses(versesRes.value);
        }

        if (eventsRes.status === 'fulfilled') {
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          const mappedEvents = eventsRes.value
            .map((e) => ({
              id: e.id,
              title: e.title || 'Church Gathering',
              date: e.date,
              time: e.time,
              location: e.location,
            }))
            .filter((e) => {
              if (!e.date) return true;
              const d = new Date(e.date);
              return isNaN(d.getTime()) || d >= todayStart;
            });
          setUpcomingEvents(mappedEvents);
        }

        if (sermonsRes.status === 'fulfilled') {
          setLatestSermons(
            sermonsRes.value.map((s) => ({
              id: s.id,
              title: s.title || 'Sunday Worship Service',
              speaker: s.pastor,
              date: s.date,
              duration: s.duration || '45:00',
              coverUrl: s.thumbnailUrl,
            }))
          );
        }

        // Fetch live attendance percentage from Firestore
        try {
          const [sessionsSnap, checkinsSnap] = await Promise.all([
            getDocs(collection(db, 'Rhema Church', 'rhema', 'attendance_sessions')),
            getDocs(collection(db, 'Rhema Church', 'rhema', 'attendance_checkins')),
          ]);
          const totalSessions = sessionsSnap.size;
          const myCheckins = memberId
            ? checkinsSnap.docs.filter((d) => d.data().memberId === memberId).length
            : 0;
          if (!isCancelled) {
            setAttendancePct(
              totalSessions > 0 ? Math.min(100, Math.round((myCheckins / totalSessions) * 100)) : 0
            );
          }
        } catch (attErr) {
          console.warn('Attendance fetch skipped:', attErr);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Error loading dashboard data:', err);
          setError('Unable to load some live updates. Please check your connection.');
        }
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      isCancelled = true;
    };
  }, [memberId]);

  // Real-time Prayer Wall listener (Rhema Church/rhema/prayerRequests)
  useEffect(() => {
    const colRef = collection(db, 'Rhema Church', 'rhema', 'prayerRequests');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const list: PrayerDoc[] = [];
        snap.docs.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          if (data.isApproved === false) return;
          if (String(data.privacy || '').toLowerCase() === 'private') return;

          let ms = 0;
          const rawTs = data.createdAt as { toDate?: () => Date; seconds?: number } | string | number | undefined;
          if (rawTs && typeof rawTs === 'object' && typeof rawTs.toDate === 'function') {
            ms = rawTs.toDate().getTime();
          } else if (rawTs && typeof rawTs === 'object' && typeof rawTs.seconds === 'number') {
            ms = rawTs.seconds * 1000;
          } else if (typeof rawTs === 'string' || typeof rawTs === 'number') {
            const p = Date.parse(String(rawTs));
            if (!isNaN(p)) ms = p;
          }

          const isAnon = Boolean(data.isAnonymous);
          list.push({
            id: d.id,
            memberName: isAnon ? 'Anonymous' : String(data.memberName || 'Church Member'),
            memberPhoto: isAnon ? '' : String(data.memberPhoto || ''),
            isAnonymous: isAnon,
            request: String(data.request || data.description || data.title || ''),
            prayCount: Number(data.prayCount || 0),
            prayedBy: Array.isArray(data.prayedBy) ? (data.prayedBy as string[]) : [],
            timeAgo: formatTimeAgo(ms),
            createdAtMs: ms,
          });
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setPrayerRequests(list);
      },
      (err) => console.warn('[Dashboard] Prayer Wall listener error:', err)
    );

    return () => unsub();
  }, []);

  // Subscribe to Church Service Timings from Rhema Church/rhema
  useEffect(() => {
    const unsub = subscribeChurchProfile((churchDoc: Record<string, unknown> | null) => {
      if (churchDoc && Array.isArray(churchDoc.serviceTimings)) {
        const parsed = churchDoc.serviceTimings
          .map((t: Record<string, unknown>) => ({
            title: String(t.title || t.name || t.serviceName || 'Sunday Service'),
            time: String(t.time || t.timing || t.schedule || ''),
          }))
          .filter((t) => t.title || t.time);
        if (parsed.length > 0) setServiceTimings(parsed);
      }
    });
    return () => unsub();
  }, []);

  const handlePrayToggle = async (prayer: PrayerDoc) => {
    if (!memberId) return;
    const hasPrayed = prayer.prayedBy.includes(memberId);
    const ref = doc(db, 'Rhema Church', 'rhema', 'prayerRequests', prayer.id);
    try {
      await updateDoc(ref, {
        prayCount: increment(hasPrayed ? -1 : 1),
        prayedBy: hasPrayed ? arrayRemove(memberId) : arrayUnion(memberId),
        prayedByNames: hasPrayed ? arrayRemove(memberName) : arrayUnion(memberName),
      });
    } catch (err) {
      console.warn('[Dashboard] Pray toggle failed:', err);
    }
  };

  const featuredPrayer = prayerRequests[0] || null;
  const hasPrayedFeatured = Boolean(featuredPrayer && memberId && featuredPrayer.prayedBy.includes(memberId));

  const heroSlides = [
    {
      kind: 'hero' as const,
      eyebrow: 'RHEMA CHRISTIAN MINISTRY',
      title: 'Grow in faith.',
      highlight: 'Stay connected.',
      verse: 'Let all that you do be done in love.',
      ref: '1 Corinthians 16:14',
      bgImage: '/images/hero-cross.jpg',
      bgClass: 'bg-[#053B28]',
      overlayClass: 'bg-gradient-to-r from-[#053B28]/95 via-[#06452F]/70 to-transparent',
    },
    {
      kind: 'timings' as const,
      eyebrow: 'CHURCH SERVICE TIMINGS',
      title: serviceTimings[0]?.title || 'Sunday Service',
      highlight: '',
      verse:
        serviceTimings.length > 0
          ? serviceTimings.map((t) => `${t.title}: ${t.time}`).join('  •  ')
          : '10:00 AM - 1:30 PM',
      ref: 'Join us in Worship & Fellowship',
      bgImage: '',
      bgClass: 'bg-gradient-to-r from-[#0F2A3A] via-[#1B4559] to-[#102C3D]',
      overlayClass: '',
    },
    {
      kind: 'promise' as const,
      eyebrow: "TODAY'S PROMISE",
      title: 'Walk in His',
      highlight: 'Unfailing Promises.',
      verse:
        (language === 'te' && todayPromise?.contentTe
          ? todayPromise.contentTe
          : todayPromise?.content) ||
        todayPromise?.contentTe ||
        'For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you.',
      verseSecondary:
        language === 'te'
          ? todayPromise?.content || ''
          : todayPromise?.contentTe || '',
      ref:
        todayPromise?.referenceTe && todayPromise?.reference
          ? `${todayPromise.referenceTe} | ${todayPromise.reference}`
          : todayPromise?.referenceTe || todayPromise?.reference || 'Jeremiah 29:11',
      bgImage: '/images/daily-scripture.jpg',
      bgClass: 'bg-[#06452F]',
      overlayClass: 'bg-gradient-to-r from-[#06452F]/90 via-[#06452F]/70 to-[#06452F]/40',
    },
    {
      kind: 'verse' as const,
      eyebrow: greeting.toUpperCase(),
      title: currentVerse?.textTe || 'Daily Scripture',
      highlight: '',
      verse:
        currentVerse?.text ||
        'Your word is a lamp for my feet, a light on my path.',
      ref: currentVerse?.refTe
        ? `${currentVerse.refTe} | ${currentVerse.ref}`
        : currentVerse?.ref || 'Psalm 119:105',
      bgImage: '',
      bgClass: 'bg-gradient-to-r from-[#111827] via-[#1E293B] to-[#2A2218]',
      overlayClass: '',
    },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  useEffect(() => {
    if (!todayPromise?.content) return;
    const vTimer = setInterval(() => {
      setVerseSlide((prev) => (prev + 1) % 2);
    }, 6000);
    return () => clearInterval(vTimer);
  }, [todayPromise?.content]);

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      {/* ===================================================================== */}
      {/* MOBILE APP-ALIGNED HOME VIEW (< md) — matches native HomeScreen.tsx   */}
      {/* ===================================================================== */}
      <div className="md:hidden min-h-screen bg-[#FAF7F2] dark:bg-[#09090B] -mb-4">
        {/* 1. WARM PEACH GRADIENT PREMIUM HERO HEADER */}
        <div className="bg-gradient-to-b from-[#FFC59E] via-[#FFDEC4] to-[#FAF7F2] dark:from-[#2D180C] dark:via-[#1A1008] dark:to-[#09090B] px-4 pt-3 pb-4">
          {/* Identity Row: Menu + Emblem + Church Name + Quick Controls + Bell */}
          <div className="flex items-center gap-2.5 mb-3">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('rhema:open-member-drawer'))}
              aria-label="Open menu"
              className="w-9 h-9 rounded-full bg-white/85 dark:bg-white/10 border border-white/70 dark:border-white/15 flex items-center justify-center text-slate-800 dark:text-white shadow-xs shrink-0"
            >
              <Menu size={18} />
            </button>

            <div className="w-10 h-10 rounded-full bg-white dark:bg-[#15302C] p-0.5 shadow-sm border border-amber-200/70 flex items-center justify-center shrink-0">
              <div className="w-full h-full rounded-full bg-[#0B192C] flex items-center justify-center text-[#E5C158] font-serif font-extrabold text-xs">
                RC
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <h1 className="font-serif font-extrabold text-[15px] text-slate-900 dark:text-white leading-tight truncate">
                Rhema Christian Ministry
              </h1>
              <p className="font-serif italic text-[11px] text-slate-700 dark:text-slate-300 truncate">
                Together In Christ
              </p>
            </div>

            {/* Compact Language Picker */}
            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as any)}
              className="w-14 bg-white/85 dark:bg-white/10 border border-white/70 dark:border-white/15 rounded-full px-1.5 py-1 text-[10px] font-bold text-slate-800 dark:text-white focus:outline-hidden shrink-0"
            >
              {availableLanguages.map((l) => (
                <option key={l.code} value={l.code} className="text-slate-900">
                  {l.code.toUpperCase()}
                </option>
              ))}
            </select>

            {isAdmin && (
              <Link
                href="/admin"
                title={language !== 'en' ? t('nav.adminView') : 'Admin View'}
                className="w-9 h-9 rounded-full bg-[#0B192C] border border-amber-400/50 flex items-center justify-center text-[#E5C158] shadow-xs shrink-0"
              >
                <Shield size={16} />
              </Link>
            )}

            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-full bg-white dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center justify-center text-blue-600 dark:text-amber-400 shadow-xs shrink-0"
            >
              <Bell size={18} />
              <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#F95738] ring-1 ring-white dark:ring-[#1A1008]" />
            </Link>
          </div>

          {/* Greeting + Compact Calendar Date Card */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="min-w-0">
              <p className="font-serif italic text-xl font-bold text-slate-900 dark:text-amber-100 leading-tight">
                {greeting},
              </p>
              <p className="font-serif font-extrabold text-[22px] text-slate-950 dark:text-white tracking-tight truncate mt-0.5">
                {memberName}
              </p>
            </div>

            <div className="w-[58px] rounded-xl bg-white dark:bg-[#18181B] border border-white/80 dark:border-zinc-800 shadow-sm overflow-hidden text-center shrink-0">
              <div className="bg-gradient-to-b from-[#FFE5CD] to-[#FFD9B8] py-0.5 text-[9px] font-extrabold tracking-widest text-[#C2410C]">
                {mobileMonthShort}
              </div>
              <div className="text-[20px] font-serif font-extrabold text-slate-900 dark:text-white leading-tight pt-0.5">
                {mobileDayNum}
              </div>
              <div className="text-[8.5px] font-bold text-[#5A708E] dark:text-slate-400 pb-1">
                {mobileWeekdayShort}
              </div>
            </div>
          </div>
        </div>

        {/* 2. EDGE-TO-EDGE SERVICE / EVENT BANNER CAROUSEL */}
        <Link
          href={upcomingEvents.length > 0 ? `/events/${upcomingEvents[0].id}` : '/events'}
          className="block mx-3.5 mb-3.5 rounded-2xl bg-[#053B28] text-white px-4 py-3 shadow-sm border border-[#086B43]/50"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[9.5px] font-extrabold uppercase tracking-widest text-[#F7D774]/90">
                {upcomingEvents.length > 0 ? t('home.upcomingEvents') : 'CHURCH SERVICE TIMINGS'}
              </div>
              <div className="text-sm font-bold text-white truncate mt-0.5">
                {upcomingEvents.length > 0
                  ? upcomingEvents[0].title
                  : serviceTimings[0]?.title || 'Sunday Service'}
              </div>
              <div className="text-[11px] text-emerald-100/90 flex items-center gap-1.5 mt-0.5 truncate">
                <Clock size={11} className="text-[#F7D774] shrink-0" />
                <span className="truncate">
                  {upcomingEvents.length > 0
                    ? `${formatFriendlyDate(upcomingEvents[0].date || '')} · ${formatDashboardTime(upcomingEvents[0].time)}`
                    : serviceTimings.length > 0
                      ? serviceTimings.map((st) => `${st.title}: ${st.time}`).join(' • ')
                      : '10:00 AM - 1:30 PM'}
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <CalendarIcon size={18} className="text-[#F7D774]" />
            </div>
          </div>
        </Link>

        <div className="px-3.5 space-y-4">
          {error && <ErrorBanner message={error} />}

          {/* 3. TODAY'S PROMISE / DAILY VERSE CLEAN CARD */}
          <div className="bg-white dark:bg-[#121212] rounded-3xl border border-slate-200 dark:border-zinc-800 p-4 shadow-xs relative overflow-hidden">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute -top-2 right-4 text-7xl font-serif text-blue-600/8 dark:text-white/10 leading-none"
            >
              &rdquo;
            </span>

            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                {mobileVerseSlide === 0 && todayPromise?.content
                  ? t('home.todaysPromise')
                  : t('nav.dailyVerse')}
              </span>
              <div className="flex items-center gap-1.5">
                {[0, 1].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Verse slide ${idx + 1}`}
                    onClick={() => setMobileVerseSlide(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      mobileVerseSlide === idx
                        ? 'w-4 bg-blue-600 dark:bg-sky-400'
                        : 'w-1.5 bg-blue-600/20 dark:bg-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>

            {mobileVerseSlide === 0 && (todayPromise?.content || todayPromise?.contentTe) ? (
              <div className="space-y-2">
                {todayPromise.imageUrl && (
                  <div className="w-full h-40 rounded-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-slate-950">
                    <img
                      src={todayPromise.imageUrl}
                      alt={todayPromise.reference || "Today's Promise"}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                {todayPromise.contentTe && (
                  <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed line-clamp-3">
                    {todayPromise.contentTe}
                  </p>
                )}
                {todayPromise.content && (
                  <p className="text-xs font-medium text-slate-700 dark:text-zinc-300 leading-relaxed line-clamp-3">
                    &ldquo;{todayPromise.content}&rdquo;
                  </p>
                )}
                <p className="text-xs font-bold text-blue-600 dark:text-sky-400">
                  {todayPromise.referenceTe ? `${todayPromise.referenceTe} | ` : ''}
                  {todayPromise.reference || 'Daily Promise'}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {currentVerse?.textTe && (
                  <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
                    {currentVerse.textTe}
                  </p>
                )}
                <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed">
                  &ldquo;
                  {currentVerse?.text ||
                    'Whosoever therefore shall humble himself as this little child, the same is greatest in the kingdom of heaven.'}
                  &rdquo;
                </p>
                <p className="text-[11px] font-bold text-blue-600 dark:text-sky-400">
                  {currentVerse?.refTe ? `${currentVerse.refTe} | ` : ''}
                  {currentVerse?.ref || 'Matthew 18:4'}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 mt-3.5">
              <button
                type="button"
                onClick={() => {
                  const txt =
                    mobileVerseSlide === 0 && todayPromise?.content
                      ? todayPromise.content
                      : currentVerse?.text || 'Daily Promise from Rhema Christian Ministry';
                  const ref =
                    mobileVerseSlide === 0 && todayPromise?.content
                      ? todayPromise.reference || 'Daily Promise'
                      : currentVerse?.ref || 'Matthew 18:4';
                  handleMobileShare(txt, ref);
                }}
                className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#EFF6FF] dark:bg-zinc-900 border border-[#BFDBFE] dark:border-zinc-800 text-blue-600 dark:text-sky-400 text-xs font-bold"
              >
                <Share2 size={14} />
                <span>{copiedShare ? t('common.copied') : t('common.share')}</span>
              </button>
              <Link
                href={mobileVerseSlide === 0 && todayPromise?.content ? '/promises' : '/verse'}
                className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#EFF6FF] dark:bg-zinc-900 border border-[#BFDBFE] dark:border-zinc-800 text-blue-600 dark:text-sky-400 text-xs font-bold"
              >
                <BookOpen size={14} />
                <span>{t('common.readMore')}</span>
              </Link>
            </div>
          </div>

          {/* 4. QUICK ACCESS — 4-IN-A-ROW TILE GRID (exact mobile app grid4) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                {t('home.quickAccess')}
              </h3>
              <span className="text-[11px] font-medium text-[#5A708E] dark:text-zinc-400">
                {t('bible.tapToRead')}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {QUICK_ACCESS_ITEMS.map((item) => {
                const Icon = item.Icon;
                const itemLabel = language !== 'en' && item.labelKey ? t(item.labelKey) : item.label;
                return (
                  <Link
                    key={`mob-${item.label}`}
                    href={item.href}
                    className="flex flex-col items-center text-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <div className="w-full aspect-square max-w-[74px] rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-zinc-800 shadow-2xs flex items-center justify-center">
                      <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center ${item.color}`}>
                        <Icon size={20} />
                      </div>
                    </div>
                    <span className="text-[10.5px] font-semibold text-slate-900 dark:text-zinc-100 leading-tight line-clamp-1 w-full">
                      {itemLabel}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* 5. UPCOMING EVENTS MOBILE SECTION */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5">
                <CalendarIcon size={15} className="text-[#C89D35]" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t('home.upcomingEvents')}
                </h3>
              </div>
              <Link href="/events" className="text-xs font-bold text-[#0F766E] dark:text-sky-400">
                {t('home.seeAll')}
              </Link>
            </div>

            <div className="bg-white dark:bg-[#121212] rounded-2xl border border-slate-200 dark:border-zinc-800 p-3.5 shadow-xs space-y-2.5">
              {upcomingEvents.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                  No upcoming events scheduled.
                </div>
              ) : (
                upcomingEvents.slice(0, 3).map((ev) => (
                  <Link
                    key={`mob-ev-${ev.id}`}
                    href={`/events/${ev.id}`}
                    className="flex items-center gap-3 pb-2.5 last:pb-0 border-b last:border-b-0 border-slate-100 dark:border-zinc-800"
                  >
                    <div className="w-11 h-12 rounded-xl bg-[#E7F5EC] dark:bg-emerald-950/60 flex flex-col items-center justify-center shrink-0 leading-none">
                      <span className="text-[9px] font-bold text-[#086B43]">
                        {ev.date ? new Date(ev.date).toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : 'DEC'}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {ev.date ? String(new Date(ev.date).getDate()).padStart(2, '0') : '01'}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                        {ev.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {formatDashboardTime(ev.time)} · {ev.location || 'Main Sanctuary'}
                      </p>
                    </div>
                    <ChevronRight size={15} className="text-slate-400 shrink-0" />
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* 6. LATEST SERMONS HORIZONTAL SCROLL (matches mobile HomeScreen.tsx) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5">
                <Mic size={15} className="text-[#C89D35]" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {language !== 'en' ? t('nav.sermons') : 'Latest Sermons'}
                </h3>
              </div>
              <Link href="/sermons" className="text-xs font-bold text-[#0F766E] dark:text-sky-400">
                {t('home.seeAll')}
              </Link>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-1 snap-x">
              {latestSermons.length === 0 ? (
                <div className="w-full bg-white dark:bg-[#121212] rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                  No sermons published yet.
                </div>
              ) : (
                latestSermons.slice(0, 4).map((sermon) => {
                  const bgImage =
                    sermon.coverUrl ||
                    'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80';
                  return (
                    <Link
                      key={`mob-serm-${sermon.id}`}
                      href="/sermons"
                      className="w-44 shrink-0 snap-start bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden shadow-xs"
                    >
                      <div className="relative w-full aspect-video bg-slate-900">
                        <img
                          src={bgImage}
                          alt={sermon.title}
                          className="w-full h-full object-cover"
                        />
                        {sermon.duration && (
                          <span className="absolute bottom-1.5 right-1.5 bg-black/75 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                            {sermon.duration}
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 space-y-1">
                        <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {sermon.title}
                        </h4>
                        {sermon.speaker && (
                          <p className="text-[10.5px] font-semibold text-blue-600 dark:text-sky-400 truncate">
                            {sermon.speaker}
                          </p>
                        )}
                        <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                          {sermon.date ? formatFriendlyDate(sermon.date) : 'Recent'}
                        </p>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* 7. PRAYER WALL FEATURED MOBILE CARD */}
          {featuredPrayer && (
            <div className="space-y-2 pb-2">
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-center gap-1.5">
                  <HeartHandshake size={15} className="text-[#086B43]" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t('home.quickPrayer')}
                  </h3>
                </div>
                <Link href="/prayer" className="text-xs font-bold text-[#0F766E] dark:text-sky-400">
                  {t('home.seeAll')}
                </Link>
              </div>

              <div className="bg-white dark:bg-[#121212] rounded-2xl border border-slate-200 dark:border-zinc-800 p-3.5 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {featuredPrayer.memberName}
                    </h5>
                    <p className="text-[10px] text-slate-400">{featuredPrayer.timeAgo}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePrayToggle(featuredPrayer)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all shrink-0 ${
                      hasPrayedFeatured
                        ? 'bg-[#086B43] text-white'
                        : 'bg-[#E7F5EC] dark:bg-emerald-950 text-[#086B43] dark:text-emerald-300'
                    }`}
                  >
                    🙏 {hasPrayedFeatured ? 'Prayed' : 'Pray'} ({featuredPrayer.prayCount})
                  </button>
                </div>
                <p className="text-xs text-slate-700 dark:text-zinc-300 line-clamp-2">
                  {featuredPrayer.request}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP / TABLET DASHBOARD VIEW (md+) — 100% preserved                */}
      {/* ===================================================================== */}
      <div className="hidden md:block space-y-4">
        {/* C. WELCOME SECTION */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#071D2E] dark:text-white tracking-tight flex items-center gap-2">
              <span>👋</span>
              <span>
                {greeting}, <span className="text-[#086B43] dark:text-emerald-400">{memberFirstName}</span>
              </span>
            </h1>
            <p className="text-xs text-[#5C665F] dark:text-slate-400">
              Stay connected with your church community.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCelebrationModalOpen(true)}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-[#FEF7E0] hover:bg-[#FDECB8] dark:bg-amber-950/50 text-[#8A5A00] dark:text-amber-200 border border-[#E9AD27]/40 text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <span>✨</span>
            <span>{language !== 'en' ? t('home.liveCelebrations') : 'Spiritual Blessings'}</span>
          </button>
        </div>

        {error && <ErrorBanner message={error} />}

        {/* D. CHRISTIAN HERO BANNER CAROUSEL (Per-slide mobile backgrounds & content) */}
        <div className="relative overflow-hidden rounded-2xl bg-[#053B28] text-white shadow-md border border-[#086B43]/60 min-h-[138px] sm:min-h-[150px]">
          <div
            className="flex transition-transform duration-700 ease-in-out h-full"
            style={{ transform: `translateX(-${heroSlide * 100}%)` }}
          >
            {heroSlides.map((slide, idx) => (
              <div
                key={idx}
                className={`relative w-full shrink-0 min-h-[138px] sm:min-h-[150px] flex items-center ${slide.bgClass}`}
              >
                {slide.bgImage && (
                  <>
                    <img
                      src={slide.bgImage}
                      alt={slide.eyebrow}
                      className="absolute inset-0 w-full h-full object-cover object-[75%_center]"
                    />
                    <div className={`absolute inset-0 z-10 ${slide.overlayClass}`} />
                  </>
                )}

                <div className="relative z-20 w-full px-4 sm:px-8 pt-3.5 pb-7 flex items-center justify-between gap-4">
                  <div className="max-w-2xl">
                    <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#F7D774]/90 mb-0.5">
                      {slide.eyebrow}
                    </div>
                    <h2 className="font-serif text-xl sm:text-2xl lg:text-[26px] font-bold text-white tracking-tight leading-snug line-clamp-1">
                      {slide.title} {slide.highlight && <span className="text-[#F7D774]">{slide.highlight}</span>}
                    </h2>
                    <p className="font-serif italic text-xs sm:text-sm text-[#F7E7B4] mt-1 opacity-95 line-clamp-2">
                      {slide.kind === 'timings' ? (
                        <span className="not-italic font-sans font-semibold text-white/95 flex items-center gap-1.5">
                          <Clock size={14} className="text-[#F7D774] shrink-0" />
                          <span>{slide.verse}</span>
                        </span>
                      ) : (
                        <>
                          &ldquo;{slide.verse}&rdquo;{' '}
                          <span className="not-italic font-sans text-xs opacity-90">— {slide.ref}</span>
                        </>
                      )}
                    </p>
                    {slide.kind === 'promise' && slide.verseSecondary && (
                      <p className="text-[11px] sm:text-xs font-semibold text-white/95 mt-1 line-clamp-1">
                        {slide.verseSecondary}
                      </p>
                    )}
                  </div>

                  {slide.kind === 'timings' && (
                    <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-white/10 border border-white/15 items-center justify-center shrink-0">
                      <CalendarIcon size={26} className="text-[#F7D774]" />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Carousel Dots */}
          <div className="absolute bottom-3 left-4 sm:left-8 z-30 flex items-center gap-1.5">
            {heroSlides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setHeroSlide(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  heroSlide === idx ? 'w-5 bg-[#E9AD27]' : 'w-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </div>

        {/* E. DASHBOARD STATISTICS (4 Cards in 1 Horizontal Row) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <Link
            href="/events"
            className="px-3 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-[#E7F5EC] dark:bg-emerald-950/35 border border-[#CBE8D5] dark:border-emerald-900/60 hover:border-[#086B43] transition-all flex items-center justify-between gap-2 group shadow-2xs min-w-0"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/80 dark:bg-emerald-900/50 text-[#086B43] dark:text-emerald-300 flex items-center justify-center shrink-0 shadow-2xs">
                <CalendarIcon size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#3B5947] dark:text-emerald-200/80 truncate">
                  {t('home.upcomingEvents')}
                </p>
                <span className="text-lg sm:text-xl font-extrabold text-[#071D2E] dark:text-white">
                  {isLoading ? '—' : String(upcomingEvents.length).padStart(2, '0')}
                </span>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#086B43]/60 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            href="/sermons"
            className="px-3 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-[#FEF7E0] dark:bg-amber-950/35 border border-[#F5E3A8] dark:border-amber-900/60 hover:border-[#E9AD27] transition-all flex items-center justify-between gap-2 group shadow-2xs min-w-0"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/80 dark:bg-amber-900/50 text-[#B77900] dark:text-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
                <PlayCircle size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#7A5915] dark:text-amber-200/80 truncate">
                  {language !== 'en' ? t('nav.sermons') : 'New Sermons'}
                </p>
                <span className="text-lg sm:text-xl font-extrabold text-[#071D2E] dark:text-white">
                  {isLoading ? '—' : String(latestSermons.length).padStart(2, '0')}
                </span>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#B77900]/60 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            href="/prayer"
            className="px-3 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-[#F3EEFE] dark:bg-purple-950/35 border border-[#DFD2FC] dark:border-purple-900/60 hover:border-purple-500 transition-all flex items-center justify-between gap-2 group shadow-2xs min-w-0"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/80 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0 shadow-2xs">
                <HeartHandshake size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-purple-900/75 dark:text-purple-200/80 truncate">
                  {language !== 'en' ? t('home.quickPrayer') : 'Prayer Requests'}
                </p>
                <span className="text-lg sm:text-xl font-extrabold text-[#071D2E] dark:text-white">
                  {String(prayerRequests.length).padStart(2, '0')}
                </span>
              </div>
            </div>
            <ChevronRight size={16} className="text-purple-700/60 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>

          <Link
            href="/attendance"
            className="px-3 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-[#EBF4FE] dark:bg-sky-950/35 border border-[#CDE2FA] dark:border-sky-900/60 hover:border-sky-500 transition-all flex items-center justify-between gap-2 group shadow-2xs min-w-0"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/80 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 shadow-2xs">
                <Users size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-sky-900/75 dark:text-sky-200/80 truncate">
                  {t('nav.attendance')}
                </p>
                <span className="text-lg sm:text-xl font-extrabold text-[#071D2E] dark:text-white">
                  {attendancePct === null ? '—' : `${attendancePct}%`}
                </span>
              </div>
            </div>
            <ChevronRight size={16} className="text-sky-700/60 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>
        </div>

        {/* F. QUICK ACCESS SECTION (Single-Row Horizontal Slider) */}
        <div className="bg-white dark:bg-[#131C27] rounded-2xl px-4 py-3.5 border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-xs uppercase tracking-wider text-[#071D2E] dark:text-white">
              {t('home.quickAccess')}
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400">
                {t('bible.tapToRead')}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => slideQuickAccess('left')}
                  aria-label="Scroll quick access left"
                  className="w-6 h-6 rounded-full bg-[#F7F5EE] dark:bg-[#1B2533] border border-[#EBE6DC] dark:border-[#2D3B4E] flex items-center justify-center text-[#071D2E] dark:text-slate-200 hover:bg-[#EBE6DC]/60 dark:hover:bg-[#243244] transition-colors cursor-pointer"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => slideQuickAccess('right')}
                  aria-label="Scroll quick access right"
                  className="w-6 h-6 rounded-full bg-[#F7F5EE] dark:bg-[#1B2533] border border-[#EBE6DC] dark:border-[#2D3B4E] flex items-center justify-center text-[#071D2E] dark:text-slate-200 hover:bg-[#EBE6DC]/60 dark:hover:bg-[#243244] transition-colors cursor-pointer"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={quickAccessRef}
            onScroll={triggerQuickScrollIndicator}
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && quickAccessRef.current) {
                quickAccessRef.current.scrollLeft += e.deltaY;
                triggerQuickScrollIndicator();
              }
            }}
            className={`quick-scroll-track ${quickScrolling ? 'is-scrolling' : ''} flex flex-nowrap items-start gap-3 overflow-x-auto pb-1.5 scroll-smooth`}
          >
            {QUICK_ACCESS_ITEMS.map((item) => {
              const Icon = item.Icon;
              const itemLabel = language !== 'en' && item.labelKey ? t(item.labelKey) : item.label;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="group flex flex-col items-center text-center gap-1.5 w-[68px] shrink-0"
                >
                  <div
                    className={`w-10 h-10 rounded-xl ${item.bg} border border-[#EBE6DC]/70 dark:border-[#222F3E] flex items-center justify-center ${item.color} group-hover:scale-105 group-hover:border-[#086B43]/50 transition-all shadow-2xs`}
                  >
                    <Icon size={17} />
                  </div>
                  <span className="text-[10px] font-bold text-[#18221B] dark:text-slate-200 leading-tight line-clamp-1 w-full group-hover:text-[#086B43] dark:group-hover:text-emerald-400">
                    {itemLabel}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* G. MAIN DASHBOARD CONTENT – 4-COLUMN HORIZONTAL LAYOUT */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-stretch">
          {/* COL 1: UPCOMING EVENTS */}
          <div className="bg-white dark:bg-[#131C27] rounded-2xl p-4 border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <CalendarIcon size={16} className="text-[#086B43]" />
                <h3 className="font-bold text-sm text-[#071D2E] dark:text-white">{t('home.upcomingEvents')}</h3>
              </div>
              <Link href="/events" className="text-[11px] font-bold text-[#086B43] dark:text-emerald-400 hover:underline">
                {t('home.seeAll')}
              </Link>
            </div>

            <div className="space-y-2 flex-1">
              {isLoading ? (
                <div className="space-y-2 animate-pulse">
                  <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
                  <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
                </div>
              ) : upcomingEvents.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#F7F8F4] dark:bg-[#0E1520] text-center text-xs text-[#5C665F] dark:text-slate-400">
                  No upcoming events scheduled.
                </div>
              ) : (
                upcomingEvents.slice(0, 2).map((ev) => {
                  const evDate = ev.date ? new Date(ev.date) : new Date();
                  const dayName = isNaN(evDate.getTime()) ? 'SUN' : evDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
                  const dayNum = isNaN(evDate.getTime()) ? '01' : String(evDate.getDate()).padStart(2, '0');
                  const monthName = isNaN(evDate.getTime()) ? 'Dec' : evDate.toLocaleDateString('en-US', { month: 'short' });

                  return (
                    <div
                      key={ev.id}
                      className="p-2.5 rounded-xl bg-[#F7F8F4] dark:bg-[#0E1520] border border-[#EFECE6] dark:border-[#1E2B3A] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-12 rounded-xl bg-[#E7F5EC] dark:bg-[#142B1E] border border-emerald-200 dark:border-emerald-800 flex flex-col items-center justify-center shrink-0 leading-none">
                          <span className="text-[9px] font-extrabold text-[#086B43]">{dayName}</span>
                          <span className="text-sm font-black text-[#071D2E] dark:text-white my-0.5">{dayNum}</span>
                          <span className="text-[9px] font-bold text-[#5C665F] dark:text-slate-400">{monthName}</span>
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-xs text-[#071D2E] dark:text-white truncate">
                            {ev.title}
                          </h4>
                          <div className="text-[10px] text-[#5C665F] dark:text-slate-400 flex items-center gap-1 mt-0.5">
                            <Clock size={10} /> {formatDashboardTime(ev.time)}
                          </div>
                          <div className="text-[10px] text-[#5C665F] dark:text-slate-400 flex items-center gap-1 truncate">
                            <MapPin size={10} className="shrink-0" />
                            <span className="truncate">{ev.location || 'Main Sanctuary'}</span>
                          </div>
                        </div>
                      </div>
                      <Link
                        href={`/events/${ev.id}`}
                        className="px-2.5 py-1 rounded-lg bg-[#E7F5EC] dark:bg-[#142B1E] text-[#086B43] dark:text-emerald-300 hover:bg-[#086B43] hover:text-white text-[10px] font-bold transition-colors shrink-0"
                      >
                        View Details
                      </Link>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* COL 2: LATEST SERMONS */}
          <div className="bg-white dark:bg-[#131C27] rounded-2xl p-4 border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <PlayCircle size={16} className="text-[#086B43]" />
                <h3 className="font-bold text-sm text-[#071D2E] dark:text-white">{language !== 'en' ? t('nav.sermons') : 'Latest Sermons'}</h3>
              </div>
              <Link href="/sermons" className="text-[11px] font-bold text-[#086B43] dark:text-emerald-400 hover:underline">
                {t('home.seeAll')}
              </Link>
            </div>

            <div className="space-y-2 flex-1">
              {isLoading ? (
                <div className="space-y-2 animate-pulse">
                  <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
                  <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
                </div>
              ) : latestSermons.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#F7F8F4] dark:bg-[#0E1520] text-center text-xs text-[#5C665F] dark:text-slate-400">
                  No sermons published yet.
                </div>
              ) : (
                latestSermons.slice(0, 2).map((sermon) => {
                  const bgImage =
                    sermon.coverUrl ||
                    'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80';
                  return (
                    <Link
                      key={sermon.id}
                      href="/sermons"
                      className="group p-2 rounded-xl bg-[#F7F8F4] dark:bg-[#0E1520] border border-[#EFECE6] dark:border-[#1E2B3A] hover:border-[#086B43]/40 flex items-center gap-2.5 transition-all"
                    >
                      <div className="relative w-24 h-14 rounded-lg overflow-hidden bg-slate-900 shrink-0 flex items-center justify-center">
                        <img
                          src={bgImage}
                          alt={sermon.title}
                          className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-105 transition-transform"
                        />
                        <PlayCircle size={20} className="relative z-10 text-white drop-shadow" />
                        {sermon.duration && (
                          <span className="absolute bottom-1 right-1 z-10 bg-black/75 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                            {sermon.duration}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-xs text-[#071D2E] dark:text-white group-hover:text-[#086B43] truncate">
                          {sermon.title}
                        </h4>
                        <p className="text-[10px] text-[#5C665F] dark:text-slate-400 mt-0.5 truncate">
                          {sermon.date ? formatFriendlyDate(sermon.date) : 'Recent'}
                        </p>
                        {sermon.speaker && (
                          <p className="text-[10px] font-semibold text-[#086B43] dark:text-emerald-400 truncate">
                            {sermon.speaker}
                          </p>
                        )}
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* COL 3: PRAYER WALL (LIVE FIRESTORE) */}
          <div className="bg-white dark:bg-[#131C27] rounded-2xl p-4 border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <HeartHandshake size={16} className="text-[#086B43]" />
                <h3 className="font-bold text-sm text-[#071D2E] dark:text-white">{t('home.quickPrayer')}</h3>
              </div>
              <Link href="/prayer" className="text-[11px] font-bold text-[#086B43] dark:text-emerald-400 hover:underline">
                {t('home.seeAll')}
              </Link>
            </div>

            {!featuredPrayer ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 rounded-xl bg-[#F7F8F4] dark:bg-[#0E1520] text-center text-xs text-[#5C665F] dark:text-slate-400">
                No active prayer requests right now.
              </div>
            ) : (
              <div className="flex-1 p-3 rounded-xl bg-[#F7F8F4] dark:bg-[#0E1520] border border-[#EFECE6] dark:border-[#1E2B3A] flex flex-col justify-between space-y-2.5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    {featuredPrayer.memberPhoto ? (
                      <img
                        src={featuredPrayer.memberPhoto}
                        alt={featuredPrayer.memberName}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#E7F5EC] dark:bg-emerald-950 text-[#086B43] dark:text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {featuredPrayer.memberName
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase())
                          .join('') || 'M'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h5 className="font-bold text-xs text-[#071D2E] dark:text-white truncate">
                        {featuredPrayer.memberName}
                      </h5>
                      <p className="text-[10px] text-slate-400">{featuredPrayer.timeAgo}</p>
                    </div>
                  </div>

                  <p className="text-xs text-[#18221B] dark:text-slate-200 leading-relaxed line-clamp-3">
                    {featuredPrayer.request}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <span className="text-[#5C665F] dark:text-slate-400 font-semibold flex items-center gap-1">
                    <span>❤️</span>
                    <span>{featuredPrayer.prayCount} Prayers</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => handlePrayToggle(featuredPrayer)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      hasPrayedFeatured
                        ? 'bg-[#086B43] text-white shadow-xs'
                        : 'bg-[#E7F5EC] dark:bg-[#142B1E] text-[#086B43] dark:text-emerald-300 hover:bg-[#086B43] hover:text-white'
                    }`}
                  >
                    <span>🙏</span>
                    <span>{hasPrayedFeatured ? 'Prayed' : 'Pray for this'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* COL 4: DAILY SCRIPTURE */}
          <div className="rounded-2xl p-4 bg-[#06452F] text-white shadow-sm flex flex-col justify-between relative overflow-hidden">
            <img
              src="/images/daily-scripture.jpg"
              alt="Daily Scripture"
              className="absolute inset-0 w-full h-full object-cover object-bottom"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#06452F]/85 via-[#06452F]/60 to-[#06452F]/75" />

            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <BookOpen size={16} className="text-[#F7D774]" />
                  <h3 className="font-bold text-sm text-white">
                    {verseSlide === 1 && (todayPromise?.content || todayPromise?.contentTe)
                      ? t('home.todaysPromise')
                      : t('nav.dailyVerse')}
                  </h3>
                </div>
                {(todayPromise?.content || todayPromise?.contentTe) && (
                  <div className="flex items-center gap-1">
                    {[0, 1].map((i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`Verse slide ${i + 1}`}
                        onClick={() => setVerseSlide(i)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          verseSlide === i ? 'w-4 bg-[#E9AD27]' : 'w-1.5 bg-white/40'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {verseSlide === 1 && (todayPromise?.content || todayPromise?.contentTe) ? (
                <>
                  {todayPromise.imageUrl && (
                    <Link
                      href="/promises"
                      className="block rounded-xl overflow-hidden border border-white/20 bg-slate-950/90 shadow-xs"
                    >
                      <img
                        src={todayPromise.imageUrl}
                        alt={todayPromise.reference || "Today's Promise"}
                        className="w-full h-24 object-contain"
                      />
                    </Link>
                  )}
                  {todayPromise.contentTe && (
                    <p className="text-[11px] font-semibold text-white/95 leading-snug line-clamp-2 pt-0.5 drop-shadow-xs">
                      {todayPromise.contentTe}
                    </p>
                  )}
                  {todayPromise.content && (
                    <p className="font-serif italic text-xs sm:text-[13px] text-white leading-relaxed line-clamp-2 drop-shadow-xs">
                      &ldquo;{todayPromise.content}&rdquo;
                    </p>
                  )}
                  <p className="font-sans font-bold text-xs text-[#F7D774] flex items-center gap-1.5 drop-shadow-xs">
                    <span className="w-4 h-[1.5px] bg-[#E9AD27]" />
                    <span>
                      {todayPromise.referenceTe ? `${todayPromise.referenceTe} | ` : ''}
                      {todayPromise.reference || 'Daily Promise'}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  {currentVerse?.textTe && (
                    <p className="text-[11px] text-white/95 leading-snug line-clamp-2 pt-0.5 drop-shadow-xs">
                      {currentVerse.textTe}
                    </p>
                  )}
                  <p className="font-serif italic text-xs text-white/95 leading-relaxed line-clamp-3 drop-shadow-xs">
                    &ldquo;
                    {currentVerse?.text ||
                      'Whosoever therefore shall humble himself as this little child, the same is greatest in the kingdom of heaven.'}
                    &rdquo;
                  </p>
                  <p className="font-sans font-bold text-[11px] text-[#F7D774] flex items-center gap-1.5 drop-shadow-xs">
                    <span className="w-4 h-[1.5px] bg-[#E9AD27]" />
                    <span>
                      {currentVerse?.refTe ? `${currentVerse.refTe} | ` : ''}
                      {currentVerse?.ref || 'Matthew 18:4'}
                    </span>
                  </p>
                </>
              )}
            </div>

            <div className="pt-3 relative z-10">
              <Link
                href={verseSlide === 1 && (todayPromise?.content || todayPromise?.contentTe) ? '/promises' : '/verse'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E9AD27] hover:bg-[#F5C542] text-[#071D2E] text-xs font-extrabold transition-colors shadow-xs"
              >
                <span>{t('home.readFullVerse')} →</span>
              </Link>
            </div>
          </div>
        </div>

        {/* CELEBRATION / SPIRITUAL BLESSINGS MODAL */}
        {celebrationModalOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#131C27] rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl text-center space-y-4 border border-[#EBE6DC] dark:border-[#222F3E]">
              <div className="w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center text-2xl mx-auto">
                ✨
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 rounded-full">
                  Spiritual Blessings
                </span>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white pt-1">
                  Grace &amp; Peace Upon Your Household
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                  &ldquo;The LORD bless you and keep you; The LORD make His face shine upon you, And be gracious to you.&rdquo;
                  <span className="block font-semibold text-gray-800 dark:text-gray-100 mt-1">— Numbers 6:24-25</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCelebrationModalOpen(false)}
                className="w-full py-2.5 px-4 rounded-full bg-[#086B43] hover:bg-[#06452F] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Amen &bull; Close
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
