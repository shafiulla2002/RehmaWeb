'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { useAuth, UserRole } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { db } from '@/lib/firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  Search,
  Bell,
  Sun,
  Moon,
  Laptop,
  Menu,
  X,
  Heart,
  QrCode,
  User as UserIcon,
  CheckCircle2,
  Home,
  Sparkles,
  BookOpen,
  HeartHandshake,
  Shield,
} from 'lucide-react';

interface Props {
  children: React.ReactNode;
  requireAuth?: boolean;
  allowedRoles?: UserRole[];
}

export function AppShell({
  children,
  requireAuth = true,
  allowedRoles = ['member', 'admin', 'superadmin'],
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeModal, setActiveModal] = useState<'giving' | 'attendance' | 'profile' | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [avatarError, setAvatarError] = useState(false);

  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, role, signOut } = useAuth();
  const { language, setLanguage, availableLanguages, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  const avatarUrl = !avatarError
    ? profile?.profilePhoto || profile?.photoURL || user?.photoURL || ''
    : '';

  useEffect(() => {
    setAvatarError(false);
  }, [profile?.profilePhoto, profile?.photoURL, user?.photoURL]);

  useEffect(() => {
    const uid = user?.uid || profile?.uid || '';
    const phoneDigits = (profile?.phone || user?.phoneNumber || '').replace(/\D/g, '').slice(-10);
    const storageKey = uid ? `@rhema_read_notifications_${uid}` : '@rhema_read_notifications_guest';
    const deletedKey = uid ? `@rhema_deleted_notifications_${uid}` : '@rhema_deleted_notifications_guest';

    const colRef = collection(db, 'Rhema Church', 'rhema', 'notifications');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        let readIds: string[] = [];
        let deletedIds: string[] = [];
        try {
          const r = localStorage.getItem(storageKey);
          if (r) readIds = JSON.parse(r);
          const d = localStorage.getItem(deletedKey);
          if (d) deletedIds = JSON.parse(d);
        } catch {}

        let count = 0;
        snap.docs.forEach((docSnap) => {
          if (deletedIds.includes(docSnap.id)) return;
          const data = docSnap.data() as Record<string, unknown>;
          const typeStr = String(data.type || '').toLowerCase();
          const isAdminAlert =
            data.targetRole === 'admin' ||
            typeStr.endsWith('_admin') ||
            typeStr === 'admin_roster_alert';
          if (isAdminAlert) return;

          const targetId = String(data.targetMemberId || data.memberId || data.targetUid || '');
          const targetPhone = String(data.targetPhone || '').replace(/\D/g, '').slice(-10);
          const isBroadcast = !targetId || targetId === 'all' || targetId === 'all_members';
          const idMatch = Boolean(uid && targetId === uid);
          const phoneMatch = Boolean(phoneDigits && targetPhone && targetPhone === phoneDigits);
          if (!isBroadcast && !idMatch && !phoneMatch) return;

          const readBy = Array.isArray(data.readBy) ? (data.readBy as string[]) : [];
          const isRead =
            Boolean(data.isRead && targetId === uid) ||
            (uid ? readBy.includes(uid) : false) ||
            readIds.includes(docSnap.id);

          if (!isRead) count++;
        });
        setUnreadCount(count);
      },
      () => {
        setUnreadCount(0);
      }
    );

    return () => unsub();
  }, [user?.uid, user?.phoneNumber, profile?.uid, profile?.phone]);

  const isAdmin = role === 'admin' || role === 'superadmin';

  // Breadcrumb path title computation
  const getPageTitle = () => {
    const isEn = language === 'en';
    if (pathname.includes('/dashboard')) return isEn ? 'Dashboard' : t('nav.home');
    if (pathname.includes('/bible')) return isEn ? 'Bible Workspace' : t('bible.bibleTitle');
    if (pathname.includes('/sermons')) return isEn ? 'Sermons Library' : t('sermons.title');
    if (pathname.includes('/songs')) return isEn ? 'Worship Songbook' : t('songs.title');
    if (pathname.includes('/events')) return isEn ? 'Church Events' : t('events.title');
    if (pathname.includes('/prayer')) return isEn ? 'Prayer Wall' : t('prayer.title');
    if (pathname.includes('/giving')) return isEn ? 'Kingdom Giving' : t('giving.title');
    if (pathname.includes('/attendance')) return isEn ? 'Attendance Hub' : t('nav.attendance');
    if (pathname.includes('/notes')) return isEn ? 'Personal Notes Studio' : t('memberNotes.title');
    if (pathname.includes('/quiz')) return isEn ? 'Bible Quiz Hub' : t('home.quickBibleQuiz');
    if (pathname.includes('/care-cells')) return 'Care Cell Portal';
    if (pathname.includes('/service-duties/live-hud')) return 'LiveStageHUD Stage View';
    if (pathname.includes('/service-duties')) return isEn ? 'Service Roster' : t('nav.serviceRoster');
    if (pathname.includes('/testimonies')) return isEn ? 'Testimonies of Praise' : t('nav.testimonies');
    if (pathname.includes('/volunteering')) return 'Church Volunteering';
    if (pathname.includes('/jobs')) return 'Job Circle & Ministry';
    if (pathname.includes('/baptism')) return 'Water Baptism Portal';
    if (pathname.includes('/testimonies')) return isEn ? 'Testimonies' : t('nav.testimonies');
    if (pathname.includes('/matrimony')) return isEn ? 'Rhema Matrimony' : t('nav.matrimony');
    if (pathname.includes('/kids')) return isEn ? 'Rhema Kids' : t('nav.kidsMinistry');
    if (pathname.includes('/online-meetings')) return isEn ? 'Online Sanctuary & Live' : t('meetings.title');
    if (pathname.includes('/celebrations')) return isEn ? 'Celebrations & Blessings' : t('home.liveCelebrations');
    if (pathname.includes('/gallery')) return isEn ? 'Church Photo Gallery' : t('gallery.title');
    if (pathname.includes('/notifications')) return isEn ? 'Notifications & Broadcasts' : t('updates.title');
    if (pathname.includes('/profile')) return isEn ? 'Member Profile & Settings' : t('profile.title');
    if (pathname.includes('/verse')) return isEn ? 'Daily Verse' : t('nav.dailyVerse');
    if (pathname.includes('/promises')) return isEn ? 'Daily Promises' : t('nav.promise');
    if (pathname.includes('/admin')) return isEn ? 'Admin Console' : t('nav.adminView');
    return isEn ? 'Dashboard' : t('nav.home');
  };

  useEffect(() => {
    const onOpenDrawer = () => setMobileOpen(true);
    window.addEventListener('rhema:open-member-drawer', onOpenDrawer);
    return () => window.removeEventListener('rhema:open-member-drawer', onOpenDrawer);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setMobileSearchOpen(false);
    // Route search query to Bible or Sermons or Songs based on content
    router.push(`/sermons?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const memberMobileTabs = [
    { key: 'home', href: '/dashboard', label: t('nav.home'), icon: Home },
    { key: 'promise', href: '/promises', label: t('nav.promise'), icon: Sparkles },
    { key: 'bible', href: '/bible', label: t('nav.bible'), icon: BookOpen },
    { key: 'prayer', href: '/prayer', label: t('nav.prayer'), icon: HeartHandshake },
    { key: 'profile', href: '/profile', label: t('nav.profile'), icon: UserIcon },
  ];

  return (
    <ProtectedRoute requireAuth={requireAuth} allowedRoles={allowedRoles}>
      <div className="flex min-h-screen overflow-x-clip bg-[#F7F5EE] dark:bg-[#0D141D] text-[#18221B] dark:text-[#F1F5F9] font-sans transition-colors duration-200">
        {/* Mobile Backdrop Overlay */}
        {mobileOpen && (
          <div
            className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-xs transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Desktop Sidebar (Dark Navy) */}
        <div className="hidden md:flex flex-shrink-0 sticky top-0 h-screen z-20">
          <Sidebar
            collapsed={collapsed}
            onToggle={() => setCollapsed(!collapsed)}
            onOpenModal={(modal) => setActiveModal(modal)}
          />
        </div>

        {/* Mobile Sidebar (Dark Navy Drawer) */}
        {mobileOpen && (
          <div className="fixed left-0 top-0 z-40 md:hidden h-full shadow-2xl">
            <Sidebar
              collapsed={false}
              onToggle={() => setMobileOpen(false)}
              onOpenModal={(modal) => {
                setMobileOpen(false);
                setActiveModal(modal);
              }}
            />
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Bar (hidden on mobile /dashboard because Mobile Home renders its own native peach hero) */}
          <header
            className={`${
              pathname === '/dashboard' ? 'hidden md:block ' : ''
            }sticky top-0 z-20 bg-[#F7F5EE]/95 dark:bg-[#0D141D]/95 backdrop-blur-md border-b border-[#EBE6DC] dark:border-[#222F3E] px-3 sm:px-6 py-2 sm:py-2.5 transition-colors`}
          >
            <div className="flex items-center justify-between gap-2 md:gap-3">
              {/* Left: Mobile Toggle & Breadcrumb */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="md:hidden p-1.5 rounded-lg hover:bg-[#EBE6DC] dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shrink-0"
                  aria-label="Open navigation menu"
                >
                  <Menu size={20} />
                </button>

                <div className="flex items-center gap-1.5 text-xs text-[#5C665F] dark:text-slate-400 font-medium min-w-0">
                  <span className="text-sm hidden sm:inline">🏠</span>
                  <Link href="/dashboard" className="hidden sm:inline hover:text-[#1E6F43] transition-colors shrink-0">
                    {language !== 'en' ? t('nav.memberView') : 'Member Portal'}
                  </Link>
                  <span className="hidden sm:inline">/</span>
                  <span className="font-bold text-sm sm:text-xs text-[#18221B] dark:text-white truncate">
                    {getPageTitle()}
                  </span>
                </div>
              </div>

              {/* Middle: Universal Search Bar (Desktop inline) */}
              <div className="hidden md:block flex-1 max-w-md mx-auto w-full">
                <form onSubmit={handleSearchSubmit} className="relative">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={language === 'en' ? 'Search Bible, sermons, songs, events...' : `${t('common.search')}...`}
                    className="w-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-full pl-9 pr-4 py-1.5 text-xs text-[#18221B] dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-[#1E6F43] shadow-xs transition-all"
                  />
                </form>
              </div>

              {/* Right: Controls & Profile */}
              <div className="flex items-center gap-1.5 sm:gap-2.5 justify-end shrink-0">
                {/* Mobile Search Toggle */}
                <button
                  type="button"
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  title={t('common.search')}
                  aria-label={t('common.search')}
                  className="md:hidden p-1.5 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-600 dark:text-slate-300 hover:bg-[#E8F3EC] transition-all shadow-xs"
                >
                  {mobileSearchOpen ? <X size={15} /> : <Search size={15} />}
                </button>

                {/* 7 Regional Languages Selector */}
                <div className="relative">
                  <select
                    aria-label="Select language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as any)}
                    className="max-w-[92px] sm:max-w-none bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-full px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs focus:outline-hidden cursor-pointer truncate"
                  >
                    {availableLanguages.map((l) => (
                      <option key={l.code} value={l.code}>
                        🌐 {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sun / Moon Theme Toggle */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
                  className="p-1.5 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-600 dark:text-amber-400 hover:bg-[#E8F3EC] transition-all shadow-xs"
                >
                  {theme === 'light' ? <Sun size={15} className="text-amber-500" /> : <Moon size={15} />}
                </button>

                {/* Notifications Bell */}
                <Link
                  href="/notifications"
                  title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications & Updates'}
                  className="relative p-1.5 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-600 dark:text-slate-300 hover:bg-[#E8F3EC] transition-all shadow-xs"
                >
                  <Bell size={15} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-extrabold flex items-center justify-center">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>

                {/* Compact Admin Shortcut on Mobile (< sm) for Admins */}
                {isAdmin && (
                  <Link
                    href="/admin"
                    title={language !== 'en' ? t('nav.adminView') : 'Admin View'}
                    aria-label={language !== 'en' ? t('nav.adminView') : 'Admin View'}
                    className="sm:hidden p-1.5 rounded-full bg-[#0B192C] text-[#E5C158] border border-amber-400/40 shadow-xs"
                  >
                    <Shield size={14} />
                  </Link>
                )}

                {/* Member Avatar */}
                <div
                  onClick={() => setActiveModal('profile')}
                  title={profile?.fullName || 'View Profile'}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-700 text-white font-bold text-xs flex items-center justify-center cursor-pointer shadow-xs border border-white/40 ring-1 ring-[#1E6F43] overflow-hidden shrink-0"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={profile?.fullName || 'Profile'}
                      className="w-full h-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <span>{profile?.fullName ? profile.fullName.charAt(0).toUpperCase() : 'S'}</span>
                  )}
                </div>

                {/* Admin View Button (Navigates to /admin) */}
                <Link
                  href="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-white dark:bg-slate-900 text-[#18221B] dark:text-white text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-xs"
                >
                  <Laptop size={13} className="text-slate-600 dark:text-slate-300" />
                  <span>{language !== 'en' ? t('nav.adminView') : 'Admin View'}</span>
                </Link>
              </div>
            </div>

            {/* Expandable Mobile Search Bar */}
            {mobileSearchOpen && (
              <form onSubmit={handleSearchSubmit} className="md:hidden relative mt-2">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={language === 'en' ? 'Search Bible, sermons, songs, events...' : `${t('common.search')}...`}
                  className="w-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-full pl-9 pr-4 py-2 text-xs text-[#18221B] dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-[#1E6F43] shadow-xs transition-all"
                />
              </form>
            )}
          </header>

          {/* Page Body */}
          <main
            className={`flex-1 ${
              pathname === '/dashboard'
                ? 'px-0 pt-0 pb-24 md:p-6 md:pb-7 lg:p-7'
                : 'px-3.5 pt-3.5 pb-24 sm:p-6 md:pb-7 lg:p-7'
            } max-w-7xl w-full mx-auto`}
          >
            {children}
          </main>

          {/* Mobile App-Aligned Edge-to-Edge Capsule Bottom Tab Navigation (< md only) */}
          <nav
            aria-label="Member mobile navigation"
            className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#09090B]/95 backdrop-blur-md border-t border-slate-200 dark:border-zinc-800 shadow-[0_-4px_20px_rgba(11,25,44,0.08)]"
          >
            <div className="grid grid-cols-5 h-[62px] px-1.5 items-center">
              {memberMobileTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive =
                  pathname === tab.href ||
                  (tab.href !== '/dashboard' && pathname?.startsWith(`${tab.href}/`));
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    className="flex flex-col items-center justify-center h-full transition-all"
                  >
                    {isActive ? (
                      <div className="flex flex-col items-center justify-center gap-0.5 bg-[#0F766E] dark:bg-[#1F242D] text-white rounded-full px-3.5 py-1.5 shadow-xs">
                        <Icon size={18} strokeWidth={2.4} />
                        <span className="text-[9.5px] font-bold leading-none truncate max-w-[54px]">
                          {tab.label}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200">
                        <Icon size={20} strokeWidth={1.9} />
                        <span className="text-[10px] font-semibold leading-tight truncate max-w-[58px]">
                          {tab.label}
                        </span>
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>

        {/* ONLINE GIVING STEWARDSHIP MODAL */}
        {activeModal === 'giving' && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white dark:bg-[#131C27] rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#EBE6DC] dark:border-[#222F3E] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#1E6F43] flex items-center justify-center">
                    <Heart size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-gray-900 dark:text-white">Kingdom Stewardship</h3>
                    <p className="text-xs text-gray-500">Tithe, Missions &amp; Church Offerings</p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3 text-xs text-gray-600 dark:text-gray-300">
                <p className="leading-relaxed">
                  &ldquo;Each of you should give what you have decided in your heart to give, not reluctantly or under compulsion, for God loves a cheerful giver.&rdquo;
                  <span className="block font-semibold text-gray-800 dark:text-gray-200 mt-1">— 2 Corinthians 9:7</span>
                </p>

                <div className="p-4 rounded-2xl bg-[#F7F5EE] dark:bg-[#0D141D] border border-[#EBE6DC] dark:border-[#222F3E] space-y-2">
                  <div className="flex justify-between font-semibold">
                    <span>Church Bank Transfer (NEFT/IMPS):</span>
                    <span className="text-[#1E6F43]">Active</span>
                  </div>
                  <p className="text-[11px] font-mono text-gray-700 dark:text-gray-300">
                    Account: Rhema Christian Ministry<br />
                    A/C No: 987654321098<br />
                    IFSC: HDFC0001234 (Main Branch)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-full py-2.5 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white font-bold text-xs transition-colors shadow-xs"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* ATTENDANCE CHECK-IN MODAL */}
        {activeModal === 'attendance' && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white dark:bg-[#131C27] rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#EBE6DC] dark:border-[#222F3E] space-y-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
                <QrCode size={28} />
              </div>

              <div>
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Congregation Attendance</h3>
                <p className="text-xs text-gray-500 mt-1">
                  Sunday Service &amp; Fellowship Fellowship Check-in
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-left space-y-1.5 text-xs text-emerald-900 dark:text-emerald-200">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  <span>Sunday Service Verified</span>
                </div>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  Current Attendance Rate: <strong className="text-emerald-700 dark:text-emerald-100">86%</strong> (18 / 21 Gatherings Attended)
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-full py-2.5 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white font-bold text-xs transition-colors shadow-xs"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* MEMBER PROFILE MODAL */}
        {activeModal === 'profile' && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white dark:bg-[#131C27] rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#EBE6DC] dark:border-[#222F3E] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                    <UserIcon size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-gray-900 dark:text-white">Member Profile</h3>
                    <p className="text-xs text-gray-500">Rhema Christian Ministry Account</p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-gray-700 dark:text-gray-200">
                <div className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-800">
                  <span className="text-gray-400">Name:</span>
                  <span className="font-semibold">{profile?.fullName || 'Shafi'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-800">
                  <span className="text-gray-400">Phone:</span>
                  <span className="font-mono">{profile?.phone || '+91 9999999999'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-800">
                  <span className="text-gray-400">Role:</span>
                  <span className="font-bold uppercase text-[#1E6F43]">{role}</span>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={signOut}
                  className="flex-1 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors"
                >
                  Sign Out
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 py-2 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white text-xs font-bold transition-colors shadow-xs"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
