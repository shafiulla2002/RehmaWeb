'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
} from 'firebase/firestore';
import {
  CheckSquare,
  QrCode,
  Calendar as CalendarIcon,
  Flame,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Send,
  X,
  Sparkles,
  RefreshCw,
  Lock,
  UserCheck,
} from 'lucide-react';

interface LiveEventItem {
  id: string;
  title: string;
  titleTe?: string;
  date: string;
  time?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  category?: string;
  description?: string;
}

interface MemberAttendanceLog {
  id: string;
  eventId?: string;
  eventName?: string;
  memberId?: string;
  memberName?: string;
  status: 'Present' | 'Absent' | 'Excused' | string;
  date: string;
  time?: string;
  method?: string;
  venue?: string;
}

interface ActiveSessionData {
  id: string;
  title: string;
  serviceDate: string;
  serviceSlot: string;
  status: string;
}

export default function AttendancePage() {
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const [events, setEvents] = useState<LiveEventItem[]>([]);
  const [history, setHistory] = useState<MemberAttendanceLog[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveSessionData | null>(null);
  const [hasCheckedInToday, setHasCheckedInToday] = useState<boolean>(false);
  const [checkedInTime, setCheckedInTime] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'home' | 'my_attendance' | 'events'>('home');
  const [timelineFilter, setTimelineFilter] = useState<'upcoming' | 'past'>('upcoming');
  const [loading, setLoading] = useState(true);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. Listen to active attendance sessions in real-time
  useEffect(() => {
    const attCol = collection(db, 'Rhema Church', 'rhema', 'attendanceRequests');
    const unsub = onSnapshot(
      attCol,
      async (snapshot) => {
        let active: ActiveSessionData | null = null;
        snapshot.forEach((d) => {
          const data = d.data();
          if (data.status === 'Active') {
            active = {
              id: d.id,
              title: data.title || `${data.serviceDate || ''} - ${data.serviceSlot || 'Service'}`,
              serviceDate: data.serviceDate || '',
              serviceSlot: data.serviceSlot || '',
              status: data.status,
            };
          }
        });
        setActiveSession(active);

        // Check if member already responded to active session
        if (active && user?.uid) {
          try {
            const currentActive = active as ActiveSessionData;
            const resRef = doc(db, 'Rhema Church', 'rhema', 'attendanceRequests', currentActive.id, 'responses', user.uid);
            const resSnap = await getDoc(resRef);
            if (resSnap.exists()) {
              setHasCheckedInToday(true);
              const rd = resSnap.data();
              setCheckedInTime(rd.scannedAt || rd.respondedAt ? new Date(rd.scannedAt || rd.respondedAt).toLocaleTimeString() : 'Verified');
            } else {
              setHasCheckedInToday(false);
              setCheckedInTime(null);
            }
          } catch (e) {
            console.warn('Could not verify member check-in status:', e);
          }
        }
      },
      (err) => {
        console.warn('Error listening to attendance sessions:', err);
      }
    );

    return () => unsub();
  }, [user?.uid]);

  // 2. Fetch upcoming events schedule & personal attendance history
  useEffect(() => {
    async function loadScheduleAndHistory() {
      try {
        setLoading(true);
        setError(null);

        // Fetch church schedule from events
        const eventsCol = collection(db, 'Rhema Church', 'rhema', 'events');
        const eventsSnap = await getDocs(eventsCol);
        const eventList: LiveEventItem[] = [];
        eventsSnap.forEach((docSnap) => {
          const d = docSnap.data();
          const st = String(d.status || 'Published').toLowerCase().trim();
          if (st === 'published' || st === 'active' || !d.status) {
            const rawT = String(d.time || d.startTime || '10:00 AM').trim();
            const tMatch = rawT.match(/^(\d{2}):(\d{2})/);
            let formattedT = rawT;
            if (tMatch && (rawT.includes('.000Z') || rawT.length === 5 || rawT.length === 8)) {
              let h = parseInt(tMatch[1], 10);
              const m = tMatch[2];
              const ampm = h >= 12 ? 'PM' : 'AM';
              h = h % 12 || 12;
              formattedT = `${String(h).padStart(2, '0')}:${m} ${ampm}`;
            }
            eventList.push({
              id: docSnap.id,
              title: d.title || 'Church Gathering',
              titleTe: d.titleTe,
              date: d.date || d.startDate || 'Regular Service',
              time: formattedT,
              startTime: d.startTime,
              endTime: d.endTime,
              location: d.location || 'Rhema Sanctuary',
              category: d.category || 'Worship',
              description: d.description,
            });
          }
        });
        setEvents(eventList);

        // Fetch authenticated member's personal attendance history
        if (user?.uid) {
          try {
            const attCol = collection(db, 'Rhema Church', 'rhema', 'attendanceRecords');
            const attQuery = query(attCol, where('memberId', '==', user.uid), limit(25));
            const attSnap = await getDocs(attQuery);
            const logs: MemberAttendanceLog[] = [];
            attSnap.forEach((docSnap) => {
              const d = docSnap.data();
              const rawD = d.scannedAt || d.date || (d.timestamp?.toDate ? d.timestamp.toDate().toISOString() : '');
              let formattedDate = 'Recent';
              if (rawD) {
                const parsed = new Date(rawD);
                formattedDate = isNaN(parsed.getTime())
                  ? String(rawD)
                  : parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
              }
              logs.push({
                id: docSnap.id,
                eventId: d.eventId,
                eventName: d.eventName || 'Church Service',
                memberId: d.memberId,
                memberName: d.memberName || user.displayName || 'Member',
                status: d.status || 'Present',
                date: formattedDate,
                time: d.time,
                method: d.method || 'DIGITAL_CHECKIN',
                venue: d.venue || 'Rhema Main Sanctuary',
              });
            });
            setHistory(logs);
          } catch (attErr) {
            console.warn('Personal attendance records query notice:', attErr);
          }
        }
      } catch (err: unknown) {
        console.warn('Failed to load events:', err);
        setError('Unable to load church gathering schedule. Please verify your connection.');
      } finally {
        setLoading(false);
      }
    }

    loadScheduleAndHistory();
  }, [user?.uid]);

  // Handle Check-in Action
  const handleCheckInNow = async () => {
    if (!activeSession || !user?.uid) return;
    setIsCheckingIn(true);
    try {
      const now = new Date();
      const nowIso = now.toISOString();
      const memberName = profile?.fullName || user.displayName || 'Church Member';
      const memberPhone = user.phoneNumber || '';

      // 1. Record response in attendanceRequests subcollection
      const responseRef = doc(db, 'Rhema Church', 'rhema', 'attendanceRequests', activeSession.id, 'responses', user.uid);
      await setDoc(
        responseRef,
        {
          memberId: user.uid,
          memberName,
          memberPhone,
          status: 'Present',
          respondedAt: nowIso,
          scannedAt: nowIso,
        },
        { merge: true }
      );

      // 2. Record in member personal attendanceRecords
      const logId = `${activeSession.id}_${user.uid}`;
      const logRef = doc(db, 'Rhema Church', 'rhema', 'attendanceRecords', logId);
      await setDoc(
        logRef,
        {
          id: logId,
          eventId: activeSession.id,
          sessionId: activeSession.id,
          memberId: user.uid,
          memberName,
          eventName: activeSession.title,
          date: activeSession.serviceDate,
          status: 'Present',
          scannedAt: nowIso,
          method: 'DIGITAL_CHECKIN',
          venue: 'Rhema Main Sanctuary',
          createdAt: nowIso,
        },
        { merge: true }
      );

      setHasCheckedInToday(true);
      setCheckedInTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      showToast('Amen! You are checked in for today’s gathering.');

      // Add to local history list
      setHistory((prev) => [
        {
          id: logId,
          eventName: activeSession.title,
          memberId: user.uid,
          memberName,
          status: 'Present',
          date: now.toLocaleDateString(),
          time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          method: 'DIGITAL_CHECKIN',
          venue: 'Rhema Main Sanctuary',
        },
        ...prev,
      ]);
    } catch (err: any) {
      console.error('Check-in error:', err);
      showToast(`Error: ${err.message || 'Check-in failed'}`);
    } finally {
      setIsCheckingIn(false);
    }
  };

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const filteredScheduleEvents = events.filter((ev) => {
    const d = new Date(ev.date);
    if (isNaN(d.getTime())) return timelineFilter === 'upcoming';
    d.setHours(0, 0, 0, 0);
    return timelineFilter === 'upcoming' ? d >= todayMidnight : d < todayMidnight;
  });

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-emerald-600 text-white text-xs font-semibold rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
            <CheckCircle2 size={16} />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header + Mobile 3-Tab Switcher (Home | My Attendance | Events) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#E8F3EC] dark:bg-emerald-950/60 text-[#1E6F43] dark:text-emerald-400">
              <CheckSquare size={24} />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold font-serif text-[#18221B] dark:text-white tracking-tight">
                {language === 'en' ? 'Attendance & Check-In' : t('nav.attendance')}
              </h1>
              <p className="text-xs text-[#5C665F] dark:text-slate-400">
                Check in to live sanctuary services and review your personal attendance record
              </p>
            </div>
          </div>

          <div className="bg-[#FAF8F4] dark:bg-[#18181B] border border-[#EBE6DC] dark:border-[#27272A] rounded-2xl p-1 inline-flex items-center gap-1 self-start sm:self-auto">
            {[
              { id: 'home', label: language === 'en' ? 'Home' : t('nav.home') },
              { id: 'my_attendance', label: `${language === 'en' ? 'My Attendance' : t('nav.attendance')} (${history.length})` },
              { id: 'events', label: `${language === 'en' ? 'Events' : t('nav.events')} (${events.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] shadow-xs'
                    : 'text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* LIVE SESSION CHECK-IN HERO BANNER */}
        {activeSession ? (
          <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0B2516] via-[#133822] to-[#1E6F43] border border-emerald-500/30 shadow-lg relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                    Live Check-In In Progress
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight">{activeSession.title}</h2>
                <p className="text-xs text-emerald-100/90">
                  {activeSession.serviceDate} • {activeSession.serviceSlot} • Main Sanctuary
                </p>
              </div>

              <div>
                {hasCheckedInToday ? (
                  <div className="px-5 py-3 rounded-2xl bg-white/15 border border-emerald-300/40 text-white flex items-center gap-2 text-xs font-bold">
                    <CheckCircle2 size={18} className="text-emerald-300" />
                    <span>Checked In &bull; Verified ({checkedInTime})</span>
                  </div>
                ) : (
                  <button
                    onClick={handleCheckInNow}
                    disabled={isCheckingIn}
                    className="px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    {isCheckingIn ? (
                      <>
                        <RefreshCw size={16} className="animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <UserCheck size={16} />
                        <span>Check In to Service Now</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C665F] dark:text-slate-400 shadow-xs">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-[#1E6F43] dark:text-emerald-400 shrink-0" />
              <span>No service check-in currently active. Ushers will open check-in during worship services.</span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#18221B] dark:text-slate-300">
              Next Service: Sunday 08:30 AM
            </span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-red-950/60 border border-rose-200 dark:border-red-800 rounded-2xl flex items-start gap-3 text-xs text-rose-700 dark:text-red-200">
            <AlertCircle size={18} className="text-rose-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Content based on activeTab */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* My Attendance Record */}
          {(activeTab === 'home' || activeTab === 'my_attendance') && (
            <div
              className={`${
                activeTab === 'my_attendance' ? 'lg:col-span-12' : 'lg:col-span-7'
              } bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-6 shadow-xs space-y-4`}
            >
              <div className="flex items-center justify-between border-b border-[#F0EDE6] dark:border-[#222F3E] pb-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E6F43] dark:text-emerald-400 flex items-center gap-2">
                  <CheckSquare size={16} /> My Attendance Record
                </h2>
                <span className="text-xs text-[#5C665F] dark:text-slate-400 font-semibold">
                  {history.length} {history.length === 1 ? 'service' : 'services'}
                </span>
              </div>

              {loading ? (
                <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                  <RefreshCw size={24} className="animate-spin text-[#1E6F43] mx-auto" />
                  <p>Loading personal logs...</p>
                </div>
              ) : history.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#5C665F] dark:text-slate-400">
                  No attendance check-ins recorded yet. Check in during Sunday services.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#18221B] dark:text-white block">{item.eventName}</span>
                        <span className="text-[11px] text-[#5C665F] dark:text-slate-400">
                          {item.date} • {item.venue || 'Rhema Main Sanctuary'}
                        </span>
                      </div>

                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sanctuary Gatherings */}
          {(activeTab === 'home' || activeTab === 'events') && (
            <div
              className={`${
                activeTab === 'events' ? 'lg:col-span-12' : 'lg:col-span-5'
              } bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl p-6 shadow-xs space-y-4`}
            >
              <div className="flex items-center justify-between border-b border-[#F0EDE6] dark:border-[#222F3E] pb-3 gap-2 flex-wrap">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#D97706] dark:text-amber-400 flex items-center gap-2">
                  <CalendarIcon size={16} /> Sanctuary Gatherings
                </h2>

                <div className="inline-flex rounded-xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setTimelineFilter('upcoming')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      timelineFilter === 'upcoming'
                        ? 'bg-[#1E6F43] text-white'
                        : 'text-[#5C665F] dark:text-slate-400'
                    }`}
                  >
                    Upcoming
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimelineFilter('past')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      timelineFilter === 'past'
                        ? 'bg-[#1E6F43] text-white'
                        : 'text-[#5C665F] dark:text-slate-400'
                    }`}
                  >
                    Past
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  <RefreshCw size={24} className="animate-spin text-[#1E6F43] mx-auto" />
                </div>
              ) : filteredScheduleEvents.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#5C665F] dark:text-slate-400">
                  No {timelineFilter} gatherings scheduled.
                </div>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {filteredScheduleEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="p-3.5 rounded-2xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#18221B] dark:text-white truncate">{evt.title}</span>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 uppercase shrink-0">
                          {evt.category || 'Service'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#5C665F] dark:text-slate-400 pt-1">
                        <span>{evt.date}</span>
                        <span className="font-mono">{evt.time}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
