'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { db, storage } from '@/lib/firebase';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  increment,
  arrayUnion,
  serverTimestamp,
} from 'firebase/firestore';
import { ref as storageRef, getDownloadURL } from 'firebase/storage';
import {
  Sparkles,
  Heart,
  PlusCircle,
  CheckCircle2,
  Search,
  X,
  BookOpen,
  Calendar,
  Video,
  Trash2,
  Lock,
  RefreshCw,
} from 'lucide-react';

export interface TestimonyItem {
  id: string;
  memberId: string;
  memberName: string;
  memberPhotoUrl?: string;
  title: string;
  content: string;
  category: string;
  privacy: 'Public' | 'Private';
  status: string;
  testimonyType: 'Written' | 'Video' | 'Mixed';
  videoStoragePath?: string;
  videoUrl?: string;
  scriptureRef?: string;
  amenCount: number;
  amenBy: string[];
  createdAtMs: number;
  dateLabel: string;
}

const CATEGORIES = [
  'All',
  'Healing',
  'Financial Provision',
  'Family & Salvation',
  'Deliverance & Peace',
  'Career & Education',
  'Other',
];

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

export default function TestimoniesPage() {
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const [testimonies, setTestimonies] = useState<TestimonyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'public' | 'mine'>('public');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});

  // Share Testimony Modal
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('Healing');
  const [formPrivacy, setFormPrivacy] = useState<'Public' | 'Private'>('Public');
  const [formScripture, setFormScripture] = useState('');
  const [formContent, setFormContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  useEffect(() => {
    const colRef = collection(db, 'Rhema Church', 'rhema', 'testimonies');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const list: TestimonyItem[] = [];
        snap.forEach((d) => {
          const data = d.data() as any;
          const tsMs = parseTsMs(data.publishedAt || data.createdAt || data.updatedAt);
          list.push({
            id: d.id,
            memberId: data.memberId || data.uid || '',
            memberName: data.isAnonymous ? 'Anonymous' : data.memberName || data.author || 'Church Member',
            memberPhotoUrl: data.memberPhotoUrl || undefined,
            title: data.title || 'Testimony',
            content: data.writtenContent || data.description || data.content || '',
            category: data.category || 'Other',
            privacy: data.privacy === 'Private' ? 'Private' : 'Public',
            status: data.status || 'Pending Review',
            testimonyType: data.testimonyType || (data.videoStoragePath ? 'Video' : 'Written'),
            videoStoragePath: data.videoStoragePath || '',
            videoUrl: data.videoUrl || '',
            scriptureRef: data.scriptureRef || '',
            amenCount: Number(data.amenCount || 0),
            amenBy: Array.isArray(data.amenBy) ? data.amenBy : [],
            createdAtMs: tsMs,
            dateLabel: tsMs
              ? new Date(tsMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
              : 'Recent',
          });
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setTestimonies(list);
        setLoading(false);

        // Resolve Firebase Storage download URLs for video testimonies
        list.forEach((item) => {
          if (item.videoStoragePath && !item.videoUrl && !videoUrls[item.id]) {
            getDownloadURL(storageRef(storage, item.videoStoragePath))
              .then((url) => {
                setVideoUrls((prev) => ({ ...prev, [item.id]: url }));
              })
              .catch(() => {
                // ignore storage permission/missing errors
              });
          }
        });
      },
      (err) => {
        console.warn('[Testimonies] Firestore listener error:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const currentUid = user?.uid || profile?.uid || '';

  const publicTestimonies = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return testimonies.filter((t) => {
      const st = t.status.toLowerCase();
      if (st !== 'published' && st !== 'approved') return false;
      if (t.privacy === 'Private') return false;
      if (selectedCategory !== 'All' && t.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (q) {
        return (
          t.title.toLowerCase().includes(q) ||
          t.content.toLowerCase().includes(q) ||
          t.memberName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [testimonies, selectedCategory, searchQuery]);

  const myTestimonies = useMemo(() => {
    if (!currentUid) return [];
    return testimonies.filter((t) => t.memberId === currentUid);
  }, [testimonies, currentUid]);

  const displayed = activeTab === 'public' ? publicTestimonies : myTestimonies;

  const handleSayAmen = async (item: TestimonyItem) => {
    if (!currentUid || item.amenBy.includes(currentUid)) return;
    try {
      await updateDoc(doc(db, 'Rhema Church', 'rhema', 'testimonies', item.id), {
        amenCount: increment(1),
        amenBy: arrayUnion(currentUid),
      });
    } catch (err) {
      console.warn('Unable to increment amenCount:', err);
    }
  };

  const handleDeleteTestimony = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'testimonies', id));
    } catch (err) {
      console.warn('Unable to delete testimony:', err);
    }
  };

  const handleSubmitTestimony = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;
    setIsSubmitting(true);
    setSubmitMessage(null);

    try {
      const colRef = collection(db, 'Rhema Church', 'rhema', 'testimonies');
      const docRef = await addDoc(colRef, {
        churchId: 'rhema',
        memberId: currentUid || 'guest',
        memberName: profile?.fullName || 'Church Member',
        memberPhone: profile?.phone || user?.phoneNumber || '',
        memberPhotoUrl: profile?.profilePhoto || profile?.photoURL || null,
        title: formTitle.trim(),
        writtenContent: formContent.trim(),
        description: formContent.trim(),
        category: formCategory,
        privacy: formPrivacy,
        publicConsentGranted: formPrivacy === 'Public',
        scriptureRef: formScripture.trim(),
        testimonyType: 'Written',
        status: 'Pending Review',
        amenCount: 0,
        amenBy: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(docRef, { testimonyId: docRef.id });

      setFormTitle('');
      setFormContent('');
      setFormScripture('');
      setSubmitMessage('Your testimony has been submitted for pastoral review!');
      setActiveTab('mine');
      setTimeout(() => {
        setSubmitMessage(null);
        setIsShareOpen(false);
      }, 1800);
    } catch (err) {
      console.error('Failed to submit testimony:', err);
      setSubmitMessage('Unable to submit testimony. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold font-serif text-[#18221B] dark:text-white tracking-tight">
                {language === 'en' ? 'Testimonies' : t('nav.testimonies')}
              </h1>
              <p className="text-xs text-[#5C665F] dark:text-slate-400">
                Share what the Lord has done &amp; be encouraged by church family praise reports
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsShareOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-[#1E6F43] hover:bg-[#175835] text-white text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer self-start sm:self-auto"
          >
            <PlusCircle size={15} />
            <span>Share Testimony</span>
          </button>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="bg-[#FAF8F4] dark:bg-[#18181B] border border-[#EBE6DC] dark:border-[#27272A] rounded-2xl p-1 inline-flex items-center gap-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('public')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'public'
                  ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-xs'
                  : 'text-[#5C665F] dark:text-slate-400'
              }`}
            >
              Public Wall ({publicTestimonies.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'mine'
                  ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-xs'
                  : 'text-[#5C665F] dark:text-slate-400'
              }`}
            >
              My Testimonies ({myTestimonies.length})
            </button>
          </div>

          {activeTab === 'public' && (
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search testimonies..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-xs rounded-full pl-9 pr-4 py-2 text-[#18221B] dark:text-white focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* Category Filter Pills */}
        {activeTab === 'public' && (
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#1E6F43] text-white border-[#1E6F43]'
                    : 'bg-white dark:bg-[#131C27] text-slate-600 dark:text-slate-300 border-[#EBE6DC] dark:border-[#222F3E]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* List */}
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading testimonies...</div>
        ) : displayed.length === 0 ? (
          <div className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-10 text-center space-y-2">
            <Sparkles size={30} className="mx-auto text-amber-500" />
            <h3 className="text-sm font-bold text-[#18221B] dark:text-white">
              {activeTab === 'public' ? 'No published testimonies yet' : 'You have not shared a testimony yet'}
            </h3>
            <p className="text-xs text-[#5C665F] dark:text-slate-400">
              Click Share Testimony above to encourage the congregation with what God has done.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayed.map((item) => {
              const resolvedVideo = item.videoUrl || videoUrls[item.id];
              const hasAmen = Boolean(currentUid && item.amenBy.includes(currentUid));
              const isOwner = Boolean(currentUid && item.memberId === currentUid);

              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Top Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.memberPhotoUrl ? (
                          <img
                            src={item.memberPhotoUrl}
                            alt={item.memberName}
                            className="w-9 h-9 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#1E6F43] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                            {item.memberName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#18221B] dark:text-white truncate">
                            {item.memberName}
                          </div>
                          <div className="text-[11px] text-[#5C665F] dark:text-slate-400 flex items-center gap-1.5">
                            <Calendar size={11} />
                            <span>{item.dateLabel}</span>
                            <span>·</span>
                            <span className="font-semibold text-[#1E6F43] dark:text-emerald-400">{item.category}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {activeTab === 'mine' && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              item.status.toLowerCase() === 'published'
                                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {item.status}
                          </span>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTestimony(item.id)}
                            title="Delete testimony"
                            className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="font-bold text-base text-[#18221B] dark:text-white">{item.title}</h3>

                    {item.content && (
                      <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {item.content}
                      </p>
                    )}

                    {/* Video Player (if Video/Mixed testimony) */}
                    {resolvedVideo ? (
                      <video
                        src={resolvedVideo}
                        controls
                        className="w-full max-h-56 rounded-2xl bg-black object-contain"
                      />
                    ) : item.videoStoragePath ? (
                      <div className="p-3 rounded-2xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-xs text-[#5C665F] dark:text-slate-400 flex items-center gap-2">
                        <Video size={15} className="text-[#1E6F43]" />
                        <span>Loading video testimony...</span>
                      </div>
                    ) : null}

                    {item.scriptureRef && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                        <BookOpen size={12} />
                        <span>{item.scriptureRef}</span>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="pt-3 border-t border-[#F0EDE6] dark:border-[#222F3E] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleSayAmen(item)}
                      disabled={hasAmen}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        hasAmen
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                          : 'bg-[#FBF9F4] dark:bg-[#0E1520] text-[#18221B] dark:text-slate-200 border border-[#EBE6DC] dark:border-[#222F3E] hover:border-rose-400'
                      }`}
                    >
                      <Heart size={13} className={hasAmen ? 'fill-current' : ''} />
                      <span>Amen · {item.amenCount}</span>
                    </button>

                    {item.privacy === 'Private' && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Lock size={11} />
                        <span>Private</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Share Testimony Modal */}
      {isShareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setIsShareOpen(false)}
        >
          <form
            onSubmit={handleSubmitTestimony}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-[#18221B] dark:text-white">Share Your Testimony</h2>
              <button
                type="button"
                onClick={() => setIsShareOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {submitMessage && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 size={15} />
                <span>{submitMessage}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">Title</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g., God's Faithfulness & Healing"
                className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3.5 py-2.5 text-sm text-[#18221B] dark:text-white"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">Category</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3 py-2.5 text-xs font-semibold text-[#18221B] dark:text-white"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">Privacy</label>
                <select
                  value={formPrivacy}
                  onChange={(e) => setFormPrivacy(e.target.value as 'Public' | 'Private')}
                  className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3 py-2.5 text-xs font-semibold text-[#18221B] dark:text-white"
                >
                  <option value="Public">Public Wall (after review)</option>
                  <option value="Private">Private (Pastors Only)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                Scripture Reference (Optional)
              </label>
              <input
                type="text"
                value={formScripture}
                onChange={(e) => setFormScripture(e.target.value)}
                placeholder="e.g., Psalm 107:1"
                className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3.5 py-2 text-xs text-[#18221B] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">Your Testimony</label>
              <textarea
                rows={4}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                placeholder="Share what God has done for you..."
                className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3.5 py-2.5 text-sm text-[#18221B] dark:text-white resize-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !formTitle.trim() || !formContent.trim()}
              className="w-full py-3 rounded-2xl bg-[#1E6F43] hover:bg-[#175835] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting && <RefreshCw size={14} className="animate-spin" />}
              <span>Submit Testimony</span>
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
