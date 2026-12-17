'use client';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  BookOpen,
  Video,
  Music,
  Calendar,
  HeartHandshake,
  Heart,
  CheckSquare,
  User,
  FileText,
  HelpCircle,
  Users,
  Shield,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  Briefcase,
  Waves,
  Tv,
  PartyPopper,
  Camera,
  Bell,
  Baby,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

export interface NavItemConfig {
  key: string;
  name: string;
  labelKey?: string;
  href: string;
  icon: React.ElementType;
  isAction?: boolean;
}

export const MAIN_NAV_ITEMS: NavItemConfig[] = [
  { key: 'dashboard', name: 'Dashboard', labelKey: 'nav.home', href: '/dashboard', icon: Home },
  { key: 'bible', name: 'Bible', labelKey: 'nav.bible', href: '/bible', icon: BookOpen },
  { key: 'sermons', name: 'Sermons', labelKey: 'nav.sermons', href: '/sermons', icon: Video },
  { key: 'songs', name: 'Songs', labelKey: 'home.quickSongs', href: '/songs', icon: Music },
  { key: 'events', name: 'Events', labelKey: 'nav.events', href: '/events', icon: Calendar },
  { key: 'prayer', name: 'Prayer Wall', labelKey: 'home.quickPrayer', href: '/prayer', icon: HeartHandshake },
  { key: 'giving', name: 'Online Giving', labelKey: 'nav.giving', href: '/giving', icon: Heart },
  { key: 'attendance', name: 'Attendance', labelKey: 'nav.attendance', href: '/attendance', icon: CheckSquare },
  { key: 'profile', name: 'Profile', labelKey: 'nav.profile', href: '/profile', icon: User },
];

export const EXTENDED_NAV_ITEMS: NavItemConfig[] = [
  { key: 'notes', name: 'Personal Notes', labelKey: 'home.quickSermonNotes', href: '/notes', icon: FileText },
  { key: 'quiz', name: 'Bible Quiz', labelKey: 'home.quickBibleQuiz', href: '/quiz', icon: HelpCircle },
  { key: 'care-cells', name: 'Care Cells', labelKey: 'auth.cellGroup', href: '/care-cells', icon: Users },
  { key: 'service-duties', name: 'Service Roster', labelKey: 'nav.serviceRoster', href: '/service-duties', icon: Layers },
  { key: 'testimonies', name: 'Testimonies', labelKey: 'nav.testimonies', href: '/testimonies', icon: Sparkles },
  { key: 'matrimony', name: 'Matrimony', labelKey: 'nav.matrimony', href: '/matrimony', icon: HeartHandshake },
  { key: 'kids', name: 'Rhema Kids', labelKey: 'nav.kidsMinistry', href: '/kids', icon: Baby },
  { key: 'volunteering', name: 'Volunteering', labelKey: 'home.quickMinistries', href: '/volunteering', icon: Heart },
  { key: 'jobs', name: 'Job Circle', href: '/jobs', icon: Briefcase },
  { key: 'baptism', name: 'Water Baptism', href: '/baptism', icon: Waves },
  { key: 'online-meetings', name: 'Online Meetings', labelKey: 'home.quickMeetings', href: '/online-meetings', icon: Tv },
  { key: 'celebrations', name: 'Celebrations', labelKey: 'home.liveCelebrations', href: '/celebrations', icon: PartyPopper },
  { key: 'gallery', name: 'Photo Gallery', labelKey: 'home.gallery', href: '/gallery', icon: Camera },
  { key: 'notifications', name: 'Notifications', labelKey: 'home.quickUpdates', href: '/notifications', icon: Bell },
];

export function Sidebar({
  collapsed,
  onToggle,
  onOpenModal,
}: {
  collapsed: boolean;
  onToggle: () => void;
  onOpenModal?: (modalType: 'giving' | 'attendance' | 'profile') => void;
}) {
  const pathname = usePathname();
  const { role } = useAuth();
  const { t, language } = useLanguage();
  const isAdmin = role === 'admin' || role === 'superadmin';
  const getLabel = (item: NavItemConfig) =>
    language !== 'en' && item.labelKey ? t(item.labelKey) : item.name;
  const navRef = useRef<HTMLElement>(null);
  const activeLinkRef = useRef<HTMLAnchorElement>(null);

  const [extendedOpen, setExtendedOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('@rhema_sidebar_extended');
      if (saved === 'false') return false;
    }
    return true;
  });

  const handleToggleExtended = () => {
    setExtendedOpen((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem('@rhema_sidebar_extended', String(next));
      } catch {}
      return next;
    });
  };

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    try {
      const savedScroll = sessionStorage.getItem('@rhema_sidebar_scroll');
      if (savedScroll !== null) {
        nav.scrollTop = Number(savedScroll) || 0;
      }
    } catch {}
  }, []);

  useEffect(() => {
    const el = activeLinkRef.current;
    const nav = navRef.current;
    if (!el || !nav) return;
    const elRect = el.getBoundingClientRect();
    const navRect = nav.getBoundingClientRect();
    if (elRect.top < navRect.top || elRect.bottom > navRect.bottom) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [pathname]);

  const handleNavScroll = () => {
    if (navRef.current) {
      try {
        sessionStorage.setItem('@rhema_sidebar_scroll', String(navRef.current.scrollTop));
      } catch {}
    }
  };

  return (
    <aside
      className={`bg-[#071D2E] dark:bg-[#05121D] text-white flex flex-col transition-all duration-300 border-r border-slate-800/80 ${
        collapsed ? 'w-20' : 'w-64'
      } h-screen sticky top-0 select-none overflow-hidden`}
    >
      {/* Top Branding Header */}
      <div className="p-3.5 border-b border-white/10 flex flex-col items-center relative shrink-0">
        <button
          type="button"
          onClick={onToggle}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute right-3 top-4 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

        {!collapsed ? (
          <div className="flex flex-col items-center text-center mt-1">
            {/* Gold Cross & Bible Emblem */}
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-center text-amber-300 shadow-inner mb-2.5">
              <svg className="w-7 h-7 text-[#E5C158]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2v9M8 5h8" strokeLinecap="round" />
                <path d="M2 17l4.5-2 5.5 2 5.5-2 4.5 2v-8l-4.5 2-5.5-2-5.5 2-4.5-2z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className="font-serif font-extrabold text-lg text-white tracking-wide">
              Rhema Web
            </h1>
            <p className="text-[11px] font-medium text-amber-300/80 tracking-wider uppercase mt-0.5">
              Christian Ministry
            </p>

            {/* Subtle Gold Divider with Ornament */}
            <div className="flex items-center gap-2 w-32 my-2 opacity-60">
              <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-amber-400" />
              <div className="w-1.5 h-1.5 rotate-45 bg-amber-300" />
              <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-amber-400" />
            </div>
          </div>
        ) : (
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-center text-amber-300 mt-2">
            <svg className="w-6 h-6 text-[#E5C158]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v9M8 5h8" strokeLinecap="round" />
              <path d="M2 17l4.5-2 5.5 2 5.5-2 4.5 2v-8l-4.5 2-5.5-2-5.5 2-4.5-2z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        )}
      </div>

      {/* Navigation List */}
      <nav
        ref={navRef}
        onScroll={handleNavScroll}
        className="flex-1 py-2.5 px-3 space-y-0.5 overflow-y-auto scrollbar-thin"
      >
        {MAIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            (item.href === '/dashboard' && pathname === '/dashboard') ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.key}
              href={item.href}
              ref={isActive ? activeLinkRef : undefined}
              className={`flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
                collapsed ? 'justify-center px-2' : ''
              } ${
                isActive
                  ? 'bg-gradient-to-r from-[#E9AD27] to-[#F6C853] text-[#071D2E] font-bold shadow-md shadow-amber-950/30'
                  : 'text-slate-200 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon
                size={18}
                className={`shrink-0 ${isActive ? 'text-[#071D2E]' : 'text-slate-200'}`}
              />
              {!collapsed && <span>{getLabel(item)}</span>}
            </Link>
          );
        })}

        {/* More Ministries Section */}
        <div className="pt-2">
          {!collapsed ? (
            <button
              type="button"
              onClick={handleToggleExtended}
              className="w-full flex items-center justify-between px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-amber-400/80 hover:text-amber-300 hover:bg-white/5 rounded-lg transition-colors"
            >
              <span>{language !== 'en' ? t('home.quickMinistries') : 'More Ministries'}</span>
              {extendedOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            <div className="h-[1px] bg-white/10 my-2" />
          )}

          {(extendedOpen || collapsed) && (
            <div className={`space-y-1 ${!collapsed ? 'pl-1 pt-1' : ''}`}>
              {EXTENDED_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    ref={isActive ? activeLinkRef : undefined}
                    onMouseEnter={() => {
                      if (item.href === '/matrimony') {
                        import('@/lib/matrimonyApi')
                          .then((m) => {
                            m.webMatrimonyApi.getHomeSummary().catch(() => {});
                          })
                          .catch(() => {});
                      }
                    }}
                    title={collapsed ? item.name : undefined}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                      collapsed ? 'justify-center px-2' : ''
                    } ${
                      isActive
                        ? 'bg-gradient-to-r from-[#E9AD27] to-[#F6C853] text-[#071D2E] font-bold shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon
                      size={16}
                      className={`shrink-0 ${isActive ? 'text-[#071D2E]' : 'text-slate-300'}`}
                    />
                    {!collapsed && <span>{getLabel(item)}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

      </nav>

      {/* Fixed Bottom Admin Console (always visible) */}
      {isAdmin && (
        <div className="shrink-0 p-3 border-t border-white/10 bg-[#071D2E] dark:bg-[#05121D]">
          <Link
            href="/admin"
            title={collapsed ? 'Admin Console' : undefined}
            className={`flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              collapsed ? 'justify-center px-2' : ''
            } ${
              pathname.startsWith('/admin')
                ? 'bg-amber-600 text-white shadow-md'
                : 'text-amber-300 hover:text-amber-200 bg-white/5 hover:bg-white/10'
            }`}
          >
            <Shield size={18} className="shrink-0" />
            {!collapsed && <span>{language !== 'en' ? t('nav.adminView') : 'Admin Console'}</span>}
          </Link>
        </div>
      )}
    </aside>
  );
}
