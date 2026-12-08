'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import {
  collection,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Users,
  HeartHandshake,
  CheckCircle2,
  Send,
  Calendar,
  MapPin,
  Clock,
  Sparkles,
  RefreshCw,
  Check,
  Plus,
  X,
} from 'lucide-react';

interface VolunteerPost {
  id: string;
  title: string;
  description: string;
  ministries: string[];
  skillsRequired: string[];
  status: string;
  schedule?: string;
  volunteersNeeded?: number | string;
  eventDate?: string;
  location?: string;
}

interface VolunteerAppRecord {
  id: string;
  postId?: string;
  postTitle?: string;
  eventTitle?: string;
  volunteerType: 'general' | 'event';
  preferredMinistries: string[];
  skills: string[];
  availabilityNotes: string;
  status: string;
  assignedRole?: string;
  assignedDate?: string;
  assignedLocation?: string;
  assignedTimeSlot?: string;
  createdAtMs: number;
  dateLabel: string;
}

const MINISTRIES = [
  { id: 'worship', label: 'Worship & Choir', telugu: 'ఆరాధన బృందం', emoji: '🎵', full: 'Worship & Choir · ఆరాధన బృందం' },
  { id: 'media_tech', label: 'Media & Sound / Tech', telugu: 'మీడియా & సౌండ్', emoji: '🎥', full: 'Media & Sound / Tech · మీడియా & సౌండ్' },
  { id: 'ushers', label: 'Ushers & Greeters', telugu: 'ఆహ్వాన బృందం', emoji: '🤝', full: 'Ushers & Greeters · ఆహ్వాన బృందం' },
  { id: 'children', label: 'Sunday School & Kids', telugu: 'సండే స్కూల్', emoji: '👶', full: 'Sunday School & Kids · సండే స్కూల్' },
  { id: 'hospitality', label: 'Hospitality & Food', telugu: 'ఆతిథ్య సేవ', emoji: '☕', full: 'Hospitality & Food · ఆతిథ్య సేవ' },
  { id: 'prayer', label: 'Intercessory Prayer', telugu: 'విజ్ఞాపన ప్రార్థన', emoji: '🙏', full: 'Intercessory Prayer · విజ్ఞాపన ప్రార్థన' },
  { id: 'setup', label: 'Stage & Campus Setup', telugu: 'ఏర్పాట్లు', emoji: '🛠️', full: 'Stage & Campus Setup · ఏర్పాట్లు' },
  { id: 'transport', label: 'Transport & Parking', telugu: 'పార్కింగ్', emoji: '🚗', full: 'Transport & Parking · పార్కింగ్' },
];

const SKILL_CATEGORIES = [
  { id: 'worship', name: 'Worship', emoji: '🎵' },
  { id: 'media', name: 'Tech & Media', emoji: '🎥' },
  { id: 'operations', name: 'Hospitality', emoji: '🤝' },
  { id: 'ministry', name: 'Teaching & Care', emoji: '📖' },
];

const SKILLS_BY_CATEGORY: Record<string, string[]> = {
  worship: [
    'Worship Leader',
    'Vocalist / Singer',
    'Acoustic Guitar',
    'Electric Guitar',
    'Keyboard / Piano',
    'Drums / Percussion',
    'Choir / Harmonies',
  ],
  media: [
    'Sound Engineer',
    'Live Stream Broadcast',
    'Video Camera Operator',
    'Media & Lyrics Projection',
    'Graphic Design & Media',
    'Video Editor',
    'Lighting Technician',
  ],
  operations: [
    'Usher & Welcome',
    'Food & Hospitality',
    'Stage Setup & Logistics',
    'Driver / Transportation',
    'First Aid / Medical Care',
    'Event Coordination',
  ],
  ministry: [
    'Sunday School Teacher',
    'Children Ministry Helper',
    'Youth Ministry Leader',
    'Intercessory Prayer Leader',
    'Outreach / Visitation',
    'Pastoral Care & Counseling',
  ],
};

function parseTsMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null) {
    const obj = val as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return isNaN(d.getTime()) ? 0 : d.getTime();
    }
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  const d = new Date(String(val));
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

export default function VolunteeringPage() {
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const formRef = useRef<HTMLDivElement>(null);

  const [posts, setPosts] = useState<VolunteerPost[]>([]);
  const [myApplications, setMyApplications] = useState<VolunteerAppRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'apply' | 'my_applications'>('apply');

  // Inline Application Form State (matching mobile VolunteerScreen)
  const [selectedPost, setSelectedPost] = useState<VolunteerPost | null>(null);
  const [selectedMinistries, setSelectedMinistries] = useState<string[]>([]);
  const [selectedSkillCategory, setSelectedSkillCategory] = useState<string>('worship');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState('');
  const [availabilityNotes, setAvailabilityNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const currentUid = user?.uid || profile?.uid || '';
  const currentPhone = (profile?.phone || user?.phoneNumber || '').replace(/[^0-9]/g, '').slice(-10);

  useEffect(() => {
    const postsCol = collection(db, 'Rhema Church', 'rhema', 'volunteer_posts');
    const unsubPosts = onSnapshot(
      postsCol,
      (snap) => {
        const list: VolunteerPost[] = [];
        snap.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const st = String(data.status || 'open').toLowerCase();
          if (st === 'closed' || st === 'archived') return;
          list.push({
            id: d.id,
            title: String(data.title || data.postTitle || 'Volunteer'),
            description: String(data.description || data.notes || ''),
            ministries: Array.isArray(data.preferredMinistries)
              ? (data.preferredMinistries as string[])
              : Array.isArray(data.ministries)
                ? (data.ministries as string[])
                : [],
            skillsRequired: Array.isArray(data.skills) ? (data.skills as string[]) : [],
            status: String(data.status || 'open'),
            schedule: String(data.schedule || data.timeSlot || data.eventTime || ''),
            volunteersNeeded: (data.volunteersNeeded || data.slotsNeeded || '') as string | number,
            eventDate: String(data.eventDate || data.date || ''),
            location: String(data.location || 'Rhema Main Sanctuary'),
          });
        });
        setPosts(list);
      },
      (err) => console.warn('[Volunteering] Posts listener error:', err)
    );

    const appsCol = collection(db, 'Rhema Church', 'rhema', 'volunteer_applications');
    const unsubApps = onSnapshot(
      appsCol,
      (snap) => {
        const list: VolunteerAppRecord[] = [];
        snap.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const appPhone = String(data.memberPhone || '').replace(/[^0-9]/g, '').slice(-10);
          const isMine =
            (currentUid && data.memberId === currentUid) ||
            (currentPhone && appPhone && appPhone === currentPhone);
          if (!isMine) return;

          const tsMs = parseTsMs(data.createdAt || data.updatedAt);
          list.push({
            id: d.id,
            postId: data.postId ? String(data.postId) : undefined,
            postTitle: String(data.postTitle || ''),
            eventTitle: String(data.eventTitle || ''),
            volunteerType: data.volunteerType === 'event' ? 'event' : 'general',
            preferredMinistries: Array.isArray(data.preferredMinistries)
              ? (data.preferredMinistries as string[])
              : [],
            skills: Array.isArray(data.skills) ? (data.skills as string[]) : [],
            availabilityNotes: String(data.availabilityNotes || ''),
            status: String(data.status || 'pending'),
            assignedRole: String(data.assignedRole || data.preferredRole || ''),
            assignedDate: String(data.assignedDate || data.eventDate || ''),
            assignedLocation: String(data.assignedLocation || data.eventLocation || ''),
            assignedTimeSlot: String(data.assignedTimeSlot || ''),
            createdAtMs: tsMs,
            dateLabel: tsMs
              ? new Date(tsMs).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Recently',
          });
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMyApplications(list);
        setLoading(false);
      },
      (err) => {
        console.warn('[Volunteering] Applications listener error:', err);
        setLoading(false);
      }
    );

    return () => {
      unsubPosts();
      unsubApps();
    };
  }, [currentUid, currentPhone]);

  const displayedSkills = useMemo(() => {
    const base = SKILLS_BY_CATEGORY[selectedSkillCategory] || SKILLS_BY_CATEGORY.worship;
    const allKnown = new Set(Object.values(SKILLS_BY_CATEGORY).flat());
    const custom = selectedSkills.filter((s) => !allKnown.has(s));
    return [...base, ...custom];
  }, [selectedSkillCategory, selectedSkills]);

  const toggleMinistry = (fullLabel: string) => {
    setSelectedMinistries((prev) =>
      prev.includes(fullLabel) ? prev.filter((x) => x !== fullLabel) : [...prev, fullLabel]
    );
  };

  const toggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((x) => x !== skill) : [...prev, skill]
    );
  };

  const handleAddCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!selectedSkills.includes(trimmed)) {
      setSelectedSkills((prev) => [...prev, trimmed]);
    }
    setCustomSkill('');
  };

  const handleApplyForPost = (post: VolunteerPost) => {
    setSelectedPost(post);
    if (post.ministries.length > 0) {
      setSelectedMinistries(post.ministries);
    }
    setSubmitBanner(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMinistries.length === 0) {
      setSubmitBanner({
        type: 'error',
        text: 'Please select at least one ministry area where you would like to serve.',
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitBanner(null);

    try {
      await addDoc(collection(db, 'Rhema Church', 'rhema', 'volunteer_applications'), {
        churchId: 'rhema',
        memberId: currentUid || 'guest',
        memberName: profile?.fullName || user?.displayName || 'Church Member',
        memberPhone: profile?.phone || user?.phoneNumber || '',
        memberEmail: user?.email || '',
        volunteerType: 'general',
        postId: selectedPost?.id || null,
        postTitle: selectedPost?.title || 'General Ministry Volunteering',
        preferredMinistries: selectedMinistries,
        skills: selectedSkills,
        availabilityNotes: availabilityNotes.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSelectedMinistries([]);
      setSelectedSkills([]);
      setAvailabilityNotes('');
      setSelectedPost(null);
      setSubmitBanner({
        type: 'success',
        text: 'Your volunteer application has been submitted to the ministry team!',
      });
      setActiveTab('my_applications');
    } catch (err) {
      console.error('Failed to submit volunteer application:', err);
      setSubmitBanner({
        type: 'error',
        text: 'Unable to submit application. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header + Segmented Tabs aligned on desktop */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#18221B] dark:text-white tracking-tight">
              {language === 'en' ? 'Church Volunteering' : t('home.quickMinistries')}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-400 mt-0.5">
              Serve the church family with your God-given gifts and track your ministry applications
            </p>
          </div>

          {/* Segmented Tabs: Apply to Serve | My Applications */}
          <div className="p-1.5 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] grid grid-cols-2 gap-1 shadow-xs w-full sm:w-auto sm:min-w-[320px] shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('apply')}
              className={`py-2 px-4 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'apply'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white'
              }`}
            >
              <HeartHandshake size={14} />
              <span>Apply to Serve</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('my_applications')}
              className={`py-2 px-4 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'my_applications'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white'
              }`}
            >
              <Clock size={14} />
              <span>My Applications{myApplications.length > 0 ? ` (${myApplications.length})` : ''}</span>
            </button>
          </div>
        </div>

        {submitBanner && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
              submitBanner.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            <CheckCircle2 size={15} />
            <span>{submitBanner.text}</span>
          </div>
        )}

        {/* TAB 1: APPLY TO SERVE */}
        {activeTab === 'apply' && (
          <div className="space-y-6">
            {/* Scripture Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-[#A7F3D0] dark:border-emerald-900 space-y-1">
              <div className="text-sm font-extrabold text-[#065F46] dark:text-emerald-300">
                Serve the Lord with Gladness
              </div>
              <p className="text-xs text-[#047857] dark:text-emerald-200/90 leading-relaxed">
                &ldquo;Each of you should use whatever gift you have received to serve others, as faithful stewards of God&apos;s grace.&rdquo; &mdash; 1 Peter 4:10
              </p>
            </div>

            {/* Open Volunteer Calls */}
            {posts.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-extrabold text-[#18221B] dark:text-white">
                  Open Volunteer Calls ({posts.length})
                </h2>

                <div className={posts.length === 1 ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
                  {posts.map((post) => (
                    <div
                      key={post.id}
                      className={`p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs gap-4 ${
                        posts.length === 1
                          ? 'flex flex-col sm:flex-row sm:items-center justify-between'
                          : 'flex flex-col justify-between'
                      }`}
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <h3 className="text-base font-extrabold text-[#18221B] dark:text-white">
                                {post.title}
                              </h3>
                              <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                                {post.status.toUpperCase()}
                              </span>
                            </div>
                            {post.ministries.length > 0 && (
                              <p className="text-xs font-bold text-[#059669] dark:text-emerald-400 mt-0.5">
                                {post.ministries.map((m) => m.split('·')[0].trim()).join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>

                        {post.description && (
                          <p className="text-xs text-[#5C665F] dark:text-slate-300 leading-relaxed">
                            {post.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C665F] dark:text-slate-400 pt-0.5">
                          {(post.schedule || post.eventDate) && (
                            <div className="flex items-center gap-1.5">
                              <Clock size={13} className="shrink-0" />
                              <span>{post.schedule || post.eventDate}</span>
                            </div>
                          )}
                          {post.volunteersNeeded && (
                            <div className="flex items-center gap-1.5 font-semibold text-[#059669] dark:text-emerald-400">
                              <Users size={13} className="shrink-0" />
                              <span>{post.volunteersNeeded} Volunteers Needed</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplyForPost(post)}
                        className={`py-2.5 px-6 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0 ${
                          posts.length === 1 ? 'w-full sm:w-auto' : 'w-full'
                        }`}
                      >
                        <HeartHandshake size={14} />
                        <span>Apply Now</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Selected Post Chip if applying for a specific call */}
            {selectedPost && (
              <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs">
                <span className="font-bold text-emerald-800 dark:text-emerald-300">
                  Applying for: {selectedPost.title}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  className="text-emerald-700 dark:text-emerald-400 hover:opacity-75 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* INLINE APPLICATION FORM */}
            <form
              ref={formRef as unknown as React.RefObject<HTMLFormElement>}
              onSubmit={handleSubmitApplication}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start"
            >
              {/* LEFT COLUMN: 1. Where Would You Like to Serve? */}
              <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#18221B] dark:text-white">
                    Where Would You Like to Serve? <span className="text-rose-500">*</span>
                  </h2>
                  <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-0.5">
                    Select one or more ministry areas that match your heart and gifts:
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {MINISTRIES.map((m) => {
                    const active = selectedMinistries.includes(m.full);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMinistry(m.full)}
                        className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2.5 cursor-pointer ${
                          active
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] ring-1 ring-[#059669]'
                            : 'bg-[#FAFAF9] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E] hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="w-9 h-9 rounded-xl bg-[#F3EFE6] dark:bg-slate-800 flex items-center justify-center text-lg">
                            {m.emoji}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                              active
                                ? 'bg-[#059669] border-[#059669] text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {active && <Check size={12} strokeWidth={3} />}
                          </span>
                        </div>
                        <div>
                          <div className="text-xs font-extrabold text-[#18221B] dark:text-white leading-snug">
                            {m.label}
                          </div>
                          <div className="text-[10px] text-[#5C665F] dark:text-slate-400 mt-0.5">
                            {m.telugu}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT COLUMN: 2. Skills + 3. Availability + Submit */}
              <div className="space-y-5">
                {/* 2. Your Skills & Talents (Optional) */}
                <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#18221B] dark:text-white">
                    Your Skills &amp; Talents (Optional)
                  </h2>
                  <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-0.5">
                    Select any talents or abilities you would love to contribute:
                  </p>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex flex-wrap gap-2">
                  {SKILL_CATEGORIES.map((cat) => {
                    const active = selectedSkillCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedSkillCategory(cat.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#059669] text-[#059669] dark:text-emerald-300'
                            : 'bg-[#FAFAF9] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E] text-[#5C665F] dark:text-slate-400'
                        }`}
                      >
                        <span>{cat.emoji}</span>
                        <span>{cat.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Skill Chips */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {displayedSkills.map((skill) => {
                    const active = selectedSkills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] text-[#065F46] dark:text-emerald-300'
                            : 'bg-[#FAFAF9] dark:bg-[#0E1520] border-[#EBE6DC] dark:border-[#222F3E] text-[#334155] dark:text-slate-300'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#059669] border-[#059669] text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {active && <Check size={10} strokeWidth={3} />}
                        </span>
                        <span className="truncate">{skill}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Skill Input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customSkill}
                    onChange={(e) => setCustomSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSkill();
                      }
                    }}
                    placeholder="Other skill or talent..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs text-[#18221B] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSkill}
                    className="px-4 py-2.5 rounded-xl bg-[#A7F3D0] hover:bg-[#6EE7B7] text-[#065F46] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* 3. Availability & Notes (Optional) */}
              <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#18221B] dark:text-white">
                    Availability &amp; Notes (Optional)
                  </h2>
                  <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-0.5">
                    Share your schedule, service preferences, or any specific remarks:
                  </p>
                </div>
                <textarea
                  rows={3}
                  value={availabilityNotes}
                  onChange={(e) => setAvailabilityNotes(e.target.value)}
                  placeholder="e.g. Available on Sunday mornings, or anytime during youth events and festivals."
                  className="w-full px-4 py-3 rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FBF9F4] dark:bg-[#0E1520] text-xs text-[#18221B] dark:text-white"
                />
              </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 rounded-full bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                >
                  {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : <Send size={16} />}
                  <span>Submit Volunteer Application</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: MY APPLICATIONS */}
        {activeTab === 'my_applications' && (
          <div className="space-y-4">
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Loading your applications...
              </div>
            ) : myApplications.length === 0 ? (
              <div className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-10 text-center space-y-2">
                <Sparkles size={28} className="mx-auto text-[#059669]" />
                <h3 className="text-sm font-bold text-[#18221B] dark:text-white">
                  No volunteer applications yet
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-slate-400">
                  Apply to serve in a ministry team and track your approvals and duty assignments here.
                </p>
              </div>
            ) : (
              myApplications.map((app) => {
                const isApproved = app.status.toLowerCase() === 'approved';
                return (
                  <div
                    key={app.id}
                    className={`bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3 ${
                      isApproved ? 'border-l-4 border-l-[#16A34A]' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm text-[#18221B] dark:text-white">
                          {app.eventTitle || app.postTitle || 'General Ministry Application'}
                        </h3>
                        <p className="text-[11px] text-[#5C665F] dark:text-slate-400">
                          Submitted {app.dateLabel} ·{' '}
                          {app.volunteerType === 'event' ? 'Event Duty' : 'Ministry Team'}
                        </p>
                      </div>

                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                          isApproved
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>

                    {app.preferredMinistries.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {app.preferredMinistries.map((m) => (
                          <span
                            key={m}
                            className="px-2.5 py-0.5 rounded-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-[11px] font-semibold text-[#18221B] dark:text-slate-300"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    )}

                    {app.skills.length > 0 && (
                      <p className="text-xs text-[#5C665F] dark:text-slate-400">
                        <strong className="text-[#18221B] dark:text-white">Skills:</strong>{' '}
                        {app.skills.join(', ')}
                      </p>
                    )}

                    {app.availabilityNotes && (
                      <p className="text-xs text-[#5C665F] dark:text-slate-400">
                        <strong className="text-[#18221B] dark:text-white">Notes:</strong>{' '}
                        {app.availabilityNotes}
                      </p>
                    )}

                    {isApproved && app.assignedRole && (
                      <div className="rounded-2xl bg-[#F0FDF4] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-3.5 text-xs space-y-1">
                        <div className="font-extrabold text-[#15803D] dark:text-emerald-400">
                          ✓ Assigned Role: {app.assignedRole}
                        </div>
                        <div className="flex flex-wrap gap-3 text-[11px] text-[#166534] dark:text-emerald-200">
                          {app.assignedDate && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={11} /> {app.assignedDate}
                            </span>
                          )}
                          {app.assignedLocation && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={11} /> {app.assignedLocation}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
