'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Heart,
  Star,
  Phone,
  Lock,
  ShieldCheck,
  MapPin,
  Briefcase,
  GraduationCap,
  Users,
  MessageCircle,
  Flag,
  EyeOff,
  CheckCircle2,
  Camera,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  User,
} from 'lucide-react';
import { formatHeightCm, webMatrimonyApi } from '@/lib/matrimonyApi';
import type { MatrimonyMatchCandidate, MemberEntitlements } from '@/types/matrimony';

interface Props {
  candidate: MatrimonyMatchCandidate | null;
  allCandidates?: MatrimonyMatchCandidate[];
  entitlements?: MemberEntitlements | null;
  onClose: () => void;
  onSelectCandidate?: (candidate: MatrimonyMatchCandidate) => void;
  onSeeAllMatches?: () => void;
  onShortlistToggle: (uid: string) => Promise<void>;
  onSendInterest: (uid: string) => Promise<void>;
  onRespondInterest: (uid: string, action: 'accept' | 'decline' | 'cancel' | 'withdraw') => Promise<void>;
  onOpenChat: (candidate: MatrimonyMatchCandidate) => void;
  onOpenUpgrade: () => void;
  onDismissed: (uid: string) => void;
}

export function MatrimonyMatchModal({
  candidate,
  allCandidates = [],
  entitlements,
  onClose,
  onSelectCandidate,
  onSeeAllMatches,
  onShortlistToggle,
  onSendInterest,
  onRespondInterest,
  onOpenChat,
  onOpenUpgrade,
  onDismissed,
}: Props) {
  const [localCandidate, setLocalCandidate] = useState<MatrimonyMatchCandidate | null>(candidate);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [unlocking, setUnlocking] = useState(false);
  const [requestingPhoto, setRequestingPhoto] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState('Inappropriate Behavior');
  const [reportReason, setReportReason] = useState('');
  const [alsoHide, setAlsoHide] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const modalBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLocalCandidate(candidate);
    setActivePhotoIdx(0);
    setActionMsg(null);
    setReportOpen(false);
    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }
    if (candidate?.uid) {
      webMatrimonyApi.recordProfileView(candidate.uid).catch(() => {});
      webMatrimonyApi
        .getCandidatePhotos(candidate.uid)
        .then((res) => {
          if (res?.success && res.hasAccess) {
            setLocalCandidate((prev) =>
              prev && prev.uid === candidate.uid
                ? {
                    ...prev,
                    signedProfilePhoto: res.profilePhoto || prev.signedProfilePhoto,
                    signedGallery:
                      Array.isArray(res.gallery) && res.gallery.length > 0
                        ? res.gallery
                        : prev.signedGallery,
                  }
                : prev
            );
          }
        })
        .catch(() => {});
    }
  }, [candidate]);

  // Smart compatibility recommendations matching Mobile MatrimonyMatchDetailScreen.tsx
  const profilesYouMayLike = useMemo(() => {
    if (!localCandidate) return [];
    const map = new Map<string, MatrimonyMatchCandidate>();
    for (const m of allCandidates) {
      if (m?.uid && m.uid !== localCandidate.uid && !map.has(m.uid)) {
        map.set(m.uid, m);
      }
    }

    const candAge = typeof localCandidate.age === 'number' ? localCandidate.age : null;
    const candCity = String(localCandidate.location?.village || localCandidate.location?.city || '').toLowerCase();
    const candState = String(localCandidate.location?.state || '').toLowerCase();
    const candTongue = String(localCandidate.motherTongue || '').toLowerCase();

    return Array.from(map.values())
      .map((item) => {
        let rank = item.matchScore || 0;
        if (!item.interestStatus) rank += 20;
        if (item.signedProfilePhoto) rank += 15;
        if (candAge !== null && typeof item.age === 'number' && Math.abs(item.age - candAge) <= 3) {
          rank += 8;
        }
        const itemCity = String(item.location?.village || item.location?.city || '').toLowerCase();
        const itemState = String(item.location?.state || '').toLowerCase();
        const itemTongue = String(item.motherTongue || '').toLowerCase();
        if (candCity && itemCity === candCity) rank += 6;
        else if (candState && itemState === candState) rank += 4;
        if (candTongue && itemTongue === candTongue) rank += 5;
        if (item.sharedInterests?.length) rank += Math.min(8, item.sharedInterests.length * 2);
        return { item, rank };
      })
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 8)
      .map((x) => x.item);
  }, [allCandidates, localCandidate]);

  const currentIdx = localCandidate
    ? allCandidates.findIndex((m) => m.uid === localCandidate.uid)
    : -1;
  const prevCandidate = currentIdx > 0 ? allCandidates[currentIdx - 1] : null;
  const nextCandidate =
    currentIdx >= 0 && currentIdx + 1 < allCandidates.length ? allCandidates[currentIdx + 1] : null;

  if (!localCandidate) return null;

  const photos = [
    ...(localCandidate.signedProfilePhoto ? [localCandidate.signedProfilePhoto] : []),
    ...(localCandidate.signedGallery || []),
  ].filter(Boolean);

  const handleUnlockContact = async () => {
    setUnlocking(true);
    setActionMsg(null);
    try {
      const res = await webMatrimonyApi.unlockContact(localCandidate.uid);
      setLocalCandidate((prev) =>
        prev
          ? {
              ...prev,
              contactPhone: res.contactPhone ?? prev.contactPhone,
              dob: res.dob ?? prev.dob,
              isContactUnlocked: true,
            }
          : prev
      );
      setActionMsg('Contact number & birth details unlocked.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to unlock contact.';
      if (msg.toLowerCase().includes('upgrade') || msg.toLowerCase().includes('limit')) {
        onOpenUpgrade();
      } else {
        setActionMsg(msg);
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleRequestPhoto = async () => {
    setRequestingPhoto(true);
    try {
      await webMatrimonyApi.requestPhotoAccess(localCandidate.uid);
      setLocalCandidate((prev) => (prev ? { ...prev, photoRequestStatus: 'pending' } : prev));
      setActionMsg('Photo access request sent.');
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Failed to request photo access.');
    } finally {
      setRequestingPhoto(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await webMatrimonyApi.reportProfile({
        targetUid: localCandidate.uid,
        category: reportCategory,
        reason: reportReason,
        source: 'profile',
        alsoHide,
      });
      setReportOpen(false);
      if (alsoHide) {
        onDismissed(localCandidate.uid);
        onClose();
      } else {
        setActionMsg('Report submitted to Church Administration.');
      }
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  const handleDismiss = async (type: 'dont_show' | 'blocked') => {
    try {
      await webMatrimonyApi.dismissMatch(localCandidate.uid, type);
      onDismissed(localCandidate.uid);
      onClose();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Fixed Header (Never overlaps scrollable profile content) */}
        <div className="shrink-0 bg-white dark:bg-slate-900 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/50 text-[#EA580C] font-mono text-[11px] font-extrabold shrink-0">
              {localCandidate.profileCode}
            </span>
            <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {localCandidate.displayName}
            </h3>
            {localCandidate.verificationSummary?.adminApproved && (
              <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(prevCandidate || nextCandidate) && onSelectCandidate && (
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  disabled={!prevCandidate}
                  onClick={() => prevCandidate && onSelectCandidate(prevCandidate)}
                  className="p-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Previous Profile"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  disabled={!nextCandidate}
                  onClick={() => nextCandidate && onSelectCandidate(nextCandidate)}
                  className="p-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Next Profile"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              aria-label="Close profile dialog"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div ref={modalBodyRef} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {actionMsg && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-200">
              {actionMsg}
            </div>
          )}

          {/* Hero Photo + Quick Summary */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-5 space-y-2.5">
              <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                {localCandidate.isPhotoProtected && photos.length === 0 ? (
                  <div className="p-5 text-center space-y-2.5">
                    <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#EA580C] flex items-center justify-center mx-auto">
                      <Lock size={22} />
                    </div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Protected Member Photos
                    </p>
                    <button
                      type="button"
                      disabled={requestingPhoto || localCandidate.photoRequestStatus === 'pending'}
                      onClick={handleRequestPhoto}
                      className="px-4 py-1.5 rounded-full bg-[#EA580C] text-white text-[11px] font-bold disabled:opacity-60 cursor-pointer"
                    >
                      {localCandidate.photoRequestStatus === 'pending'
                        ? 'Photo Request Pending'
                        : requestingPhoto
                        ? 'Sending...'
                        : 'Request Photo Access'}
                    </button>
                  </div>
                ) : photos.length > 0 ? (
                  <img
                    src={photos[activePhotoIdx] || photos[0]}
                    alt={localCandidate.displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-slate-400 space-y-1">
                    <Camera size={28} className="mx-auto" />
                    <p className="text-xs">No photo available</p>
                  </div>
                )}

                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-extrabold backdrop-blur-xs">
                  {localCandidate.matchScore}% Match
                </span>
              </div>

              {photos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {photos.map((u, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActivePhotoIdx(i)}
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                        activePhotoIdx === i ? 'border-[#EA580C]' : 'border-transparent opacity-70'
                      }`}
                    >
                      <img src={u} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Key Metadata + Action Bar */}
            <div className="md:col-span-7 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {localCandidate.displayName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {[
                      localCandidate.age ? `${localCandidate.age} yrs` : null,
                      formatHeightCm(localCandidate.heightCm),
                      localCandidate.maritalStatus,
                      localCandidate.motherTongue,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center gap-2">
                    <MapPin size={15} className="text-[#EA580C] shrink-0" />
                    <span className="truncate">
                      {[localCandidate.location?.city, localCandidate.location?.state, localCandidate.location?.country]
                        .filter(Boolean)
                        .join(', ') || 'India'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center gap-2">
                    <Briefcase size={15} className="text-blue-600 shrink-0" />
                    <span className="truncate">
                      {localCandidate.career?.profession || localCandidate.career?.occupationCategory || 'Not specified'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center gap-2">
                    <GraduationCap size={15} className="text-purple-600 shrink-0" />
                    <span className="truncate">{localCandidate.education?.qualification || 'Education'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center gap-2">
                    <Sparkles size={15} className="text-emerald-600 shrink-0" />
                    <span className="truncate">
                      {localCandidate.faithSummary?.denomination || 'Christian'}
                      {localCandidate.faithSummary?.baptized ? ' · Baptized' : ''}
                    </span>
                  </div>
                </div>

                {/* Contact Number Unlock Card */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/20 border border-orange-200/80 dark:border-orange-900/50 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Phone size={14} className="text-[#EA580C]" />
                      <span>
                        {localCandidate.isContactUnlocked && localCandidate.contactPhone
                          ? localCandidate.contactPhone
                          : localCandidate.maskedPhone || 'Protected Phone Number'}
                      </span>
                    </span>
                    <span className="text-[10.5px] text-slate-500 block mt-0.5">
                      {localCandidate.isContactUnlocked
                        ? `DOB: ${localCandidate.dob || 'Verified'}`
                        : entitlements && entitlements.tier !== 'free'
                        ? `${entitlements.contactNumbersRemaining === -1 ? 'Unlimited' : entitlements.contactNumbersRemaining} unlocks remaining`
                        : 'Upgrade to Silver / Gold / Platinum to view phone'}
                    </span>
                  </div>
                  {!localCandidate.isContactUnlocked && (
                    <button
                      type="button"
                      disabled={unlocking}
                      onClick={handleUnlockContact}
                      className="px-3.5 py-1.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {unlocking ? 'Unlocking...' : 'Unlock Contact'}
                    </button>
                  )}
                </div>

                {localCandidate.aboutMe && (
                  <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/40 p-3.5 rounded-2xl">
                    <span className="font-bold text-slate-900 dark:text-white block mb-1">About</span>
                    {localCandidate.aboutMe}
                  </div>
                )}
              </div>

              {/* Primary Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setLocalCandidate((prev) => (prev ? { ...prev, isShortlisted: !prev.isShortlisted } : prev));
                    onShortlistToggle(localCandidate.uid);
                  }}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                    localCandidate.isShortlisted
                      ? 'bg-amber-50 border-amber-300 text-amber-700'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Star size={14} className={localCandidate.isShortlisted ? 'fill-amber-500 text-amber-500' : ''} />
                  <span>{localCandidate.isShortlisted ? 'Shortlisted' : 'Shortlist'}</span>
                </button>

                {localCandidate.interestStatus === 'accepted' ? (
                  <button
                    type="button"
                    onClick={() => onOpenChat(localCandidate)}
                    className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle size={14} />
                    <span>Message Now</span>
                  </button>
                ) : localCandidate.interestStatus === 'received_pending' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRespondInterest(localCandidate.uid, 'accept')}
                      className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 size={14} />
                      <span>Accept Interest</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondInterest(localCandidate.uid, 'decline')}
                      className="px-3.5 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                ) : localCandidate.interestStatus === 'sent_pending' ? (
                  <button
                    type="button"
                    onClick={() => onRespondInterest(localCandidate.uid, 'cancel')}
                    className="px-4 py-2 rounded-full bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer"
                  >
                    Interest Sent (Withdraw)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalCandidate((prev) => (prev ? { ...prev, interestStatus: 'sent_pending' } : prev));
                      onSendInterest(localCandidate.uid);
                    }}
                    className="px-5 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Heart size={14} />
                    <span>Send Interest</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDismiss('dont_show')}
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 cursor-pointer"
                  title="Don't show this profile"
                >
                  <EyeOff size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen((p) => !p)}
                  className="p-2 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                  title="Report or Block Profile"
                >
                  <Flag size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Family, Lifestyle, Interests & Preferences Comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 space-y-2.5">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Users size={15} className="text-[#EA580C]" />
                <span>Personal, Faith, Family &amp; Lifestyle</span>
              </h4>
              <div className="space-y-1 text-slate-600 dark:text-slate-300">
                <p>Religion: <strong>{localCandidate.faithSummary?.religion || 'Christian'}</strong> · Denomination: <strong>{localCandidate.faithSummary?.denomination || '—'}</strong></p>
                {localCandidate.faithSummary?.division && (
                  <p>Division: <strong>{localCandidate.faithSummary.division}</strong> · Values: <strong>{localCandidate.faithSummary?.religiousValues || '—'}</strong></p>
                )}
                {localCandidate.education?.college && (
                  <p>College: <strong>{localCandidate.education.college}</strong></p>
                )}
                {localCandidate.annualIncomeRange && (
                  <p>Annual Income: <strong>{localCandidate.annualIncomeRange}</strong></p>
                )}
                <p>Family Status: <strong>{localCandidate.familySummary?.familyStatus || '—'}</strong> · Type: <strong>{localCandidate.familySummary?.familyType || '—'}</strong></p>
                {localCandidate.familySummary?.familyValues && (
                  <p>Family Values: <strong>{localCandidate.familySummary.familyValues}</strong></p>
                )}
                {(localCandidate.familyDetails?.fatherOccupation || localCandidate.familyDetails?.motherOccupation) && (
                  <p>
                    Father: <strong>{localCandidate.familyDetails?.fatherOccupation || '—'}</strong> · Mother:{' '}
                    <strong>{localCandidate.familyDetails?.motherOccupation || '—'}</strong>
                  </p>
                )}
                {(localCandidate.familyDetails?.brothers || localCandidate.familyDetails?.sisters) && (
                  <p>
                    Siblings:{' '}
                    <strong>
                      {[
                        localCandidate.familyDetails?.brothers ? `${localCandidate.familyDetails.brothers} Brother(s)` : null,
                        localCandidate.familyDetails?.sisters ? `${localCandidate.familyDetails.sisters} Sister(s)` : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </strong>
                  </p>
                )}
                {localCandidate.familyDetails?.familyOrigin && (
                  <p>Ancestral Origin: <strong>{localCandidate.familyDetails.familyOrigin}</strong></p>
                )}
                {localCandidate.familyDetails?.familyIntro && (
                  <p className="pt-1 italic text-slate-500 dark:text-slate-400">“{localCandidate.familyDetails.familyIntro}”</p>
                )}
                <p>
                  Eating: <strong>{localCandidate.habits?.eatingHabits || 'Not specified'}</strong> · Smoking:{' '}
                  <strong>{localCandidate.habits?.smokingHabits || 'No'}</strong> · Drinking:{' '}
                  <strong>{localCandidate.habits?.drinkingHabits || 'No'}</strong>
                </p>
              </div>

              {localCandidate.interests && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                  <span className="font-bold text-slate-800 dark:text-slate-200 block text-[11px]">
                    Hobbies &amp; Personal Interests
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {Object.values(localCandidate.interests)
                      .flat()
                      .filter(Boolean)
                      .slice(0, 14)
                      .map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {localCandidate.partnerPreferencesComparison && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Partner Preferences ({localCandidate.partnerPreferencesComparison.matchedCount}/
                  {localCandidate.partnerPreferencesComparison.totalCount} Matched)
                </h4>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {localCandidate.partnerPreferencesComparison.sections.map((sec, sIdx) => (
                    <div key={sIdx} className="space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#EA580C]">
                        {sec.title}
                      </span>
                      {sec.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-500">{item.label}</span>
                          <span className={item.matched ? 'text-emerald-600 font-bold text-right' : 'text-slate-500 text-right'}>
                            {item.matched ? '✓ ' : ''}
                            {item.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Inline Report Drawer */}
          {reportOpen && (
            <form
              onSubmit={handleSubmitReport}
              className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-rose-700 dark:text-rose-300">Report or Block Member</h4>
                <button
                  type="button"
                  onClick={() => handleDismiss('blocked')}
                  className="text-[11px] font-bold text-rose-600 underline cursor-pointer"
                >
                  Block Directly
                </button>
              </div>
              <select
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white dark:bg-slate-900"
              >
                <option value="Inappropriate Behavior">Inappropriate Behavior</option>
                <option value="Fake or Misleading Profile">Fake or Misleading Profile</option>
                <option value="Abusive Messages">Abusive Messages</option>
                <option value="Spam or Solicitation">Spam or Solicitation</option>
              </select>
              <textarea
                rows={2}
                placeholder="Optional details for Church Administration..."
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white dark:bg-slate-900"
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={alsoHide} onChange={(e) => setAlsoHide(e.target.checked)} />
                  <span>Also hide profile from my matches</span>
                </label>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-rose-600 text-white font-bold cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          )}

          {/* Profiles you may like (Matches Mobile MatrimonyMatchDetailScreen.tsx) */}
          {profilesYouMayLike.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                  Profiles you may like
                </h4>
                {onSeeAllMatches && (
                  <button
                    type="button"
                    onClick={onSeeAllMatches}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] hover:underline cursor-pointer"
                  >
                    <span>See all</span>
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2">
                {profilesYouMayLike.map((rec) => {
                  const recAge = rec.age ? `${rec.age} Yrs` : null;
                  const recHeight = formatHeightCm(rec.heightCm);
                  const recMeta = [recAge, recHeight].filter(Boolean).join(', ');
                  return (
                    <button
                      key={rec.uid}
                      type="button"
                      onClick={() => {
                        if (onSelectCandidate) {
                          onSelectCandidate(rec);
                        } else {
                          setLocalCandidate(rec);
                          modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                      className="w-36 sm:w-40 shrink-0 text-left rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 overflow-hidden hover:border-[#EA580C]/60 hover:shadow-sm transition-all cursor-pointer group"
                    >
                      <div className="relative aspect-[4/5] bg-slate-200 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
                        {rec.signedProfilePhoto ? (
                          <img
                            src={rec.signedProfilePhoto}
                            alt={rec.displayName}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-slate-400">
                            <User size={28} />
                          </div>
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-extrabold backdrop-blur-xs">
                          {rec.matchScore}% Match
                        </span>
                      </div>
                      <div className="p-2.5 space-y-0.5">
                        <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {rec.displayName}
                        </p>
                        {recMeta && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {recMeta}
                          </p>
                        )}
                        {rec.location?.city && (
                          <p className="text-[10.5px] text-slate-400 truncate">
                            {rec.location.city}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
