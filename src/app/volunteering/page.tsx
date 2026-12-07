'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AppShell } from '@/components/layout/AppShell';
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
  Heart,
  CheckCircle2,
  X,
  Send,
  Calendar,
  MapPin,
  Clock,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

interface VolunteerPost {
  id: string;
  title: string;
  description: string;
  ministries: string[];
  skillsRequired: string[];
  status: string;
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

const CANONICAL_MINISTRIES = [
  'Worship & Choir · ఆరాధన బృందం',
  'Media & Sound / Tech · మీడియా & సౌండ్',
  'Ushers & Greeters · ఆహ్వాన బృందం',
  'Sunday School & Kids · సండే స్కూల్',
  'Intercessory Prayer Team · ప్రార్థన బృందం',
  'Outreach & Hospitality · సేవా విభాగం',
];

const AVAILABILITY_OPTIONS = [
  'Sunday Morning (8:30 AM)',
  'Sunday 2nd Service (11:00 AM)',
  'Wednesday / Friday Evening',
  'Flexible / On-Call',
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

export default function VolunteeringPage() {
  const { user, profile } = useAuth();
  const [posts, setPosts] = useState<VolunteerPost[]>([]);
  const [myApplications, setMyApplications] = useState<VolunteerAppRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'opportunities' | 'my_applications'>('opportunities');

  // Apply Modal
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<VolunteerPost | null>(null);
  const [selectedMinistries, setSelectedMinistries] = useState<string[]>([CANONICAL_MINISTRIES[0]]);
  const [skillsInput, setSkillsInput] = useState('');
  const [availabilityInput, setAvailabilityInput] = useState('Available for: Flexible / On-Call');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  const currentUid = user?.uid || profile?.uid || '';
  const currentPhone = (profile?.phone || user?.phoneNumber || '').replace(/[^0-9]/g, '').slice(-10);

  useEffect(() => {
    const postsCol = collection(db, 'Rhema Church', 'rhema', 'volunteer_posts');
    const unsubPosts = onSnapshot(
      postsCol,
      (snap) => {
        const list: VolunteerPost[] = [];
        snap.forEach((d) => {
          const data = d.data() as any;
          list.push({
            id: d.id,
            title: data.title || data.postTitle || 'Ministry Volunteer Call',
            description: data.description || data.notes || 'Serve in our church ministry teams.',
            ministries: Array.isArray(data.preferredMinistries) ? data.preferredMinistries : [],
            skillsRequired: Array.isArray(data.skills) ? data.skills : [],
            status: data.status || 'open',
            eventDate: data.eventDate || data.date || '',
            location: data.location || 'Rhema Main Sanctuary',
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
          const data = d.data() as any;
          const appPhone = String(data.memberPhone || '').replace(/[^0-9]/g, '').slice(-10);
          const isMine =
            (currentUid && data.memberId === currentUid) ||
            (currentPhone && appPhone && appPhone === currentPhone);
          if (!isMine) return;

          const tsMs = parseTsMs(data.createdAt || data.updatedAt);
          list.push({
            id: d.id,
            postId: data.postId,
            postTitle: data.postTitle || '',
            eventTitle: data.eventTitle || '',
            volunteerType: data.volunteerType === 'event' ? 'event' : 'general',
            preferredMinistries: Array.isArray(data.preferredMinistries) ? data.preferredMinistries : [],
            skills: Array.isArray(data.skills) ? data.skills : [],
            availabilityNotes: data.availabilityNotes || '',
            status: data.status || 'pending',
            assignedRole: data.assignedRole || data.preferredRole || '',
            assignedDate: data.assignedDate || data.eventDate || '',
            assignedLocation: data.assignedLocation || data.eventLocation || '',
            assignedTimeSlot: data.assignedTimeSlot || '',
            createdAtMs: tsMs,
            dateLabel: tsMs
              ? new Date(tsMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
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

  const toggleMinistry = (m: string) => {
    setSelectedMinistries((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const handleOpenApply = (post?: VolunteerPost) => {
    setSelectedPost(post || null);
    if (post?.ministries?.length) {
      setSelectedMinistries(post.ministries);
    } else {
      setSelectedMinistries([CANONICAL_MINISTRIES[0]]);
    }
    setSubmitBanner(null);
    setIsApplyOpen(true);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMinistries.length === 0) return;
    setIsSubmitting(true);
    setSubmitBanner(null);

    try {
      const skillsArr = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await addDoc(collection(db, 'Rhema Church', 'rhema', 'volunteer_applications'), {
        churchId: 'rhema',
        memberId: currentUid || 'guest',
        memberName: profile?.fullName || 'Church Member',
        memberPhone: profile?.phone || user?.phoneNumber || '',
        memberEmail: user?.email || '',
        volunteerType: 'general',
        postId: selectedPost?.id || null,
        postTitle: selectedPost?.title || 'General Ministry Volunteering',
        preferredMinistries: selectedMinistries,
        skills: skillsArr,
        availabilityNotes: availabilityInput,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSkillsInput('');
      setSubmitBanner('Your volunteer application has been submitted to the ministry team!');
      setActiveTab('my_applications');
      setTimeout(() => {
        setSubmitBanner(null);
        setIsApplyOpen(false);
      }, 1800);
    } catch (err) {
      console.error('Failed to submit volunteer application:', err);
      setSubmitBanner('Unable to submit application. Please try again.');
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
            <div className="w-10 h-10 rounded-2xl bg-[#E8F3EC] dark:bg-emerald-950/60 text-[#1E6F43] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Heart size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold font-serif text-[#18221B] dark:text-white tracking-tight">
                Volunteering &amp; Ministry Service
              </h1>
              <p className="text-xs text-[#5C665F] dark:text-slate-400">
                Use your God-given gifts to serve the church family &amp; track your service assignments
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenApply()}
            className="px-4 py-2.5 rounded-2xl bg-[#1E6F43] hover:bg-[#175835] text-white text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer self-start sm:self-auto"
          >
            <Send size={14} />
            <span>Apply to Serve</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="bg-[#FAF8F4] dark:bg-[#18181B] border border-[#EBE6DC] dark:border-[#27272A] rounded-2xl p-1 inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('opportunities')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'opportunities'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-xs'
                : 'text-[#5C665F] dark:text-slate-400'
            }`}
          >
            Ministry Teams &amp; Posts
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('my_applications')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'my_applications'
                ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-xs'
                : 'text-[#5C665F] dark:text-slate-400'
            }`}
          >
            My Applications ({myApplications.length})
          </button>
        </div>

        {/* Tab 1: Live Volunteer Posts + Canonical Ministry Teams */}
        {activeTab === 'opportunities' && (
          <div className="space-y-6">
            {posts.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#1E6F43] dark:text-emerald-400">
                  Active Volunteer Calls ({posts.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {posts.map((post) => (
                    <div
                      key={post.id}
                      className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-bold text-base text-[#18221B] dark:text-white">{post.title}</h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase">
                            {post.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C665F] dark:text-slate-300 leading-relaxed">
                          {post.description}
                        </p>
                        {post.ministries.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {post.ministries.map((m) => (
                              <span
                                key={m}
                                className="px-2.5 py-0.5 rounded-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-[10px] font-semibold text-[#18221B] dark:text-slate-300"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenApply(post)}
                        className="w-full py-2.5 rounded-2xl bg-[#1E6F43] hover:bg-[#175835] text-white text-xs font-bold cursor-pointer"
                      >
                        Volunteer for This Call
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                Church Ministry Teams
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {CANONICAL_MINISTRIES.map((m) => (
                  <div
                    key={m}
                    className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="w-9 h-9 rounded-2xl bg-[#E8F3EC] dark:bg-emerald-950/60 text-[#1E6F43] dark:text-emerald-400 flex items-center justify-center">
                        <Users size={18} />
                      </div>
                      <h3 className="font-bold text-sm text-[#18221B] dark:text-white">{m}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPost(null);
                        setSelectedMinistries([m]);
                        setIsApplyOpen(true);
                      }}
                      className="w-full py-2 rounded-xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-[#1E6F43] text-xs font-bold text-[#1E6F43] dark:text-emerald-400 cursor-pointer"
                    >
                      Join This Team →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Live Applications & Event Assignments */}
        {activeTab === 'my_applications' && (
          <div className="space-y-4">
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading your applications...</div>
            ) : myApplications.length === 0 ? (
              <div className="bg-white dark:bg-[#131C27] rounded-3xl border border-[#EBE6DC] dark:border-[#222F3E] p-10 text-center space-y-2">
                <Sparkles size={28} className="mx-auto text-[#1E6F43]" />
                <h3 className="text-sm font-bold text-[#18221B] dark:text-white">No volunteer applications yet</h3>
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
                          Submitted {app.dateLabel} · {app.volunteerType === 'event' ? 'Event Duty' : 'Ministry Team'}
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
                        <strong className="text-[#18221B] dark:text-white">Skills:</strong> {app.skills.join(', ')}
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

      {/* Apply Modal */}
      {isApplyOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setIsApplyOpen(false)}
        >
          <form
            onSubmit={handleSubmitApplication}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-[#18221B] dark:text-white">
                {selectedPost ? selectedPost.title : 'Apply to Volunteer'}
              </h2>
              <button
                type="button"
                onClick={() => setIsApplyOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {submitBanner && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 size={15} />
                <span>{submitBanner}</span>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                Select Preferred Ministries
              </label>
              <div className="flex flex-wrap gap-2">
                {CANONICAL_MINISTRIES.map((m) => {
                  const active = selectedMinistries.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleMinistry(m)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1E6F43] text-white border-[#1E6F43]'
                          : 'bg-[#FBF9F4] dark:bg-[#0E1520] text-[#18221B] dark:text-slate-300 border-[#EBE6DC] dark:border-[#222F3E]'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="e.g., Keyboard, Sound Engineer, Sunday School Teacher"
                className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3.5 py-2.5 text-xs text-[#18221B] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400 flex items-center gap-1">
                <Clock size={12} />
                <span>Availability</span>
              </label>
              <select
                value={availabilityInput}
                onChange={(e) => setAvailabilityInput(e.target.value)}
                className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3 py-2.5 text-xs font-semibold text-[#18221B] dark:text-white"
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={`Available for: ${opt}`}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || selectedMinistries.length === 0}
              className="w-full py-3 rounded-2xl bg-[#1E6F43] hover:bg-[#175835] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting && <RefreshCw size={14} className="animate-spin" />}
              <span>Submit Volunteer Application</span>
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
