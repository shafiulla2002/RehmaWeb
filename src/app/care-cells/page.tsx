'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  Users,
  Calendar,
  Clock,
  MapPin,
  BookOpen,
  Phone,
  Home,
  CheckCircle2,
  XCircle,
  MessageCircle,
  X,
  AlertCircle,
  RefreshCw,
  HeartHandshake,
  Megaphone,
  Plus,
  User,
} from 'lucide-react';
import { getLiveCareCells, LiveCareCell } from '@/lib/firestoreService';
import { auth, db } from '@/lib/firebase';
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';

interface CareCellMembershipDoc {
  id: string;
  cellId: string;
  cellName?: string;
  memberId: string;
  memberName: string;
  memberPhoto?: string;
  status: string;
}

interface CareCellMeetingDoc {
  id: string;
  cellId: string;
  title: string;
  meetingType?: string;
  date: string;
  startTime?: string;
  location?: string;
  status?: string;
  bibleBook?: string;
  bibleChapter?: string | number;
  bibleVerse?: string | number;
  scriptureTextEn?: string;
  scriptureTextTe?: string;
}

interface CareCellAttendanceDoc {
  id: string;
  cellId?: string;
  memberId: string;
  status: string;
}

interface CareCellVisitDoc {
  id: string;
  cellId: string;
  cellName?: string;
  title: string;
  visitDate: string;
  visitTime: string;
  visitors?: string;
  purpose?: string;
  status?: string;
  responses?: Record<
    string,
    {
      memberId: string;
      memberName: string;
      response: 'Accepted' | 'Declined';
      respondedAt?: string;
      notes?: string;
      preferredTime?: string;
    }
  >;
}

interface CareCellPrayerDoc {
  id: string;
  cellId: string;
  title: string;
  description: string;
  memberName: string;
  memberPhone?: string;
  status: string;
  privacy?: string;
  pastoralResponse?: string;
}

interface CareCellNoticeDoc {
  id: string;
  cellId: string;
  title: string;
  message: string;
  createdByName?: string;
}

type ActiveTab = 'gatherings' | 'visits' | 'prayers' | 'notices';

const TIME_SLOTS = [
  'scheduled',
  'Morning (10:00 AM – 12:00 PM)',
  'Afternoon (2:00 PM – 4:00 PM)',
  'Evening (5:00 PM – 7:00 PM)',
  'Night (7:00 PM – 9:00 PM)',
  'custom',
];

function formatDateDisplay(raw?: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function CareCellsPage() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const memberId = user?.uid || '';
  const memberName = user?.displayName || 'Church Member';

  const [careCells, setCareCells] = useState<LiveCareCell[]>([]);
  const [activeCell, setActiveCell] = useState<LiveCareCell | null>(null);
  const [fellowMembers, setFellowMembers] = useState<CareCellMembershipDoc[]>([]);
  const [upcomingMeetings, setUpcomingMeetings] = useState<CareCellMeetingDoc[]>([]);
  const [attendanceHistory, setAttendanceHistory] = useState<CareCellAttendanceDoc[]>([]);
  const [cellVisits, setCellVisits] = useState<CareCellVisitDoc[]>([]);
  const [cellPrayers, setCellPrayers] = useState<CareCellPrayerDoc[]>([]);
  const [cellNotices, setCellNotices] = useState<CareCellNoticeDoc[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('gatherings');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joinedCells, setJoinedCells] = useState<Record<string, boolean>>({});
  const [selectedZone, setSelectedZone] = useState<string>('All');

  // Visit Response Modal
  const [visitRespModalOpen, setVisitRespModalOpen] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState<CareCellVisitDoc | null>(null);
  const [visitResponseStatus, setVisitResponseStatus] = useState<'Accepted' | 'Declined'>('Accepted');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('scheduled');
  const [customTimeSlot, setCustomTimeSlot] = useState('');
  const [visitRespNotes, setVisitRespNotes] = useState('');
  const [submittingVisitResp, setSubmittingVisitResp] = useState(false);

  // New Cell Prayer Modal
  const [prayerModalOpen, setPrayerModalOpen] = useState(false);
  const [prayerTitle, setPrayerTitle] = useState('');
  const [prayerDesc, setPrayerDesc] = useState('');
  const [prayerPrivacy, setPrayerPrivacy] = useState<'CellOnly' | 'Public'>('CellOnly');
  const [submittingPrayer, setSubmittingPrayer] = useState(false);

  // Pastoral Home Visit Request Modal
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
  const [visitSubmitted, setVisitSubmitted] = useState(false);
  const [visitType, setVisitType] = useState('Sick & Healing Prayer');
  const [visitDate, setVisitDate] = useState('');
  const [visitAddress, setVisitAddress] = useState('');
  const [visitNotes, setVisitNotes] = useState('');

  const loadCellDetails = useCallback(
    async (cell: LiveCareCell, uid: string) => {
      try {
        const [memSnap, meetSnap, attSnap, visitSnap, prayerSnap, noticeSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'Rhema Church', 'rhema', 'careCellMemberships'),
              where('cellId', '==', cell.id)
            )
          ),
          getDocs(
            query(
              collection(db, 'Rhema Church', 'rhema', 'careCellMeetings'),
              where('cellId', '==', cell.id)
            )
          ),
          uid
            ? getDocs(
                query(
                  collection(db, 'Rhema Church', 'rhema', 'careCellAttendance'),
                  where('memberId', '==', uid)
                )
              )
            : Promise.resolve(null),
          getDocs(
            query(
              collection(db, 'Rhema Church', 'rhema', 'careCellVisits'),
              where('cellId', '==', cell.id)
            )
          ),
          getDocs(
            query(
              collection(db, 'Rhema Church', 'rhema', 'careCellPrayerRequests'),
              where('cellId', '==', cell.id)
            )
          ),
          getDocs(
            query(
              collection(db, 'Rhema Church', 'rhema', 'careCellAnnouncements'),
              where('cellId', '==', cell.id)
            )
          ),
        ]);

        const fellows = memSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CareCellMembershipDoc, 'id'>) }))
          .filter((m) => (m.status || 'Active').toLowerCase() === 'active');
        setFellowMembers(fellows);

        const meetings = meetSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CareCellMeetingDoc, 'id'>) }))
          .filter((m) => (m.status || 'Upcoming').toLowerCase() === 'upcoming');
        setUpcomingMeetings(meetings);

        if (attSnap) {
          const att = attSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CareCellAttendanceDoc, 'id'>) }))
            .filter((a) => !a.cellId || a.cellId === cell.id);
          setAttendanceHistory(att);
        } else {
          setAttendanceHistory([]);
        }

        const visits = visitSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CareCellVisitDoc, 'id'>),
        }));
        setCellVisits(visits);

        const prayers = prayerSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CareCellPrayerDoc, 'id'>),
        }));
        setCellPrayers(prayers);

        const notices = noticeSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CareCellNoticeDoc, 'id'>),
        }));
        setCellNotices(notices);
      } catch (err) {
        console.warn('[CareCellsPage] Error loading cell sub-collections:', err);
      }
    },
    []
  );

  const fetchCells = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getLiveCareCells('rhema');
      setCareCells(data);

      let chosenCell: LiveCareCell | null = data[0] || null;
      const joinedMap: Record<string, boolean> = {};

      if (memberId) {
        try {
          const myMemSnap = await getDocs(
            query(
              collection(db, 'Rhema Church', 'rhema', 'careCellMemberships'),
              where('memberId', '==', memberId)
            )
          );
          myMemSnap.docs.forEach((d) => {
            const m = d.data();
            if ((m.status || 'Active').toLowerCase() === 'active' && m.cellId) {
              joinedMap[m.cellId] = true;
              const matched = data.find((c) => c.id === m.cellId);
              if (matched) chosenCell = matched;
            }
          });
        } catch (err) {
          console.warn('[CareCellsPage] Membership lookup skipped:', err);
        }
      }

      setJoinedCells(joinedMap);
      setActiveCell(chosenCell);
      if (chosenCell) {
        await loadCellDetails(chosenCell, memberId);
      }
    } catch (err: unknown) {
      console.error('[CareCellsPage] Error fetching care cells:', err);
      setError('Unable to load care cells. Please check your network connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [memberId, loadCellDetails]);

  useEffect(() => {
    fetchCells();
  }, [fetchCells]);

  const handleSelectActiveCell = async (cell: LiveCareCell) => {
    setActiveCell(cell);
    setActiveTab('gatherings');
    await loadCellDetails(cell, memberId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const personalAttendanceStats = useMemo(() => {
    const total = attendanceHistory.length;
    const present = attendanceHistory.filter(
      (a) => (a.status || '').toLowerCase() === 'present' || (a.status || '').toLowerCase() === 'late'
    ).length;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;
    return { present, total, rate };
  }, [attendanceHistory]);

  const pendingVisits = useMemo(() => {
    if (!memberId) return [];
    return cellVisits.filter((v) => !v.responses?.[memberId]?.response);
  }, [cellVisits, memberId]);

  const openVisitResponseModal = (visit: CareCellVisitDoc, status: 'Accepted' | 'Declined') => {
    setSelectedVisit(visit);
    setVisitResponseStatus(status);
    const prevPref = (memberId && visit.responses?.[memberId]?.preferredTime) || '';
    if (prevPref) {
      if (TIME_SLOTS.includes(prevPref)) {
        setSelectedTimeSlot(prevPref);
        setCustomTimeSlot('');
      } else if (prevPref === `Scheduled Time (${visit.visitTime})` || prevPref === visit.visitTime) {
        setSelectedTimeSlot('scheduled');
        setCustomTimeSlot('');
      } else {
        setSelectedTimeSlot('custom');
        setCustomTimeSlot(prevPref);
      }
    } else {
      setSelectedTimeSlot('scheduled');
      setCustomTimeSlot('');
    }
    setVisitRespNotes((memberId && visit.responses?.[memberId]?.notes) || '');
    setVisitRespModalOpen(true);
  };

  const handleConfirmVisitResponse = async () => {
    if (!selectedVisit || !memberId) return;
    let finalPreferredTime = '';
    if (visitResponseStatus === 'Accepted') {
      if (selectedTimeSlot === 'scheduled') {
        finalPreferredTime = `Scheduled Time (${selectedVisit.visitTime})`;
      } else if (selectedTimeSlot === 'custom') {
        finalPreferredTime = customTimeSlot.trim() || `Scheduled Time (${selectedVisit.visitTime})`;
      } else {
        finalPreferredTime = selectedTimeSlot;
      }
    }

    try {
      setSubmittingVisitResp(true);
      const visitRef = doc(db, 'Rhema Church', 'rhema', 'careCellVisits', selectedVisit.id);
      const responseEntry = {
        memberId,
        memberName,
        response: visitResponseStatus,
        respondedAt: new Date().toISOString(),
        notes: visitRespNotes.trim(),
        preferredTime: finalPreferredTime,
      };
      await updateDoc(visitRef, {
        [`responses.${memberId}`]: responseEntry,
        updatedAt: serverTimestamp(),
      });

      setCellVisits((prev) =>
        prev.map((v) =>
          v.id === selectedVisit.id
            ? {
                ...v,
                responses: {
                  ...(v.responses || {}),
                  [memberId]: responseEntry,
                },
              }
            : v
        )
      );
      setVisitRespModalOpen(false);
    } catch (err) {
      console.error('[CareCellsPage] Failed to update visit response:', err);
    } finally {
      setSubmittingVisitResp(false);
    }
  };

  const handleSubmitCellPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCell || !prayerTitle.trim() || !prayerDesc.trim()) return;
    try {
      setSubmittingPrayer(true);
      const payload = {
        cellId: activeCell.id,
        cellName: activeCell.name,
        memberId: memberId || 'guest_member',
        memberName,
        title: prayerTitle.trim(),
        description: prayerDesc.trim(),
        privacy: prayerPrivacy,
        status: 'New',
        createdAt: serverTimestamp(),
      };
      const docRef = await addDoc(
        collection(db, 'Rhema Church', 'rhema', 'careCellPrayerRequests'),
        payload
      );
      setCellPrayers((prev) => [
        {
          id: docRef.id,
          cellId: activeCell.id,
          title: prayerTitle.trim(),
          description: prayerDesc.trim(),
          memberName,
          status: 'New',
          privacy: prayerPrivacy,
        },
        ...prev,
      ]);
      setPrayerTitle('');
      setPrayerDesc('');
      setPrayerModalOpen(false);
    } catch (err) {
      console.error('[CareCellsPage] Prayer submit error:', err);
    } finally {
      setSubmittingPrayer(false);
    }
  };

  const handleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const currentUser = auth.currentUser;
      const visitPayload = {
        memberId: currentUser ? currentUser.uid : 'guest_member',
        cellId: activeCell?.id || 'general',
        cellName: activeCell?.name || 'Rhema Care Cell',
        visitType,
        visitDate,
        visitAddress,
        notes: visitNotes,
        status: 'Scheduled',
        createdBy: currentUser ? currentUser.uid : 'guest_member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await addDoc(collection(db, 'Rhema Church', 'rhema', 'careCellVisits'), visitPayload);
    } catch (err) {
      console.error('[CareCellsPage] Visit request write error:', err);
    } finally {
      setVisitSubmitted(true);
      setTimeout(() => {
        setVisitSubmitted(false);
        setIsVisitModalOpen(false);
        setVisitDate('');
        setVisitAddress('');
        setVisitNotes('');
      }, 2000);
    }
  };

  const handleJoinCell = async (cell: LiveCareCell) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      alert('Please sign in to join a care cell.');
      return;
    }
    try {
      await addDoc(collection(db, 'Rhema Church', 'rhema', 'careCellMemberships'), {
        cellId: cell.id,
        cellName: cell.name,
        memberId: currentUser.uid,
        memberName: currentUser.displayName || memberName,
        status: 'Active',
        joinedAt: serverTimestamp(),
      });
      setJoinedCells((prev) => ({ ...prev, [cell.id]: true }));
      await handleSelectActiveCell(cell);
    } catch (err) {
      console.error('[CareCellsPage] Join care cell error:', err);
    }
  };

  const rawZones = Array.from(
    new Set(careCells.map((c) => c.zone || c.location).filter(Boolean))
  ) as string[];
  const zones = ['All', ...(rawZones.length > 0 ? rawZones : ['General'])];
  const filteredCells = careCells.filter((c) =>
    selectedZone === 'All' ? true : c.zone === selectedZone || c.location === selectedZone
  );

  const openWhatsApp = (phone?: string, name?: string, customMsg?: string) => {
    if (!phone) return;
    const clean = phone.replace(/[^0-9]/g, '');
    const msg =
      customMsg ||
      `Praise the Lord ${name || 'Brother/Sister'}, greetings from our Rhema Care Cell fellowship!`;
    window.open(`https://wa.me/${clean}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* TOP BAR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#18221B] dark:text-white tracking-tight">
              {language === 'en' ? 'My Care Cell' : t('home.quickMinistries')}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-400 mt-0.5">
              {activeCell?.cellCode || 'Rhema-CC'} &middot; Fellowship Group
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsVisitModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer self-start sm:self-auto"
          >
            <Home size={15} />
            <span>Request Home Visit</span>
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-center justify-between gap-3 text-red-700 dark:text-red-300 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={fetchCells}
              className="px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-900 hover:bg-red-200 text-red-800 dark:text-red-200 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-16 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-3">
            <RefreshCw size={28} className="animate-spin text-[#1E6F43] mx-auto" />
            <p className="text-xs text-[#5C665F] dark:text-slate-400">
              Fetching your Care Cell fellowship...
            </p>
          </div>
        ) : activeCell ? (
          <>
            {/* DARK NAVY HERO CARD (matching mobile CareCellScreen) */}
            <div className="rounded-3xl bg-[#0B192C] dark:bg-[#18181B] border border-slate-800 p-6 sm:p-7 text-white shadow-lg space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-lg bg-white/15 text-white text-xs font-bold tracking-wide">
                  {activeCell.cellCode || 'CARE CELL'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/20">
                  {activeCell.status || 'Active'}
                </span>
              </div>

              <div>
                <h2 className="text-2xl font-extrabold tracking-tight">{activeCell.name}</h2>
                {activeCell.description && (
                  <p className="text-xs text-slate-300 mt-1">{activeCell.description}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300 pt-1">
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-slate-400" />
                  Every {activeCell.meetingDay}
                </span>
                {(activeCell.meetingTime || activeCell.meetingEndTime) && (
                  <span className="flex items-center gap-1.5">
                    <Clock size={14} className="text-slate-400" />
                    {activeCell.meetingTime || '19:00'}
                    {activeCell.meetingEndTime ? ` – ${activeCell.meetingEndTime}` : ''}
                  </span>
                )}
                {(activeCell.location || activeCell.meetingLocation) && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-slate-400" />
                    {activeCell.location || activeCell.meetingLocation}
                  </span>
                )}
              </div>
            </div>

            {/* PILL TABS: Gatherings | Visits | Prayers | Notices */}
            <div className="flex flex-wrap items-center gap-2.5">
              {(
                [
                  { key: 'gatherings' as const, label: 'Gatherings', icon: Calendar },
                  {
                    key: 'visits' as const,
                    label: `Visits${cellVisits.length > 0 ? ` (${cellVisits.length})` : ''}`,
                    icon: Home,
                  },
                  {
                    key: 'prayers' as const,
                    label: `Prayers${cellPrayers.length > 0 ? ` (${cellPrayers.length})` : ''}`,
                    icon: HeartHandshake,
                  },
                  {
                    key: 'notices' as const,
                    label: `Notices${cellNotices.length > 0 ? ` (${cellNotices.length})` : ''}`,
                    icon: Megaphone,
                  },
                ]
              ).map((tab) => {
                const isSelected = activeTab === tab.key;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950 border-transparent shadow-xs'
                        : 'bg-white dark:bg-[#131C27] text-[#334155] dark:text-slate-300 border-[#EBE6DC] dark:border-[#222F3E] hover:border-slate-400'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* ── TAB 1: GATHERINGS ── */}
            {activeTab === 'gatherings' && (
              <div className="space-y-5">
                {/* Pending Visit Action Banner */}
                {pendingVisits.length > 0 && (
                  <div className="p-5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1A2D5A] dark:text-blue-300">
                      <Home size={12} /> ACTION REQUIRED · VISIT NOTIFICATION
                    </span>
                    <div className="text-sm font-bold text-[#18221B] dark:text-white">
                      {pendingVisits[0].title}
                    </div>
                    <div className="text-xs text-[#5C665F] dark:text-slate-300">
                      📅 {formatDateDisplay(pendingVisits[0].visitDate)} at {pendingVisits[0].visitTime}
                      {pendingVisits[0].visitors ? ` · 👥 ${pendingVisits[0].visitors}` : ''}
                    </div>
                    {pendingVisits[0].purpose && (
                      <p className="text-xs italic text-slate-600 dark:text-slate-400">
                        &ldquo;{pendingVisits[0].purpose}&rdquo;
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => openVisitResponseModal(pendingVisits[0], 'Accepted')}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 size={14} />
                        <span>Accept &amp; Choose Time</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openVisitResponseModal(pendingVisits[0], 'Declined')}
                        className="px-4 py-2 rounded-xl bg-white dark:bg-[#131C27] border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle size={14} />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* CELL LEADER CARD */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                    CELL LEADER
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {activeCell.leaderPhoto ? (
                        <img
                          src={activeCell.leaderPhoto}
                          alt={activeCell.leaderName}
                          className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-[#1A2D5A] dark:text-slate-200 flex items-center justify-center shrink-0">
                          <User size={22} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-base font-bold text-[#18221B] dark:text-white truncate">
                          {activeCell.leaderName}
                        </div>
                        <div className="text-xs text-[#5C665F] dark:text-slate-400">
                          Care Cell Spiritual Leader
                        </div>
                        {activeCell.leaderPhone && (
                          <div className="text-xs font-mono text-[#18221B] dark:text-slate-300 mt-0.5">
                            {activeCell.leaderPhone}
                          </div>
                        )}
                      </div>
                    </div>

                    {activeCell.leaderPhone && (
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`tel:${activeCell.leaderPhone.replace(/[^0-9+]/g, '')}`}
                          className="w-10 h-10 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 flex items-center justify-center transition-colors"
                          title="Call Leader"
                        >
                          <Phone size={16} />
                        </a>
                        <button
                          type="button"
                          onClick={() => openWhatsApp(activeCell.leaderPhone, activeCell.leaderName)}
                          className="w-10 h-10 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white flex items-center justify-center transition-colors cursor-pointer"
                          title="Message on WhatsApp"
                        >
                          <MessageCircle size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* MY FELLOWSHIP ATTENDANCE */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs flex items-center justify-between gap-4">
                  <div>
                    <div className="text-base font-bold text-[#18221B] dark:text-white">
                      My Fellowship Attendance
                    </div>
                    <div className="text-xs text-[#5C665F] dark:text-slate-400 mt-0.5">
                      {personalAttendanceStats.present} of {personalAttendanceStats.total} meetings attended
                    </div>
                  </div>
                  <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-950/60 border-2 border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0">
                    <span className="text-sm font-extrabold text-[#1D4ED8] dark:text-blue-300">
                      {personalAttendanceStats.rate}%
                    </span>
                  </div>
                </div>

                {/* UPCOMING GATHERINGS */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                      UPCOMING GATHERINGS
                    </h3>
                    <span className="text-xs font-semibold text-[#5C665F] dark:text-slate-400">
                      {upcomingMeetings.length} Scheduled
                    </span>
                  </div>

                  {upcomingMeetings.length === 0 ? (
                    <div className="py-10 px-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-center space-y-2">
                      <Calendar size={28} className="text-slate-400 mx-auto" />
                      <p className="text-xs text-[#5C665F] dark:text-slate-400">
                        No upcoming meetings scheduled this week.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {upcomingMeetings.map((m) => (
                        <div
                          key={m.id}
                          className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] space-y-2.5 shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-[#18221B] dark:text-white">
                              {m.title}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {m.meetingType || 'Fellowship'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C665F] dark:text-slate-400">
                            <span className="flex items-center gap-1">
                              <Calendar size={12} /> {formatDateDisplay(m.date)}
                            </span>
                            {m.startTime && (
                              <span className="flex items-center gap-1">
                                <Clock size={12} /> {m.startTime}
                              </span>
                            )}
                            {m.location && (
                              <span className="flex items-center gap-1">
                                <MapPin size={12} /> {m.location}
                              </span>
                            )}
                          </div>
                          {m.bibleBook && (
                            <div className="p-2.5 rounded-xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EFECE6] dark:border-[#1E2B3A] space-y-1 text-xs">
                              <div className="font-bold text-[#1E6F43] dark:text-emerald-400 flex items-center gap-1.5">
                                <BookOpen size={12} />
                                {m.bibleBook} {m.bibleChapter}:{m.bibleVerse}
                              </div>
                              {m.scriptureTextEn && (
                                <p className="italic text-slate-600 dark:text-slate-300 line-clamp-2">
                                  &ldquo;{m.scriptureTextEn}&rdquo;
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* FELLOWSHIP MEMBERS */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                      FELLOWSHIP MEMBERS
                    </h3>
                    <span className="text-xs font-semibold text-[#5C665F] dark:text-slate-400">
                      {fellowMembers.length} Members
                    </span>
                  </div>

                  {fellowMembers.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-center text-xs text-[#5C665F] dark:text-slate-400">
                      No fellow members listed yet.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {fellowMembers.map((fm) => {
                        const initials =
                          fm.memberName
                            .split(' ')
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((p) => p[0]?.toUpperCase())
                            .join('') || 'M';
                        return (
                          <div
                            key={fm.id}
                            className="w-24 p-3 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] flex flex-col items-center gap-2 text-center shadow-xs"
                          >
                            {fm.memberPhoto ? (
                              <img
                                src={fm.memberPhoto}
                                alt={fm.memberName}
                                className="w-11 h-11 rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold text-sm flex items-center justify-center">
                                {initials}
                              </div>
                            )}
                            <span className="text-xs font-semibold text-[#18221B] dark:text-slate-200 truncate w-full">
                              {fm.memberName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── TAB 2: VISITS ── */}
            {activeTab === 'visits' && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                  CARE CELL VISITS &amp; NOTIFICATIONS
                </h3>

                {cellVisits.length === 0 ? (
                  <div className="py-12 px-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-center space-y-2">
                    <Home size={32} className="text-slate-300 dark:text-slate-600 mx-auto" />
                    <div className="text-sm font-bold text-[#18221B] dark:text-white">
                      No Upcoming Visits Scheduled
                    </div>
                    <p className="text-xs text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
                      When your Pastor or Cell Leader schedules a pastoral or fellowship visit for your Care Cell, it will appear here with Accept and Decline buttons so you can confirm your availability.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cellVisits.map((v) => {
                      const myResp = memberId ? v.responses?.[memberId] : undefined;
                      const resp = myResp?.response || 'Pending';
                      return (
                        <div
                          key={v.id}
                          className="p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] space-y-3 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-base font-bold text-[#18221B] dark:text-white">
                                {v.title}
                              </div>
                              <div className="text-xs text-[#5C665F] dark:text-slate-400">
                                {v.cellName || activeCell.name}
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                resp === 'Accepted'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : resp === 'Declined'
                                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {resp}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-4 text-xs text-[#5C665F] dark:text-slate-400">
                            <span className="flex items-center gap-1.5">
                              <Calendar size={13} /> {formatDateDisplay(v.visitDate)} at {v.visitTime}
                            </span>
                            {v.visitors && (
                              <span className="flex items-center gap-1.5">
                                <Users size={13} /> Visiting Team: {v.visitors}
                              </span>
                            )}
                          </div>

                          {v.purpose && (
                            <p className="text-xs italic text-slate-600 dark:text-slate-300">
                              &ldquo;{v.purpose}&rdquo;
                            </p>
                          )}

                          {myResp?.preferredTime && (
                            <div className="text-xs font-semibold text-[#1E6F43] dark:text-emerald-400 flex items-center gap-1.5">
                              <Clock size={12} /> Preferred Time: {myResp.preferredTime}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => openVisitResponseModal(v, 'Accepted')}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 size={14} />
                              <span>{resp === 'Accepted' ? 'Change Preferred Time' : 'Accept & Choose Time'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openVisitResponseModal(v, 'Declined')}
                              className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <XCircle size={14} />
                              <span>Decline</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 3: PRAYERS ── */}
            {activeTab === 'prayers' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                    CELL PRAYER WALL
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPrayerModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>New Request</span>
                  </button>
                </div>

                {cellPrayers.length === 0 ? (
                  <div className="py-12 px-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-center space-y-2">
                    <HeartHandshake size={32} className="text-slate-300 dark:text-slate-600 mx-auto" />
                    <div className="text-sm font-bold text-[#18221B] dark:text-white">
                      No Prayer Requests Yet
                    </div>
                    <p className="text-xs text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
                      Share your prayer needs with your Care Cell family. Click &lsquo;New Request&rsquo; above to submit.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {cellPrayers.map((p) => (
                      <div
                        key={p.id}
                        className="p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] space-y-3 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-[#18221B] dark:text-white">
                              {p.title}
                            </div>
                            <div className="text-xs text-[#5C665F] dark:text-slate-400">
                              By {p.memberName}
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {p.status || 'New'}
                          </span>
                        </div>
                        <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                          {p.description}
                        </p>
                        {p.pastoralResponse && (
                          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs">
                            <span className="font-bold text-amber-800 dark:text-amber-300">
                              Pastoral Guidance:{' '}
                            </span>
                            <span className="italic text-amber-900 dark:text-amber-200">
                              &ldquo;{p.pastoralResponse}&rdquo;
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1 text-[11px] text-[#5C665F] dark:text-slate-400">
                          <span>{p.privacy === 'Public' ? '🌐 Public Wall' : '🔒 Cell Only'}</span>
                          {p.memberPhone && (
                            <button
                              type="button"
                              onClick={() =>
                                openWhatsApp(
                                  p.memberPhone,
                                  p.memberName,
                                  `Praying with you for: ${p.title}`
                                )
                              }
                              className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <MessageCircle size={12} /> Pray Together
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 4: NOTICES ── */}
            {activeTab === 'notices' && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                  CELL NOTICES
                </h3>

                {cellNotices.length === 0 ? (
                  <div className="py-12 px-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-center space-y-2">
                    <Megaphone size={32} className="text-slate-300 dark:text-slate-600 mx-auto" />
                    <div className="text-sm font-bold text-[#18221B] dark:text-white">
                      No Announcements
                    </div>
                    <p className="text-xs text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
                      There are no active notices for your fellowship group at this time.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cellNotices.map((a) => (
                      <div
                        key={a.id}
                        className="p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] space-y-1.5 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-sm text-[#18221B] dark:text-white">
                            {a.title}
                          </div>
                          <span className="text-[11px] text-[#5C665F] dark:text-slate-400">
                            By {a.createdByName || 'Leader'}
                          </span>
                        </div>
                        <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                          {a.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        ) : null}

        {/* CHURCH CARE CELLS DIRECTORY (Browse / Switch / Join) */}
        {!loading && careCells.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-[#EBE6DC] dark:border-[#222F3E]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-bold text-sm text-[#18221B] dark:text-white flex items-center gap-2">
                <Users size={16} className="text-[#1E6F43]" />
                <span>All Church Care Cells ({careCells.length})</span>
              </h3>

              {zones.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {zones.map((zone) => (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => setSelectedZone(zone)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                        selectedZone === zone
                          ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950'
                          : 'bg-white dark:bg-[#131C27] text-[#5C665F] dark:text-slate-400 border border-[#EBE6DC] dark:border-[#222F3E]'
                      }`}
                    >
                      {zone}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCells.map((cell) => {
                const isSelected = activeCell?.id === cell.id;
                const isJoined = joinedCells[cell.id];
                return (
                  <div
                    key={cell.id}
                    className={`p-5 rounded-2xl bg-white dark:bg-[#131C27] border transition-all flex flex-col justify-between space-y-3 shadow-xs ${
                      isSelected
                        ? 'border-[#1E6F43] ring-1 ring-[#1E6F43]'
                        : 'border-[#EBE6DC] dark:border-[#222F3E]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                          {cell.cellCode || cell.zone || 'Care Cell'}
                        </span>
                        <span className="text-[11px] text-[#5C665F] dark:text-slate-400">
                          {cell.meetingDay}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-[#18221B] dark:text-white">{cell.name}</h4>
                      <p className="text-xs text-[#5C665F] dark:text-slate-400">
                        Leader: {cell.leaderName}
                      </p>
                      {(cell.location || cell.meetingLocation) && (
                        <p className="text-[11px] text-[#5C665F] dark:text-slate-400 truncate">
                          📍 {cell.location || cell.meetingLocation}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-[#EFECE6] dark:border-[#1E2B3A]">
                      <button
                        type="button"
                        onClick={() => handleSelectActiveCell(cell)}
                        className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-[#18221B] dark:text-white cursor-pointer"
                      >
                        {isSelected ? 'Viewing' : 'View Cell'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJoinCell(cell)}
                        disabled={isJoined}
                        className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          isJoined
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-[#1E6F43] hover:bg-[#175835] text-white'
                        }`}
                      >
                        {isJoined ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* VISIT RESPONSE MODAL */}
      {visitRespModalOpen && selectedVisit && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#18221B] dark:text-white">
                {visitResponseStatus === 'Accepted' ? 'Confirm Visit Availability' : 'Decline Visit'}
              </h3>
              <button
                type="button"
                onClick={() => setVisitRespModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="text-xs text-[#5C665F] dark:text-slate-400">
              {selectedVisit.title} · {formatDateDisplay(selectedVisit.visitDate)} at{' '}
              {selectedVisit.visitTime}
            </div>

            {visitResponseStatus === 'Accepted' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#18221B] dark:text-white block">
                  Preferred Visit Time
                </label>
                <div className="space-y-1.5">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedTimeSlot(slot)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                        selectedTimeSlot === slot
                          ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950 border-transparent'
                          : 'bg-slate-50 dark:bg-[#0E1520] text-[#334155] dark:text-slate-300 border-[#EBE6DC] dark:border-[#222F3E]'
                      }`}
                    >
                      {slot === 'scheduled'
                        ? `Scheduled Time (${selectedVisit.visitTime})`
                        : slot === 'custom'
                          ? 'Custom Time...'
                          : slot}
                    </button>
                  ))}
                </div>
                {selectedTimeSlot === 'custom' && (
                  <input
                    type="text"
                    value={customTimeSlot}
                    onChange={(e) => setCustomTimeSlot(e.target.value)}
                    placeholder="e.g. 6:30 PM"
                    className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
                  />
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#18221B] dark:text-white block">
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={visitRespNotes}
                onChange={(e) => setVisitRespNotes(e.target.value)}
                placeholder="Any note for your Pastor or Cell Leader..."
                className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
              />
            </div>

            <button
              type="button"
              onClick={handleConfirmVisitResponse}
              disabled={submittingVisitResp}
              className={`w-full py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer ${
                visitResponseStatus === 'Accepted'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {submittingVisitResp
                ? 'Saving...'
                : visitResponseStatus === 'Accepted'
                  ? 'Confirm Availability'
                  : 'Confirm Decline'}
            </button>
          </div>
        </div>
      )}

      {/* NEW CELL PRAYER MODAL */}
      {prayerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCellPrayer}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#18221B] dark:text-white">
                New Cell Prayer Request
              </h3>
              <button
                type="button"
                onClick={() => setPrayerModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#18221B] dark:text-white">Title</label>
              <input
                type="text"
                required
                value={prayerTitle}
                onChange={(e) => setPrayerTitle(e.target.value)}
                placeholder="Prayer request title"
                className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#18221B] dark:text-white">Details</label>
              <textarea
                rows={3}
                required
                value={prayerDesc}
                onChange={(e) => setPrayerDesc(e.target.value)}
                placeholder="Share what your Care Cell can pray for..."
                className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
              />
            </div>

            <div className="flex gap-2">
              {(['CellOnly', 'Public'] as const).map((priv) => (
                <button
                  key={priv}
                  type="button"
                  onClick={() => setPrayerPrivacy(priv)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    prayerPrivacy === priv
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-950 border-transparent'
                      : 'bg-slate-50 dark:bg-[#0E1520] text-[#5C665F] border-[#EBE6DC] dark:border-[#222F3E]'
                  }`}
                >
                  {priv === 'CellOnly' ? '🔒 Cell Only' : '🌐 Public Wall'}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={submittingPrayer}
              className="w-full py-2.5 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white text-xs font-bold cursor-pointer"
            >
              {submittingPrayer ? 'Submitting...' : 'Submit Prayer Request'}
            </button>
          </form>
        </div>
      )}

      {/* PASTORAL HOME VISIT REQUEST MODAL */}
      {isVisitModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#18221B] dark:text-white">
                Request Pastoral Home Visit
              </h3>
              <button
                type="button"
                onClick={() => setIsVisitModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {visitSubmitted ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 size={36} className="text-emerald-600 mx-auto" />
                <div className="text-sm font-bold text-[#18221B] dark:text-white">
                  Visit Request Submitted
                </div>
                <p className="text-xs text-[#5C665F] dark:text-slate-400">
                  Your Care Cell leader and pastoral team have been notified.
                </p>
              </div>
            ) : (
              <form onSubmit={handleVisitSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-[#18221B] dark:text-white block mb-1">
                    Visit Purpose
                  </label>
                  <select
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
                  >
                    <option value="Sick & Healing Prayer">Sick &amp; Healing Prayer</option>
                    <option value="Family Blessing & Prayer">Family Blessing &amp; Prayer</option>
                    <option value="New Member Welcome">New Member Welcome</option>
                    <option value="Counseling & Support">Counseling &amp; Support</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#18221B] dark:text-white block mb-1">
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    required
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#18221B] dark:text-white block mb-1">
                    Home Address / Location
                  </label>
                  <input
                    type="text"
                    required
                    value={visitAddress}
                    onChange={(e) => setVisitAddress(e.target.value)}
                    placeholder="Enter your address or landmark"
                    className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#18221B] dark:text-white block mb-1">
                    Additional Notes
                  </label>
                  <textarea
                    rows={2}
                    value={visitNotes}
                    onChange={(e) => setVisitNotes(e.target.value)}
                    placeholder="Any prayer points or timing preferences..."
                    className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC] dark:border-[#222F3E] bg-white dark:bg-[#0E1520] text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white text-xs font-bold cursor-pointer"
                >
                  Submit Visit Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
