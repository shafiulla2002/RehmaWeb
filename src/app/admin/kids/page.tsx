'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AdminNavigationShell } from '@/components/layout/AdminNavigationShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import {
  ChildRecord,
  KidsAttendanceLogRecord,
  KidsAttendanceSession,
  KidsBibleStory,
  KidsCertificateData,
  KidsCertificateSettings,
  KidsClassRecord,
  KidsCurriculumConfig,
  KidsCurriculumLesson,
  KidsQuiz,
  KidsTeacherAttendanceRecord,
  KidsTeacherRecord,
  KidsVBSEventRecord,
  KidsWorshipSong,
  formatCurriculumDateDisplay,
  resolveActiveCurriculumLesson,
  resolveChildConsentInfo,
  splitCurriculumLessons,
} from '@/types/kids';
import {
  RHEMA_CHURCH_ID,
  checkInChild,
  checkOutChild,
  checkPromotionEligibility,
  finalizeProgramAttendance,
  getCertificateSettings,
  getOrInitCurriculum,
  getOrInitKidsClasses,
  getOrInitKidsTeachers,
  getOrInitQuizzes,
  getOrInitSongs,
  getOrInitStories,
  getOrInitVBSEvent,
  launch52WeekCurriculum,
  saveCurriculumConfig,
  subscribeToAllAttendanceLogs,
  subscribeToAllChildren,
  subscribeToClasses,
  subscribeToCurriculum,
  subscribeToCurriculumConfig,
  subscribeToProgramSessions,
  subscribeToQuizzes,
  subscribeToSongs,
  subscribeToStories,
  subscribeToTeachers,
  subscribeToTodayTeacherAttendance,
  subscribeToVBSEvent,
  syncMemberChildrenToKidsMinistry,
} from '@/lib/kidsService';
import { KidsEnrollModal } from '@/components/kids/KidsEnrollModal';
import { KidsCertificateModal, KidsTeacherKioskModal } from '@/components/kids/KidsSafetyModals';
import {
  AdminChildInspectorModal,
  AdminClassModal,
  AdminContentModal,
  AdminKidsReportsModal,
  AdminPromotionModal,
  AdminSessionModal,
  AdminTeachersModal,
  AdminVBSAndCertModal,
} from '@/components/kids/admin/AdminKidsModals';
import {
  Baby,
  Users,
  School,
  BookOpen,
  UserPlus,
  RefreshCw,
  CheckCircle2,
  KeyRound,
  Trophy,
  ArrowUpRight,
  BarChart3,
  Plus,
  Edit3,
  Calendar,
  Search,
  AlertTriangle,
  ShieldCheck,
  UserCheck,
  LogOut,
  Award,
  Sparkles,
  Flag,
} from 'lucide-react';

type AdminKidsTab = 'overview' | 'children' | 'classes' | 'curriculum';
type ChildFilter = 'all' | 'checked_in' | 'pending_consent' | 'allergies';

export default function AdminKidsHubPage() {
  const { user, profile } = useAuth();
  const churchId = profile?.churchId || RHEMA_CHURCH_ID;
  const adminId = profile?.uid || user?.uid || 'admin';
  const adminName = profile?.fullName || 'Administrator';

  const [tab, setTab] = useState<AdminKidsTab>('overview');
  const [classes, setClasses] = useState<KidsClassRecord[]>([]);
  const [allChildren, setAllChildren] = useState<ChildRecord[]>([]);
  const [teachers, setTeachers] = useState<KidsTeacherRecord[]>([]);
  const [todayTeacherAtt, setTodayTeacherAtt] = useState<KidsTeacherAttendanceRecord[]>([]);
  const [stories, setStories] = useState<KidsBibleStory[]>([]);
  const [quizzes, setQuizzes] = useState<KidsQuiz[]>([]);
  const [songs, setSongs] = useState<KidsWorshipSong[]>([]);
  const [lessons, setLessons] = useState<KidsCurriculumLesson[]>([]);
  const [curriculumConfig, setCurriculumConfig] = useState<KidsCurriculumConfig | null>(null);
  const [vbsEvent, setVbsEvent] = useState<KidsVBSEventRecord | null>(null);
  const [programSessions, setProgramSessions] = useState<KidsAttendanceSession[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<KidsAttendanceLogRecord[]>([]);
  const [certSettings, setCertSettings] = useState<KidsCertificateSettings | null>(null);

  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [childSearch, setChildSearch] = useState('');
  const [childFilter, setChildFilter] = useState<ChildFilter>('all');
  const [selectedClassFilterId, setSelectedClassFilterId] = useState<string>('');
  const [syncingMembers, setSyncingMembers] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildRecord | null>(null);
  const [inspectedChild, setInspectedChild] = useState<ChildRecord | null>(null);
  const [kioskOpen, setKioskOpen] = useState(false);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<KidsAttendanceSession | null>(null);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<KidsClassRecord | null>(null);
  const [promotionOpen, setPromotionOpen] = useState(false);
  const [teachersOpen, setTeachersOpen] = useState(false);
  const [vbsCertOpen, setVbsCertOpen] = useState(false);
  const [contentOpen, setContentOpen] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(false);
  const [certData, setCertData] = useState<KidsCertificateData | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    Promise.allSettled([
      getOrInitKidsClasses(churchId),
      getOrInitKidsTeachers(churchId),
      getOrInitStories(churchId),
      getOrInitQuizzes(churchId),
      getOrInitSongs(churchId),
      getOrInitCurriculum(churchId),
      getOrInitVBSEvent(churchId),
      getCertificateSettings(churchId),
    ]).then((res) => {
      const cRes = res[7];
      if (cRes.status === 'fulfilled') setCertSettings(cRes.value);
    });

    const unsubs = [
      subscribeToClasses(churchId, setClasses),
      subscribeToAllChildren(churchId, setAllChildren),
      subscribeToTeachers(churchId, setTeachers),
      subscribeToTodayTeacherAttendance(churchId, setTodayTeacherAtt),
      subscribeToStories(churchId, setStories),
      subscribeToQuizzes(churchId, setQuizzes),
      subscribeToSongs(churchId, setSongs),
      subscribeToCurriculum(churchId, setLessons),
      subscribeToCurriculumConfig(churchId, setCurriculumConfig),
      subscribeToVBSEvent(churchId, setVbsEvent),
      subscribeToProgramSessions(churchId, (sess) => {
        setProgramSessions(sess);
        setSelectedSessionId((prev) =>
          prev && sess.some((s) => s.id === prev) ? prev : sess[0]?.id || ''
        );
      }),
      subscribeToAllAttendanceLogs(churchId, setAttendanceLogs),
    ];

    return () => unsubs.forEach((u) => u());
  }, [churchId]);

  const activeSession = useMemo(
    () =>
      programSessions.find((s) => s.id === selectedSessionId) ||
      programSessions[0] ||
      null,
    [programSessions, selectedSessionId]
  );

  const checkedInChildren = useMemo(
    () => allChildren.filter((c) => c.custodyStatus === 'checked_in'),
    [allChildren]
  );

  const pendingConsentChildren = useMemo(
    () =>
      allChildren.filter((c) => {
        const info = resolveChildConsentInfo(c);
        return info.status === 'pending_review' || info.status === 'not_submitted';
      }),
    [allChildren]
  );

  const promotionCandidates = useMemo(
    () => checkPromotionEligibility(allChildren),
    [allChildren]
  );

  const filteredChildren = useMemo(() => {
    return allChildren.filter((c) => {
      if (selectedClassFilterId) {
        const targetClass = classes.find((cl) => cl.id === selectedClassFilterId);
        if (
          targetClass &&
          c.assignedClassId !== targetClass.id &&
          c.assignedTier !== targetClass.tier
        ) {
          return false;
        }
      }
      if (childFilter === 'checked_in' && c.custodyStatus !== 'checked_in') return false;
      if (childFilter === 'allergies' && !c.medical?.hasAllergies) return false;
      if (childFilter === 'pending_consent') {
        const info = resolveChildConsentInfo(c);
        if (info.isConfirmed) return false;
      }
      if (childSearch.trim()) {
        const q = childSearch.toLowerCase();
        return (
          c.fullName.toLowerCase().includes(q) ||
          (c.childId || '').toLowerCase().includes(q) ||
          (c.parentName || '').toLowerCase().includes(q) ||
          (c.activePickupCode || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allChildren, selectedClassFilterId, classes, childFilter, childSearch]);

  const activeLessonResolution = useMemo(
    () => resolveActiveCurriculumLesson({ config: curriculumConfig, lessons }),
    [curriculumConfig, lessons]
  );

  const { fiftyTwoWeekLessons, customLessons } = useMemo(
    () => splitCurriculumLessons(lessons),
    [lessons]
  );

  const handleSyncMembers = async () => {
    setSyncingMembers(true);
    try {
      const res = await syncMemberChildrenToKidsMinistry(churchId);
      showToast(`Member Sync Complete: ${res.created} added, ${res.synced} updated.`);
    } catch (err: any) {
      showToast(err?.message || 'Member sync failed.');
    } finally {
      setSyncingMembers(false);
    }
  };

  const handleFinalizeSession = async () => {
    if (!activeSession) return;
    setFinalizing(true);
    try {
      const res = await finalizeProgramAttendance(churchId, {
        session: activeSession,
        enrolledChildren: allChildren,
        finalizedByMemberId: adminId,
        finalizedByName: adminName,
      });
      showToast(
        res.alreadyFinalized
          ? `Session already finalized (${res.presentCount} present, ${res.absentCount} absent).`
          : `Attendance Finalized! ${res.presentCount} present, ${res.absentCount} marked absent.`
      );
    } finally {
      setFinalizing(false);
    }
  };

  const handlePrintCert = (child: ChildRecord) => {
    setCertData({
      childName: child.fullName,
      childId: child.childId,
      eventName: 'Rhema Sunday School Kingdom Champion',
      eventNameTelugu: 'రేమా ఆదివారపు బడి విజేత',
      tierOrHouse: child.assignedClassName || 'Sunday School',
      dateIssued: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      academicYear: child.academicYear || '2026-2027',
      directorName: certSettings?.directorName || 'Sis. Jayanthi Admin',
      directorTitle: certSettings?.directorTitle || "Children's Ministry Director",
      pastorName: certSettings?.pastorName || 'Rev. Dr. Pramod',
      pastorTitle: certSettings?.pastorTitle || 'Senior Pastor',
      churchName: certSettings?.churchName || 'Rhema Christian Ministry',
      verse: 'Train up a child in the way he should go; even when he is old he will not depart from it.',
      verseTelugu: 'బాలుడు నడువవలసిన త్రోవను వానికి నేర్పుము వాడు పెద్దవాడైనప్పుడు దానినుండి తొలగిపోడు.',
    });
  };

  return (
    <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
      <AdminNavigationShell>
        <div className="space-y-5">
          {toast && (
            <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl bg-[#14332C] text-white text-sm font-bold shadow-xl border border-amber-400/30 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              {toast}
            </div>
          )}

          {/* Top Admin Header matching Rhema Web Admin Console Palette */}
          <div className="rounded-3xl bg-gradient-to-r from-[#0B192C] via-[#13382E] to-[#1E6F43] text-white p-5 sm:p-6 shadow-md space-y-5 border border-[#EBE6DC]/20">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs font-bold uppercase tracking-wider">
                  <Baby className="w-3.5 h-3.5" /> Rhema Kids Ministry Hub
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">
                  Children&apos;s Ministry Command Center
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100/80">
                  Attendance custody tracking, bilingual curriculum, classroom rosters &amp; safeguarding
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setKioskOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold"
                >
                  <KeyRound className="w-4 h-4 text-amber-300" /> Teacher Kiosk
                </button>
                <button
                  type="button"
                  disabled={syncingMembers}
                  onClick={handleSyncMembers}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingMembers ? 'animate-spin' : ''}`} />
                  Sync Members
                </button>
                <button
                  type="button"
                  onClick={() => setReportsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold"
                >
                  <BarChart3 className="w-4 h-4 text-sky-300" /> Reports &amp; CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingChild(null);
                    setEnrollOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#14332C] text-xs font-extrabold shadow"
                >
                  <UserPlus className="w-4 h-4" /> Enroll Child
                </button>
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Total Enrolled', value: allChildren.length, sub: `${classes.length} active classes` },
                { label: 'Checked In Now', value: checkedInChildren.length, sub: 'Active custody codes' },
                { label: 'Pending Consent', value: pendingConsentChildren.length, sub: 'Needs parent review' },
                {
                  label: 'Verified Faculty',
                  value: teachers.filter((t) => t.safeguardingStatus === 'verified').length,
                  sub: `${todayTeacherAtt.length} clocked in today`,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="p-3.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/80">
                    {kpi.label}
                  </p>
                  <p className="text-2xl font-black text-white mt-0.5">{kpi.value}</p>
                  <p className="text-[11px] text-amber-200/90 mt-0.5">{kpi.sub}</p>
                </div>
              ))}
            </div>

            {/* Sub-Navigation Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {[
                { id: 'overview' as const, label: 'Overview & Check-In' },
                { id: 'children' as const, label: `Children Roster (${allChildren.length})` },
                { id: 'classes' as const, label: `Classes (${classes.length})` },
                { id: 'curriculum' as const, label: 'Curriculum & Content' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    tab === t.id
                      ? 'bg-white text-[#14332C] shadow-sm'
                      : 'bg-white/10 text-emerald-50 hover:bg-white/20'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* ═══════════════ TAB 1: OVERVIEW ═══════════════ */}
          {tab === 'overview' && (
            <div className="space-y-5">
              {/* Program Session Bar */}
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                      Active Program Session
                    </span>
                    {activeSession?.attendanceFinalized && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                        Finalized
                      </span>
                    )}
                  </div>

                  {programSessions.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={activeSession?.id || ''}
                        onChange={(e) => setSelectedSessionId(e.target.value)}
                        className="px-3.5 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
                      >
                        {programSessions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.programTitle} — {s.date} ({s.status})
                          </option>
                        ))}
                      </select>
                      {activeSession && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSession(activeSession);
                            setSessionModalOpen(true);
                          }}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No program session started yet. Start Sunday School or VBS session to track attendance.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSession(null);
                      setSessionModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" /> New Session
                  </button>
                  {activeSession && !activeSession.attendanceFinalized && (
                    <button
                      type="button"
                      disabled={finalizing}
                      onClick={handleFinalizeSession}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14332C] hover:bg-[#1D4B41] text-white text-xs font-bold"
                    >
                      <Flag className="w-4 h-4 text-amber-300" />
                      {finalizing ? 'Finalizing...' : 'Finalize Attendance'}
                    </button>
                  )}
                </div>
              </div>

              {/* Admin Tools Quick Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => setTeachersOpen(true)}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 text-left space-y-1.5 transition shadow-sm"
                >
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <p className="font-bold text-sm text-slate-900">Teachers &amp; Safeguarding</p>
                  <p className="text-xs text-slate-500">
                    {teachers.length} faculty • Kiosk PINs &amp; verification
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPromotionOpen(true)}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 text-left space-y-1.5 transition shadow-sm"
                >
                  <ArrowUpRight className="w-5 h-5 text-indigo-600" />
                  <p className="font-bold text-sm text-slate-900">Class Promotion Wizard</p>
                  <p className="text-xs text-slate-500">
                    {promotionCandidates.length} eligible for next tier
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setVbsCertOpen(true)}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-purple-300 text-left space-y-1.5 transition shadow-sm"
                >
                  <Trophy className="w-5 h-5 text-purple-600" />
                  <p className="font-bold text-sm text-slate-900">VBS Cup &amp; Certificates</p>
                  <p className="text-xs text-slate-500">
                    Live house scores &amp; signature settings
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setContentOpen(true)}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-amber-300 text-left space-y-1.5 transition shadow-sm"
                >
                  <BookOpen className="w-5 h-5 text-amber-600" />
                  <p className="font-bold text-sm text-slate-900">Content &amp; Media Studio</p>
                  <p className="text-xs text-slate-500">
                    {stories.length} stories • {quizzes.length} quizzes • {songs.length} songs
                  </p>
                </button>
              </div>

              {/* Currently Checked In Custody Board */}
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-[#0F172A] dark:text-white text-base">
                    Live Checked-In Children ({checkedInChildren.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setKioskOpen(true)}
                    className="text-xs font-bold text-emerald-700 hover:underline"
                  >
                    Open Check-In Kiosk →
                  </button>
                </div>

                {checkedInChildren.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No children are currently checked in. Use Teacher Kiosk or the Roster tab to check in children.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {checkedInChildren.map((child) => (
                      <div
                        key={child.id}
                        className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">
                            {child.fullName}
                          </p>
                          <p className="text-xs text-emerald-800">
                            Code: <span className="font-black">{child.activePickupCode}</span> •{' '}
                            {child.assignedClassName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await checkOutChild(churchId, {
                              child,
                              pickedUpByName: child.parentName || 'Parent',
                              bypassCodeCheck: true,
                            });
                            showToast(`${child.fullName} checked out.`);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0"
                        >
                          Check Out
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══════════════ TAB 2: CHILDREN ROSTER ═══════════════ */}
          {tab === 'children' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-3 shadow-xs">
                <div className="flex flex-col sm:flex-row gap-3 justify-between">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={childSearch}
                      onChange={(e) => setChildSearch(e.target.value)}
                      placeholder="Search child name, KID-ID, parent, or RK pickup code..."
                      className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all' as ChildFilter, label: 'All' },
                      { id: 'checked_in' as ChildFilter, label: 'Checked In' },
                      { id: 'pending_consent' as ChildFilter, label: 'Pending Consent' },
                      { id: 'allergies' as ChildFilter, label: 'Allergy Alert' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setChildFilter(f.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold ${
                          childFilter === f.id
                            ? 'bg-[#14332C] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                    {selectedClassFilterId && (
                      <button
                        type="button"
                        onClick={() => setSelectedClassFilterId('')}
                        className="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold"
                      >
                        Clear Class Filter ×
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredChildren.map((child) => {
                  const isIn = child.custodyStatus === 'checked_in';
                  const consent = resolveChildConsentInfo(child);
                  return (
                    <div
                      key={child.id}
                      className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center font-bold overflow-hidden shrink-0">
                          {child.photoUrl ? (
                            <img
                              src={child.photoUrl}
                              alt={child.fullName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xl">{child.gender === 'female' ? '👧' : '👦'}</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-slate-900 truncate">{child.fullName}</p>
                            {isIn && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                                {child.activePickupCode}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            {child.childId} • {child.age}y • {child.assignedClassName}
                          </p>
                          <p className="text-xs text-slate-600 truncate mt-0.5">
                            Parent: {child.parentName} ({child.parentPhone || '—'})
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {!consent.isConfirmed && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                Consent Pending
                              </span>
                            )}
                            {child.medical?.hasAllergies && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> Allergy
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setInspectedChild(child)}
                          className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                        >
                          Inspect
                        </button>
                        {isIn ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await checkOutChild(churchId, {
                                child,
                                pickedUpByName: child.parentName || 'Parent',
                                bypassCodeCheck: true,
                              });
                              showToast(`${child.fullName} checked out.`);
                            }}
                            className="flex-1 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                          >
                            <LogOut className="w-3.5 h-3.5" /> Check Out
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await checkInChild(churchId, {
                                child,
                                checkedInByMemberId: adminId,
                                checkedInByName: adminName,
                                method: 'manual',
                                programSessionId: activeSession?.id,
                                programType: activeSession?.programType,
                                programTitle: activeSession?.programTitle,
                              });
                              showToast(`Checked in ${child.firstName}! Code: ${res.pickupCode}`);
                            }}
                            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> Check In
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ═══════════════ TAB 3: CLASSES ═══════════════ */}
          {tab === 'classes' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-base font-extrabold text-slate-900">
                  Sunday School Classrooms ({classes.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingClass(null);
                    setClassModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14332C] text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" /> Create Class
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {classes.map((cls) => {
                  const enrolledInClass = allChildren.filter(
                    (c) => c.assignedClassId === cls.id || c.assignedTier === cls.tier
                  );
                  const pct = Math.min(
                    100,
                    Math.round((enrolledInClass.length / Math.max(1, cls.maxCapacity)) * 100)
                  );
                  return (
                    <div
                      key={cls.id}
                      className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                            {cls.tier} • {cls.ageRange?.min}–{cls.ageRange?.max} yrs
                          </span>
                          <h3 className="font-extrabold text-slate-900 text-lg mt-1.5">
                            {cls.name}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {cls.roomNumber} • {cls.schedule?.dayOfWeek}{' '}
                            {cls.schedule?.startTime}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClass(cls);
                            setClassModalOpen(true);
                          }}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold text-slate-600">
                          <span>Enrolled Children</span>
                          <span>
                            {enrolledInClass.length} / {cls.maxCapacity}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="text-xs text-slate-600 truncate">
                          Lead: <span className="font-bold">{cls.leadTeacherName}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClassFilterId(cls.id);
                            setTab('children');
                          }}
                          className="text-xs font-bold text-emerald-700 hover:underline shrink-0"
                        >
                          View Roster →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ═══════════════ TAB 4: CURRICULUM & CONTENT ═══════════════ */}
          {tab === 'curriculum' && (
            <div className="space-y-5">
              {/* Mode & Launch Controls */}
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-emerald-600" /> Sunday Curriculum Mode &amp;
                      Schedule
                    </h2>
                    <p className="text-xs text-slate-500">
                      Switch between automated 52-Week Curriculum or Custom Weekly Lesson
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        saveCurriculumConfig(churchId, {
                          mode: '52_week',
                          is52WeekEnabled: true,
                        }).then(() => showToast('Switched to 52-Week Curriculum Plan.'))
                      }
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                        activeLessonResolution.mode === '52_week'
                          ? 'bg-[#14332C] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      52-Week Plan
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveCurriculumConfig(churchId, {
                          mode: 'custom',
                          is52WeekEnabled: false,
                        }).then(() => showToast('Switched to Custom Curriculum Mode.'))
                      }
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                        activeLessonResolution.mode === 'custom'
                          ? 'bg-[#14332C] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Custom Lessons
                    </button>
                  </div>
                </div>

                {activeLessonResolution.mode === '52_week' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Official Launch Sunday
                      </label>
                      <input
                        type="date"
                        value={curriculumConfig?.officialLaunchDate || ''}
                        onChange={(e) =>
                          launch52WeekCurriculum(churchId, e.target.value).then(() =>
                            showToast('52-Week Launch Date updated.')
                          )
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Manual Week Override (1–52)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={52}
                        placeholder="Auto by date"
                        value={curriculumConfig?.manualOverrideWeek || ''}
                        onChange={(e) => {
                          const v = e.target.value ? Number(e.target.value) : null;
                          saveCurriculumConfig(churchId, { manualOverrideWeek: v });
                        }}
                        className="w-full px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => setContentOpen(true)}
                        className="w-full py-2 rounded-xl bg-[#14332C] text-white text-xs font-bold"
                      >
                        Manage Lessons, Stories &amp; Media
                      </button>
                    </div>
                  </div>
                )}

                {activeLessonResolution.lesson && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                    <p className="text-[11px] font-bold uppercase text-amber-800">
                      Currently Active for Members (Week {activeLessonResolution.lesson.weekNumber} •{' '}
                      {formatCurriculumDateDisplay(activeLessonResolution.activeDate)})
                    </p>
                    <p className="font-extrabold text-slate-900">
                      {activeLessonResolution.lesson.title}
                    </p>
                    <p className="text-xs text-slate-700">{activeLessonResolution.lesson.bigIdea}</p>
                  </div>
                )}
              </div>

              {/* Quick Content Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                {[
                  { title: 'Bible Stories', count: stories.length, desc: 'Bilingual page-turners' },
                  { title: 'Kids Quizzes', count: quizzes.length, desc: 'Scored trivia & badges' },
                  { title: 'Action Songs', count: songs.length, desc: 'YouTube & lyrics' },
                  {
                    title: 'Curriculum Bank',
                    count: fiftyTwoWeekLessons.length + customLessons.length,
                    desc: `${fiftyTwoWeekLessons.length} 52-wk • ${customLessons.length} custom`,
                  },
                ].map((c) => (
                  <button
                    key={c.title}
                    type="button"
                    onClick={() => setContentOpen(true)}
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 text-left space-y-1 shadow-sm"
                  >
                    <p className="text-xs font-bold text-slate-500 uppercase">{c.title}</p>
                    <p className="text-2xl font-black text-slate-900">{c.count}</p>
                    <p className="text-xs text-emerald-700 font-semibold">{c.desc} →</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modals */}
        <KidsEnrollModal
          open={enrollOpen}
          onClose={() => setEnrollOpen(false)}
          churchId={churchId}
          classes={classes}
          parentMemberId={adminId}
          familyId={adminId}
          parentName={adminName}
          parentPhone={profile?.phone || ''}
          editingChild={editingChild}
          staffDirectMode={!editingChild}
          enrollingStaffName={adminName}
          enrollingStaffRole="admin"
          onSaved={showToast}
        />

        <KidsTeacherKioskModal
          open={kioskOpen}
          onClose={() => setKioskOpen(false)}
          churchId={churchId}
          allChildren={allChildren}
          teachers={teachers}
          activeSession={activeSession}
          staffMemberId={adminId}
          staffName={adminName}
          onOpenEnroll={() => {
            setEditingChild(null);
            setEnrollOpen(true);
          }}
          onToast={showToast}
        />

        <AdminChildInspectorModal
          child={inspectedChild}
          onClose={() => setInspectedChild(null)}
          churchId={churchId}
          adminId={adminId}
          adminName={adminName}
          activeSession={activeSession}
          onEdit={(c) => {
            setEditingChild(c);
            setEnrollOpen(true);
          }}
          onPrintCert={handlePrintCert}
          onToast={showToast}
        />

        <AdminSessionModal
          open={sessionModalOpen}
          onClose={() => setSessionModalOpen(false)}
          churchId={churchId}
          editingSession={editingSession}
          onSaved={showToast}
        />

        <AdminClassModal
          open={classModalOpen}
          onClose={() => setClassModalOpen(false)}
          churchId={churchId}
          editingClass={editingClass}
          onSaved={showToast}
        />

        <AdminPromotionModal
          open={promotionOpen}
          onClose={() => setPromotionOpen(false)}
          churchId={churchId}
          childrenList={allChildren}
          adminId={adminId}
          onToast={showToast}
        />

        <AdminTeachersModal
          open={teachersOpen}
          onClose={() => setTeachersOpen(false)}
          churchId={churchId}
          teachers={teachers}
          todayTeacherAttendance={todayTeacherAtt}
          onToast={showToast}
        />

        <AdminVBSAndCertModal
          open={vbsCertOpen}
          onClose={() => setVbsCertOpen(false)}
          churchId={churchId}
          vbsEvent={vbsEvent}
          certSettings={certSettings}
          onSaved={showToast}
        />

        <AdminContentModal
          open={contentOpen}
          onClose={() => setContentOpen(false)}
          churchId={churchId}
          stories={stories}
          quizzes={quizzes}
          songs={songs}
          lessons={lessons}
          onToast={showToast}
        />

        <AdminKidsReportsModal
          open={reportsOpen}
          onClose={() => setReportsOpen(false)}
          childrenList={allChildren}
          attendanceLogs={attendanceLogs}
          programSessions={programSessions}
        />

        <KidsCertificateModal data={certData} onClose={() => setCertData(null)} />
      </AdminNavigationShell>
    </ProtectedRoute>
  );
}
