'use client';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, doc, updateDoc, deleteDoc, arrayUnion } from 'firebase/firestore';
import {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  Video,
  Music,
  HelpCircle,
  Users,
  CalendarCheck,
  HeartHandshake,
  MessageSquareQuote,
  Network,
  Droplets,
  UserCheck,
  CalendarDays,
  ClipboardList,
  Navigation,
  Briefcase,
  Receipt,
  Megaphone,
  Settings,
  ArrowLeft,
  Sun,
  Moon,
  Menu,
  X,
  ShieldAlert,
  CheckCircle2,
  Lock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Crown,
  Bell,
  Trash2,
  MoreHorizontal,
} from 'lucide-react';

export interface AdminNavItem {
  moduleId: string;
  name: string;
  routePath: string;
  icon: React.ElementType;
  superAdminOnly?: boolean;
  comingSoon?: boolean;
}

export const WAVE7A_ADMIN_NAV = [
  { moduleId: 'M27', name: 'Admin Dashboard', href: '/admin', icon: LayoutDashboard },
  { moduleId: 'M28', name: 'Daily Promise & Schedule', href: '/admin/promises', icon: Sparkles },
  { moduleId: 'M29', name: 'Daily Verses (5,863)', href: '/admin/daily-verses', icon: BookOpen, superAdminOnly: true },
  { moduleId: 'M30', name: 'Sermons Manager', href: '/admin/sermons', icon: Video },
  { moduleId: 'M31', name: 'Songbook & Setlists', href: '/admin/songs', icon: Music },
  { moduleId: 'M32', name: 'Bible Quiz Studio', href: '/admin/quizzes', icon: HelpCircle },
];

export const WAVE7B_ADMIN_NAV: AdminNavItem[] = [
  { moduleId: 'M33', name: 'Members CRM & Registration Approvals', routePath: '/admin/members', icon: Users, comingSoon: true },
  { moduleId: 'M34', name: 'Attendance Management', routePath: '/admin/attendance', icon: CalendarCheck, comingSoon: true },
  { moduleId: 'M35', name: 'Prayer Request Moderation', routePath: '/admin/prayer', icon: HeartHandshake, comingSoon: true },
  { moduleId: 'M36', name: 'Testimony Moderation', routePath: '/admin/testimonies', icon: MessageSquareQuote, comingSoon: true },
  { moduleId: 'M37', name: 'Care Cells Management', routePath: '/admin/care-cells', icon: Network, comingSoon: true },
  { moduleId: 'M38', name: 'Baptism Requests', routePath: '/admin/baptism', icon: Droplets, comingSoon: true },
  { moduleId: 'M39', name: 'Volunteer Management', routePath: '/admin/volunteering', icon: UserCheck, comingSoon: true },
];

export const WAVE7C_ADMIN_NAV: AdminNavItem[] = [
  { moduleId: 'M40', name: 'Admin Events & RSVP Analytics', routePath: '/admin/events', icon: CalendarDays, comingSoon: true },
  { moduleId: 'M41', name: 'Service Roster', routePath: '/admin/service-planner', icon: ClipboardList, comingSoon: true },
  { moduleId: 'M42', name: "Pastor's Itinerary", routePath: '/admin/pastor-events', icon: Navigation, comingSoon: true },
  { moduleId: 'M43', name: 'Job Circle', routePath: '/admin/job-circle', icon: Briefcase, comingSoon: true },
  { moduleId: 'M44', name: 'Finance & Celebrations', routePath: '/admin/finance', icon: Receipt, superAdminOnly: true, comingSoon: true },
  { moduleId: 'M45', name: 'Media & Communications', routePath: '/admin/communications', icon: Megaphone, comingSoon: true },
  { moduleId: 'M46', name: 'Church Management', routePath: '/admin/settings', icon: Settings, comingSoon: true },
];

const UPCOMING_ROADMAP_GROUPS = [
  {
    wave: 'Wave 7C (Planned)',
    modules: [
      'M40 Events & RSVP Analytics',
      'M41 Service Roster (9 Tabs)',
      'M42 Pastor Itinerary & AI Voice',
      'M43 Job Circle & Ministry Teams',
      'M44 Finance Suite (Super Admin)',
      'M45 Celebrations, WhatsApp & Media',
      'M46 Branches, Settings & Super Admin',
    ],
  },
];

interface AdminNotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  actionUrl?: string;
  timestampMs: number;
  timeLabel: string;
  isRead: boolean;
}

export const AdminNavigationShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, availableLanguages } = useLanguage();
  const { user, role, profile } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);
  const [avatarError, setAvatarError] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  // Preserve desktop sidebar scroll position across page/tab transitions
  useLayoutEffect(() => {
    try {
      const saved = sessionStorage.getItem('@rhema_admin_sidebar_scroll');
      if (saved && desktopNavRef.current) {
        desktopNavRef.current.scrollTop = Number(saved) || 0;
      }
    } catch {
      // ignore sessionStorage fallback
    }
  }, [pathname]);

  const isSuperAdmin = role === 'superadmin';

  // Reset avatar error if profile photo changes
  const avatarUrl = profile?.profilePhoto || profile?.photoURL || user?.photoURL || '';
  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl]);

  const adminInitials = React.useMemo(() => {
    const name = (profile?.fullName || '').trim();
    if (!name) return 'AD';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [profile?.fullName]);

  // Close notification dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    if (notificationsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notificationsOpen]);

  // Subscribe to live Firestore notifications
  useEffect(() => {
    const storageKey = `@rhema_read_notifications_${user?.uid || 'guest'}`;
    const dismissedKey = `@rhema_dismissed_notifications_${user?.uid || 'guest'}`;
    let localReadIds: string[] = [];
    let localDismissedIds: string[] = [];
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) localReadIds = JSON.parse(saved);
      const savedDismissed = localStorage.getItem(dismissedKey);
      if (savedDismissed) localDismissedIds = JSON.parse(savedDismissed);
    } catch {
      // ignore localStorage fallback
    }

    const colRef = collection(db, 'Rhema Church', 'rhema', 'notifications');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        let currentDismissed = localDismissedIds;
        try {
          const latest = localStorage.getItem(dismissedKey);
          if (latest) currentDismissed = JSON.parse(latest);
        } catch {
          // ignore
        }

        const items: AdminNotificationItem[] = [];
        snap.forEach((docSnap) => {
          if (currentDismissed.includes(docSnap.id)) return;
          const data = docSnap.data();
          if (data.targetMemberId && user?.uid && data.targetMemberId !== user.uid) return;

          const createdAt = data.createdAt?.toDate
            ? data.createdAt.toDate()
            : data.timestamp?.toDate
            ? data.timestamp.toDate()
            : data.createdAt
            ? new Date(data.createdAt)
            : new Date();
          const tsMs = isNaN(createdAt.getTime()) ? 0 : createdAt.getTime();
          const diffMins = Math.max(0, Math.floor((Date.now() - tsMs) / 60000));
          let timeLabel = 'Just now';
          if (diffMins >= 60 * 24) timeLabel = `${Math.floor(diffMins / (60 * 24))}d ago`;
          else if (diffMins >= 60) timeLabel = `${Math.floor(diffMins / 60)}h ago`;
          else if (diffMins >= 1) timeLabel = `${diffMins}m ago`;

          const readBy: string[] = Array.isArray(data.readBy) ? data.readBy : [];
          const isRead =
            Boolean(data.isRead) ||
            (user?.uid ? readBy.includes(user.uid) : false) ||
            localReadIds.includes(docSnap.id);

          items.push({
            id: docSnap.id,
            title: data.title || 'Ministry Notification',
            body: data.body || data.message || '',
            type: data.type || 'general',
            actionUrl: data.actionUrl || data.url || '',
            timestampMs: tsMs,
            timeLabel,
            isRead,
          });
        });

        items.sort((a, b) => b.timestampMs - a.timestampMs);
        setNotifications(items);
      },
      (err) => {
        console.warn('[AdminNavigationShell] Notifications listener error:', err);
      }
    );

    return () => unsub();
  }, [user?.uid]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markNotificationRead = async (item: AdminNotificationItem) => {
    setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
    try {
      const storageKey = `@rhema_read_notifications_${user?.uid || 'guest'}`;
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!saved.includes(item.id)) {
        localStorage.setItem(storageKey, JSON.stringify([...saved, item.id]));
      }
    } catch {
      // ignore
    }
    if (user?.uid) {
      try {
        await updateDoc(doc(db, 'Rhema Church', 'rhema', 'notifications', item.id), {
          readBy: arrayUnion(user.uid),
        });
      } catch {
        // ignore if doc permissions restrict
      }
    }
    if (item.actionUrl) {
      setNotificationsOpen(false);
      router.push(item.actionUrl);
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      const storageKey = `@rhema_read_notifications_${user?.uid || 'guest'}`;
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      const merged = Array.from(new Set([...saved, ...unread.map((u) => u.id)]));
      localStorage.setItem(storageKey, JSON.stringify(merged));
    } catch {
      // ignore
    }
    if (user?.uid) {
      await Promise.allSettled(
        unread.map((item) =>
          updateDoc(doc(db, 'Rhema Church', 'rhema', 'notifications', item.id), {
            readBy: arrayUnion(user.uid),
          })
        )
      );
    }
  };

  const deleteNotification = async (e: React.MouseEvent, item: AdminNotificationItem) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));
    try {
      const dismissedKey = `@rhema_dismissed_notifications_${user?.uid || 'guest'}`;
      const saved = JSON.parse(localStorage.getItem(dismissedKey) || '[]');
      if (!saved.includes(item.id)) {
        localStorage.setItem(dismissedKey, JSON.stringify([...saved, item.id]));
      }
    } catch {
      // ignore
    }
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'notifications', item.id));
    } catch {
      // ignore if Firestore rules restrict deleting shared notification docs
    }
  };

  const getAdminPageTitle = () => {
    if (pathname === '/admin') return 'M27 · Admin Dashboard';
    if (pathname.startsWith('/admin/promises')) return 'M28 · Daily Promise & Schedule';
    if (pathname.startsWith('/admin/daily-verses')) return 'M29 · Super Admin Daily Verses Manager';
    if (pathname.startsWith('/admin/sermons')) return 'M30 · Sermons & Study Notes Manager';
    if (pathname.startsWith('/admin/songs')) return 'M31 · Worship Songbook & Setlist Builder';
    if (pathname.startsWith('/admin/quizzes')) return 'M32 · Bible Quiz Studio & Reports';
    if (pathname.startsWith('/admin/members')) return 'M33 · Members CRM & Registration Approvals';
    if (pathname.startsWith('/admin/attendance')) return 'M34 · Attendance Management';
    if (pathname.startsWith('/admin/prayer')) return 'M35 · Prayer Request Moderation';
    if (pathname.startsWith('/admin/testimonies')) return 'M36 · Testimony Moderation';
    if (pathname.startsWith('/admin/care-cells')) return 'M37 · Care Cells Management';
    if (pathname.startsWith('/admin/baptism')) return 'M38 · Baptism Requests';
    if (pathname.startsWith('/admin/volunteering')) return 'M39 · Volunteer Management';
    if (pathname.startsWith('/admin/events')) return 'M40 · Admin Events & RSVP Analytics';
    if (pathname.startsWith('/admin/service-planner')) return 'M41 · Service Roster';
    if (pathname.startsWith('/admin/pastor-events')) return "M42 · Pastor's Itinerary";
    if (pathname.startsWith('/admin/job-circle')) return 'M43 · Job Circle';
    if (pathname.startsWith('/admin/finance')) return 'M44 · Finance & Celebrations';
    if (pathname.startsWith('/admin/communications')) return 'M45 · Media & Communications';
    if (pathname.startsWith('/admin/settings')) return 'M46 · Church Management';
    return 'Admin Console';
  };

  const renderSidebarInner = (isMobile: boolean) => {
    const isNarrow = !isMobile && collapsed;
    return (
      <aside
        className={`bg-[#0B192C] dark:bg-[#070E17] text-white flex flex-col border-r border-slate-800/80 transition-all duration-300 ${
          isNarrow ? 'w-20' : 'w-68'
        } h-full select-none`}
      >
        {/* Top Brand Block */}
        <div className="px-5 py-4 border-b border-white/10 flex flex-col items-center relative">
          {!isMobile ? (
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? 'Expand admin sidebar' : 'Collapse admin sidebar'}
              className="absolute right-3 top-3.5 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              title="Close menu"
              className="absolute right-3 top-3.5 p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X size={18} />
            </button>
          )}

          {!isNarrow ? (
            <div className="flex flex-col items-center text-center">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-[#E5C158] shadow-inner mb-2">
                <svg className="w-6 h-6 text-[#E5C158]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v9M8 5h8" strokeLinecap="round" />
                  <path d="M2 17l4.5-2 5.5 2 5.5-2 4.5 2v-8l-4.5 2-5.5-2-5.5 2-4.5-2z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h1 className="font-serif font-extrabold text-base text-white tracking-wide leading-tight">
                Rhema Admin
              </h1>
              <p className="text-[10px] font-semibold text-amber-300/90 tracking-widest uppercase mt-1">
                Ministry Operations
              </p>
            </div>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-[#E5C158]">
              <Crown size={18} />
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          ref={!isMobile ? desktopNavRef : undefined}
          onScroll={
            !isMobile
              ? (e) => {
                  try {
                    sessionStorage.setItem(
                      '@rhema_admin_sidebar_scroll',
                      String(e.currentTarget.scrollTop)
                    );
                  } catch {
                    // ignore
                  }
                }
              : undefined
          }
          className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto"
        >
          {!isNarrow && (
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-400/80">
              Ministry &amp; Word (Active)
            </div>
          )}

          {WAVE7A_ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => isMobile && setMobileMenuOpen(false)}
                title={isNarrow ? `${item.moduleId}: ${item.name}` : undefined}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  isNarrow ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? 'bg-[#1E6F43] text-white font-semibold shadow-md shadow-emerald-950/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/8'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    size={17}
                    className={`shrink-0 ${isActive ? 'text-white' : 'text-slate-300'}`}
                  />
                  {!isNarrow && <span className="truncate">{item.name}</span>}
                </div>
                {!isNarrow && item.superAdminOnly && (
                  <span
                    title="Super Admin Only"
                    className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] font-bold text-amber-300 uppercase"
                  >
                    SA
                  </span>
                )}
              </Link>
            );
          })}

          {/* Ministry Operations */}
          {!isNarrow && (
            <div className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-400/80">
              Ministry Operations
            </div>
          )}

          {WAVE7B_ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.routePath);
            const isImplemented = ['M33', 'M34', 'M35', 'M36', 'M37', 'M38', 'M39'].includes(item.moduleId);

            if (isImplemented) {
              return (
                <Link
                  key={item.routePath}
                  href={item.routePath}
                  onClick={() => isMobile && setMobileMenuOpen(false)}
                  title={isNarrow ? `${item.moduleId}: ${item.name}` : undefined}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isNarrow ? 'justify-center px-2' : ''
                  } ${
                    isActive
                      ? 'bg-[#1E6F43] text-white font-semibold shadow-md shadow-emerald-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      size={17}
                      className={`shrink-0 ${isActive ? 'text-white' : 'text-slate-300'}`}
                    />
                    {!isNarrow && <span className="truncate">{item.name}</span>}
                  </div>
                </Link>
              );
            }

            return (
              <div
                key={item.routePath}
                title={isNarrow ? `${item.moduleId}: ${item.name} (Coming Soon)` : undefined}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  isNarrow ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? 'bg-white/10 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-300 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    size={17}
                    className="shrink-0 text-slate-400"
                  />
                  {!isNarrow && <span className="truncate">{item.name}</span>}
                </div>
                {!isNarrow && (
                  <span
                    className="shrink-0 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-medium text-amber-300/80"
                  >
                    Soon
                  </span>
                )}
              </div>
            );
          })}

          {/* Events, Finance & Management */}
          {!isNarrow && (
            <div className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-400/80">
              Events, Finance &amp; Management
            </div>
          )}

          {WAVE7C_ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            // Strict role guard: Do not expose M44 Finance to ordinary Admin users
            if (item.superAdminOnly && !isSuperAdmin) {
              return null;
            }

            const isActive = pathname.startsWith(item.routePath);
            const isImplemented = ['M40'].includes(item.moduleId) || ['M40', 'M41'].includes(item.moduleId) || ['M40', 'M41', 'M42'].includes(item.moduleId) || ['M40', 'M41', 'M42', 'M43'].includes(item.moduleId) || ['M40', 'M41', 'M42', 'M43', 'M44'].includes(item.moduleId) || ['M40', 'M41', 'M42', 'M43', 'M44', 'M45'].includes(item.moduleId) || ['M40', 'M41', 'M42', 'M43', 'M44', 'M45', 'M46'].includes(item.moduleId);

            if (isImplemented) {
              return (
                <Link
                  key={item.routePath}
                  href={item.routePath}
                  onClick={() => isMobile && setMobileMenuOpen(false)}
                  title={isNarrow ? `${item.moduleId}: ${item.name}` : undefined}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isNarrow ? 'justify-center px-2' : ''
                  } ${
                    isActive
                      ? 'bg-[#1E6F43] text-white font-semibold shadow-md shadow-emerald-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      size={17}
                      className={`shrink-0 ${isActive ? 'text-white' : 'text-slate-300'}`}
                    />
                    {!isNarrow && <span className="truncate">{item.name}</span>}
                  </div>
                </Link>
              );
            }

            return (
              <div
                key={item.routePath}
                title={isNarrow ? `${item.moduleId}: ${item.name} (Upcoming)` : undefined}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium cursor-not-allowed select-none opacity-60 transition-all ${
                  isNarrow ? 'justify-center px-2' : ''
                } text-slate-400 hover:text-slate-300 hover:bg-white/[0.04]`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    size={17}
                    className="shrink-0 text-slate-400"
                  />
                  {!isNarrow && <span className="truncate">{item.name}</span>}
                </div>
                {!isNarrow && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.superAdminOnly && (
                      <span
                        title="Super Admin Only"
                        className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] font-bold text-amber-300 uppercase"
                      >
                        SA
                      </span>
                    )}
                    <span
                      className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-medium text-amber-300/80"
                    >
                      Upcoming
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {/* Switch Back to Member View */}
          <div className="pt-3 mt-3 border-t border-white/10">
            <Link
              href="/dashboard"
              onClick={() => isMobile && setMobileMenuOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-amber-300 hover:text-amber-200 hover:bg-white/8 transition-all ${
                isNarrow ? 'justify-center px-2' : ''
              }`}
            >
              <ArrowLeft size={16} className="shrink-0" />
              {!isNarrow && <span>Member Portal View</span>}
            </Link>
          </div>
        </nav>

        {/* Bottom Role Pill */}
        {!isNarrow && (
          <div className="p-4 border-t border-white/10 bg-[#081322] text-[11px] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Signed-in Role</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold uppercase text-[10px]">
                {role}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 leading-snug">
              UI role guard is for demonstration navigation only; not backend enforcement.
            </p>
          </div>
        )}
      </aside>
    );
  };

  const adminMobileTabs = [
    { key: 'home', href: '/admin', label: 'Home', icon: LayoutDashboard, activeText: 'text-[#0F4C5C] dark:text-teal-300', activeBg: 'bg-[#0F4C5C]/10 dark:bg-teal-500/20' },
    { key: 'sermons', href: '/admin/sermons', label: 'Sermons', icon: Video, activeText: 'text-[#382B5C] dark:text-violet-300', activeBg: 'bg-[#382B5C]/10 dark:bg-violet-500/20' },
    { key: 'prayers', href: '/admin/prayer', label: 'Prayers', icon: HeartHandshake, activeText: 'text-[#1F5F3B] dark:text-emerald-300', activeBg: 'bg-[#1F5F3B]/10 dark:bg-emerald-500/20' },
    { key: 'events', href: '/admin/events', label: 'Events', icon: CalendarDays, activeText: 'text-[#9C4325] dark:text-orange-300', activeBg: 'bg-[#9C4325]/10 dark:bg-orange-500/20' },
  ];

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#F7F5EE] dark:bg-[#0D141D] text-[#18221B] dark:text-[#F1F5F9] font-sans transition-colors duration-200">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <div className="hidden md:flex shrink-0 sticky top-0 h-screen z-20">
        {renderSidebarInner(false)}
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed left-0 top-0 z-40 md:hidden h-full shadow-2xl">
          {renderSidebarInner(true)}
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Admin Header */}
        <header className="sticky top-0 z-20 bg-[#F7F5EE]/95 dark:bg-[#0D141D]/95 backdrop-blur-md border-b border-[#EBE6DC] dark:border-[#222F3E] px-3 sm:px-6 py-2 sm:py-2.5">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            {/* Left: Mobile Trigger & Brand Title / Breadcrumb */}
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-1.5 rounded-lg hover:bg-[#EBE6DC] dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
                aria-label="Open admin menu"
              >
                <Menu size={20} />
              </button>

              {pathname === '/admin' ? (
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-[#E5C158] shrink-0">
                    <Crown size={16} />
                  </div>
                  <div className="min-w-0">
                    <h1 className="font-serif font-bold text-sm sm:text-base text-[#18221B] dark:text-white leading-tight truncate">
                      <span className="sm:hidden">Rhema Admin</span>
                      <span className="hidden sm:inline">Rhema Ministry Operations</span>
                    </h1>
                    <p className="hidden sm:block text-[10px] text-[#5C665F] dark:text-slate-400 font-medium truncate">
                      Complete Church Administration &amp; Ministry Management
                    </p>
                  </div>
                </div>
              ) : (
                <div className="text-xs font-medium text-[#5C665F] dark:text-slate-400 truncate">
                  <Link href="/admin" className="hidden sm:inline hover:text-[#1E6F43] font-semibold">
                    Admin Console
                  </Link>
                  <span className="hidden sm:inline mx-1.5">/</span>
                  <span className="font-bold text-sm sm:text-xs text-[#18221B] dark:text-white">
                    {getAdminPageTitle()}
                  </span>
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 justify-end shrink-0">
              {/* 7-Language Selector */}
              <select
                aria-label="Select language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                className="max-w-[80px] sm:max-w-none bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-full px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs focus:outline-hidden cursor-pointer truncate"
              >
                {availableLanguages.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    🌐 {l.label}
                  </option>
                ))}
              </select>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
                className="p-1.5 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-600 dark:text-amber-400 hover:bg-[#E8F3EC] transition-colors shadow-xs"
              >
                {theme === 'light' ? <Sun size={15} className="text-amber-500" /> : <Moon size={15} />}
              </button>

              {/* Notifications Bell */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  title="Notifications"
                  aria-label="Notifications"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  className="p-1.5 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-600 dark:text-slate-300 hover:bg-[#E8F3EC] transition-colors shadow-xs relative cursor-pointer"
                >
                  <Bell size={15} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-[-72px] sm:right-0 mt-2 w-[calc(100vw-24px)] max-w-sm sm:w-96 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-2xl shadow-xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#EBE6DC] dark:border-[#222F3E] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#18221B] dark:text-white">
                          Notifications
                        </span>
                        {unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] font-semibold text-[#1E6F43] dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#F0EDE6] dark:divide-[#222F3E]">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[#5C665F] dark:text-slate-400">
                          No notifications yet.
                        </div>
                      ) : (
                        notifications.slice(0, 6).map((item) => (
                          <div
                            key={item.id}
                            onClick={() => markNotificationRead(item)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                markNotificationRead(item);
                              }
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-[#FAF8F4] dark:hover:bg-[#1B2636] transition-colors flex items-start gap-2.5 cursor-pointer group ${
                              !item.isRead ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''
                            }`}
                          >
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                !item.isRead ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                              }`}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold text-[#18221B] dark:text-white truncate">
                                  {item.title}
                                </p>
                                <span className="text-[10px] text-[#8B948D] shrink-0">
                                  {item.timeLabel}
                                </span>
                              </div>
                              {item.body && (
                                <p className="text-[11px] text-[#5C665F] dark:text-slate-400 line-clamp-2 mt-0.5">
                                  {item.body}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              title="Delete notification"
                              aria-label="Delete notification"
                              onClick={(e) => deleteNotification(e, item)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="px-4 py-2.5 border-t border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAF8F4] dark:bg-[#0D141D] flex items-center justify-between text-[11px] font-semibold">
                      <Link
                        href="/notifications"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-[#1E6F43] dark:text-emerald-400 hover:underline"
                      >
                        View all notifications
                      </Link>
                      <Link
                        href="/admin/communications"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white"
                      >
                        Send Broadcast →
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* User Avatar Circle */}
              {avatarUrl && !avatarError ? (
                <img
                  src={avatarUrl}
                  alt={profile?.fullName || 'Admin Profile'}
                  title={profile?.fullName || 'Admin Profile'}
                  onError={() => setAvatarError(true)}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border border-amber-400/50 shadow-xs shrink-0"
                />
              ) : (
                <div
                  title={profile?.fullName || 'Admin Profile'}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0B192C] text-[#E5C158] border border-amber-400/40 flex items-center justify-center text-xs font-bold font-serif shadow-xs select-none shrink-0"
                >
                  {adminInitials}
                </div>
              )}

              {/* Member Portal Switcher */}
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[#0B192C] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#132A4A] transition-colors shadow-xs shrink-0"
              >
                <ArrowLeft size={12} className="text-[#E5C158]" />
                <span className="sm:hidden">Member</span>
                <span className="hidden sm:inline">Member View</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Live Firebase Cloud Architecture Context Bar - hidden on /admin and mobile < sm */}
        {pathname !== '/admin' && (
          <div className="hidden sm:flex bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200/80 dark:border-emerald-800/50 px-4 sm:px-6 py-2 text-[11px] text-emerald-950 dark:text-emerald-200 flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                <strong>Firebase Live Production Mode:</strong> Connected directly to Firestore canonical church collections. Real-time synchronizations and administrator privileges active.
              </span>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-200/60 dark:bg-emerald-900/60 font-bold">
              Active Context: {profile?.city || 'Rhema Church'} · {profile?.fullName || 'Admin User'}
            </span>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className={`flex-1 ${pathname === '/admin' ? 'px-3 pt-3 pb-24 sm:p-5 md:pb-5 max-w-[1640px]' : 'px-3.5 pt-3.5 pb-24 sm:p-6 md:pb-6 max-w-7xl'} w-full mx-auto`}>{children}</main>

        {/* Footer */}
        <footer className="border-t border-[#EBE6DC] dark:border-[#222F3E] px-4 sm:px-6 py-3 mb-16 md:mb-0 text-center text-[11px] text-[#5C665F] dark:text-slate-400">
          Rhema Christian Ministry Administration Console &bull; Live Connected Cloud Architecture
        </footer>

        {/* Mobile App-Aligned Admin Bottom Tab Navigation (< md only) */}
        <nav
          aria-label="Admin mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#131C27]/95 backdrop-blur-md border-t border-[#EBE6DC] dark:border-[#222F3E] shadow-[0_-4px_20px_rgba(11,25,44,0.08)]"
        >
          <div className="grid grid-cols-5 h-16 px-1">
            {adminMobileTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                tab.href === '/admin'
                  ? pathname === '/admin'
                  : pathname === tab.href || pathname?.startsWith(`${tab.href}/`);
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 my-1 transition-all ${
                    isActive
                      ? `${tab.activeBg} ${tab.activeText} font-bold`
                      : 'text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                  <span className="text-[10px] leading-tight truncate max-w-[64px]">
                    {tab.label}
                  </span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 my-1 text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200 transition-all"
            >
              <MoreHorizontal size={20} strokeWidth={1.9} />
              <span className="text-[10px] leading-tight">More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
};
