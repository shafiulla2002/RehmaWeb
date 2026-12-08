'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import {
  collection,
  getDocs,
  addDoc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Briefcase,
  Search,
  MapPin,
  Clock,
  Building,
  CheckCircle2,
  X,
  Mail,
  Phone,
  Send,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

export interface LiveJobOpportunity {
  id: string;
  title: string;
  organization?: string;
  categoryId?: string;
  category?: string;
  type?: string;
  location?: string;
  compensation?: string;
  description: string;
  requirements?: string[];
  status?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface LiveJobCategory {
  id: string;
  name: string;
  nameTelugu?: string;
  order?: number;
  isEnabled?: boolean;
}

export interface JobApplicationRecord {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  message: string;
  status: string;
  createdAtLabel: string;
}

export default function JobsPage() {
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const memberId = user?.uid || profile?.uid || '';
  const memberName = profile?.fullName || user?.displayName || 'Church Member';
  const memberPhone = profile?.phone || user?.phoneNumber || '';

  const [jobs, setJobs] = useState<LiveJobOpportunity[]>([]);
  const [categories, setCategories] = useState<LiveJobCategory[]>([]);
  const [myApps, setMyApps] = useState<JobApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'browse' | 'my_applications'>('browse');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All Types');
  const [searchQuery, setSearchQuery] = useState('');

  // Apply Modal
  const [applyJob, setApplyJob] = useState<LiveJobOpportunity | null>(null);
  const [applyMessage, setApplyMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    async function loadJobCircleData() {
      try {
        setLoading(true);
        setError(null);

        const catCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_categories');
        const catSnap = await getDocs(catCol);
        const catList: LiveJobCategory[] = [];
        catSnap.forEach((docSnap) => {
          const d = docSnap.data();
          if (d.isEnabled !== false) {
            catList.push({
              id: docSnap.id,
              name: d.name || docSnap.id,
              nameTelugu: d.nameTelugu,
              order: d.order || 0,
              isEnabled: d.isEnabled,
            });
          }
        });
        catList.sort((a, b) => (a.order || 0) - (b.order || 0));
        setCategories(catList);

        const oppCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_opportunities');
        const oppSnap = await getDocs(oppCol);
        const oppList: LiveJobOpportunity[] = [];
        oppSnap.forEach((docSnap) => {
          const d = docSnap.data();
          if (d.status === 'approved' || d.status === 'active' || !d.status) {
            let reqs: string[] = [];
            if (Array.isArray(d.requirements)) {
              reqs = d.requirements;
            } else if (typeof d.requirements === 'string') {
              reqs = d.requirements.split('\n').filter((r: string) => r.trim());
            }

            oppList.push({
              id: docSnap.id,
              title: d.title || 'Ministry Opportunity',
              organization: d.organization || d.companyName || d.ministry || 'Rhema Global Community',
              category: d.category || d.categoryId || 'General',
              categoryId: d.categoryId,
              type: d.type || d.opportunityType || 'Calling',
              location: d.location || 'Church Campus',
              compensation: d.compensation || d.salaryRange || 'Ministry Stipend / Pastoral Placement',
              description: d.description || 'Contribute your skills to church ministry and community stewardship.',
              requirements: reqs,
              contactEmail: d.contactEmail || 'placement@rhemaglobal.org',
              contactPhone: d.contactPhone || '+91 90000 10001',
              status: d.status,
            });
          }
        });
        setJobs(oppList);

        if (memberId) {
          const appsSnap = await getDocs(
            query(
              collection(db, 'Rhema Church', 'rhema', 'job_circle_applications'),
              where('memberId', '==', memberId)
            )
          );
          const appsList: JobApplicationRecord[] = appsSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              opportunityId: String(data.opportunityId || ''),
              opportunityTitle: String(data.opportunityTitle || 'Ministry Role'),
              message: String(data.message || ''),
              status: String(data.status || 'pending'),
              createdAtLabel: data.createdAt?.toDate
                ? data.createdAt.toDate().toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Recently',
            };
          });
          setMyApps(appsList);
        }
      } catch (err) {
        console.warn('Failed to fetch job opportunities:', err);
        setError('Unable to load opportunities. Please check your network connection.');
      } finally {
        setLoading(false);
      }
    }

    loadJobCircleData();
  }, [memberId]);

  const appliedOppIds = new Set(
    myApps.filter((a) => a.status !== 'withdrawn' && a.status !== 'rejected').map((a) => a.opportunityId)
  );

  const filteredJobs = jobs.filter((job) => {
    const matchesCategory =
      selectedCategory === 'All' ||
      job.category?.toLowerCase() === selectedCategory.toLowerCase() ||
      job.categoryId?.toLowerCase() === selectedCategory.toLowerCase();

    const matchesType =
      selectedType === 'All Types' ||
      job.type?.toLowerCase().replace(/_/g, ' ') === selectedType.toLowerCase().replace(/_/g, ' ');

    const matchesSearch =
      searchQuery === '' ||
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (job.organization && job.organization.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (job.location && job.location.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesCategory && matchesType && matchesSearch;
  });

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyJob || !applyMessage.trim()) return;
    setSubmitting(true);
    try {
      const docRef = await addDoc(collection(db, 'Rhema Church', 'rhema', 'job_circle_applications'), {
        churchId: 'rhema',
        opportunityId: applyJob.id,
        opportunityTitle: applyJob.title,
        memberId: memberId || 'guest',
        memberName,
        memberPhone,
        memberEmail: user?.email || '',
        message: applyMessage.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setMyApps((prev) => [
        {
          id: docRef.id,
          opportunityId: applyJob.id,
          opportunityTitle: applyJob.title,
          message: applyMessage.trim(),
          status: 'pending',
          createdAtLabel: 'Just now',
        },
        ...prev,
      ]);
      setApplyJob(null);
      setApplyMessage('');
      setBanner(`Application submitted for "${applyJob.title}"!`);
      setTimeout(() => setBanner(null), 4000);
    } catch (err) {
      console.error('Job application error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header + Tabs (clean light/dark theme matching mobile & portal) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Briefcase size={22} />
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#18221B] dark:text-white tracking-tight">
                {language === 'en' ? 'Rhema Job Circle' : t('home.quickMinistries')}
              </h1>
              <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-400">
                Discover Christian vocations, ministry roles, and community employment opportunities
              </p>
            </div>
          </div>

          <div className="p-1 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] inline-flex items-center gap-1 shadow-xs self-start md:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('browse')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'browse'
                  ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950'
                  : 'text-[#5C665F] dark:text-slate-400'
              }`}
            >
              Opportunities ({jobs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('my_applications')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'my_applications'
                  ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950'
                  : 'text-[#5C665F] dark:text-slate-400'
              }`}
            >
              My Applications ({myApps.length})
            </button>
          </div>
        </div>

        {banner && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{banner}</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-2xl flex items-start gap-3 text-xs text-red-700 dark:text-red-200">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {activeTab === 'browse' ? (
          <>
            {/* Search & Filters */}
            <div className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search job title, ministry, keywords or location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl pl-9 pr-4 py-2.5 text-xs text-[#18221B] dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-[#1E6F43]"
                />
              </div>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#18221B] dark:text-slate-200"
              >
                <option value="All">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#18221B] dark:text-slate-200"
              >
                <option value="All Types">All Types</option>
                <option value="full_time">Full-time</option>
                <option value="part_time_paid">Part-time Paid</option>
                <option value="volunteer">Volunteer</option>
                <option value="internship">Internship</option>
              </select>
            </div>

            {loading ? (
              <div className="py-12 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-3">
                <RefreshCw size={28} className="animate-spin text-[#1E6F43] mx-auto" />
                <p className="text-xs text-[#5C665F] dark:text-slate-400">
                  Loading opportunities from church database...
                </p>
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="py-12 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-2">
                <Briefcase size={32} className="text-slate-400 mx-auto" />
                <h3 className="text-sm font-bold text-[#18221B] dark:text-white">
                  No Opportunities Found
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-slate-400 max-w-sm mx-auto">
                  No active job openings match your current search criteria.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredJobs.map((job) => {
                  const hasApplied = appliedOppIds.has(job.id);
                  return (
                    <div
                      key={job.id}
                      className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300">
                              {job.category?.replace(/_/g, ' ')}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {job.type?.replace(/_/g, ' ')}
                            </span>
                          </div>
                          {hasApplied && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                              ✓ Applied
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-lg font-extrabold text-[#18221B] dark:text-white">
                            {job.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C665F] dark:text-slate-400 mt-1">
                            <span className="flex items-center gap-1">
                              <Building size={13} /> {job.organization}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin size={13} /> {job.location}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed line-clamp-3">
                          {job.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#EBE6DC] dark:border-[#222F3E] flex items-center justify-between gap-3">
                        <span className="text-[11px] font-semibold text-[#5C665F] dark:text-slate-400 truncate">
                          {job.compensation}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setApplyJob(job);
                            setApplyMessage('');
                          }}
                          disabled={hasApplied}
                          className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                            hasApplied
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 cursor-default'
                              : 'bg-[#0F172A] hover:bg-[#1E293B] dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950'
                          }`}
                        >
                          <Send size={13} />
                          <span>{hasApplied ? 'Applied' : 'Apply Now'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-3">
            {myApps.length === 0 ? (
              <div className="py-12 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-2">
                <Briefcase size={32} className="text-slate-400 mx-auto" />
                <h3 className="text-sm font-bold text-[#18221B] dark:text-white">
                  No Applications Yet
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-slate-400">
                  Your submitted Job Circle applications will appear here.
                </p>
              </div>
            ) : (
              myApps.map((app) => (
                <div
                  key={app.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                >
                  <div className="space-y-1">
                    <div className="font-bold text-sm text-[#18221B] dark:text-white">
                      {app.opportunityTitle}
                    </div>
                    <p className="text-xs text-[#5C665F] dark:text-slate-400">{app.message}</p>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock size={11} /> Submitted {app.createdAtLabel}
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 self-start sm:self-center">
                    {app.status}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* APPLY MODAL */}
      {applyJob && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setApplyJob(null)}
        >
          <form
            onSubmit={handleSubmitApplication}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Apply for Opportunity
                </span>
                <h3 className="text-lg font-extrabold text-[#18221B] dark:text-white">
                  {applyJob.title}
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-slate-400">
                  {applyJob.organization} · {applyJob.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyJob(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#18221B] dark:text-white block">
                Your Message / Experience *
              </label>
              <textarea
                rows={4}
                required
                value={applyMessage}
                onChange={(e) => setApplyMessage(e.target.value)}
                placeholder="Share your experience, availability, and why you would like to serve in this role..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
              />
            </div>

            {(applyJob.contactEmail || applyJob.contactPhone) && (
              <div className="p-3 rounded-xl bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-[11px] text-[#5C665F] dark:text-slate-400 flex flex-wrap gap-4">
                {applyJob.contactEmail && (
                  <span className="flex items-center gap-1">
                    <Mail size={12} /> {applyJob.contactEmail}
                  </span>
                )}
                {applyJob.contactPhone && (
                  <span className="flex items-center gap-1">
                    <Phone size={12} /> {applyJob.contactPhone}
                  </span>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-[#1E6F43] hover:bg-[#175835] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
              <span>Submit Application</span>
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
