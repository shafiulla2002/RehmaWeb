'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/firebase';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  arrayUnion,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import {
  HeartHandshake,
  Search,
  Heart,
  Clock,
  CheckCircle2,
  BookOpen,
  Send,
  Shield,
  Lock,
  RefreshCw,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const PRAYER_CATEGORIES = [
  { id: 'Pray for Me', label: 'Pray for Me' },
  { id: 'Pray for Family', label: 'Pray for Family' },
  { id: 'Pray for Healing', label: 'Pray for Healing' },
  { id: 'Pray for Peace & Strength', label: 'Pray for Peace & Strength' },
  { id: 'Other', label: 'Other' },
];

interface PrayerReply {
  id?: string;
  author: string;
  body: string;
  date: string;
}

interface PrayerRequestItem {
  id: string;
  authorId?: string;
  contactId?: string;
  authorName: string;
  isAnonymous?: boolean;
  category: string;
  title?: string;
  body: string;
  isPublic?: boolean;
  isAnswered?: boolean;
  isClosed?: boolean;
  status?: string;
  prayerCount: number;
  prayedBy?: string[];
  prayedNames?: string[];
  bibleVerse?: string;
  verseReference?: string;
  verseText?: string;
  verseTextTe?: string;
  lastAdminResponse?: string;
  lastAdminName?: string;
  replies?: PrayerReply[];
  createdAtMs: number;
  timeLabel: string;
}

function parseTsMs(val: any): number {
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

function stripStrongsNumbers(text?: string): string {
  if (!text) return '';
  return text
    .replace(/([A-Za-z.,;:!?'"’”\)])\d+/g, '$1')
    .replace(/\b\d{3,5}\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatRelTime(tsMs: number): string {
  if (!tsMs) return 'Recently';
  const mins = Math.max(0, Math.floor((Date.now() - tsMs) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(tsMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function PrayerWallPage() {
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<'my_requests' | 'public_wall'>('my_requests');
  const [prayers, setPrayers] = useState<PrayerRequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter states for Public Wall
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Submit Prayer Form (matching Mobile PrayerForm)
  const [category, setCategory] = useState<string>('Pray for Me');
  const [prayerInput, setPrayerInput] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  // Owner reply & expand states
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [submittingReplyId, setSubmittingReplyId] = useState<string | null>(null);
  const [expandedPrayingMap, setExpandedPrayingMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const colRef = collection(db, 'Rhema Church', 'rhema', 'prayerRequests');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const list: PrayerRequestItem[] = [];
        snap.forEach((d) => {
          const data = d.data() as any;
          const tsMs = parseTsMs(data.createdAt || data.submittedAt || data.timestamp);
          const statusStr = String(data.status || '').toLowerCase();
          const isAnswered = Boolean(data.isAnswered) || statusStr === 'answered' || statusStr === 'approved';
          const isClosed = Boolean(data.isClosed) || statusStr === 'closed' || statusStr === 'rejected';
          list.push({
            id: d.id,
            authorId: data.authorId || data.uid || '',
            contactId: data.contactId || data.memberId || '',
            authorName: data.isAnonymous ? 'Anonymous' : data.authorName || data.memberName || 'Church Member',
            isAnonymous: Boolean(data.isAnonymous),
            category: data.category || 'Pray for Me',
            title: data.title || '',
            body: data.body || data.request || data.description || data.prayerText || '',
            isPublic: data.isPublic !== false,
            isAnswered,
            isClosed,
            status: data.status || (isAnswered ? 'Answered' : 'Pending'),
            prayerCount: Number(data.prayCount ?? data.prayerCount ?? data.amenCount ?? 0),
            prayedBy: Array.isArray(data.prayedBy) ? data.prayedBy : [],
            prayedNames: Array.isArray(data.prayedByNames)
              ? data.prayedByNames
              : Array.isArray(data.prayedNames)
              ? data.prayedNames
              : [],
            bibleVerse: data.bibleVerse || '',
            verseReference: data.verseReference || '',
            verseText: stripStrongsNumbers(data.verseText || ''),
            verseTextTe: stripStrongsNumbers(data.verseTextTe || ''),
            lastAdminResponse: data.lastAdminResponse || '',
            lastAdminName: data.lastAdminName || 'Pastoral Team',
            replies: Array.isArray(data.replies) ? data.replies : [],
            createdAtMs: tsMs,
            timeLabel: formatRelTime(tsMs),
          });
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setPrayers(list);
        setLoading(false);
      },
      (err) => {
        console.warn('[PrayerWall] Firestore listener error:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const currentUid = user?.uid || profile?.uid || '';

  const myPrayers = useMemo(() => {
    if (!currentUid) return [];
    return prayers.filter((p) => p.contactId === currentUid || p.authorId === currentUid);
  }, [prayers, currentUid]);

  const publicPrayers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return prayers.filter((p) => {
      if (!p.isPublic || !p.isAnswered || p.isClosed) return false;
      if (selectedCategory !== 'All') {
        const catLow = p.category.toLowerCase();
        const selLow = selectedCategory.toLowerCase();
        if (catLow !== selLow && !catLow.startsWith(selLow)) return false;
      }
      if (q) {
        return (
          p.body.toLowerCase().includes(q) ||
          (p.title || '').toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [prayers, selectedCategory, searchQuery]);

  const displayedList = activeTab === 'my_requests' ? myPrayers : publicPrayers;

  const handleSubmitPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prayerInput.trim()) return;
    setIsSubmitting(true);
    setSubmitBanner(null);

    try {
      await addDoc(collection(db, 'Rhema Church', 'rhema', 'prayerRequests'), {
        authorId: currentUid || 'guest',
        contactId: profile?.uid || currentUid || 'guest',
        authorName: isAnonymous ? 'Anonymous' : profile?.fullName || 'Church Member',
        isAnonymous,
        isPublic,
        category,
        title: category,
        body: prayerInput.trim(),
        description: prayerInput.trim(),
        status: 'Pending',
        isAnswered: false,
        isClosed: false,
        prayCount: 1,
        prayerCount: 1,
        prayedBy: currentUid ? [currentUid] : [],
        prayedByNames: [isAnonymous ? 'Anonymous' : profile?.fullName || 'Church Member'],
        replies: [],
        createdAt: serverTimestamp(),
      });

      setPrayerInput('');
      setIsAnonymous(false);
      setSubmitBanner('Your prayer request has been submitted to the pastoral team.');
      setTimeout(() => setSubmitBanner(null), 4000);
    } catch (err) {
      console.error('Failed to submit prayer request:', err);
      setSubmitBanner('Unable to submit prayer request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePray = async (item: PrayerRequestItem) => {
    if (!currentUid) return;
    const hasPrayed = item.prayedBy?.includes(currentUid);
    if (hasPrayed) return;

    try {
      await updateDoc(doc(db, 'Rhema Church', 'rhema', 'prayerRequests', item.id), {
        prayCount: increment(1),
        prayerCount: increment(1),
        prayedBy: arrayUnion(currentUid),
        prayedByNames: arrayUnion(profile?.fullName || 'Church Member'),
      });
    } catch (err) {
      console.warn('Unable to increment prayer count:', err);
    }
  };

  const handleDeletePrayer = async (prayerId: string) => {
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'prayerRequests', prayerId));
    } catch (err) {
      console.warn('Unable to delete prayer request:', err);
    }
  };

  const handleReplySubmit = async (prayerId: string) => {
    const text = (replyInputs[prayerId] || '').trim();
    if (!text) return;
    setSubmittingReplyId(prayerId);
    try {
      await updateDoc(doc(db, 'Rhema Church', 'rhema', 'prayerRequests', prayerId), {
        replies: arrayUnion({
          id: `reply_${Date.now()}`,
          author: profile?.fullName || 'Member',
          body: text,
          date: new Date().toISOString(),
        }),
      });
      setReplyInputs((prev) => ({ ...prev, [prayerId]: '' }));
    } catch (err) {
      console.error('Failed to post reply:', err);
    } finally {
      setSubmittingReplyId(null);
    }
  };

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E8F3EC] dark:bg-emerald-950/60 text-[#1E6F43] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <HeartHandshake size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold font-serif text-[#18221B] dark:text-white tracking-tight">
                {t('prayer.title')}
              </h1>
              <p className="text-xs text-[#5C665F] dark:text-slate-400">
                {language === 'en' ? 'Submit prayer requests & stand in intercession with your church family' : t('prayer.subtitle')}
              </p>
            </div>
          </div>

          {activeTab === 'public_wall' && (
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={language === 'en' ? 'Search prayer requests...' : `${t('common.search')}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-xs rounded-full pl-9 pr-4 py-2 text-[#18221B] dark:text-white focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* Mobile Segmented Tabs (My Prayers / Prayer Wall) */}
        <div className="bg-[#F1F5F9] dark:bg-[#18181B] border border-[#E2E8F0] dark:border-[#27272A] rounded-2xl p-1 flex items-center gap-1 max-w-md">
          <button
            type="button"
            onClick={() => setActiveTab('my_requests')}
            className={`flex-1 py-2 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'my_requests'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {language === 'en' ? 'My Prayers' : t('prayer.myPrayers')} ({myPrayers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('public_wall')}
            className={`flex-1 py-2 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'public_wall'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {language === 'en' ? 'Prayer Wall' : t('prayer.title')} ({publicPrayers.length})
          </button>
        </div>

        {/* Inline Prayer Request Form (Matching Mobile PrayerForm) */}
        {activeTab === 'my_requests' && (
          <form
            onSubmit={handleSubmitPrayer}
            className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#18221B] dark:text-white">
                {language === 'en' ? 'Submit a Prayer Request' : t('prayer.requestPrayer')}
              </h2>
              <span className="text-[11px] font-semibold text-[#1E6F43] dark:text-emerald-400 flex items-center gap-1">
                <Shield size={12} />
                <span>Pastoral Care</span>
              </span>
            </div>

            {submitBanner && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 size={15} />
                <span>{submitBanner}</span>
              </div>
            )}

            {/* Category Selector Pills */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#5C665F] dark:text-slate-400">
                {t('prayer.selectCategory')}
              </label>
              <div className="flex flex-wrap gap-2">
                {PRAYER_CATEGORIES.map((cat) => {
                  const isCatSelected = category === cat.id;
                  const catKeyMap: Record<string, string> = {
                    'Pray for me': 'prayer.categories.prayForMe',
                    'Pray for my family': 'prayer.categories.prayForFamily',
                    'Pray for healing': 'prayer.categories.prayForHealing',
                    'Pray for peace and strength': 'prayer.categories.prayForPeaceAndStrength',
                    'Other (if necessary)': 'prayer.categories.other',
                  };
                  const label = language !== 'en' && catKeyMap[cat.id] ? t(catKeyMap[cat.id]) : cat.label;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        isCatSelected
                          ? 'bg-[#1E6F43] text-white border-[#1E6F43] shadow-xs'
                          : 'bg-[#FBF9F4] dark:bg-[#0E1520] text-[#18221B] dark:text-slate-300 border-[#EBE6DC] dark:border-[#222F3E] hover:border-[#1E6F43]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detailed Request */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#5C665F] dark:text-slate-400">
                {t('prayer.detailedRequest')}
              </label>
              <textarea
                rows={3}
                value={prayerInput}
                onChange={(e) => setPrayerInput(e.target.value)}
                placeholder={language === 'en' ? 'Share how our pastors and church family can pray for you...' : t('prayer.requestPlaceholder')}
                className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-2xl p-3.5 text-sm text-[#18221B] dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#1E6F43]/40 resize-none"
                required
              />
            </div>

            {/* Toggles + Submit */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#18221B] dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="rounded accent-[#1E6F43]"
                  />
                  <span>{language === 'en' ? 'Share on Public Prayer Wall' : t('prayer.publicToggle')}</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer text-[#18221B] dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="rounded accent-[#1E6F43]"
                  />
                  <Lock size={12} />
                  <span>{t('prayer.postAnonymously')}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !prayerInput.trim()}
                className="px-5 py-2.5 rounded-2xl bg-[#1E6F43] hover:bg-[#175835] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                {isSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                <span>{language === 'en' ? 'Submit Prayer Request' : t('prayer.submitPrayer')}</span>
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Chips on Public Wall */}
        {activeTab === 'public_wall' && (
          <div className="flex flex-wrap gap-2">
            {['All', ...PRAYER_CATEGORIES.map((c) => c.id)].map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-[#0F172A] dark:border-white'
                      : 'bg-white dark:bg-[#131C27] text-slate-600 dark:text-slate-300 border-[#EBE6DC] dark:border-[#222F3E] hover:border-slate-400'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Prayer Cards List */}
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Connecting to Prayer Wall...</div>
        ) : displayedList.length === 0 ? (
          <div className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-10 text-center space-y-2">
            <HeartHandshake size={32} className="mx-auto text-slate-400" />
            <h3 className="text-sm font-bold text-[#18221B] dark:text-white">
              {activeTab === 'my_requests' ? t('prayer.noPrayers') : t('prayer.noPrayers')}
            </h3>
            <p className="text-xs text-[#5C665F] dark:text-slate-400">
              {activeTab === 'my_requests'
                ? 'Use the form above to share a prayer request with our pastoral team.'
                : 'Try selecting All categories or clearing your search.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedList.map((item) => {
              const isOwner = Boolean(currentUid && (item.contactId === currentUid || item.authorId === currentUid));
              const hasPrayed = Boolean(currentUid && item.prayedBy?.includes(currentUid));
              const initial = (item.authorName || 'M').trim().charAt(0).toUpperCase();
              const isExpanded = Boolean(expandedPrayingMap[item.id]);

              return (
                <div
                  key={item.id}
                  className={`bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3 ${
                    item.isAnswered ? 'border-l-4 border-l-[#16A34A]' : ''
                  }`}
                >
                  {/* Card Top Row (Avatar + Name + Category + Status + Owner Delete) */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-extrabold shrink-0 ${
                          item.isAnswered ? 'bg-[#16A34A]' : 'bg-[#7C3AED]'
                        }`}
                      >
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#18221B] dark:text-white truncate">
                          {item.authorName}
                        </div>
                        <div className="text-[11px] text-[#5C665F] dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                          <span>{item.timeLabel}</span>
                          <span>·</span>
                          <span className="font-semibold text-[#1E6F43] dark:text-emerald-400">{item.category}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          item.isAnswered
                            ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {item.isAnswered ? '✨ Answered' : 'Awaiting Response'}
                      </span>

                      {isOwner && (
                        <button
                          type="button"
                          title="Delete prayer request"
                          onClick={() => handleDeletePrayer(item.id)}
                          className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Prayer Body */}
                  <p className="text-sm text-[#18221B] dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {item.body}
                  </p>

                  {/* Pastoral Bible Verse Card (if attached) */}
                  {(item.bibleVerse || item.verseReference) && (
                    <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                        <BookOpen size={13} />
                        <span>{item.bibleVerse || item.verseReference}</span>
                      </div>
                      {item.verseText && (
                        <p className="text-xs italic text-amber-950 dark:text-amber-100 leading-relaxed">
                          &ldquo;{item.verseText}&rdquo;
                        </p>
                      )}
                      {item.verseTextTe && item.verseTextTe.trim() !== (item.verseText || '').trim() && (
                        <p className="text-xs italic text-amber-900 dark:text-amber-200 leading-relaxed">
                          &ldquo;{item.verseTextTe}&rdquo;
                        </p>
                      )}
                    </div>
                  )}

                  {/* Admin / Pastoral Replies */}
                  {item.isAnswered && (
                    (item.replies && item.replies.length > 0) ? (
                      <div className="space-y-2 pt-1">
                        {item.replies.map((reply, idx) => (
                          <div
                            key={reply.id || idx}
                            className="rounded-2xl bg-[#F0FDF4] dark:bg-emerald-950/30 border-l-4 border-[#16A34A] p-3.5 space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-extrabold text-[#15803D] dark:text-emerald-400">
                                🙏 {reply.author}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {new Date(reply.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                            <p className="text-xs text-[#166534] dark:text-emerald-100 leading-relaxed">
                              {reply.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : item.lastAdminResponse ? (
                      <div className="rounded-2xl bg-[#F0FDF4] dark:bg-emerald-950/30 border-l-4 border-[#16A34A] p-3.5 space-y-1">
                        <div className="text-xs font-extrabold text-[#15803D] dark:text-emerald-400">
                          🙏 {item.lastAdminName || 'Pastoral Team'}
                        </div>
                        <p className="text-xs text-[#166534] dark:text-emerald-100 leading-relaxed">
                          {item.lastAdminResponse}
                        </p>
                      </div>
                    ) : null
                  )}

                  {/* Footer Actions: I'm Praying + Expand Members Praying */}
                  <div className="flex items-center justify-between pt-2 border-t border-[#F0EDE6] dark:border-[#222F3E]">
                    <button
                      type="button"
                      onClick={() => handleTogglePray(item)}
                      disabled={hasPrayed}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        hasPrayed
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                          : 'bg-[#FBF9F4] dark:bg-[#0E1520] text-[#18221B] dark:text-slate-200 border border-[#EBE6DC] dark:border-[#222F3E] hover:border-rose-400'
                      }`}
                    >
                      <Heart size={13} className={hasPrayed ? 'fill-current' : ''} />
                      <span>{hasPrayed ? 'Prayed' : "I'm Praying"} · {item.prayerCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedPrayingMap((prev) => ({ ...prev, [item.id]: !isExpanded }))}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white cursor-pointer"
                    >
                      <span>Members Praying</span>
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="rounded-2xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] p-3 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                        Members Praying
                      </div>
                      {item.prayedNames && item.prayedNames.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {item.prayedNames.map((name, nIdx) => (
                            <span
                              key={nIdx}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-xs font-semibold text-[#18221B] dark:text-white"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-[#1E6F43]" />
                              <span>{name}</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs italic text-slate-400">
                          Be the first to pray for this request.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Owner Reply Box (when answered) */}
                  {isOwner && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={replyInputs[item.id] || ''}
                        onChange={(e) => setReplyInputs((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        disabled={!item.isAnswered}
                        placeholder={
                          item.isAnswered ? 'Write a thank you or comment...' : 'Awaiting Admin response...'
                        }
                        className="flex-1 bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3 py-2 text-xs text-[#18221B] dark:text-white disabled:opacity-60 focus:outline-hidden"
                      />
                      <button
                        type="button"
                        onClick={() => handleReplySubmit(item.id)}
                        disabled={!item.isAnswered || !(replyInputs[item.id] || '').trim() || submittingReplyId === item.id}
                        className="px-4 py-2 rounded-xl bg-[#1E6F43] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Post
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
