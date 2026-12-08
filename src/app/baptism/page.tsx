'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  Waves,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  Award,
  Send,
  X,
  Info,
  User,
  Phone,
  MapPin,
  Droplets,
  MessageSquare,
  XCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import {
  collection,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';

export interface BaptismHistoryItem {
  status: string;
  note?: string;
  timestamp?: unknown;
}

export interface BaptismRequestRecord {
  id: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  dob?: string;
  age?: string;
  gender?: string;
  address?: string;
  previousBaptism?: boolean;
  reason?: string;
  preferredDate?: string;
  additionalNotes?: string;
  status: 'pending' | 'under_review' | 'approved' | 'completed' | 'rejected' | string;
  confirmedDate?: string;
  confirmedTime?: string;
  confirmedLocation?: string;
  adminRemarks?: string;
  statusHistory?: BaptismHistoryItem[];
  createdAt?: unknown;
}

function formatDateDisplay(raw?: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'object' && raw !== null && 'toDate' in raw) {
    const d = (raw as { toDate: () => Date }).toDate();
    return isNaN(d.getTime())
      ? ''
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const d = new Date(String(raw));
  if (isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function calculateAgeFromDob(dobStr: string): string {
  if (!dobStr) return '';
  const birth = new Date(dobStr);
  if (isNaN(birth.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 0 ? String(age) : '';
}

function getStatusBadge(status: string) {
  const s = (status || 'pending').toLowerCase();
  if (s === 'approved') {
    return {
      label: 'Approved',
      desc: 'Your baptism request has been approved! Please check your confirmed schedule below.',
      pillClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      Icon: CheckCircle2,
    };
  }
  if (s === 'completed') {
    return {
      label: 'Completed',
      desc: 'Congratulations on your Water Baptism! Welcome into the covenant family.',
      pillClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
      Icon: Award,
    };
  }
  if (s === 'under_review') {
    return {
      label: 'Under Review',
      desc: 'Our pastoral team is reviewing your request and will contact you shortly.',
      pillClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      Icon: Clock,
    };
  }
  if (s === 'rejected') {
    return {
      label: 'Declined',
      desc: 'Please see pastoral remarks below or contact the church office for guidance.',
      pillClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      Icon: XCircle,
    };
  }
  return {
    label: 'Pending Review',
    desc: 'Your request has been received and is awaiting pastoral review.',
    pillClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    Icon: AlertCircle,
  };
}

export default function BaptismPage() {
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const currentUid = user?.uid || profile?.uid || '';
  const currentPhone = (profile?.phone || user?.phoneNumber || '').replace(/[^0-9]/g, '').slice(-10);

  const [activeTab, setActiveTab] = useState<'requests' | 'apply' | 'guide'>('requests');
  const [requests, setRequests] = useState<BaptismRequestRecord[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Mobile-aligned Form State
  const [memberName, setMemberName] = useState(profile?.fullName || user?.displayName || '');
  const [memberPhone, setMemberPhone] = useState(profile?.phone || user?.phoneNumber || '');
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [address, setAddress] = useState('');
  const [previousBaptism, setPreviousBaptism] = useState<'No' | 'Yes'>('No');
  const [reason, setReason] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile?.fullName && !memberName) setMemberName(profile.fullName);
    if (profile?.phone && !memberPhone) setMemberPhone(profile.phone);
  }, [profile, memberName, memberPhone]);

  useEffect(() => {
    const colRef = collection(db, 'Rhema Church', 'rhema', 'baptism_requests');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const list: BaptismRequestRecord[] = [];
        snap.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const reqPhone = String(data.memberPhone || data.contactPhone || '')
            .replace(/[^0-9]/g, '')
            .slice(-10);
          const isMine =
            (currentUid && data.memberId === currentUid) ||
            (currentPhone && reqPhone && reqPhone === currentPhone);
          if (!isMine) return;

          list.push({
            id: d.id,
            memberId: String(data.memberId || ''),
            memberName: String(data.memberName || data.candidateName || 'Candidate'),
            memberPhone: String(data.memberPhone || data.contactPhone || ''),
            dob: data.dob ? String(data.dob) : '',
            age: data.age ? String(data.age) : '',
            gender: data.gender ? String(data.gender) : '',
            address: data.address ? String(data.address) : '',
            previousBaptism: Boolean(data.previousBaptism),
            reason: String(data.reason || data.testimony || ''),
            preferredDate: data.preferredDate ? String(data.preferredDate) : '',
            additionalNotes: data.additionalNotes ? String(data.additionalNotes) : '',
            status: String(data.status || 'pending'),
            confirmedDate: data.confirmedDate ? String(data.confirmedDate) : '',
            confirmedTime: data.confirmedTime ? String(data.confirmedTime) : '',
            confirmedLocation: data.confirmedLocation ? String(data.confirmedLocation) : '',
            adminRemarks: data.adminRemarks ? String(data.adminRemarks) : '',
            statusHistory: Array.isArray(data.statusHistory)
              ? (data.statusHistory as BaptismHistoryItem[])
              : [],
            createdAt: data.createdAt,
          });
        });

        setRequests(list);
        if (list.length > 0) {
          setSelectedReqId((prev) => prev || list[0].id);
        } else {
          setActiveTab((prev) => (prev === 'requests' ? 'apply' : prev));
        }
        setLoading(false);
      },
      (err) => {
        console.warn('[BaptismPage] onSnapshot error:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [currentUid, currentPhone]);

  const handleDobChange = (val: string) => {
    setDob(val);
    const computed = calculateAgeFromDob(val);
    if (computed) setAge(computed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim() || !reason.trim() || !preferredDate.trim()) return;

    setSubmitting(true);
    try {
      const currentUser = auth.currentUser;
      const colRef = collection(db, 'Rhema Church', 'rhema', 'baptism_requests');
      const nowIso = new Date().toISOString();
      const docRef = await addDoc(colRef, {
        churchId: 'rhema',
        memberId: currentUser ? currentUser.uid : 'guest_member',
        memberName: memberName.trim(),
        candidateName: memberName.trim(),
        memberPhone: memberPhone.trim(),
        contactPhone: memberPhone.trim(),
        dob: dob || '',
        age: age.trim() || '',
        gender,
        address: address.trim(),
        previousBaptism: previousBaptism === 'Yes',
        reason: reason.trim(),
        testimony: reason.trim(),
        preferredDate,
        additionalNotes: additionalNotes.trim(),
        status: 'pending',
        statusHistory: [
          {
            status: 'pending',
            note: 'Baptism request submitted',
            timestamp: nowIso,
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSelectedReqId(docRef.id);
      setActiveTab('requests');
      setReason('');
      setAdditionalNotes('');
      setNotification('Baptism request submitted successfully! Our pastoral team will review it.');
    } catch (err) {
      console.error('[BaptismPage] Submit error:', err);
      setNotification('Unable to submit baptism request. Please try again.');
    } finally {
      setSubmitting(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  const activeRequest = requests.find((r) => r.id === selectedReqId) || requests[0] || null;

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0B192C] via-[#0F4C5C] to-[#1E6F43] text-white p-6 md:p-8 shadow-xl">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-semibold border border-amber-400/30">
                <Waves size={14} />
                <span>{language === 'en' ? "Believer's Water Baptism" : t('home.quickMinistries')}</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-serif font-extrabold tracking-tight">
                Buried With Christ, Raised to New Life
              </h1>
              <p className="text-slate-200 text-xs md:text-sm leading-relaxed">
                &ldquo;We were therefore buried with him through baptism into death in order that, just as Christ was raised from the dead through the glory of the Father, we too may live a new life.&rdquo; —{' '}
                <span className="text-amber-300 font-semibold">Romans 6:4</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCertModalOpen(true)}
              className="self-start md:self-auto px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 border border-white/20 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <Award size={16} />
              <span>Sample Certificate</span>
            </button>
          </div>
        </div>

        {notification && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{notification}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-[#0F4C5C] text-white shadow-xs'
                  : 'bg-white dark:bg-[#131C27] text-[#5C665F] dark:text-slate-300 border border-[#EBE6DC] dark:border-[#222F3E]'
              }`}
            >
              My Requests ({requests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('apply')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'apply'
                  ? 'bg-[#0F4C5C] text-white shadow-xs'
                  : 'bg-white dark:bg-[#131C27] text-[#5C665F] dark:text-slate-300 border border-[#EBE6DC] dark:border-[#222F3E]'
              }`}
            >
              Request Baptism
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'guide'
                  ? 'bg-[#0F4C5C] text-white shadow-xs'
                  : 'bg-white dark:bg-[#131C27] text-[#5C665F] dark:text-slate-300 border border-[#EBE6DC] dark:border-[#222F3E]'
              }`}
            >
              Biblical Guide &amp; Preparation
            </button>
          </div>
        </div>

        {/* TAB 1: MY REQUESTS & STATUS */}
        {activeTab === 'requests' && (
          <div className="space-y-5">
            {loading ? (
              <div className="py-12 text-center text-xs text-[#5C665F] dark:text-slate-400">
                Loading your baptism requests...
              </div>
            ) : !activeRequest ? (
              <div className="p-10 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-center space-y-3">
                <Droplets size={36} className="mx-auto text-[#0F4C5C] dark:text-teal-400" />
                <h3 className="text-base font-bold text-[#18221B] dark:text-white">
                  No Baptism Requests Yet
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
                  Ready to take the next step of faith? Submit a water baptism request for yourself or a family member.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('apply')}
                  className="px-5 py-2.5 rounded-full bg-[#0F4C5C] hover:bg-[#0B3A47] text-white text-xs font-bold cursor-pointer"
                >
                  Request Baptism Now
                </button>
              </div>
            ) : (
              <>
                {requests.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {requests.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedReqId(r.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                          activeRequest.id === r.id
                            ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950 border-transparent'
                            : 'bg-white dark:bg-[#131C27] text-[#5C665F] border-[#EBE6DC] dark:border-[#222F3E]'
                        }`}
                      >
                        {r.memberName}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* LEFT COLUMN: Candidate Card, Schedule, Metrics, Details */}
                  <div className="lg:col-span-7 space-y-5">
                    {(() => {
                      const badge = getStatusBadge(activeRequest.status);
                      const BadgeIcon = badge.Icon;
                      return (
                        <div className="p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                              <div className="w-12 h-12 rounded-full bg-[#0F4C5C] text-white font-extrabold text-lg flex items-center justify-center shrink-0">
                                {(activeRequest.memberName || 'C')[0].toUpperCase()}
                              </div>
                              <div>
                                <h2 className="text-lg font-extrabold text-[#18221B] dark:text-white">
                                  {activeRequest.memberName}
                                </h2>
                                <p className="text-xs text-[#5C665F] dark:text-slate-400">
                                  {activeRequest.memberPhone || 'Candidate'} · Submitted{' '}
                                  {formatDateDisplay(activeRequest.createdAt) || 'Recently'}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 ${badge.pillClass}`}
                            >
                              <BadgeIcon size={13} />
                              <span>{badge.label}</span>
                            </span>
                          </div>

                          <div className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${badge.pillClass}`}>
                            <BadgeIcon size={16} className="shrink-0 mt-0.5" />
                            <span>{badge.desc}</span>
                          </div>

                          {/* Confirmed Schedule */}
                          {(activeRequest.status === 'approved' || activeRequest.status === 'completed') &&
                            (activeRequest.confirmedDate || activeRequest.confirmedLocation) && (
                              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                                <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                                  <Sparkles size={14} /> CONFIRMED BAPTISM SCHEDULE
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                  <div>
                                    <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                                      Date
                                    </div>
                                    <div className="font-bold text-[#18221B] dark:text-white">
                                      {formatDateDisplay(activeRequest.confirmedDate)}
                                    </div>
                                  </div>
                                  {activeRequest.confirmedTime && (
                                    <div>
                                      <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                                        Time
                                      </div>
                                      <div className="font-bold text-[#18221B] dark:text-white">
                                        {activeRequest.confirmedTime}
                                      </div>
                                    </div>
                                  )}
                                  {activeRequest.confirmedLocation && (
                                    <div>
                                      <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                                        Venue
                                      </div>
                                      <div className="font-bold text-[#18221B] dark:text-white">
                                        {activeRequest.confirmedLocation}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                          {/* Metric Tiles */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="p-3.5 rounded-2xl bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E]">
                              <div className="text-[10px] font-bold uppercase text-[#5C665F] dark:text-slate-400 flex items-center gap-1">
                                <Calendar size={11} /> Preferred Date
                              </div>
                              <div className="text-xs font-bold text-[#18221B] dark:text-white mt-1">
                                {formatDateDisplay(activeRequest.preferredDate) || 'Flexible'}
                              </div>
                            </div>
                            <div className="p-3.5 rounded-2xl bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E]">
                              <div className="text-[10px] font-bold uppercase text-[#5C665F] dark:text-slate-400 flex items-center gap-1">
                                <Droplets size={11} /> Previous Baptism
                              </div>
                              <div className="text-xs font-bold text-[#18221B] dark:text-white mt-1">
                                {activeRequest.previousBaptism ? 'Yes (Earlier)' : 'No (First Time)'}
                              </div>
                            </div>
                          </div>

                          {activeRequest.reason && (
                            <div className="p-4 rounded-2xl bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] space-y-1">
                              <div className="text-[10px] font-bold uppercase text-[#0F4C5C] dark:text-teal-400 flex items-center gap-1">
                                <MessageSquare size={12} /> Reason for Baptism
                              </div>
                              <p className="text-xs italic text-[#334155] dark:text-slate-300">
                                &ldquo;{activeRequest.reason}&rdquo;
                              </p>
                            </div>
                          )}

                          {/* Candidate Details */}
                          <div className="pt-2 border-t border-[#EBE6DC] dark:border-[#222F3E] grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                            {activeRequest.gender && (
                              <div>
                                <span className="text-[#5C665F] dark:text-slate-400 block text-[10px] uppercase font-bold">
                                  Gender
                                </span>
                                <span className="font-semibold text-[#18221B] dark:text-white">
                                  {activeRequest.gender}
                                </span>
                              </div>
                            )}
                            {activeRequest.age && (
                              <div>
                                <span className="text-[#5C665F] dark:text-slate-400 block text-[10px] uppercase font-bold">
                                  Age
                                </span>
                                <span className="font-semibold text-[#18221B] dark:text-white">
                                  {activeRequest.age} yrs
                                </span>
                              </div>
                            )}
                            {activeRequest.address && (
                              <div className="col-span-2 sm:col-span-1">
                                <span className="text-[#5C665F] dark:text-slate-400 block text-[10px] uppercase font-bold">
                                  Address
                                </span>
                                <span className="font-semibold text-[#18221B] dark:text-white truncate block">
                                  {activeRequest.address}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* RIGHT COLUMN: Pastoral Remarks + Status History Timeline */}
                  <div className="lg:col-span-5 space-y-5">
                    {activeRequest.adminRemarks && (
                      <div className="p-5 rounded-3xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1.5">
                        <div className="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                          <Info size={14} /> Pastoral Remarks / Guidance
                        </div>
                        <p className="text-xs text-blue-800 dark:text-blue-200 leading-relaxed">
                          {activeRequest.adminRemarks}
                        </p>
                      </div>
                    )}

                    <div className="p-5 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-4">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                        STATUS HISTORY
                      </h3>
                      {!activeRequest.statusHistory || activeRequest.statusHistory.length === 0 ? (
                        <p className="text-xs text-[#5C665F] dark:text-slate-400">
                          Application logged and awaiting pastoral review.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {activeRequest.statusHistory.map((h, idx) => (
                            <div key={idx} className="flex items-start gap-3">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#0F4C5C] mt-1.5 shrink-0" />
                              <div className="space-y-0.5 text-xs">
                                <div className="font-bold uppercase text-[10px] text-[#0F4C5C] dark:text-teal-400">
                                  {h.status?.replace(/_/g, ' ')}
                                </div>
                                <div className="text-[#18221B] dark:text-white font-medium">
                                  {h.note || 'Status updated'}
                                </div>
                                {Boolean(h.timestamp) && (
                                  <div className="text-[11px] text-[#5C665F] dark:text-slate-400">
                                    {formatDateDisplay(h.timestamp)}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: REQUEST BAPTISM FORM (2-column web alignment) */}
        {activeTab === 'apply' && (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* LEFT COLUMN: Candidate Personal Details */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-4">
              <h2 className="text-base font-extrabold text-[#18221B] dark:text-white">
                Candidate Details
              </h2>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400 flex items-center gap-1.5">
                  <User size={13} /> Member / Candidate Name *
                </label>
                <input
                  type="text"
                  required
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Enter Candidate Full Name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400 flex items-center gap-1.5">
                  <Phone size={13} /> Contact Phone Number
                </label>
                <input
                  type="tel"
                  value={memberPhone}
                  onChange={(e) => setMemberPhone(e.target.value)}
                  placeholder="Contact Mobile Number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => handleDobChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                    Age (Years)
                  </label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Age"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400 block">
                  Gender
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['Male', 'Female'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        gender === g
                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                          : 'bg-[#FAFAF9] dark:bg-[#0E1520] text-[#5C665F] border-[#EBE6DC] dark:border-[#222F3E]'
                      }`}
                    >
                      {g === 'Male' ? '👨 Male' : '👩 Female'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400 flex items-center gap-1.5">
                  <MapPin size={13} /> Address / Village / City
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter street, village or city"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                />
              </div>
            </div>

            {/* RIGHT COLUMN: Faith Testimony & Schedule */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-4">
              <h2 className="text-base font-extrabold text-[#18221B] dark:text-white">
                Testimony &amp; Schedule
              </h2>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400 block">
                  Have you been baptized before?
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviousBaptism('No')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                      previousBaptism === 'No'
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-[#FAFAF9] dark:bg-[#0E1520] text-[#5C665F] border-[#EBE6DC] dark:border-[#222F3E]'
                    }`}
                  >
                    No (First Time)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviousBaptism('Yes')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                      previousBaptism === 'Yes'
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-[#FAFAF9] dark:bg-[#0E1520] text-[#5C665F] border-[#EBE6DC] dark:border-[#222F3E]'
                    }`}
                  >
                    Yes (Previously)
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                  Reason for Baptism *
                </label>
                <textarea
                  rows={4}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tell us about your faith in Jesus Christ and why baptism is desired..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                  Preferred Baptism Date *
                </label>
                <input
                  type="date"
                  required
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#5C665F] dark:text-slate-400">
                  Additional Notes / Prayer Needs (Optional)
                </label>
                <textarea
                  rows={2}
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="Any health considerations or notes for the pastoral team..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-[#FAFAF9] dark:bg-[#0E1520] text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-full bg-[#0F4C5C] hover:bg-[#0B3A47] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? <RefreshCw size={15} className="animate-spin" /> : <Send size={15} />}
                <span>Submit Baptism Request</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: BIBLICAL GUIDE & PREPARATION */}
        {activeTab === 'guide' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
              <BookOpen size={22} className="text-amber-500" />
              <h3 className="font-bold text-base text-[#18221B] dark:text-white">
                The Great Commission
              </h3>
              <div className="text-xs font-bold text-amber-600">Matthew 28:19</div>
              <p className="text-xs text-[#5C665F] dark:text-slate-400 italic leading-relaxed">
                &ldquo;Go therefore and make disciples of all nations, baptizing them in the name of the Father and of the Son and of the Holy Spirit.&rdquo;
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
              <Waves size={22} className="text-emerald-600" />
              <h3 className="font-bold text-base text-[#18221B] dark:text-white">
                Repent &amp; Be Baptized
              </h3>
              <div className="text-xs font-bold text-emerald-600">Acts 2:38</div>
              <p className="text-xs text-[#5C665F] dark:text-slate-400 italic leading-relaxed">
                &ldquo;Peter replied, &lsquo;Repent and be baptized, every one of you, in the name of Jesus Christ for the forgiveness of your sins.&rsquo;&rdquo;
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
              <Sparkles size={22} className="text-blue-600" />
              <h3 className="font-bold text-base text-[#18221B] dark:text-white">
                New Creation in Christ
              </h3>
              <div className="text-xs font-bold text-blue-600">2 Corinthians 5:17</div>
              <p className="text-xs text-[#5C665F] dark:text-slate-400 italic leading-relaxed">
                &ldquo;Therefore, if anyone is in Christ, the new creation has come: The old has gone, the new is here!&rdquo;
              </p>
            </div>
          </div>
        )}
      </div>

      {/* SAMPLE CERTIFICATE MODAL */}
      {certModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setCertModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-[#FAF6ED] dark:bg-[#131C27] border-4 border-amber-500/50 rounded-3xl p-8 text-center space-y-4 shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setCertModalOpen(false)}
              className="absolute right-4 top-4 p-1.5 rounded-full hover:bg-black/5 text-slate-500 cursor-pointer"
            >
              <X size={16} />
            </button>
            <Award size={40} className="mx-auto text-amber-500" />
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Rhema Christian Ministry
            </div>
            <h3 className="text-2xl font-serif font-extrabold text-[#18221B] dark:text-white">
              Certificate of Water Baptism
            </h3>
            <p className="text-xs text-[#5C665F] dark:text-slate-300 leading-relaxed">
              This certifies that <strong>{activeRequest?.memberName || memberName || 'Believer'}</strong> was baptized in water in the Name of the Father, and of the Son, and of the Holy Spirit, in obedience to the command of our Lord Jesus Christ.
            </p>
            <div className="text-xs font-serif italic text-amber-700 dark:text-amber-300">
              &ldquo;Buried with Him in baptism, in which you also were raised with Him.&rdquo; — Colossians 2:12
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
