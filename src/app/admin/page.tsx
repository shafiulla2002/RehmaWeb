'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AdminNavigationShell } from '@/components/layout/AdminNavigationShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getAdminDict } from '@/locales/admin';
import { subscribeChurchData } from '@/lib/churchDataService';
import { webMatrimonyApi } from '@/lib/matrimonyApi';
import type { AdminMatrimonyCounts } from '@/types/matrimony';
import { db } from '@/lib/firebase';
import { collection, doc, getDoc, getCountFromServer } from 'firebase/firestore';
import {
  Users,
  UserCheck,
  UserPlus,
  CalendarCheck,
  CalendarDays,
  Sparkles,
  BookOpen,
  Video,
  Music,
  HelpCircle,
  TrendingUp,
  ChevronRight,
  ShieldCheck,
  Activity,
  BarChart3,
  DollarSign,
  Heart,
  CheckCircle2,
  RefreshCw,
  Clock,
  MapPin,
  Layers,
  HeartHandshake,
  MessageSquareQuote,
  Briefcase,
  Megaphone,
  Settings,
  ClipboardList,
  Navigation,
  Droplets,
  Zap,
  ArrowLeft,
  Baby,
  Smartphone,
  LogOut,
  Flame,
  Coins,
  Award,
} from 'lucide-react';

interface ActivityItem {
  id: string;
  category: 'Members' | 'Sermons' | 'Attendance' | 'Verses' | 'Prayers' | 'Donations' | 'Events';
  title: string;
  subtitle?: string;
  timeAgo: string;
  timestampMs: number;
  moduleHref: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
}

interface UpcomingEventItem {
  id: string;
  month: string;
  day: string;
  title: string;
  time: string;
  location: string;
  dateMs: number;
  isAutoRelease?: boolean;
  href: string;
  badgeBg: string;
  badgeColor: string;
}

function parseTimestampMs(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val?.toDate === 'function') {
    const d = val.toDate();
    return isNaN(d.getTime()) ? 0 : d.getTime();
  }
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const d = new Date(val);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function formatTimeAgo(tsMs: number): string {
  if (!tsMs) return 'Recently';
  const diffMins = Math.max(0, Math.floor((Date.now() - tsMs) / 60000));
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(new Date(tsMs));
}

export default function AdminDashboardPage() {
  const { role, profile, signOut } = useAuth();
  const { language, setLanguage, availableLanguages } = useLanguage();
  const ad = useMemo(() => getAdminDict(language), [language]);

  // Refresh & Sync State
  const [lastSyncTime, setLastSyncTime] = useState<string>('26 Nov 2026, 04:06 PM');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [chartRange, setChartRange] = useState<'6m' | '1y'>('6m');
  const [upcomingRange, setUpcomingRange] = useState<'7d' | '30d'>('7d');
  const [showAllModules, setShowAllModules] = useState<boolean>(false);

  // Featured Rhema Matrimony Card State
  const [matrimonyCounts, setMatrimonyCounts] = useState<AdminMatrimonyCounts | null>(null);
  const [seedingTestUsers, setSeedingTestUsers] = useState(false);
  const [deletingTestUsers, setDeletingTestUsers] = useState(false);

  // Real-time Firestore Counts
  const [memberCount, setMemberCount] = useState<number>(0);
  const [activeMembers, setActiveMembers] = useState<number>(0);
  const [inactiveMembers, setInactiveMembers] = useState<number>(0);
  const [newMembersThisMonth, setNewMembersThisMonth] = useState<number>(0);
  const [rawMembers, setRawMembers] = useState<any[]>([]);
  const [attendanceCount, setAttendanceCount] = useState<number>(0);
  const [checkedInCount, setCheckedInCount] = useState<number>(0);
  const [sermonCount, setSermonCount] = useState<number>(0);
  const [publishedSermons, setPublishedSermons] = useState<number>(0);
  const [draftSermons, setDraftSermons] = useState<number>(0);
  const [songCount, setSongCount] = useState<number>(0);
  const [dailyVersesCount, setDailyVersesCount] = useState<number>(0);
  const [totalGiving, setTotalGiving] = useState<number>(0);
  const [careCellCount, setCareCellCount] = useState<number>(0);
  const [prayerCount, setPrayerCount] = useState<number>(0);
  const [pendingPrayers, setPendingPrayers] = useState<number>(0);
  const [pendingBaptismCount, setPendingBaptismCount] = useState<number>(0);
  const [volunteerAppsCount, setVolunteerAppsCount] = useState<number>(0);
  const [pendingRegistrations, setPendingRegistrations] = useState<number>(0);

  // Per-collection activity buckets merged into liveActivities
  const [activityBuckets, setActivityBuckets] = useState<Record<string, ActivityItem[]>>({});
  const [rawEvents, setRawEvents] = useState<any[]>([]);
  const [rawPastorEvents, setRawPastorEvents] = useState<any[]>([]);

  // Client time on mount
  useEffect(() => {
    try {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(now);
      setLastSyncTime(formatted);
    } catch {
      // ignore
    }
  }, []);

  // Fetch Rhema Matrimony Dashboard Counts
  const loadMatrimonyCounts = async () => {
    try {
      const res = await webMatrimonyApi.adminGetDashboard();
      if (res?.counts) setMatrimonyCounts(res.counts);
    } catch {
      // ignore if user isn't admin or network offline
    }
  };

  useEffect(() => {
    loadMatrimonyCounts();
  }, []);

  const handleSeed30TestUsers = async () => {
    if (seedingTestUsers || deletingTestUsers) return;
    if (
      !window.confirm(
        'Create 30 synthetic test accounts (15 Men and 15 Women) with complete Rhema Member and Rhema Matrimony profiles?'
      )
    )
      return;
    setSeedingTestUsers(true);
    try {
      const res = await webMatrimonyApi.seedTestUsers();
      await loadMatrimonyCounts();
      window.alert(
        `Added ${res.createdCount} test users (${res.maleCount} Men, ${res.femaleCount} Women) to Rhema & Rhema Matrimony.`
      );
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Unable to create test users.');
    } finally {
      setSeedingTestUsers(false);
    }
  };

  const handleDeleteAllTestUsers = async () => {
    if (seedingTestUsers || deletingTestUsers) return;
    if (
      !window.confirm(
        'Remove all synthetic test users from Rhema & Rhema Matrimony? Real user accounts will NOT be affected.'
      )
    )
      return;
    setDeletingTestUsers(true);
    try {
      const res = await webMatrimonyApi.deleteTestUsers();
      await loadMatrimonyCounts();
      window.alert(
        res.deletedCount > 0
          ? `Removed ${res.deletedCount} synthetic test user accounts.`
          : 'No synthetic test users were found.'
      );
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Unable to delete test users.');
    } finally {
      setDeletingTestUsers(false);
    }
  };

  // Fetch Daily Verses canonical total count from daily_verses_meta/metadata (with collection fallback)
  useEffect(() => {
    getDoc(doc(db, 'daily_verses_meta', 'metadata'))
      .then((metaSnap) => {
        if (metaSnap.exists() && typeof metaSnap.data()?.totalVerses === 'number') {
          setDailyVersesCount(metaSnap.data().totalVerses);
        } else {
          return getCountFromServer(collection(db, 'daily_verses')).then((snap) => {
            setDailyVersesCount(snap.data().count || 0);
          });
        }
      })
      .catch(() => {
        setDailyVersesCount(0);
      });
  }, []);

  // Subscribe to live collections
  useEffect(() => {
    // 1. Members (deduplicated matching canonical Members CRM congregation count)
    const unsubMembers = subscribeChurchData<any>('members', (items) => {
      const rawMap = new Map<string, any>();
      (items || []).forEach((m: any) => {
        if (m.status === 'Left') return;
        const rawName = (
          m.fullName ||
          m.name ||
          m.displayName ||
          `${m.firstName || ''} ${m.lastName || ''}`.trim() ||
          (m.phone ? `Member (${m.phone})` : 'Unknown')
        ).trim();
        const key = rawName.toLowerCase() || m.id;
        if (!rawMap.has(key)) {
          rawMap.set(key, { ...m, _resolvedName: rawName });
        } else {
          const existing = rawMap.get(key)!;
          const tsExisting = parseTimestampMs(existing.createdAt || existing.joinedAt || existing.updatedAt);
          const tsNew = parseTimestampMs(m.createdAt || m.joinedAt || m.updatedAt);
          if (tsNew > tsExisting) {
            rawMap.set(key, { ...existing, ...m, _resolvedName: rawName });
          }
        }
      });

      const list = Array.from(rawMap.values());
      setRawMembers(list);
      setMemberCount(list.length);

      const active = list.filter((m: any) => {
        const s = String(m.accountStatus || m.status || 'Active').toLowerCase();
        return s === 'active' || s === '';
      });
      const inactive = list.filter((m: any) => {
        const s = String(m.accountStatus || m.status || '').toLowerCase();
        return s === 'inactive';
      });
      setActiveMembers(active.length);
      setInactiveMembers(inactive.length);

      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const thisMonth = list.filter((m: any) => {
        const ts = parseTimestampMs(m.createdAt || m.joinedAt || m.registrationDate);
        return ts >= monthStart;
      });
      setNewMembersThisMonth(thisMonth.length);

      const memberActs: ActivityItem[] = list
        .map((m: any) => {
          const ts = parseTimestampMs(m.createdAt || m.updatedAt || m.joinedAt);
          return {
            id: `mem-${m.id}`,
            category: 'Members' as const,
            title: 'Member registered',
            subtitle: m._resolvedName || 'Member',
            timeAgo: formatTimeAgo(ts),
            timestampMs: ts,
            moduleHref: '/admin/members',
            icon: Users,
            iconColor: 'text-[#1E6F43]',
            iconBg: 'bg-[#EAF7EE]',
          };
        })
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .slice(0, 5);
      setActivityBuckets((prev) => ({ ...prev, members: memberActs }));
    });

    // 2. Attendance Records & Sessions
    const unsubAttendanceRecords = subscribeChurchData<any>('attendanceRecords', (items) => {
      const list = items || [];
      setCheckedInCount(list.length);
      const uniqueEvents = new Set(
        list.map((r: any) => r.eventId || (r.id?.includes('_') ? r.id.split('_')[0] : r.id)).filter(Boolean)
      );
      setAttendanceCount(uniqueEvents.size);

      const attActs: ActivityItem[] = list
        .map((r: any) => {
          const ts = parseTimestampMs(r.checkedInAt || r.createdAt || r.updatedAt || r.timestamp || r.date);
          return {
            id: `attrec-${r.id}`,
            category: 'Attendance' as const,
            title: 'Member checked in',
            subtitle: r.memberName || r.eventTitle || 'Service Attendance',
            timeAgo: formatTimeAgo(ts),
            timestampMs: ts,
            moduleHref: '/admin/attendance',
            icon: UserCheck,
            iconColor: 'text-blue-600',
            iconBg: 'bg-[#EBF3FF]',
          };
        })
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .slice(0, 5);
      setActivityBuckets((prev) => ({ ...prev, attendance: attActs }));
    });

    const unsubAttendanceReqs = subscribeChurchData<any>('attendanceRequests', (items) => {
      const list = items || [];
      if (list.length > 0) {
        const active = list.filter((s: any) => String(s.status || '').toLowerCase() === 'active');
        setAttendanceCount(active.length > 0 ? active.length : list.length);
      }
    });

    // 3. Sermons
    const unsubSermons = subscribeChurchData<any>('sermons', (items) => {
      const list = items || [];
      setSermonCount(list.length);
      const published = list.filter((s: any) => s.status === 'published' || s.status === 'Published' || !s.status);
      setPublishedSermons(published.length);
      setDraftSermons(Math.max(0, list.length - published.length));

      const sermonActs: ActivityItem[] = list
        .map((s: any) => {
          const ts = parseTimestampMs(s.createdAt || s.updatedAt || s.publishedAt || s.date);
          return {
            id: `ser-${s.id}`,
            category: 'Sermons' as const,
            title: s.status === 'draft' ? 'Sermon draft saved' : 'Sermon published',
            subtitle: s.title || s.series || 'Message',
            timeAgo: formatTimeAgo(ts),
            timestampMs: ts,
            moduleHref: '/admin/sermons',
            icon: Video,
            iconColor: 'text-rose-600',
            iconBg: 'bg-[#FFF1F2]',
          };
        })
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .slice(0, 5);
      setActivityBuckets((prev) => ({ ...prev, sermons: sermonActs }));
    });

    // 4. Worship Songs
    const unsubSongs = subscribeChurchData<any>('worshipSongs', (items) => {
      setSongCount((items || []).length);
    });

    // 5. Donations
    const unsubDonations = subscribeChurchData<any>('donations', (items) => {
      const list = items || [];
      const sum = list.reduce(
        (acc: number, d: any) => acc + Number(d.amountInr ?? d.amount ?? 0),
        0
      );
      setTotalGiving(sum);

      const donActs: ActivityItem[] = list
        .map((d: any) => {
          const ts = parseTimestampMs(d.createdAt || d.date || d.timestamp);
          const amt = Number(d.amountInr ?? d.amount ?? 0);
          return {
            id: `don-${d.id}`,
            category: 'Donations' as const,
            title: `Giving received (₹${amt.toLocaleString('en-IN')})`,
            subtitle: d.category || d.fund || d.donorName || 'Tithes & Offerings',
            timeAgo: formatTimeAgo(ts),
            timestampMs: ts,
            moduleHref: '/admin/finance',
            icon: DollarSign,
            iconColor: 'text-amber-600',
            iconBg: 'bg-[#FFFBEB]',
          };
        })
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .slice(0, 5);
      setActivityBuckets((prev) => ({ ...prev, donations: donActs }));
    });

    // 6. Care Cells
    const unsubCareCells = subscribeChurchData<any>('careCells', (items) => {
      setCareCellCount((items || []).length);
    });

    // 7. Prayer Requests
    const unsubPrayers = subscribeChurchData<any>('prayerRequests', (items) => {
      const list = items || [];
      setPrayerCount(list.length);
      const pending = list.filter((p: any) => p.status === 'Pending' || p.status === 'pending');
      setPendingPrayers(pending.length);

      const prayerActs: ActivityItem[] = list
        .map((p: any) => {
          const ts = parseTimestampMs(p.createdAt || p.submittedAt || p.timestamp);
          return {
            id: `pry-${p.id}`,
            category: 'Prayers' as const,
            title: 'Prayer request submitted',
            subtitle: p.category || p.title || p.memberName || 'Congregation Prayer',
            timeAgo: formatTimeAgo(ts),
            timestampMs: ts,
            moduleHref: '/admin/prayer',
            icon: Heart,
            iconColor: 'text-rose-500',
            iconBg: 'bg-[#FFF1F2]',
          };
        })
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .slice(0, 5);
      setActivityBuckets((prev) => ({ ...prev, prayers: prayerActs }));
    });

    // 8. Baptism Requests
    const unsubBaptisms = subscribeChurchData<any>('baptism_requests', (items) => {
      const list = items || [];
      const pending = list.filter((b: any) => !b.status || String(b.status).toLowerCase().includes('pending'));
      setPendingBaptismCount(pending.length);
    });

    // 9. Volunteer Applications
    const unsubVolunteers = subscribeChurchData<any>('volunteer_applications', (items) => {
      const list = items || [];
      const active = list.filter((v: any) => String(v.status || '').toLowerCase() !== 'rejected');
      setVolunteerAppsCount(active.length);
    });

    // 10. Registration Requests
    const unsubRegistrations = subscribeChurchData<any>('registration_requests', (items) => {
      const list = items || [];
      const pending = list.filter((r: any) => !r.status || String(r.status).toLowerCase().includes('pending'));
      setPendingRegistrations(pending.length);
    });

    // 11. Events (for Upcoming & Important + Recent Activity)
    const unsubEvents = subscribeChurchData<any>('events', (items) => {
      const list = items || [];
      setRawEvents(list);
      const eventActs: ActivityItem[] = list
        .map((e: any) => {
          const ts = parseTimestampMs(e.createdAt || e.updatedAt);
          return {
            id: `evt-${e.id}`,
            category: 'Events' as const,
            title: 'Event scheduled',
            subtitle: e.title || 'Church Event',
            timeAgo: formatTimeAgo(ts),
            timestampMs: ts,
            moduleHref: '/admin/events',
            icon: CalendarDays,
            iconColor: 'text-indigo-600',
            iconBg: 'bg-[#EEF2FF]',
          };
        })
        .filter((a) => a.timestampMs > 0)
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .slice(0, 5);
      setActivityBuckets((prev) => ({ ...prev, events: eventActs }));
    });

    // 12. Pastor Events
    const unsubPastorEvents = subscribeChurchData<any>('pastorEvents', (items) => {
      setRawPastorEvents(items || []);
    });

    return () => {
      unsubMembers();
      unsubAttendanceRecords();
      unsubAttendanceReqs();
      unsubSermons();
      unsubSongs();
      unsubDonations();
      unsubCareCells();
      unsubPrayers();
      unsubBaptisms();
      unsubVolunteers();
      unsubRegistrations();
      unsubEvents();
      unsubPastorEvents();
    };
  }, []);

  // Merge all live activity buckets sorted by newest first
  const liveActivities = useMemo(() => {
    const all = Object.values(activityBuckets).flat();
    return all.sort((a, b) => b.timestampMs - a.timestampMs).slice(0, 20);
  }, [activityBuckets]);

  // Filter upcoming events from Firestore based on upcomingRange (7d or 30d),
  // falling back to most recent scheduled events if none fall in the future window
  const { upcomingEvents, isShowingRecentFallback } = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const daysAhead = upcomingRange === '7d' ? 7 : 30;
    const windowEnd = todayStart + daysAhead * 24 * 60 * 60 * 1000;

    const badgePalette = [
      { bg: 'bg-[#FFF7ED] dark:bg-amber-950/50', color: 'text-[#EA580C]' },
      { bg: 'bg-[#F0FDF4] dark:bg-emerald-950/50', color: 'text-[#16A34A]' },
      { bg: 'bg-[#FFFBEB] dark:bg-amber-950/50', color: 'text-[#D97706]' },
      { bg: 'bg-[#EFF6FF] dark:bg-blue-950/50', color: 'text-[#2563EB]' },
    ];

    const formatEventTime = (rawTime: any): string => {
      if (!rawTime) return 'TBA';
      const s = String(rawTime).trim();
      const isoMatch = s.match(/^(\d{2}):(\d{2})/);
      if (isoMatch && (s.includes('.000Z') || s.length === 5 || s.length === 8)) {
        let h = parseInt(isoMatch[1], 10);
        const m = isoMatch[2];
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
      }
      return s;
    };

    const combined = [
      ...rawEvents.map((e: any) => ({ ...e, _href: '/admin/events' })),
      ...rawPastorEvents.map((e: any) => ({ ...e, _href: '/admin/pastor-events' })),
    ];

    const parsedAll = combined
      .map((e: any) => {
        const rawDate = e.startDate || e.date;
        const ms = parseTimestampMs(rawDate);
        if (!ms) return null;
        const d = new Date(ms);
        const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d).toUpperCase();
        const day = String(d.getDate()).padStart(2, '0');
        return {
          id: e.id,
          month,
          day,
          title: (e.title || 'Church Gathering').trim(),
          time: formatEventTime(e.startTime || e.time),
          location: (e.location || e.venue || e.city || 'Main Sanctuary').trim() || 'Main Sanctuary',
          dateMs: ms,
          href: e._href,
        };
      })
      .filter((x): x is Omit<UpcomingEventItem, 'badgeBg' | 'badgeColor'> => x !== null);

    const upcoming = parsedAll
      .filter((e) => e.dateMs >= todayStart && e.dateMs <= windowEnd)
      .sort((a, b) => a.dateMs - b.dateMs);

    const useFallback = upcoming.length === 0 && parsedAll.length > 0;
    const selected = (useFallback
      ? [...parsedAll].sort((a, b) => b.dateMs - a.dateMs)
      : upcoming
    ).slice(0, 15);

    return {
      upcomingEvents: selected.map((item, idx) => ({
        ...item,
        badgeBg: badgePalette[idx % badgePalette.length].bg,
        badgeColor: badgePalette[idx % badgePalette.length].color,
      })),
      isShowingRecentFallback: useFallback,
    };
  }, [rawEvents, rawPastorEvents, upcomingRange]);

  // Dynamic Ministry Overview Monthly Growth Chart from Firestore members
  const overviewChart = useMemo(() => {
    const monthsCount = chartRange === '6m' ? 6 : 12;
    const now = new Date();
    const buckets: { label: string; endMs: number; count: number }[] = [];

    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
      const label = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d);
      buckets.push({ label, endMs: endOfMonth, count: 0 });
    }

    const withDates = rawMembers.map((m) => parseTimestampMs(m.createdAt || m.joinedAt || m.registrationDate));
    const undatedCount = withDates.filter((ts) => ts === 0).length;

    buckets.forEach((b) => {
      const datedUpToMonth = withDates.filter((ts) => ts > 0 && ts <= b.endMs).length;
      b.count = undatedCount + datedUpToMonth;
    });

    const maxCount = Math.max(...buckets.map((b) => b.count), 5);
    const magnitude = Math.pow(10, Math.floor(Math.log10(maxCount)));
    const niceStep = Math.max(1, Math.ceil(maxCount / (5 * magnitude)) * magnitude);
    const yMax = niceStep * 5;
    const yTicks = [5, 4, 3, 2, 1, 0].map((i) => i * niceStep);

    const width = 320;
    const height = 116;
    const padX = 12;
    const spanX = width - padX * 2;

    const points = buckets.map((b, idx) => {
      const x = buckets.length === 1 ? width / 2 : padX + (idx / (buckets.length - 1)) * spanX;
      const y = height - Math.min(1, b.count / yMax) * (height - 8);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), label: b.label, count: b.count };
    });

    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x},${p.y}`).join(' ');
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x},${height} L ${points[0].x},${height} Z`
        : '';

    return { buckets, yTicks, points, linePath, areaPath };
  }, [rawMembers, chartRange]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    try {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(now);
      setLastSyncTime(formatted);
    } catch {
      // ignore
    }
    setTimeout(() => {
      setIsRefreshing(false);
    }, 500);
  };

  // Percentage Calculations
  const activePercentage = useMemo(() => {
    if (memberCount <= 0) return 0;
    return Number(((activeMembers / memberCount) * 100).toFixed(1));
  }, [memberCount, activeMembers]);

  const inactivePercentage = useMemo(() => {
    if (memberCount <= 0) return 0;
    return Number(((inactiveMembers / memberCount) * 100).toFixed(1));
  }, [memberCount, inactiveMembers]);

  // Donut chart stroke calculations (circumference: 2 * PI * 46 = ~289)
  const donutRadius = 46;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const activeStroke = (activePercentage / 100) * donutCircumference;
  const inactiveStroke = (inactivePercentage / 100) * donutCircumference;

  const mobileAdminSections = [
    {
      id: 'ministry',
      title: ad.sectionMinistryWord,
      items: [
        { name: ad.navDailyPromises, href: '/admin/promises', icon: BookOpen, color: '#0D9488' },
        { name: ad.dailyVerses, href: '/admin/daily-verses', icon: Sparkles, color: '#D97706' },
        { name: ad.sermons, href: '/admin/sermons', icon: Video, color: '#4F46E5' },
        { name: ad.songs, href: '/admin/songs', icon: Music, color: '#E11D48' },
        { name: ad.navBibleQuizStudio, href: '/admin/quizzes', icon: Award, color: '#CA8A04' },
      ],
    },
    {
      id: 'people',
      title: ad.sectionPeopleFellowship,
      items: [
        { name: ad.members, href: '/admin/members', icon: Users, color: '#0284C7' },
        { name: ad.navAttendanceMgmt, href: '/admin/attendance', icon: CalendarCheck, color: '#059669' },
        { name: ad.prayerRequests, href: '/admin/prayer', icon: Heart, color: '#E11D48' },
        { name: ad.navTestimonyModeration, href: '/admin/testimonies', icon: Flame, color: '#9333EA' },
        { name: ad.careCells, href: '/admin/care-cells', icon: HeartHandshake, color: '#EA580C' },
        { name: ad.rhemaMatrimony, href: '/admin/matrimony', icon: HeartHandshake, color: '#E11D48' },
        { name: ad.navRhemaKidsHub, href: '/admin/kids', icon: Baby, color: '#D97706' },
        { name: ad.baptismRequests, href: '/admin/baptism', icon: Droplets, color: '#06B6D4' },
        { name: ad.volunteers, href: '/admin/volunteering', icon: UserCheck, color: '#6366F1' },
      ],
    },
    {
      id: 'events',
      title: ad.sectionServicesEvents,
      items: [
        { name: ad.navEventsRsvp, href: '/admin/events', icon: CalendarDays, color: '#EA580C' },
        { name: ad.navServiceRoster, href: '/admin/service-planner', icon: ClipboardList, color: '#0F766E' },
        { name: ad.navPastorItinerary, href: '/admin/pastor-events', icon: Navigation, color: '#7C3AED' },
        { name: ad.navJobCircle, href: '/admin/job-circle', icon: Briefcase, color: '#2563EB' },
      ],
    },
    {
      id: 'finance',
      title: ad.sectionFinanceMedia,
      items: [
        { name: ad.navFinanceCelebrations, href: '/admin/finance', icon: Coins, color: '#10B981' },
        { name: ad.navMediaCommunications, href: '/admin/communications', icon: Megaphone, color: '#F59E0B' },
        { name: ad.navChurchMgmt, href: '/admin/settings', icon: Settings, color: '#64748B' },
      ],
    },
  ];

  return (
    <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
      <AdminNavigationShell>
        {/* =================================================================== */}
        {/* MOBILE APP-ALIGNED ADMIN DASHBOARD (< md) — matches AdminDashboard.tsx */}
        {/* =================================================================== */}
        <div className="md:hidden min-h-screen bg-[#FAF7F2] dark:bg-[#09090B]">
          {/* Top Hero Section (Warm Peach / Dark Amber Gradient) */}
          <div className="bg-gradient-to-b from-[#FFC59E] via-[#FFDEC4] to-[#FAF7F2] dark:from-[#2D180C] dark:via-[#1A1008] dark:to-[#09090B] px-4 pt-3.5 pb-5">
            {/* Top Row: Church Logo + Church Name + Quick Switch to Member View */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white dark:bg-zinc-800 border-2 border-white dark:border-zinc-600 shadow-sm flex items-center justify-center shrink-0">
                <div className="w-10 h-10 rounded-full bg-[#0B192C] flex items-center justify-center text-[#E5C158] font-serif font-extrabold text-xs">
                  RC
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <h2 className="text-[17px] font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                  {ad.rhemaChristianMinistry}
                </h2>
                <p className="text-[11.5px] font-medium text-slate-600 dark:text-zinc-400 truncate mt-0.5">
                  {ad.togetherInChrist}
                </p>
              </div>

              <select
                aria-label="Select language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                className="w-14 bg-white/90 dark:bg-white/10 border border-black/10 dark:border-white/20 rounded-full px-1.5 py-1 text-[10px] font-bold text-slate-900 dark:text-white focus:outline-hidden shrink-0"
              >
                {availableLanguages.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    {l.code.toUpperCase()}
                  </option>
                ))}
              </select>

              <Link
                href="/dashboard"
                title={ad.memberView}
                aria-label={ad.memberView}
                className="w-10 h-10 rounded-full bg-white dark:bg-white/12 border border-black/8 dark:border-white/20 shadow-xs flex items-center justify-center text-slate-900 dark:text-amber-300 shrink-0"
              >
                <Smartphone size={18} />
              </Link>
            </div>

            {/* Centered Admin Dashboard Headline */}
            <div className="mt-4 text-center">
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {ad.navAdminDashboard}
              </h1>
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-300 mt-1">
                {ad.welcomeBackLower}{' '}
                <span className="font-extrabold text-slate-950 dark:text-white">
                  {profile?.fullName || 'Administrator'}
                </span>
              </p>
            </div>
          </div>

          {/* Main Structured Sections: Modern 3-Column Icon Tab Cards */}
          <div className="px-4 pb-8 space-y-5 mt-1">
            {/* Featured Rhema Matrimony Card (< md) matching AdminDashboard.tsx */}
            <div className="bg-[#FFF9FA] dark:bg-[#18131A] border border-pink-200/80 dark:border-rose-500/30 rounded-2xl p-3.5 shadow-2xs space-y-3">
              <Link href="/admin/matrimony" className="block space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCE7EC] dark:bg-rose-500/20 flex items-center justify-center shrink-0">
                    <Heart size={17} className="text-slate-900 dark:text-rose-400 fill-slate-900 dark:fill-rose-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                      {ad.rhemaMatrimony}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                      {ad.matrimonySub}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-slate-500 shrink-0" />
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-pink-100 dark:border-rose-950/40 text-center">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-500">{ad.profiles}</div>
                    <div className="text-sm font-black text-slate-900 dark:text-white font-mono">
                      {matrimonyCounts?.total ?? '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-500">{ad.verified}</div>
                    <div className="text-sm font-black text-emerald-600 font-mono">
                      {matrimonyCounts?.verified ?? '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-500">{ad.pending}</div>
                    <div className="text-sm font-black text-amber-600 font-mono">
                      {matrimonyCounts?.pending ?? '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-500">
                      {(matrimonyCounts?.openReports ?? 0) === 0 && (matrimonyCounts?.inactive ?? 0) > 0
                        ? ad.inactive
                        : ad.reports}
                    </div>
                    <div className="text-sm font-black text-rose-600 font-mono">
                      {(matrimonyCounts?.openReports ?? 0) === 0 && (matrimonyCounts?.inactive ?? 0) > 0
                        ? matrimonyCounts?.inactive
                        : matrimonyCounts?.openReports ?? 0}
                    </div>
                  </div>
                </div>
              </Link>

              {role === 'superadmin' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={seedingTestUsers || deletingTestUsers}
                    onClick={handleSeed30TestUsers}
                    className="py-2 px-3 rounded-xl bg-[#EA580C] text-white text-[11px] font-bold disabled:opacity-60"
                  >
                    {seedingTestUsers ? 'Creating...' : 'Add 30 Test Users'}
                  </button>
                  <button
                    type="button"
                    disabled={seedingTestUsers || deletingTestUsers}
                    onClick={handleDeleteAllTestUsers}
                    className="py-2 px-3 rounded-xl bg-[#FFF5F6] dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-bold disabled:opacity-60"
                  >
                    {deletingTestUsers ? 'Deleting...' : 'Delete Test Users'}
                  </button>
                </div>
              )}
            </div>

            {mobileAdminSections.map((section) => (
              <div key={section.id} className="space-y-2.5">
                <div className="flex items-baseline justify-between px-0.5">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {section.title}
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    {section.items.length} items
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href + item.name}
                        href={item.href}
                        className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 rounded-2xl py-3.5 px-2 shadow-2xs flex flex-col items-center justify-center text-center gap-2 active:scale-95 transition-transform"
                      >
                        <Icon size={25} style={{ color: item.color }} strokeWidth={2.1} />
                        <span className="text-[11.5px] font-bold text-slate-900 dark:text-zinc-100 leading-tight line-clamp-2">
                          {item.name}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Bottom Action Buttons: Sign Out & Member View */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={signOut}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                <LogOut size={16} />
                <span>{ad.signOut}</span>
              </button>
              <Link
                href="/dashboard"
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#0B192C] hover:bg-[#132A4A] text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Smartphone size={16} className="text-amber-300" />
                <span>{ad.memberView}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* DESKTOP / TABLET ADMIN DASHBOARD VIEW (md+) — 100% preserved        */}
        {/* =================================================================== */}
        <div className="hidden md:block space-y-4">
          {/* ========================================================= */}
          {/* 1. WELCOME HERO BANNER (Exact HD match from user image)     */}
          {/* ========================================================= */}
          <div
            className="relative overflow-hidden rounded-2xl shadow-lg border border-white/10 dark:border-white/10 min-h-[135px] md:max-h-[160px] flex items-center"
            style={{
              backgroundImage: `url('/admin-hero-banner.jpg')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
              backgroundRepeat: 'no-repeat',
            }}
          >
            <div className="relative z-10 px-4 py-4 sm:px-8 sm:py-4 md:py-4.5 w-full flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
              {/* Left Welcome Content */}
              <div className="space-y-1.5 max-w-xl">
                <div className="font-serif italic text-amber-100/90 text-sm md:text-base font-normal tracking-wide">
                  {ad.welcomeBack}
                </div>

                <h1 className="text-xl sm:text-2xl md:text-[27px] font-serif font-extrabold text-white tracking-tight flex items-center gap-2">
                  <span>{ad.rhemaMinistryAdmin}</span>
                  <span className="text-xl md:text-2xl" role="img" aria-label="waving hand">
                    👋
                  </span>
                </h1>

                <p className="text-slate-200/90 text-xs md:text-[13px] font-normal leading-relaxed max-w-lg">
                  {ad.heroSubtitle}
                </p>

                <div className="pt-1.5 flex flex-wrap items-center gap-2">
                  {/* Badge 1: Live Firestore Synchronized */}
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B3A23]/90 border border-emerald-500/50 text-emerald-300 text-[11px] font-bold shadow-xs">
                    <Sparkles size={11} className="text-emerald-400" />
                    <span>{ad.liveFirestoreSynced}</span>
                  </span>

                  {/* Badge 2: Role: SUPERADMIN */}
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#162130]/90 border border-amber-400/40 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider shadow-xs">
                    {ad.roleLabel}: {role ? role.toUpperCase() : 'SUPERADMIN'}
                  </span>

                  {/* Badge 3: Last Sync Pill */}
                  <button
                    type="button"
                    onClick={handleRefresh}
                    title="Click to refresh live church data"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132235]/80 border border-white/15 text-slate-200 text-[11px] font-medium hover:border-amber-400/40 cursor-pointer transition-colors"
                  >
                    <RefreshCw
                      size={11}
                      className={`text-slate-300 ${isRefreshing ? 'animate-spin' : ''}`}
                    />
                    <span>{ad.lastSync}: {lastSyncTime}</span>
                  </button>
                </div>
              </div>

              {/* Right Inspirational Scripture */}
              <div className="text-left md:text-right space-y-1.5 max-w-xs sm:max-w-sm drop-shadow-md">
                <div className="flex items-start justify-start md:justify-end gap-1 text-white/95 font-serif italic text-xs md:text-[13.5px] leading-snug">
                  <span className="text-[#F5D77F] font-serif text-2xl md:text-3xl leading-none select-none -mt-1 mr-0.5">&ldquo;</span>
                  <p>{ad.heroQuote}&rdquo;</p>
                </div>
                <div className="flex justify-start md:justify-end pt-0.5">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#FDE047] text-[#1E1B18] text-[11px] font-extrabold font-sans tracking-wide shadow-xs">
                    {ad.heroQuoteRef}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* 2. SUMMARY KPI ROW (6 Cards in 1 Row)                      */}
          {/* ========================================================= */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* 1. Total Members (includes Active Members count) */}
            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-3.5 shadow-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-full bg-[#EAF7EE] text-[#1E6F43] flex items-center justify-center">
                  <Users size={15} />
                </div>
                {newMembersThisMonth > 0 && (
                  <span className="text-[10px] font-semibold text-[#1E6F43] dark:text-emerald-400">
                    ↑ +{newMembersThisMonth} mo
                  </span>
                )}
              </div>
              <div className="text-xl font-bold font-sans text-[#18221B] dark:text-white leading-tight">
                {memberCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400 truncate">
                {ad.totalMembers}
              </div>
              <div className="text-[10px] text-[#1E6F43] dark:text-emerald-400 font-semibold flex items-center gap-1">
                <UserCheck size={11} className="shrink-0" />
                <span>{ad.active}: {activeMembers.toLocaleString()} ({activePercentage}%)</span>
              </div>
            </div>

            {/* 4. Active Sessions */}
            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-3.5 shadow-xs space-y-1.5">
              <div className="w-7 h-7 rounded-full bg-[#EBF7FD] text-[#0284C7] flex items-center justify-center">
                <CalendarCheck size={15} />
              </div>
              <div className="text-xl font-bold font-sans text-[#18221B] dark:text-white leading-tight">
                {attendanceCount}
              </div>
              <div className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400 truncate">
                {ad.activeSessions}
              </div>
              <div className="text-[10px] text-[#1E6F43] font-semibold flex items-center gap-0.5">
                <span>↑ {checkedInCount > 0 ? `${checkedInCount} ${ad.checkInsVerified}` : ad.checkInsVerified}</span>
              </div>
            </div>

            {/* 5. Sermons */}
            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-3.5 shadow-xs space-y-1.5">
              <div className="w-7 h-7 rounded-full bg-[#F5F0FF] text-[#7C3AED] flex items-center justify-center">
                <Video size={15} />
              </div>
              <div className="text-xl font-bold font-sans text-[#18221B] dark:text-white leading-tight">
                {sermonCount}
              </div>
              <div className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400 truncate">
                {ad.sermons}
              </div>
              <div className="text-[10px] text-slate-500 font-medium">
                {publishedSermons} {ad.published} · {draftSermons} {ad.drafts}
              </div>
            </div>

            {/* 6. Songs */}
            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-3.5 shadow-xs space-y-1.5">
              <div className="w-7 h-7 rounded-full bg-[#FFFBEB] text-[#D97706] flex items-center justify-center">
                <Music size={15} />
              </div>
              <div className="text-xl font-bold font-sans text-[#18221B] dark:text-white leading-tight">
                {songCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400 truncate">
                {ad.songs}
              </div>
              <div className="text-[10px] text-slate-500 font-medium">
                {ad.allCategories}
              </div>
            </div>

            {/* 7. Daily Verses */}
            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-3.5 shadow-xs space-y-1.5">
              <div className="w-7 h-7 rounded-full bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center">
                <BookOpen size={15} />
              </div>
              <div className="text-xl font-bold font-sans text-[#18221B] dark:text-white leading-tight">
                {dailyVersesCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400 truncate">
                {ad.dailyVerses}
              </div>
              <div className="text-[10px] text-slate-500 font-medium">
                {ad.slotsPerDayAuto}
              </div>
            </div>

            {/* 8. Tithes & Giving */}
            <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-3.5 shadow-xs space-y-1.5">
              <div className="w-7 h-7 rounded-full bg-[#FFFBEB] text-[#B45309] flex items-center justify-center">
                <DollarSign size={15} />
              </div>
              <div className="text-xl font-bold font-sans text-[#18221B] dark:text-white leading-tight">
                ₹{totalGiving.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400 truncate">
                {ad.tithesGiving}
              </div>
              <div className="text-[10px] text-slate-500 font-medium">
                {ad.thisPeriodTotal}
              </div>
            </div>
          </div>

          {/* Operational Status Bar */}
          <div className="flex flex-wrap items-center gap-2 p-2 px-3.5 rounded-2xl bg-[#F7F5EE]/90 dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#1E2B3A] text-xs">
            <span className="font-bold text-[#18221B] dark:text-white flex items-center gap-1.5 px-1 text-xs shrink-0">
              <ShieldCheck size={14} className="text-[#1E6F43]" />
              <span>{ad.operationalStatus}</span>
            </span>
            <Link
              href="/admin/prayer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-700 dark:text-slate-300 hover:border-rose-400 text-xs transition-colors shadow-2xs"
            >
              <Heart size={12} className="text-rose-500" />
              <span>{ad.prayerRequests}: <strong>{prayerCount}</strong> ({pendingPrayers} {ad.pending})</span>
            </Link>
            <Link
              href="/admin/care-cells"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-700 dark:text-slate-300 hover:border-emerald-400 text-xs transition-colors shadow-2xs"
            >
              <Layers size={12} className="text-emerald-500" />
              <span>{ad.careCells}: <strong>{careCellCount}</strong> {ad.active.toLowerCase()}</span>
            </Link>
            <Link
              href="/admin/baptism"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-700 dark:text-slate-300 hover:border-sky-400 text-xs transition-colors shadow-2xs"
            >
              <Droplets size={12} className="text-sky-500" />
              <span>{ad.baptismRequests}: <strong>{pendingBaptismCount}</strong> {ad.pending}</span>
            </Link>
            <Link
              href="/admin/volunteering"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-700 dark:text-slate-300 hover:border-amber-400 text-xs transition-colors shadow-2xs"
            >
              <Users size={12} className="text-amber-500" />
              <span>{ad.volunteers}: <strong>{volunteerAppsCount}</strong> {ad.active.toLowerCase()}</span>
            </Link>
            <Link
              href="/admin/members"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-700 dark:text-slate-300 hover:border-purple-400 text-xs transition-colors shadow-2xs"
            >
              <UserPlus size={12} className="text-purple-500" />
              <span>{ad.registrations}: <strong>{pendingRegistrations}</strong> {ad.pendingReview}</span>
            </Link>
          </div>

          {/* ========================================================= */}
          {/* 3. MIDDLE ROW: OVERVIEW, ENGAGEMENT & QUICK ACTIONS        */}
          {/* ========================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Column 1: Ministry Overview (Line Growth Chart) */}
            <div className="lg:col-span-5 bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 size={17} className="text-[#1E6F43]" />
                  <h2 className="font-serif font-bold text-sm text-[#18221B] dark:text-white">
                    {ad.ministryOverview}
                  </h2>
                </div>
                <select
                  value={chartRange}
                  onChange={(e) => setChartRange(e.target.value as any)}
                  aria-label="Select overview chart timeframe"
                  className="text-[11px] bg-[#F7F5EE] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-lg px-2 py-0.5 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  <option value="6m">{ad.last6Months}</option>
                  <option value="1y">{ad.thisYear}</option>
                </select>
              </div>

              {/* Line Area Chart */}
              <div className="relative pt-1 flex items-center gap-2">
                {/* Y-axis labels */}
                <div className="flex flex-col justify-between text-[10px] text-slate-400 font-mono h-32 text-right pr-1 select-none min-w-[34px]">
                  {overviewChart.yTicks.map((tick) => (
                    <span key={tick}>{tick.toLocaleString()}</span>
                  ))}
                </div>

                {/* SVG Area Line Chart */}
                <div className="flex-1 h-32 relative">
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 320 120" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="purpleGradOverview" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A855F7" stopOpacity="0.30" />
                        <stop offset="100%" stopColor="#A855F7" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal grid lines */}
                    {[0, 24, 48, 72, 96].map((yPos) => (
                      <line
                        key={yPos}
                        x1="0"
                        y1={yPos}
                        x2="320"
                        y2={yPos}
                        stroke="currentColor"
                        className="text-slate-100 dark:text-slate-800"
                        strokeWidth="1"
                      />
                    ))}

                    {/* Area fill */}
                    {overviewChart.areaPath && (
                      <path
                        d={overviewChart.areaPath}
                        fill="url(#purpleGradOverview)"
                      />
                    )}

                    {/* Smooth curve */}
                    {overviewChart.linePath && (
                      <path
                        d={overviewChart.linePath}
                        fill="none"
                        stroke="#8B5CF6"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Nodes */}
                    {overviewChart.points.map((n, i) => (
                      <circle
                        key={i}
                        cx={n.x}
                        cy={n.y}
                        r="3.5"
                        fill="#8B5CF6"
                        className="stroke-white dark:stroke-[#131C27] stroke-[1.5]"
                      >
                        <title>{`${n.label}: ${n.count.toLocaleString()} members`}</title>
                      </circle>
                    ))}
                  </svg>
                </div>
              </div>

              {/* X-axis labels */}
              <div className="flex justify-between items-center text-[10px] text-slate-500 pl-10 pr-1 font-medium select-none">
                {overviewChart.buckets.map((b, idx) => (
                  <span key={`${b.label}-${idx}`}>{b.label}</span>
                ))}
              </div>
            </div>

            {/* Column 2: Ministry Engagement (Donut & Side Legend) */}
            <div className="lg:col-span-3 bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3 flex flex-col justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck size={17} className="text-[#1E6F43]" />
                <h2 className="font-serif font-bold text-sm text-[#18221B] dark:text-white">
                  {ad.ministryEngagement}
                </h2>
              </div>

              {/* Side-by-side Donut & Legend matching image 2 */}
              <div className="flex items-center justify-between gap-3 py-1">
                {/* Donut */}
                <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                  <svg className="w-28 h-28 transform -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r={donutRadius}
                      className="stroke-[#EFEBE4] dark:stroke-[#1E2B3A]"
                      strokeWidth="13"
                      fill="transparent"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r={donutRadius}
                      className="stroke-[#1E6F43]"
                      strokeWidth="13"
                      fill="transparent"
                      strokeDasharray={`${activeStroke} ${donutCircumference}`}
                      strokeDashoffset="0"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r={donutRadius}
                      className="stroke-[#F43F5E]"
                      strokeWidth="13"
                      fill="transparent"
                      strokeDasharray={`${inactiveStroke} ${donutCircumference}`}
                      strokeDashoffset={`-${activeStroke}`}
                      strokeLinecap="round"
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pointer-events-none">
                    <span className="text-base font-extrabold text-[#18221B] dark:text-white font-sans">
                      {memberCount.toLocaleString()}
                    </span>
                    <span className="text-[10px] font-medium text-[#5C665F] dark:text-slate-400">
                      {ad.members}
                    </span>
                  </div>
                </div>

                {/* Right Legend */}
                <div className="space-y-2 text-xs flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#1E6F43] shrink-0" />
                    <div className="truncate">
                      <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {ad.activeMembers}
                      </div>
                      <div className="font-bold text-[#18221B] dark:text-white text-[11px]">
                        {activeMembers.toLocaleString()} ({activePercentage}%)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#F43F5E] shrink-0" />
                    <div className="truncate">
                      <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {ad.inactiveMembers}
                      </div>
                      <div className="font-bold text-[#18221B] dark:text-white text-[11px]">
                        {inactiveMembers.toLocaleString()} ({inactivePercentage}%)
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-slate-400 pt-1 text-center">
                {memberCount === 0
                  ? ad.noMemberRecords
                  : activePercentage >= 70
                  ? ad.healthyRetention
                  : ad.followUpRetention}
              </div>
            </div>

            {/* Column 3: Quick Actions */}
            <div className="lg:col-span-4 bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap size={17} className="text-amber-500" />
                  <h2 className="font-serif font-bold text-sm text-[#18221B] dark:text-white">
                    {ad.quickActions}
                  </h2>
                </div>
              </div>

              {/* 3 cols x 2 rows grid */}
              <div className="grid grid-cols-3 gap-2 pt-0.5">
                {/* 1. Add Member */}
                <Link
                  href="/admin/members?action=add"
                  className="p-2.5 rounded-xl bg-[#EAF7EE] hover:bg-[#D8F2E0] transition-colors flex flex-col items-center justify-center text-center space-y-1 group"
                >
                  <UserPlus size={16} className="text-[#1E6F43] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 leading-tight">
                    {ad.addMember}
                  </span>
                </Link>

                {/* 2. New Sermon */}
                <Link
                  href="/admin/sermons?action=add"
                  className="p-2.5 rounded-xl bg-[#EBF3FF] hover:bg-[#D9E9FF] transition-colors flex flex-col items-center justify-center text-center space-y-1 group"
                >
                  <Video size={16} className="text-[#2563EB] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 leading-tight">
                    {ad.newSermon}
                  </span>
                </Link>

                {/* 3. Add Song */}
                <Link
                  href="/admin/songs?action=add"
                  className="p-2.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] transition-colors flex flex-col items-center justify-center text-center space-y-1 group"
                >
                  <Music size={16} className="text-[#D97706] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 leading-tight">
                    {ad.addSong}
                  </span>
                </Link>

                {/* 4. Record Attendance */}
                <Link
                  href="/admin/attendance"
                  className="p-2.5 rounded-xl bg-[#F5F0FF] hover:bg-[#EDE5FF] transition-colors flex flex-col items-center justify-center text-center space-y-1 group"
                >
                  <CheckCircle2 size={16} className="text-[#7C3AED] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 leading-tight">
                    {ad.recordAttendance}
                  </span>
                </Link>

                {/* 5. Add Event */}
                <Link
                  href="/admin/events?action=add"
                  className="p-2.5 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] transition-colors flex flex-col items-center justify-center text-center space-y-1 group"
                >
                  <CalendarDays size={16} className="text-[#E11D48] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 leading-tight">
                    {ad.addEvent}
                  </span>
                </Link>

                {/* 6. Create Verse */}
                <Link
                  href="/admin/daily-verses?action=add"
                  className="p-2.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] transition-colors flex flex-col items-center justify-center text-center space-y-1 group"
                >
                  <BookOpen size={16} className="text-[#059669] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 leading-tight">
                    {ad.createVerse}
                  </span>
                </Link>
              </div>
            </div>
          </div>

          {/* Featured Rhema Matrimony Card (Desktop md+) */}
          <div className="bg-[#FFF9FA] dark:bg-[#18131A] border border-pink-200/80 dark:border-rose-500/30 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <Link href="/admin/matrimony" className="flex items-center gap-3.5 min-w-0 flex-1 group">
              <div className="w-11 h-11 rounded-2xl bg-[#FCE7EC] dark:bg-rose-500/20 flex items-center justify-center shrink-0">
                <Heart size={20} className="text-[#E11D48] fill-[#E11D48]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-serif font-bold text-sm text-[#18221B] dark:text-white flex items-center gap-1.5 group-hover:text-[#EA580C] transition-colors">
                  <span>{ad.rhemaMatrimony}</span>
                  <ChevronRight size={15} className="text-slate-400" />
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {ad.matrimonySub}
                </p>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-5 text-center shrink-0">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">{ad.profiles}</div>
                <div className="text-base font-black text-slate-900 dark:text-white font-mono">
                  {matrimonyCounts?.total ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">{ad.verified}</div>
                <div className="text-base font-black text-emerald-600 font-mono">
                  {matrimonyCounts?.verified ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">{ad.pending}</div>
                <div className="text-base font-black text-amber-600 font-mono">
                  {matrimonyCounts?.pending ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  {(matrimonyCounts?.openReports ?? 0) === 0 && (matrimonyCounts?.inactive ?? 0) > 0
                    ? ad.inactive
                    : ad.reports}
                </div>
                <div className="text-base font-black text-rose-600 font-mono">
                  {(matrimonyCounts?.openReports ?? 0) === 0 && (matrimonyCounts?.inactive ?? 0) > 0
                    ? matrimonyCounts?.inactive
                    : matrimonyCounts?.openReports ?? 0}
                </div>
              </div>
            </div>

            {role === 'superadmin' && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={seedingTestUsers || deletingTestUsers}
                  onClick={handleSeed30TestUsers}
                  className="px-3.5 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {seedingTestUsers ? 'Seeding 30...' : 'Add 30 Test Users'}
                </button>
                <button
                  type="button"
                  disabled={seedingTestUsers || deletingTestUsers}
                  onClick={handleDeleteAllTestUsers}
                  className="px-3.5 py-2 rounded-xl bg-[#FFF5F6] dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {deletingTestUsers ? 'Deleting...' : 'Delete Test Users'}
                </button>
              </div>
            )}
          </div>

          {/* ========================================================= */}
          {/* 4. BOTTOM ROW: MODULES, RECENT ACTIVITY & UPCOMING EVENTS */}
          {/* ========================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Column 1: Ministry Modules (3x3 Grid) */}
            <div className="lg:col-span-5 bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
              <div>
                <h2 className="font-serif font-bold text-sm text-[#18221B] dark:text-white flex items-center gap-1.5">
                  <span className="grid grid-cols-2 gap-0.5 w-3.5 h-3.5 text-amber-500">
                    <span className="bg-amber-500 rounded-xs" />
                    <span className="bg-amber-500 rounded-xs" />
                    <span className="bg-amber-500 rounded-xs" />
                    <span className="bg-amber-500 rounded-xs" />
                  </span>
                  <span>{ad.ministryModules}</span>
                </h2>
                <p className="text-[11px] text-[#5C665F] dark:text-slate-400">
                  {ad.modulesSub}
                </p>
              </div>

              {/* 3x3 Grid */}
              <div className="grid grid-cols-3 gap-2">
                {/* 1. Members CRM */}
                <Link
                  href="/admin/members"
                  className="p-2.5 rounded-xl bg-[#EAF7EE] hover:bg-[#DDF4E4] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <Users size={16} className="text-[#1E6F43] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.members}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {memberCount.toLocaleString()} {ad.members}
                  </span>
                </Link>

                {/* 2. Attendance */}
                <Link
                  href="/admin/attendance"
                  className="p-2.5 rounded-xl bg-[#EBF3FF] hover:bg-[#DCEBFF] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <CalendarCheck size={16} className="text-[#2563EB] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.navAttendanceMgmt}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {attendanceCount} {ad.activeSessions}
                  </span>
                </Link>

                {/* 3. Sermons */}
                <Link
                  href="/admin/sermons"
                  className="p-2.5 rounded-xl bg-[#F5F0FF] hover:bg-[#EAE0FF] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <Video size={16} className="text-[#7C3AED] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.sermons}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {sermonCount} {ad.sermons}
                  </span>
                </Link>

                {/* 4. Songs & Setlists */}
                <Link
                  href="/admin/songs"
                  className="p-2.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <Music size={16} className="text-[#D97706] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.navSongbookSetlists}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {songCount.toLocaleString()} {ad.songs}
                  </span>
                </Link>

                {/* 5. Daily Promises */}
                <Link
                  href="/admin/promises"
                  className="p-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <Sparkles size={16} className="text-[#3B82F6] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.navDailyPromises}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {ad.active}
                  </span>
                </Link>

                {/* 6. Daily Verses */}
                <Link
                  href="/admin/daily-verses"
                  className="p-2.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <BookOpen size={16} className="text-[#059669] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.dailyVerses}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {dailyVersesCount.toLocaleString()}
                  </span>
                </Link>

                {/* 7. Bible Quiz */}
                <Link
                  href="/admin/quizzes"
                  className="p-2.5 rounded-xl bg-[#F5F0FF] hover:bg-[#EAE0FF] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <HelpCircle size={16} className="text-[#7C3AED] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.navBibleQuizStudio}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {ad.active}
                  </span>
                </Link>

                {/* 8. Care Cells */}
                <Link
                  href="/admin/care-cells"
                  className="p-2.5 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <Users size={16} className="text-[#E11D48] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.careCells}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {careCellCount} {ad.active}
                  </span>
                </Link>

                {/* 9. Finance & Ledger */}
                <Link
                  href="/admin/finance"
                  className="p-2.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] transition-colors flex flex-col items-center text-center space-y-1 group"
                >
                  <DollarSign size={16} className="text-[#B45309] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-bold text-[#18221B] dark:text-slate-900 truncate w-full">
                    {ad.navFinanceCelebrations}
                  </span>
                  <span className="text-[9px] text-slate-500 truncate w-full">
                    {ad.tithesGiving}
                  </span>
                </Link>
              </div>

              {/* Optional expanded portals list */}
              {showAllModules && (
                <div className="pt-2 border-t border-[#EBE6DC] dark:border-[#222F3E] grid grid-cols-2 gap-1.5 text-xs">
                  {[
                    { name: ad.prayerRequests, href: '/admin/prayer', icon: HeartHandshake },
                    { name: ad.navTestimonyModeration, href: '/admin/testimonies', icon: MessageSquareQuote },
                    { name: ad.baptismRequests, href: '/admin/baptism', icon: Droplets },
                    { name: ad.navVolunteerMgmt, href: '/admin/volunteering', icon: UserCheck },
                    { name: ad.navEventsRsvp, href: '/admin/events', icon: CalendarDays },
                    { name: ad.navServiceRoster, href: '/admin/service-planner', icon: ClipboardList },
                    { name: ad.navPastorItinerary, href: '/admin/pastor-events', icon: Navigation },
                    { name: ad.navJobCircle, href: '/admin/job-circle', icon: Briefcase },
                    { name: ad.navMatrimonyModeration, href: '/admin/matrimony', icon: HeartHandshake },
                    { name: ad.navRhemaKidsHub, href: '/admin/kids', icon: Baby },
                    { name: ad.navMediaCommunications, href: '/admin/communications', icon: Megaphone },
                    { name: ad.navChurchMgmt, href: '/admin/settings', icon: Settings },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <Link
                        key={m.name}
                        href={m.href}
                        className="p-1.5 rounded-lg bg-[#F7F5EE] dark:bg-[#0E1520] hover:text-[#1E6F43] transition-colors flex items-center gap-1.5"
                      >
                        <Icon size={13} className="text-[#1E6F43] shrink-0" />
                        <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {m.name}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Column 2: Recent Activity (5 Rows) */}
            <div className="lg:col-span-4 bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-serif font-bold text-sm text-[#18221B] dark:text-white flex items-center gap-1.5">
                    <Activity size={16} className="text-purple-600" />
                    <span>{ad.recentActivity}</span>
                  </h2>
                  <p className="text-[11px] text-[#5C665F] dark:text-slate-400">
                    {ad.liveUpdates}
                  </p>
                </div>
                <Link
                  href="/admin/communications"
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5"
                >
                  <span>{ad.viewAll}</span>
                  <ChevronRight size={13} />
                </Link>
              </div>

              {/* Scrollable rows from live Firestore collections */}
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {liveActivities.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    {ad.noActivity}
                  </div>
                ) : (
                  liveActivities.map((act) => {
                    const Icon = act.icon;
                    return (
                      <Link
                        key={act.id}
                        href={act.moduleHref}
                        className="p-2 rounded-xl hover:bg-[#F9F7F2] dark:hover:bg-[#0E1520] transition-colors flex items-center justify-between gap-2.5 group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-7 h-7 rounded-full ${act.iconBg} ${act.iconColor} flex items-center justify-center shrink-0`}>
                            <Icon size={14} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-[#18221B] dark:text-white group-hover:text-[#1E6F43] transition-colors truncate">
                              {act.title} {act.subtitle && <span className="font-normal text-slate-500"> – {act.subtitle}</span>}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0 font-medium whitespace-nowrap">
                          {act.timeAgo}
                        </span>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>

            {/* Column 3: Upcoming & Important (3 Event Cards) */}
            <div className="lg:col-span-3 bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CalendarDays size={16} className="text-blue-600" />
                  <h2 className="font-serif font-bold text-sm text-[#18221B] dark:text-white">
                    {ad.upcomingImportant}
                  </h2>
                </div>
                <select
                  value={upcomingRange}
                  onChange={(e) => setUpcomingRange(e.target.value as any)}
                  aria-label="Select upcoming range"
                  className="text-[10px] bg-[#F7F5EE] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-lg px-2 py-0.5 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  <option value="7d">{ad.next7Days}</option>
                  <option value="30d">{ad.next30Days}</option>
                </select>
              </div>

              {isShowingRecentFallback && (
                <p className="text-[10px] text-slate-400">
                  {ad.noUpcomingEvents}
                </p>
              )}

              {/* Scrollable upcoming events from Firestore */}
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {upcomingEvents.length === 0 ? (
                  <Link
                    href="/admin/events"
                    className="block py-8 text-center text-xs text-slate-400 hover:text-[#1E6F43] transition-colors"
                  >
                    {ad.noUpcomingEvents}
                  </Link>
                ) : (
                  upcomingEvents.map((evt) => (
                    <Link
                      key={evt.id}
                      href={evt.href}
                      className="p-2.5 rounded-xl border border-[#F0ECE4] dark:border-[#1E2B3A] hover:border-[#1E6F43] transition-all flex items-center justify-between gap-2.5 group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Date Badge */}
                        <div className={`w-10 h-10 rounded-xl ${evt.badgeBg} flex flex-col items-center justify-center shrink-0`}>
                          <span className={`text-[8px] font-extrabold uppercase tracking-wider ${evt.badgeColor}`}>
                            {evt.month}
                          </span>
                          <span className="text-xs font-extrabold text-[#18221B] dark:text-white leading-none">
                            {evt.day}
                          </span>
                        </div>

                        {/* Event Details */}
                        <div className="min-w-0">
                          <h3 className="text-[11px] font-bold text-[#18221B] dark:text-white group-hover:text-[#1E6F43] transition-colors truncate">
                            {evt.title}
                          </h3>
                          <div className="flex items-center gap-1.5 text-[9px] text-slate-500 mt-0.5">
                            {evt.isAutoRelease ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                                <RefreshCw size={9} />
                                <span>{evt.time}</span>
                              </span>
                            ) : (
                              <>
                                <span className="flex items-center gap-0.5">
                                  <Clock size={9} />
                                  <span>{evt.time}</span>
                                </span>
                                <span>·</span>
                                <span className="flex items-center gap-0.5 truncate">
                                  <MapPin size={9} />
                                  <span className="truncate">{evt.location}</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <ChevronRight size={14} className="text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </AdminNavigationShell>
    </ProtectedRoute>
  );
}
