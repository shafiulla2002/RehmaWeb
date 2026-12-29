'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Hash,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import { formatHeightCm, webMatrimonyApi } from '@/lib/matrimonyApi';
import {
  COUNTRY_OPTIONS,
  DENOMINATION_OPTIONS,
  DIVISION_OPTIONS,
  EATING_HABITS_OPTIONS,
  EDUCATION_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  FAMILY_STATUS_OPTIONS,
  FAMILY_TYPE_OPTIONS,
  FAMILY_VALUES_OPTIONS,
  GLOBAL_STATES,
  HEIGHT_OPTIONS,
  INDIA_STATES,
  MARITAL_STATUS_OPTIONS,
  MOTHER_TONGUE_OPTIONS,
  OCCUPATION_OPTIONS,
  PHYSICAL_STATUS_OPTIONS,
  SMOKING_DRINKING_OPTIONS,
} from '@/constants/matrimonyOptions';
import type {
  MatrimonyMatchCandidate,
  MatrimonyMatchesFilter,
  MemberEntitlements,
} from '@/types/matrimony';

type SearchTabKey = 'criteria' | 'profile_id';

interface RecentIdSearchItem {
  uid: string;
  profileCode: string;
  displayName: string;
  age: number | null;
  city: string;
  signedProfilePhoto: string | null;
  searchedAtMs: number;
}

interface Props {
  open: boolean;
  initialTab?: SearchTabKey;
  initialFilters: MatrimonyMatchesFilter;
  entitlements?: MemberEntitlements | null;
  onClose: () => void;
  onApplyCriteria: (filters: MatrimonyMatchesFilter) => void;
  onSelectCandidate: (candidate: MatrimonyMatchCandidate) => void;
  onOpenAccountSettings: () => void;
  onOpenUpgrade: () => void;
}

const MAX_RECENT_IDS = 8;

export function MatrimonySearchModal({
  open,
  initialTab = 'profile_id',
  initialFilters,
  onClose,
  onApplyCriteria,
  onSelectCandidate,
  onOpenAccountSettings,
}: Props) {
  const myUid = auth.currentUser?.uid || 'anon';
  const recentStorageKey = `@rhema_web_matrimony_recent_ids_v1_${myUid}`;

  const [activeTab, setActiveTab] = useState<SearchTabKey>(initialTab);
  const [draftFilters, setDraftFilters] = useState<MatrimonyMatchesFilter>(initialFilters || {});

  // By Profile ID / Name state
  const [queryInput, setQueryInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [idStatus, setIdStatus] = useState<{
    message: string;
    reason?: 'not_found' | 'self' | 'not_eligible' | 'hidden_by_you' | 'error';
  } | null>(null);
  const [keywordResults, setKeywordResults] = useState<MatrimonyMatchCandidate[]>([]);
  const [recentIds, setRecentIds] = useState<RecentIdSearchItem[]>([]);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setDraftFilters(initialFilters || {});
    setIdStatus(null);
    try {
      const raw = window.localStorage.getItem(recentStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setRecentIds(parsed);
      }
    } catch {
      // ignore storage read errors
    }
  }, [open, initialTab, initialFilters, recentStorageKey]);

  if (!open) return null;

  const persistRecentId = (entry: RecentIdSearchItem) => {
    setRecentIds((prev) => {
      const next = [entry, ...prev.filter((r) => r.uid !== entry.uid)].slice(0, MAX_RECENT_IDS);
      try {
        window.localStorage.setItem(recentStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleClearRecentIds = () => {
    setRecentIds([]);
    try {
      window.localStorage.removeItem(recentStorageKey);
    } catch {
      // ignore
    }
  };

  const handleSearchProfileOrName = async (rawOverride?: string) => {
    const raw = (rawOverride ?? queryInput).trim();
    const cleanedCode = raw.replace(/\s+/g, '').toUpperCase();
    if (!raw) {
      setIdStatus({
        message: 'Please enter a Matrimony ID (e.g. RMT820) or a member name / city.',
        reason: 'not_found',
      });
      setKeywordResults([]);
      return;
    }

    if (rawOverride !== undefined) {
      setQueryInput(rawOverride);
    }

    setSearching(true);
    setIdStatus(null);
    setKeywordResults([]);

    try {
      const looksLikeId =
        /^RM[A-Z0-9_-]*\d+$/i.test(cleanedCode) || /^\d{2,}$/.test(cleanedCode);

      if (looksLikeId) {
        const res = await webMatrimonyApi.searchById(cleanedCode);
        if (res.found && res.profile) {
          const cand = res.profile;
          persistRecentId({
            uid: cand.uid,
            profileCode: cand.profileCode || cleanedCode,
            displayName: cand.displayName || 'Rhema Member',
            age: cand.age ?? null,
            city: cand.location?.village || cand.location?.city || cand.location?.state || '',
            signedProfilePhoto: cand.signedProfilePhoto || null,
            searchedAtMs: Date.now(),
          });
          onSelectCandidate(cand);
          onClose();
          return;
        }
        // Fallback check by name/keyword in case numeric or unknown token matches local metadata
        const kw = await webMatrimonyApi.searchByNameOrKeyword(raw);
        if (kw.length > 0) {
          setKeywordResults(kw);
          return;
        }
        setIdStatus({
          message: res.message || `No approved profile found matching "${cleanedCode}".`,
          reason: res.reason || 'not_found',
        });
        return;
      }

      // Query is text (name / city / occupation) — run keyword match + ID check if exact match
      const kw = await webMatrimonyApi.searchByNameOrKeyword(raw);
      if (kw.length > 0) {
        setKeywordResults(kw);
        return;
      }

      // Also check server by ID just in case user entered a non-standard alphanumeric code
      const res = await webMatrimonyApi.searchById(cleanedCode);
      if (res.found && res.profile) {
        const cand = res.profile;
        persistRecentId({
          uid: cand.uid,
          profileCode: cand.profileCode || cleanedCode,
          displayName: cand.displayName || 'Rhema Member',
          age: cand.age ?? null,
          city: cand.location?.village || cand.location?.city || cand.location?.state || '',
          signedProfilePhoto: cand.signedProfilePhoto || null,
          searchedAtMs: Date.now(),
        });
        onSelectCandidate(cand);
        onClose();
        return;
      }

      setIdStatus({
        message:
          res.reason && res.reason !== 'not_found'
            ? res.message || 'Unable to view this profile.'
            : `No matching approved profile found for "${raw}".`,
        reason: res.reason || 'not_found',
      });
    } catch (err) {
      setIdStatus({
        message: err instanceof Error ? err.message : 'Unable to search profiles right now.',
        reason: 'error',
      });
    } finally {
      setSearching(false);
    }
  };

  const activeDraftCount = Object.values(draftFilters).filter((v) =>
    Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== false
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 sm:rounded-3xl w-full max-w-2xl h-full sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Mobile-Exact Top Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Close Search"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Search</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* 2-Tab Bar: By Criteria | By Profile ID */}
        <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('criteria')}
            className={`relative py-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'criteria'
                ? 'text-[#E04B5A]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal size={15} />
            <span>By Criteria</span>
            {activeTab === 'criteria' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#E04B5A]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile_id')}
            className={`relative py-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'profile_id'
                ? 'text-[#E04B5A]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Hash size={15} />
            <span>By Profile ID</span>
            {activeTab === 'profile_id' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#E04B5A]" />
            )}
          </button>
        </div>

        {/* TAB 1: BY CRITERIA */}
        {activeTab === 'criteria' && (
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs bg-[#F8FAFC] dark:bg-slate-950/60">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Min Age</label>
                  <input
                    type="number"
                    min={18}
                    max={70}
                    placeholder="e.g. 21"
                    value={draftFilters.minAge || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({
                        ...p,
                        minAge: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Max Age</label>
                  <input
                    type="number"
                    min={18}
                    max={70}
                    placeholder="e.g. 32"
                    value={draftFilters.maxAge || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({
                        ...p,
                        maxAge: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Marital Status</label>
                  <select
                    value={draftFilters.maritalStatus || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, maritalStatus: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {MARITAL_STATUS_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Min Height</label>
                  <select
                    value={draftFilters.minHeightCm || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({
                        ...p,
                        minHeightCm: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {HEIGHT_OPTIONS.map((h) => (
                      <option key={h.cm} value={h.cm}>{h.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Max Height</label>
                  <select
                    value={draftFilters.maxHeightCm || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({
                        ...p,
                        maxHeightCm: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {HEIGHT_OPTIONS.map((h) => (
                      <option key={h.cm} value={h.cm}>{h.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Mother Tongue</label>
                  <select
                    value={draftFilters.motherTongue || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, motherTongue: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {MOTHER_TONGUE_OPTIONS.map((mt) => (
                      <option key={mt} value={mt}>{mt}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Denomination</label>
                  <select
                    value={draftFilters.denomination || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, denomination: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {DENOMINATION_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Division</label>
                  <select
                    value={draftFilters.division || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, division: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {DIVISION_OPTIONS.map((dv) => (
                      <option key={dv} value={dv}>{dv}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Education</label>
                  <select
                    value={draftFilters.education?.[0] || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({
                        ...p,
                        education: e.target.value ? [e.target.value] : undefined,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {EDUCATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                      <option key={o.label} value={o.label}>{o.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Occupation</label>
                  <select
                    value={draftFilters.occupation || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, occupation: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {OCCUPATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                      <option key={o.label} value={o.label}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Employed In</label>
                  <select
                    value={draftFilters.employmentType || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, employmentType: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {EMPLOYMENT_TYPE_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                      <option key={o.label} value={o.label}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Physical Status</label>
                  <select
                    value={draftFilters.physicalStatus || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, physicalStatus: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {PHYSICAL_STATUS_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Country</label>
                  <select
                    value={draftFilters.country || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, country: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {COUNTRY_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">State</label>
                  <select
                    value={draftFilters.state || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, state: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {(draftFilters.country && draftFilters.country !== 'India'
                      ? GLOBAL_STATES
                      : INDIA_STATES
                    ).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">City</label>
                  <input
                    type="text"
                    placeholder="e.g. Hyderabad"
                    value={draftFilters.city || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, city: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Eating Habits</label>
                  <select
                    value={draftFilters.eatingHabits || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, eatingHabits: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {EATING_HABITS_OPTIONS.filter((o) => o !== 'Not Specified').map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Drinking / Smoking</label>
                  <select
                    value={draftFilters.drinkingHabits || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({
                        ...p,
                        drinkingHabits: e.target.value || undefined,
                        smokingHabits: e.target.value || undefined,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {SMOKING_DRINKING_OPTIONS.filter((o) => o !== 'Not Specified').map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Family Values</label>
                  <select
                    value={draftFilters.familyValues || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, familyValues: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {FAMILY_VALUES_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Family Status</label>
                  <select
                    value={draftFilters.familyStatus || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, familyStatus: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {FAMILY_STATUS_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Family Type</label>
                  <select
                    value={draftFilters.familyType || ''}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, familyType: e.target.value || undefined }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">Any</option>
                    {FAMILY_TYPE_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(draftFilters.baptizedOnly)}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, baptizedOnly: e.target.checked || undefined }))
                    }
                  />
                  <span>Baptized Only</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(draftFilters.withPhotoOnly)}
                    onChange={(e) =>
                      setDraftFilters((p) => ({ ...p, withPhotoOnly: e.target.checked || undefined }))
                    }
                  />
                  <span>With Photo Only</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(draftFilters.mutualMatchesOnly)}
                    onChange={(e) =>
                      setDraftFilters((p) => ({
                        ...p,
                        mutualMatchesOnly: e.target.checked || undefined,
                      }))
                    }
                  />
                  <span>Mutual Matches Only</span>
                </label>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setDraftFilters({})}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Reset{activeDraftCount > 0 ? ` (${activeDraftCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyCriteria(draftFilters);
                  onClose();
                }}
                className="flex-1 sm:flex-initial sm:min-w-[200px] py-2.5 px-6 rounded-full bg-[#E04B5A] hover:bg-[#c83b4a] text-white text-xs sm:text-sm font-extrabold cursor-pointer shadow-xs"
              >
                Search Profiles
              </button>
            </div>
          </>
        )}

        {/* TAB 2: BY PROFILE ID OR NAME */}
        {activeTab === 'profile_id' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8FAFC] dark:bg-slate-950/60">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSearchProfileOrName();
              }}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xs"
            >
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Search by Matrimony ID or Name
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Enter a Profile ID (for example, <span className="font-mono font-bold">RMT820</span> or <span className="font-mono font-bold">820</span>) or search by member name, city, or occupation.
                </p>
              </div>

              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <Search size={17} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => {
                    setQueryInput(e.target.value);
                    if (idStatus) setIdStatus(null);
                  }}
                  placeholder="Enter ID (e.g. RMT820) or Name (e.g. Naomi)"
                  autoFocus
                  className="flex-1 bg-transparent text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-hidden"
                />
                {queryInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryInput('');
                      setIdStatus(null);
                      setKeywordResults([]);
                    }}
                    className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {idStatus && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 space-y-1.5">
                  <p className="font-semibold">{idStatus.message}</p>
                  {idStatus.reason === 'hidden_by_you' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAccountSettings();
                      }}
                      className="font-extrabold underline text-[#E04B5A] cursor-pointer"
                    >
                      Go to Account Settings →
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={searching}
                className="w-full py-2.5 rounded-xl bg-[#E04B5A] hover:bg-[#c83b4a] text-white text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-70"
              >
                {searching ? 'Searching Profiles...' : 'View Profile / Search'}
              </button>
            </form>

            {/* Keyword/Name Search Matches */}
            {keywordResults.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Matching Profiles ({keywordResults.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setKeywordResults([])}
                    className="text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Clear results
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {keywordResults.map((cand) => (
                    <button
                      key={cand.uid}
                      type="button"
                      onClick={() => {
                        persistRecentId({
                          uid: cand.uid,
                          profileCode: cand.profileCode,
                          displayName: cand.displayName,
                          age: cand.age ?? null,
                          city: cand.location?.city || cand.location?.state || '',
                          signedProfilePhoto: cand.signedProfilePhoto || null,
                          searchedAtMs: Date.now(),
                        });
                        onSelectCandidate(cand);
                        onClose();
                      }}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-2 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                          {cand.signedProfilePhoto ? (
                            <img src={cand.signedProfilePhoto} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <User size={18} className="text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {cand.displayName}
                            </span>
                            {cand.verificationSummary?.adminApproved && (
                              <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-orange-50 dark:bg-orange-950/50 text-[#EA580C] font-mono text-[10px] font-bold">
                              {cand.profileCode}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                            <span>
                              {[
                                cand.age ? `${cand.age} Yrs` : null,
                                cand.heightCm ? formatHeightCm(cand.heightCm).split(' ')[0] : null,
                                cand.career?.profession || null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                            {cand.location?.city && (
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin size={10} /> {cand.location.city}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Recent ID Searches */}
            {recentIds.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-white">
                    <Clock size={14} className="text-slate-400" />
                    <span>Recent ID Searches</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearRecentIds}
                    className="text-[11px] font-bold text-[#E04B5A] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentIds.map((item) => {
                    const meta = [item.age ? `${item.age} Yrs` : null, item.city || null]
                      .filter(Boolean)
                      .join(' • ');
                    return (
                      <button
                        key={item.uid}
                        type="button"
                        onClick={() => handleSearchProfileOrName(item.profileCode)}
                        className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                            {item.signedProfilePhoto ? (
                              <img src={item.signedProfilePhoto} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <User size={16} className="text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {item.displayName}{' '}
                              <span className="font-mono text-[#EA580C]">({item.profileCode})</span>
                            </div>
                            {meta && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {meta}
                              </p>
                            )}
                          </div>
                        </div>
                        <ChevronRight size={16} className="text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
