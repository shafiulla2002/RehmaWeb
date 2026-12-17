'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminNavigationShell } from '@/components/layout/AdminNavigationShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { webMatrimonyApi } from '@/lib/matrimonyApi';
import type {
  AdminMatrimonyCounts,
  AdminMatrimonyPlansAndSubsResponse,
  AdminMatrimonyProfileDetail,
  AdminMatrimonyProfileSummary,
  MatrimonyPlanSpec,
} from '@/types/matrimony';
import {
  HeartHandshake,
  Crown,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Flag,
  User,
  ShieldAlert,
  PauseCircle,
  PlayCircle,
  Trash2,
  Edit3,
  Gift,
  X,
  Receipt,
  Users,
  AlertTriangle,
} from 'lucide-react';

type FilterTab = 'all' | 'pending' | 'approved' | 'draft' | 'reported' | 'inactive' | 'rejected';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Verified' },
  { key: 'draft', label: 'Draft' },
  { key: 'reported', label: 'Reported' },
  { key: 'inactive', label: 'Inactive' },
  { key: 'rejected', label: 'Rejected' },
];

export default function AdminMatrimonyPage() {
  const [section, setSection] = useState<'profiles' | 'plans'>('profiles');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [counts, setCounts] = useState<AdminMatrimonyCounts>({
    total: 0,
    verified: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    draft: 0,
    correction_requested: 0,
    suspended: 0,
    inactive: 0,
    reported: 0,
    openReports: 0,
  });
  const [profiles, setProfiles] = useState<AdminMatrimonyProfileSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Selected Profile Detail Modal
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<AdminMatrimonyProfileDetail | null>(null);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [reasonInput, setReasonInput] = useState('');

  // Plans & Subscriptions State
  const [plansData, setPlansData] = useState<AdminMatrimonyPlansAndSubsResponse | null>(null);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [plansTab, setPlansTab] = useState<'plans' | 'subscribers' | 'payments'>('plans');
  const [editingPlan, setEditingPlan] = useState<MatrimonyPlanSpec | null>(null);
  const [planForm, setPlanForm] = useState({
    planName: '',
    tagline: '',
    badgeText: '',
    priceInr: '0',
    originalPriceInr: '0',
    discountPercentage: '0',
    durationMonths: '3',
    isActive: true,
  });

  // Complimentary Grant Modal
  const [grantOpen, setGrantOpen] = useState(false);
  const [grantUid, setGrantUid] = useState('');
  const [grantTier, setGrantTier] = useState<'silver' | 'gold' | 'platinum'>('gold');
  const [grantMonths, setGrantMonths] = useState('3');
  const [grantNote, setGrantNote] = useState('Complimentary Church Grant');

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await webMatrimonyApi.adminGetProfiles(filter, searchQuery.trim() || undefined);
      setProfiles(res.profiles || []);
      if (res.counts) setCounts(res.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Matrimony profiles.');
    } finally {
      setLoading(false);
    }
  }, [filter, searchQuery]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadProfiles();
    }, searchQuery ? 250 : 0);
    return () => clearTimeout(t);
  }, [loadProfiles, searchQuery]);

  const loadPlansData = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const res = await webMatrimonyApi.adminGetPlansAndSubs();
      setPlansData(res);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to load Matrimony plans.');
    } finally {
      setLoadingPlans(false);
    }
  }, []);

  useEffect(() => {
    if (section === 'plans') loadPlansData();
  }, [section, loadPlansData]);

  const openProfileDetail = async (uid: string) => {
    setSelectedUid(uid);
    setDetailLoading(true);
    setReasonInput('');
    try {
      const res = await webMatrimonyApi.adminGetProfileDetail(uid);
      setDetailData(res);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to fetch profile details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const runModerationAction = async (
    kind: 'approve' | 'reject' | 'correction' | 'inactivate' | 'activate' | 'abuse' | 'delete'
  ) => {
    if (!selectedUid) return;
    if (kind === 'delete' && !window.confirm('Permanently delete this Matrimony profile?')) return;
    if (kind === 'abuse' && !window.confirm('Remove this profile for policy violation / abuse?')) return;

    setActionBusy(true);
    try {
      const reason = reasonInput.trim() || undefined;
      if (kind === 'approve') await webMatrimonyApi.adminApproveProfile(selectedUid);
      if (kind === 'reject') await webMatrimonyApi.adminRejectProfile(selectedUid, reason);
      if (kind === 'correction') await webMatrimonyApi.adminRequestCorrection(selectedUid, reason);
      if (kind === 'inactivate') await webMatrimonyApi.adminInactivateProfile(selectedUid, reason);
      if (kind === 'activate') await webMatrimonyApi.adminActivateProfile(selectedUid);
      if (kind === 'abuse') await webMatrimonyApi.adminRemoveForAbuse(selectedUid, reason);
      if (kind === 'delete') await webMatrimonyApi.adminDeleteProfile(selectedUid, reason);

      flash(`Profile ${kind} completed.`);
      if (kind === 'delete' || kind === 'abuse') {
        setSelectedUid(null);
        setDetailData(null);
      } else {
        await openProfileDetail(selectedUid);
      }
      loadProfiles();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((p) => {
      const hay = [
        p.uid,
        p.matrimonyId,
        p.profileCode,
        p.displayName,
        p.location?.city,
        p.location?.state,
        p.career?.profession,
        p.motherTongue,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [profiles, searchQuery]);

  const getStatusBadge = (status?: string) => {
    if (status === 'approved') return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300';
    if (status === 'pending') return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300';
    if (status === 'rejected' || status === 'suspended') return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300';
    return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300';
  };

  return (
    <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
      <AdminNavigationShell>
        <div className="space-y-5">
          {toast && (
            <div className="fixed bottom-6 right-4 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-xl border border-slate-700">
              {toast}
            </div>
          )}

          {/* Header */}
          <div className="bg-gradient-to-r from-[#8A1F52] to-[#EA580C] rounded-3xl p-5 sm:p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider">
                <HeartHandshake size={12} />
                <span>Rhema Matrimony Console</span>
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold mt-1.5">
                Matrimony Approvals, Safety &amp; Membership Plans
              </h1>
              <p className="text-xs text-rose-100 mt-0.5">
                Verify profiles, moderate safety reports, and manage Silver / Gold / Platinum subscriptions.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSection('profiles')}
                className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-all ${
                  section === 'profiles'
                    ? 'bg-white text-[#8A1F52] shadow-xs'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                Profiles ({counts.total})
              </button>
              <button
                type="button"
                onClick={() => setSection('plans')}
                className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  section === 'plans'
                    ? 'bg-white text-[#8A1F52] shadow-xs'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <Crown size={13} />
                <span>Plans &amp; Subs</span>
              </button>
            </div>
          </div>

          {section === 'profiles' && (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {[
                  { label: 'Total', value: counts.total, color: 'text-slate-900 dark:text-white' },
                  { label: 'Verified', value: counts.verified, color: 'text-emerald-600' },
                  { label: 'Pending', value: counts.pending, color: 'text-amber-600' },
                  { label: 'Reported', value: counts.reported, color: 'text-rose-600' },
                  { label: 'Inactive', value: counts.inactive, color: 'text-orange-600' },
                  { label: 'Rejected', value: counts.rejected, color: 'text-rose-700' },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-3 text-center shadow-2xs"
                  >
                    <div className={`text-lg sm:text-xl font-black font-mono ${k.color}`}>{k.value}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-0.5">
                      {k.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Filter & Search Toolbar */}
              <div className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-3.5 space-y-3 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="relative flex-1 max-w-md">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search name, RM ID, city, profession..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => loadProfiles()}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                  >
                    <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                    <span>Refresh</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {FILTER_TABS.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setFilter(t.key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                        filter === t.key
                          ? 'bg-[#EA580C] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-4 rounded-2xl bg-rose-50 text-rose-600 text-xs font-semibold">
                  {error}
                </div>
              )}

              {/* Profiles Cards Grid (Mobile & Desktop clean card list mirroring AdminMatrimonyScreen) */}
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading Matrimony profiles...
                </div>
              ) : filteredProfiles.length === 0 ? (
                <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 text-center text-xs text-slate-500">
                  No Matrimony profiles found in this filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredProfiles.map((p) => {
                    const photoUrl = p.signedProfilePhoto || p.signedPhoto || null;
                    const code = String(p.matrimonyId || p.profileCode || `RM${p.uid.slice(0, 7).toUpperCase()}`);
                    const photoCount = (photoUrl ? 1 : 0) + (p.gallery?.length || 0);
                    return (
                      <div
                        key={p.uid}
                        onClick={() => openProfileDetail(p.uid)}
                        className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-4 shadow-2xs hover:border-[#EA580C]/60 transition-all cursor-pointer space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                            {photoUrl ? (
                              <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <User size={22} className="text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-mono text-[10px] font-bold text-[#EA580C] block">
                                  {code}
                                </span>
                                <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {p.displayName || 'Rhema Member'}
                                </h3>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase border shrink-0 ${getStatusBadge(
                                  p.profileStatus
                                )}`}
                              >
                                {p.profileStatus === 'approved' ? 'Verified' : p.profileStatus}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {[p.age ? `${p.age}y` : null, p.gender, p.motherTongue].filter(Boolean).join(' • ')}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                              {[p.career?.profession, p.location?.city || p.location?.state]
                                .filter(Boolean)
                                .join(' • ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] font-semibold">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {p.profileCompletion ?? 0}% complete
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {photoCount} {photoCount === 1 ? 'photo' : 'photos'}
                          </span>
                          {(p.totalReportCount ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-600 border border-rose-200 inline-flex items-center gap-1">
                              <Flag size={10} />
                              <span>{p.totalReportCount} report(s)</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ================= PLANS, SUBSCRIBERS & PAYMENTS SECTION ================= */}
          {section === 'plans' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-[#EBE6DC] dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  {[
                    { key: 'plans', label: 'Membership Plans' },
                    { key: 'subscribers', label: `Subscribers (${plansData?.subscriptions?.length || 0})` },
                    { key: 'payments', label: `Payments (${plansData?.paymentHistory?.length || 0})` },
                  ].map((pt) => (
                    <button
                      key={pt.key}
                      type="button"
                      onClick={() => setPlansTab(pt.key as 'plans' | 'subscribers' | 'payments')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                        plansTab === pt.key
                          ? 'bg-[#EA580C] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setGrantOpen(true)}
                  className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift size={14} />
                  <span>Grant Plan</span>
                </button>
              </div>

              {plansData?.summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-3.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Revenue</span>
                    <strong className="text-xl font-black text-emerald-600 font-mono">
                      ₹{(plansData.summary.totalRevenueInr || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-3.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Active Paid</span>
                    <strong className="text-xl font-black text-slate-900 dark:text-white font-mono">
                      {plansData.summary.activeCount}
                    </strong>
                  </div>
                  <div className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-3.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Gold Active</span>
                    <strong className="text-xl font-black text-amber-600 font-mono">
                      {plansData.summary.goldActive}
                    </strong>
                  </div>
                  <div className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-3.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Platinum Active</span>
                    <strong className="text-xl font-black text-purple-600 font-mono">
                      {plansData.summary.platinumActive}
                    </strong>
                  </div>
                </div>
              )}

              {loadingPlans ? (
                <div className="py-12 text-center text-xs text-slate-400">Loading plans &amp; revenue...</div>
              ) : plansTab === 'plans' ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(plansData?.plans || []).map((pl) => (
                    <div
                      key={pl.planId}
                      className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-50 text-[#EA580C]">
                            {pl.tier}
                          </span>
                          <span className="text-xs font-bold text-slate-500">{pl.durationMonths} mos</span>
                        </div>
                        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{pl.planName}</h3>
                        <p className="text-xs text-slate-500">{pl.tagline}</p>
                        <div className="text-2xl font-black text-slate-900 dark:text-white">
                          ₹{pl.priceInr}{' '}
                          {pl.originalPriceInr > pl.priceInr && (
                            <span className="text-xs line-through text-slate-400">₹{pl.originalPriceInr}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPlan(pl);
                          setPlanForm({
                            planName: pl.planName,
                            tagline: pl.tagline,
                            badgeText: pl.badgeText,
                            priceInr: String(pl.priceInr),
                            originalPriceInr: String(pl.originalPriceInr),
                            discountPercentage: String(pl.discountPercentage || 0),
                            durationMonths: String(pl.durationMonths),
                            isActive: pl.isActive !== false,
                          });
                        }}
                        className="w-full py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 size={13} />
                        <span>Edit Plan Pricing &amp; Details</span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : plansTab === 'subscribers' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(plansData?.subscriptions || []).map((sub) => (
                    <div
                      key={sub.subscriptionId}
                      className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 dark:text-white truncate">
                          {sub.memberName || sub.uid} ({sub.memberProfileCode || sub.tier})
                        </h4>
                        <p className="text-slate-500 text-[11px] truncate">
                          {sub.planName} · ₹{sub.amountInr} · {sub.status}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Revoke ${sub.planName} subscription for ${sub.memberName || sub.uid}?`)) return;
                          await webMatrimonyApi.adminGrantComplimentarySubscription({
                            targetUid: sub.uid,
                            action: 'revoke',
                          });
                          flash('Subscription revoked.');
                          loadPlansData();
                        }}
                        className="px-3 py-1 rounded-full bg-rose-50 text-rose-600 font-bold text-[10.5px] cursor-pointer"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(plansData?.paymentHistory || []).map((pay) => (
                    <div
                      key={pay.id}
                      className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 dark:text-white block truncate">
                          {pay.memberName || pay.uid} · {pay.planName || pay.tier}
                        </span>
                        <span className="font-mono text-[10.5px] text-slate-500 block">
                          {pay.paymentId || pay.orderId || pay.source}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-black text-emerald-600 text-sm block">
                          ₹{pay.amountInr.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] uppercase font-bold text-slate-400">{pay.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= PROFILE DETAIL & MODERATION MODAL ================= */}
          {selectedUid && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
              <div className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
                <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                    Admin Profile Review
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUid(null);
                      setDetailData(null);
                    }}
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                {detailLoading || !detailData?.profile ? (
                  <div className="p-12 text-center text-xs text-slate-400">Loading full dossier...</div>
                ) : (
                  <div className="p-5 space-y-5 text-xs">
                    <div className="flex flex-col sm:flex-row gap-4">
                      <div className="w-28 h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                        {detailData.profile.signedProfilePhoto ? (
                          <img
                            src={detailData.profile.signedProfilePhoto}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User size={28} className="text-slate-400" />
                        )}
                      </div>
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-[#EA580C]">
                            {detailData.profile.profileCode || detailData.profile.matrimonyId}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getStatusBadge(detailData.profile.profileStatus)}`}>
                            {detailData.profile.profileStatus}
                          </span>
                        </div>
                        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                          {detailData.profile.displayName}
                        </h2>
                        <p className="text-slate-600 dark:text-slate-300">
                          {[
                            detailData.profile.age ? `${detailData.profile.age} yrs` : null,
                            detailData.profile.gender,
                            detailData.profile.maritalStatus,
                            detailData.profile.motherTongue,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                        <p className="text-slate-500">
                          Phone: <strong className="font-mono">{detailData.contactInfo?.phone || '—'}</strong> · Email:{' '}
                          <strong>{detailData.contactInfo?.email || '—'}</strong>
                        </p>
                        <p className="text-slate-500">
                          Faith: <strong>{detailData.profile.faithSummary?.denomination || '—'}</strong> · Baptized:{' '}
                          <strong>{detailData.profile.faithSummary?.baptized ? 'Yes' : 'No'}</strong>
                        </p>
                        <p className="text-slate-500">
                          Career: <strong>{detailData.profile.career?.profession || '—'}</strong> ({detailData.profile.education?.qualification || '—'})
                        </p>
                      </div>
                    </div>

                    {/* Gallery preview */}
                    {(detailData.profile.signedGallery || []).length > 0 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {(detailData.profile.signedGallery || []).map((url, idx) => (
                          <img key={idx} src={url} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0 border" />
                        ))}
                      </div>
                    )}

                    {/* Safety Reports */}
                    {(detailData.reports || []).length > 0 && (
                      <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-2">
                        <h4 className="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                          <AlertTriangle size={14} />
                          <span>Safety Reports ({detailData.reports?.length})</span>
                        </h4>
                        {detailData.reports?.map((rep) => (
                          <div key={rep.id} className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-rose-100 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <strong className="block">{rep.category} ({rep.status})</strong>
                              <span className="text-slate-500">{rep.reason} — reported by {rep.reporterName}</span>
                            </div>
                            {rep.status === 'open' && (
                              <div className="flex gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await webMatrimonyApi.adminResolveReport(rep.id, 'resolved', 'Reviewed by Admin');
                                    openProfileDetail(selectedUid);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold"
                                >
                                  Resolve
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await webMatrimonyApi.adminResolveReport(rep.id, 'dismissed', 'Dismissed by Admin');
                                    openProfileDetail(selectedUid);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"
                                >
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Moderation Reason & Buttons */}
                    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        placeholder="Optional moderation note / rejection / correction reason..."
                        value={reasonInput}
                        onChange={(e) => setReasonInput(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                      />

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runModerationAction('approve')}
                          className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 size={14} />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runModerationAction('correction')}
                          className="px-4 py-2 rounded-full bg-amber-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Edit3 size={14} />
                          <span>Request Correction</span>
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runModerationAction('reject')}
                          className="px-4 py-2 rounded-full bg-rose-600 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle size={14} />
                          <span>Reject</span>
                        </button>
                        {detailData.profile.profileStatus === 'inactive' ? (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => runModerationAction('activate')}
                            className="px-4 py-2 rounded-full bg-sky-600 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <PlayCircle size={14} />
                            <span>Activate</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => runModerationAction('inactivate')}
                            className="px-4 py-2 rounded-full bg-slate-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <PauseCircle size={14} />
                            <span>Inactivate</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runModerationAction('abuse')}
                          className="px-4 py-2 rounded-full border border-rose-300 text-rose-600 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ShieldAlert size={14} />
                          <span>Ban / Abuse</span>
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runModerationAction('delete')}
                          className="px-4 py-2 rounded-full border border-rose-500 text-rose-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= EDIT PLAN MODAL ================= */}
          {editingPlan && (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm">Edit {editingPlan.tier.toUpperCase()} Plan</h3>
                  <button type="button" onClick={() => setEditingPlan(null)}>
                    <X size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Plan Name</label>
                    <input
                      type="text"
                      value={planForm.planName}
                      onChange={(e) => setPlanForm((f) => ({ ...f, planName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Badge Text</label>
                    <input
                      type="text"
                      value={planForm.badgeText}
                      onChange={(e) => setPlanForm((f) => ({ ...f, badgeText: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Price (INR)</label>
                    <input
                      type="number"
                      value={planForm.priceInr}
                      onChange={(e) => setPlanForm((f) => ({ ...f, priceInr: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Original Price (INR)</label>
                    <input
                      type="number"
                      value={planForm.originalPriceInr}
                      onChange={(e) => setPlanForm((f) => ({ ...f, originalPriceInr: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Duration (Months)</label>
                    <input
                      type="number"
                      value={planForm.durationMonths}
                      onChange={(e) => setPlanForm((f) => ({ ...f, durationMonths: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Discount %</label>
                    <input
                      type="number"
                      value={planForm.discountPercentage}
                      onChange={(e) => setPlanForm((f) => ({ ...f, discountPercentage: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-bold mb-1">Tagline</label>
                    <input
                      type="text"
                      value={planForm.tagline}
                      onChange={(e) => setPlanForm((f) => ({ ...f, tagline: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="px-4 py-2 rounded-full border font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await webMatrimonyApi.adminUpsertPlan({
                        planId: editingPlan.planId,
                        tier: editingPlan.tier,
                        planName: planForm.planName,
                        badgeText: planForm.badgeText,
                        tagline: planForm.tagline,
                        priceInr: Number(planForm.priceInr),
                        originalPriceInr: Number(planForm.originalPriceInr),
                        discountPercentage: Number(planForm.discountPercentage),
                        durationMonths: Number(planForm.durationMonths),
                        isActive: planForm.isActive,
                      });
                      setEditingPlan(null);
                      flash('Plan updated.');
                      loadPlansData();
                    }}
                    className="px-5 py-2 rounded-full bg-[#EA580C] text-white font-bold"
                  >
                    Save Plan
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= GRANT COMPLIMENTARY PLAN MODAL ================= */}
          {grantOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm">Grant Complimentary Plan</h3>
                  <button type="button" onClick={() => setGrantOpen(false)}>
                    <X size={16} />
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold mb-1">Member Profile</label>
                    <select
                      value={grantUid}
                      onChange={(e) => setGrantUid(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="">Select member...</option>
                      {profiles.map((p) => (
                        <option key={p.uid} value={p.uid}>
                          {p.displayName} ({p.matrimonyId || p.profileCode || p.uid.slice(0, 8)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Tier</label>
                      <select
                        value={grantTier}
                        onChange={(e) => setGrantTier(e.target.value as 'silver' | 'gold' | 'platinum')}
                        className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                      >
                        <option value="silver">Silver</option>
                        <option value="gold">Gold</option>
                        <option value="platinum">Platinum</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Months</label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={grantMonths}
                        onChange={(e) => setGrantMonths(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Note</label>
                    <input
                      type="text"
                      value={grantNote}
                      onChange={(e) => setGrantNote(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setGrantOpen(false)}
                    className="px-4 py-2 rounded-full border font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!grantUid}
                    onClick={async () => {
                      await webMatrimonyApi.adminGrantComplimentarySubscription({
                        targetUid: grantUid,
                        tier: grantTier,
                        durationMonths: Number(grantMonths) || 3,
                        note: grantNote,
                        action: 'grant',
                      });
                      setGrantOpen(false);
                      flash('Complimentary plan granted.');
                      loadPlansData();
                    }}
                    className="px-5 py-2 rounded-full bg-emerald-600 text-white font-bold disabled:opacity-50"
                  >
                    Grant Access
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </AdminNavigationShell>
    </ProtectedRoute>
  );
}
