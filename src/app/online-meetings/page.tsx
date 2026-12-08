'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  Video,
  Calendar,
  Clock,
  ExternalLink,
  Copy,
  CheckCircle2,
  User,
  BookOpen,
  Radio,
  Key,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface OnlineMeetingDoc {
  id: string;
  title: string;
  topic?: string;
  description?: string;
  platform: 'Zoom' | 'Google Meet' | 'YouTube Live' | string;
  meetingLink: string;
  meetingId?: string;
  passcode?: string;
  hostName?: string;
  scripture?: string;
  status?: string;
  startDt: Date | null;
  endDt: Date | null;
  dateLabel: string;
  timeLabel: string;
  bucket: 'live' | 'upcoming' | 'completed';
}

function parseDateVal(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val === 'object' && val !== null) {
    const obj = val as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return isNaN(d.getTime()) ? null : d;
    }
    if (typeof obj.seconds === 'number') return new Date(obj.seconds * 1000);
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export default function OnlineMeetingsPage() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [meetings, setMeetings] = useState<OnlineMeetingDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'live' | 'upcoming' | 'completed'>('upcoming');
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const colRef = collection(db, 'Rhema Church', 'rhema', 'online_meetings');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const now = new Date();
        const loaded: OnlineMeetingDoc[] = [];

        snap.docs.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          if (data.status === 'cancelled') return;

          const startDt = parseDateVal(data.startTime);
          const endDt = parseDateVal(data.endTime);

          let bucket: 'live' | 'upcoming' | 'completed' = 'upcoming';
          if (startDt && endDt) {
            if (endDt < now) bucket = 'completed';
            else if (startDt <= now && endDt >= now) bucket = 'live';
            else bucket = 'upcoming';
          } else if (data.status === 'live' || data.status === 'Live (Simulated)') {
            bucket = 'live';
          } else if (data.status === 'past' || data.status === 'completed') {
            bucket = 'completed';
          }

          const rawPlatform = String(data.provider || data.platform || data.meetingType || 'Zoom');
          let platform = 'Zoom';
          const pLower = rawPlatform.toLowerCase();
          if (pLower.includes('youtube')) platform = 'YouTube Live';
          else if (pLower.includes('meet')) platform = 'Google Meet';

          const dateLabel = startDt
            ? startDt.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : String(data.date || data.meetingDate || 'Upcoming');

          const timeLabel =
            startDt && endDt
              ? `${startDt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${endDt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : data.startTimeLabel
                ? `${data.startTimeLabel}${data.endTimeLabel ? ' – ' + data.endTimeLabel : ''}`
                : String(data.time || 'Schedule announced');

          loaded.push({
            id: d.id,
            title: String(data.title || data.topic || 'Church Online Meeting'),
            topic: String(data.topic || ''),
            description: String(data.description || ''),
            platform,
            meetingLink: String(data.meetingLink || data.meetingUrl || data.url || data.link || ''),
            meetingId: data.meetingId ? String(data.meetingId) : '',
            passcode: data.passcode ? String(data.passcode) : '',
            hostName: String(data.hostName || data.host || data.speaker || ''),
            scripture: String(data.scripture || ''),
            status: String(data.status || bucket),
            startDt,
            endDt,
            dateLabel,
            timeLabel,
            bucket,
          });
        });

        loaded.sort((a, b) => (b.startDt?.getTime() || 0) - (a.startDt?.getTime() || 0));
        setMeetings(loaded);
        if (loaded.some((m) => m.bucket === 'live')) {
          setActiveTab('live');
        }
        setLoading(false);
      },
      (err) => {
        console.error('[OnlineMeetingsPage] onSnapshot error:', err);
        setError('Unable to load online meetings in real time.');
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const liveMeetings = meetings.filter((m) => m.bucket === 'live');
  const upcomingMeetings = meetings.filter((m) => m.bucket === 'upcoming');
  const completedMeetings = meetings.filter((m) => m.bucket === 'completed');

  const displayList =
    activeTab === 'live'
      ? liveMeetings
      : activeTab === 'completed'
        ? completedMeetings
        : upcomingMeetings;

  const handleJoinMeeting = async (meet: OnlineMeetingDoc) => {
    if (user?.uid) {
      try {
        await setDoc(
          doc(db, 'Rhema Church', 'rhema', 'online_meetings', meet.id, 'attendees', user.uid),
          {
            memberId: user.uid,
            name: user.displayName || 'Member',
            joinedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch {
        // silent fallback
      }
    }
    if (meet.meetingLink) {
      let url = meet.meetingLink.trim();
      if (!url.startsWith('http://') && !url.startsWith('https://')) url = `https://${url}`;
      window.open(url, '_blank');
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    if (navigator.clipboard && text) {
      await navigator.clipboard.writeText(text);
      setNotification(`${label} copied to clipboard!`);
      setTimeout(() => setNotification(null), 2500);
    }
  };

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin', 'guest']}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0B192C] via-[#132A4A] to-[#1E6F43] text-white p-6 md:p-8 shadow-xl">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-semibold border border-amber-400/30">
              <Video size={14} />
              <span>Online Sanctuary &amp; Fellowship</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-serif font-extrabold tracking-tight">
              {t('meetings.title')}
            </h1>
            <p className="text-slate-200 text-xs md:text-sm leading-relaxed">
              &ldquo;For where two or three gather in my name, there am I with them.&rdquo; —{' '}
              <span className="text-amber-300 font-semibold">Matthew 18:20</span>
            </p>
          </div>
        </div>

        {/* Segmented Tabs: Live | Upcoming | Completed (matching mobile OnlineMeetingsScreen) */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-3">
          <div className="p-1 rounded-full bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] inline-flex items-center gap-1 shadow-xs">
            {(
              [
                { key: 'live' as const, label: `Live (${liveMeetings.length})`, dot: true },
                { key: 'upcoming' as const, label: `Upcoming (${upcomingMeetings.length})` },
                { key: 'completed' as const, label: `Completed (${completedMeetings.length})` },
              ]
            ).map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#1A2D5A] dark:bg-white text-white dark:text-slate-950 shadow-xs'
                      : 'text-[#5C665F] dark:text-slate-400 hover:text-[#18221B] dark:hover:text-white'
                  }`}
                >
                  {t.dot && liveMeetings.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  )}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {notification && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 size={15} />
            <span>{notification}</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-3">
            <RefreshCw size={28} className="animate-spin text-[#1A2D5A] dark:text-amber-400 mx-auto" />
            <p className="text-xs text-[#5C665F] dark:text-slate-400">
              Loading online meetings...
            </p>
          </div>
        ) : displayList.length === 0 ? (
          <div className="py-14 px-6 bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-3xl text-center space-y-2">
            <Video size={34} className="text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-[#18221B] dark:text-white">
              No {activeTab} meetings
            </h3>
            <p className="text-xs text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
              Check the other tabs or come back when a new fellowship session is scheduled.
            </p>
          </div>
        ) : (
          <div
            className={
              displayList.length === 1
                ? 'grid grid-cols-1 gap-4'
                : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
            }
          >
            {displayList.map((meet) => (
              <div
                key={meet.id}
                className="p-6 rounded-3xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 ${
                        meet.bucket === 'live'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                          : meet.bucket === 'completed'
                            ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {meet.bucket === 'live' && <Radio size={11} className="animate-pulse" />}
                      {meet.bucket === 'live'
                        ? 'LIVE NOW'
                        : meet.bucket === 'completed'
                          ? 'COMPLETED'
                          : 'UPCOMING'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                      {meet.platform}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-[#18221B] dark:text-white">
                      {meet.title}
                    </h3>
                    {(meet.topic || meet.description) && (
                      <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-1 line-clamp-2">
                        {meet.description || meet.topic}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-[#5C665F] dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <Calendar size={13} className="shrink-0" />
                      <span>{meet.dateLabel}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock size={13} className="shrink-0" />
                      <span>{meet.timeLabel}</span>
                    </div>
                    {meet.hostName && (
                      <div className="flex items-center gap-2">
                        <User size={13} className="shrink-0" />
                        <span>Host: {meet.hostName}</span>
                      </div>
                    )}
                    {meet.scripture && (
                      <div className="flex items-center gap-2 text-[#1E6F43] dark:text-emerald-400 font-semibold">
                        <BookOpen size={13} className="shrink-0" />
                        <span>{meet.scripture}</span>
                      </div>
                    )}
                  </div>

                  {(meet.meetingId || meet.passcode) && (
                    <div className="p-3 rounded-2xl bg-[#FAFAF9] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] space-y-1.5 text-xs">
                      {meet.meetingId && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#5C665F] dark:text-slate-400 flex items-center gap-1">
                            <Key size={11} /> ID: <strong className="font-mono text-[#18221B] dark:text-white">{meet.meetingId}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(meet.meetingId!, 'Meeting ID')}
                            className="text-blue-600 dark:text-blue-400 hover:underline text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Copy size={11} /> Copy
                          </button>
                        </div>
                      )}
                      {meet.passcode && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#5C665F] dark:text-slate-400">
                            Passcode: <strong className="font-mono text-[#18221B] dark:text-white">{meet.passcode}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(meet.passcode!, 'Passcode')}
                            className="text-blue-600 dark:text-blue-400 hover:underline text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Copy size={11} /> Copy
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {meet.meetingLink && meet.bucket !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleJoinMeeting(meet)}
                    className={`w-full py-2.5 px-4 rounded-full text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      meet.bucket === 'live'
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-[#1A2D5A] hover:bg-[#132245]'
                    }`}
                  >
                    <ExternalLink size={14} />
                    <span>{meet.bucket === 'live' ? 'Join Live Now' : 'Join Meeting'}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
