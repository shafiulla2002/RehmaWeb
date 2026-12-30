'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AdminNavigationShell } from '@/components/layout/AdminNavigationShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getAdminDict } from '@/locales/admin';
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
  KidsProgramType,
  KidsQuiz,
  KidsSessionRecord,
  KidsTeacherAttendanceRecord,
  KidsTeacherRecord,
  KidsVBSEventRecord,
  KidsWorshipSong,
  formatCurriculumDateDisplay,
  getCurriculumWeekDate,
  getKidsProgramVisual,
  resolveActiveCurriculumLesson,
  resolveChildConsentInfo,
  splitCurriculumLessons,
  toIsoDateString,
} from '@/types/kids';
import {
  RHEMA_CHURCH_ID,
  checkInChild,
  checkOutChild,
  checkPromotionEligibility,
  deleteKidsClass,
  deleteProgramSession,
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
  subscribeToSessionAttendanceLogs,
  subscribeToSessionCustodyRecords,
  subscribeToSessionTeacherAttendance,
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
import { AdminAIStudioModal } from '@/components/kids/admin/AdminAIStudioModal';
import {
  Users,
  BookOpen,
  RefreshCw,
  CheckCircle2,
  KeyRound,
  Trophy,
  ArrowUpRight,
  BarChart3,
  Plus,
  Edit3,
  Trash2,
  Calendar,
  Clock,
  Search,
  AlertTriangle,
  ShieldCheck,
  UserCheck,
  LogOut,
  CheckCircle,
  Sparkles,
  Camera,
  ChevronRight,
  Award,
  TrendingUp,
  GraduationCap,
  X,
} from 'lucide-react';

type AdminKidsTab = 'overview' | 'children' | 'classes' | 'curriculum';
type ChildFilter = 'all' | 'checked_in' | 'pending_consent' | 'allergies';

export default function AdminKidsHubPage() {
  const { user, profile } = useAuth();
  const { language } = useLanguage();
  const ad = useMemo(() => getAdminDict(language), [language]);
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
  const [sessionCustodyRecords, setSessionCustodyRecords] = useState<KidsSessionRecord[]>([]);
  const [sessionAttendanceLogs, setSessionAttendanceLogs] = useState<KidsAttendanceLogRecord[]>([]);
  const [sessionTeacherAtt, setSessionTeacherAtt] = useState<KidsTeacherAttendanceRecord[]>([]);
  const [certSettings, setCertSettings] = useState<KidsCertificateSettings | null>(null);

  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [sessionFilterType, setSessionFilterType] = useState<'all' | KidsProgramType>('all');
  const [manageSessionsOpen, setManageSessionsOpen] = useState(false);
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
  const [classToDelete, setClassToDelete] = useState<{
    cls: KidsClassRecord;
    enrolledCount: number;
  } | null>(null);
  const [deletingClass, setDeletingClass] = useState(false);
  const [promotionOpen, setPromotionOpen] = useState(false);
  const [teachersOpen, setTeachersOpen] = useState(false);
  const [vbsCertOpen, setVbsCertOpen] = useState(false);
  const [contentOpen, setContentOpen] = useState(false);
  const [aiStudioOpen, setAiStudioOpen] = useState(false);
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
        setSelectedSessionId((prev) => {
          if (prev && sess.some((s) => s.id === prev)) return prev;
          if (sess.length === 0) return '';
          const today = toIsoDateString(new Date());
          const todaySess = sess.find((s) => s.date === today && s.status === 'active');
          return (todaySess || sess[0])?.id || '';
        });
      }),
      subscribeToAllAttendanceLogs(churchId, setAttendanceLogs),
    ];

    return () => unsubs.forEach((u) => u());
  }, [churchId]);

  // Scoped session subscriptions (mirrors Mobile AdminKidsHub lines 381-411)
  useEffect(() => {
    if (!selectedSessionId) {
      setSessionCustodyRecords([]);
      setSessionAttendanceLogs([]);
      setSessionTeacherAtt([]);
      return;
    }
    const targetSession = programSessions.find((s) => s.id === selectedSessionId);
    if (!targetSession) return;

    const u1 = subscribeToSessionCustodyRecords(churchId, targetSession, setSessionCustodyRecords);
    const u2 = subscribeToSessionAttendanceLogs(churchId, targetSession, setSessionAttendanceLogs);
    const u3 = subscribeToSessionTeacherAttendance(churchId, targetSession, setSessionTeacherAtt);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [churchId, selectedSessionId, programSessions]);

  const filteredSessions = useMemo(() => {
    if (sessionFilterType === 'all') return programSessions;
    return programSessions.filter((s) => s.programType === sessionFilterType);
  }, [programSessions, sessionFilterType]);

  const activeSession = useMemo(
    () =>
      filteredSessions.find((s) => s.id === selectedSessionId) ||
      filteredSessions[0] ||
      programSessions[0] ||
      null,
    [filteredSessions, programSessions, selectedSessionId]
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
        if (targetClass) {
          const matchesClass = c.assignedClassId
            ? c.assignedClassId === targetClass.id
            : c.assignedTier === targetClass.tier;
          if (!matchesClass) return false;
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

  const handleDeleteSession = async (sess: KidsAttendanceSession) => {
    await deleteProgramSession(churchId, sess.id);
    showToast(`Session "${sess.programTitle}" deleted.`);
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
      verse:
        'Train up a child in the way he should go; even when he is old he will not depart from it.',
      verseTelugu:
        'బాలుడు నడువవలసిన త్రోవను వానికి నేర్పుము వాడు పెద్దవాడైనప్పుడు దానినుండి తొలగిపోడు.',
    });
  };

  // Visual metadata for selected session (same to same as mobile AdminKidsHub)
  const sessionVisual = activeSession ? getKidsProgramVisual(activeSession.programType, false) : null;
  const sessionIsFinalized = Boolean(activeSession?.attendanceFinalized);

  return (
    <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
      <AdminNavigationShell>
        <div className="space-y-4 pb-20">
          {toast && (
            <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl bg-[#0F172A] text-white text-xs sm:text-sm font-bold shadow-xl border border-amber-400/30 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {toast}
            </div>
          )}

          {/* ── TOP NAV HEADER (Same-to-same as Mobile AdminKidsHub lines 501-603) ── */}
          <div className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-2xl p-4 shadow-xs space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-serif font-extrabold text-[#0F172A] dark:text-white leading-tight">
                  {ad.kidsMinistryHub}
                </h1>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  {ad.kidsHubSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setKioskOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-amber-300 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" /> {ad.kiosk}
                </button>
                <button
                  type="button"
                  disabled={syncingMembers}
                  onClick={handleSyncMembers}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingMembers ? 'animate-spin' : ''}`} />
                  {ad.sync}
                </button>
                <button
                  type="button"
                  onClick={() => setReportsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-slate-200 cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5" /> {ad.reportsLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingChild(null);
                    setEnrollOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {ad.enroll}
                </button>
              </div>
            </div>

            {/* Horizontally Scrollable Tab Pills (Same to same as Mobile AdminKidsHub) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {[
                { id: 'overview' as const, label: ad.overview },
                { id: 'children' as const, label: `${ad.children} (${allChildren.length})` },
                {
                  id: 'classes' as const,
                  label: `${ad.classes} (${classes.length})${
                    promotionCandidates.length > 0 ? ` · 🎓 ${promotionCandidates.length}` : ''
                  }`,
                },
                { id: 'curriculum' as const, label: ad.curriculum },
              ].map((t) => {
                const isSel = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                      isSel
                        ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-[#0F172A] dark:border-white'
                        : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ═══════════════ TAB 1: OVERVIEW (MOBILE ADMIN LAYOUT) ═══════════════ */}
          {tab === 'overview' && (
            <div className="space-y-4">
              {/* Program Session Hero Card (1:1 with Mobile AdminKidsHub lines 620-1025) */}
              {!activeSession ? (
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800 flex items-center justify-center text-[#2563EB] shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                        No Program Session Created
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        Schedule a Sunday School, VBS, or event date to enable check-in.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSession(null);
                      setSessionModalOpen(true);
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Create Program Session
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 sm:p-5 shadow-xs space-y-4">
                  {/* Header Row: Program Emoji Icon + Title + Live Status Pill */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-2xl border flex items-center justify-center text-2xl shrink-0"
                        style={{
                          backgroundColor: sessionVisual?.softBg,
                          borderColor: sessionVisual?.softBorder,
                        }}
                      >
                        {sessionVisual?.emoji || '📖'}
                      </div>
                      <div className="min-w-0">
                        {(() => {
                          const displayTitle = activeSession.programTitle || sessionVisual?.label || 'Program';
                          const normTitle = displayTitle.trim().toLowerCase();
                          const showDistinctCategory =
                            normTitle !== (sessionVisual?.label || '').trim().toLowerCase() &&
                            normTitle !== (sessionVisual?.shortLabel || '').trim().toLowerCase();
                          return (
                            <>
                              {showDistinctCategory && (
                                <span
                                  className="inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider mb-1"
                                  style={{
                                    backgroundColor: sessionVisual?.softBg,
                                    color: sessionVisual?.accentColor,
                                  }}
                                >
                                  {sessionVisual?.shortLabel || 'Program'}
                                </span>
                              )}
                              <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-white leading-snug">
                                {displayTitle}
                              </h2>
                            </>
                          );
                        })()}
                        <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                          {activeSession.description?.trim() || 'Kids Ministry Attendance Session'}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase shrink-0 ${
                        sessionIsFinalized || activeSession.status === 'active'
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                          : activeSession.status === 'upcoming'
                          ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                          : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          sessionIsFinalized || activeSession.status === 'active'
                            ? 'bg-[#10B981]'
                            : activeSession.status === 'upcoming'
                            ? 'bg-[#3B82F6]'
                            : 'bg-[#F59E0B]'
                        }`}
                      />
                      {sessionIsFinalized
                        ? 'FINALIZED'
                        : activeSession.status === 'completed'
                        ? 'COMPLETED'
                        : activeSession.status.toUpperCase()}
                    </div>
                  </div>

                  {/* 3-Column Equal Metadata Grid (DATE | TIME | FACULTY) matching Mobile */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700">
                      <p className="text-[10px] font-extrabold uppercase text-[#64748B] flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-amber-600" /> DATE
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white mt-0.5 truncate">
                        {formatCurriculumDateDisplay(activeSession.date)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700">
                      <p className="text-[10px] font-extrabold uppercase text-[#64748B] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-blue-500" /> TIME
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white mt-0.5 truncate">
                        {activeSession.startTime || '09:30 AM'}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700">
                      <p className="text-[10px] font-extrabold uppercase text-[#64748B] flex items-center gap-1">
                        <Users className="w-3 h-3 text-emerald-600" /> FACULTY
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white mt-0.5 truncate">
                        {activeSession.assignedTeacherIds?.length || 0} Assigned
                      </p>
                    </div>
                  </div>

                  {/* Attendance Finalize / Open Banner matching Mobile */}
                  <div
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                      sessionIsFinalized
                        ? 'bg-[#F0FDF4] dark:bg-emerald-950/30 border-[#BBF7D0] dark:border-emerald-800'
                        : 'bg-[#F8FAFC] dark:bg-slate-800/70 border-[#E2E8F0] dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle
                        className={`w-4 h-4 ${
                          sessionIsFinalized ? 'text-[#10B981]' : 'text-[#3B82F6]'
                        }`}
                      />
                      <div>
                        <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                          {sessionIsFinalized ? 'Attendance Finalized' : 'Attendance Open'}
                        </p>
                        {!sessionIsFinalized && (
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                            {sessionCustodyRecords.filter((c) => c.status === 'active').length} checked in · Tap finalize after service
                          </p>
                        )}
                      </div>
                    </div>

                    {sessionIsFinalized ? (
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#047857] text-[11px] font-bold">
                          {activeSession.presentCount ?? 0} Present
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-bold">
                          {activeSession.absentCount ?? 0} Absent
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={finalizing}
                        onClick={handleFinalizeSession}
                        className="px-4 py-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
                      >
                        {finalizing ? 'Finalizing...' : 'Finalize'}
                      </button>
                    )}
                  </div>

                  {/* Clean Uniform 3-Button Action Toolbar (Add | Edit | Delete) */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSession(null);
                        setSessionModalOpen(true);
                      }}
                      className="py-2 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSession(activeSession);
                        setSessionModalOpen(true);
                      }}
                      className="py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(activeSession)}
                      className="py-2 rounded-xl bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FECACA] dark:border-red-900 text-[#EF4444] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>

                  {/* Program Sessions Switcher + Category Filter Chips (1:1 with Mobile AdminKidsHub lines 913-1105) */}
                  {programSessions.length > 0 && (
                    <div className="pt-3 border-t border-[#EBE6DC] dark:border-[#222F3E] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                          PROGRAM SESSIONS
                        </span>
                        <button
                          type="button"
                          onClick={() => setManageSessionsOpen(true)}
                          className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Manage All ({filteredSessions.length})
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {programSessions.length > 1 && (
                        <>
                          <div className="flex gap-1.5 overflow-x-auto pb-1">
                            {(
                              [
                                'all',
                                'sunday_school',
                                'vbs',
                                'special_meeting',
                                'childrens_worship',
                                'summer_camp',
                                'bible_study',
                              ] as const
                            ).map((pt) => {
                              const sel = sessionFilterType === pt;
                              const lbl =
                                pt === 'all' ? 'All' : getKidsProgramVisual(pt, false).shortLabel;
                              return (
                                <button
                                  key={pt}
                                  type="button"
                                  onClick={() => setSessionFilterType(pt)}
                                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                                    sel
                                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-[#0F172A] dark:border-white'
                                      : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {lbl}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex gap-2.5 overflow-x-auto pb-1">
                            {filteredSessions.map((s) => {
                              const sel = s.id === activeSession.id;
                              const sVis = getKidsProgramVisual(s.programType, false);
                              const pillBadge = s.attendanceFinalized
                                ? 'Finalized'
                                : sel
                                ? 'Active'
                                : s.status === 'upcoming'
                                ? 'Upcoming'
                                : 'Open';
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => setSelectedSessionId(s.id)}
                                  style={
                                    sel
                                      ? {
                                          borderColor: sVis.accentColor,
                                          backgroundColor: sVis.softBg,
                                        }
                                      : undefined
                                  }
                                  className={`min-w-[175px] p-2.5 rounded-2xl border text-left shrink-0 cursor-pointer transition space-y-1.5 ${
                                    sel
                                      ? 'border-[1.5px]'
                                      : 'bg-[#F8FAFC] dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
                                      style={{
                                        backgroundColor: sel ? '#FFFFFF' : sVis.softBg,
                                      }}
                                    >
                                      {sVis.emoji || '📖'}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                                        sel
                                          ? 'text-white'
                                          : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                      }`}
                                      style={sel ? { backgroundColor: sVis.accentColor } : undefined}
                                    >
                                      {pillBadge}
                                    </span>
                                  </div>
                                  <p className="text-xs font-extrabold text-[#0F172A] dark:text-white truncate">
                                    {s.programTitle}
                                  </p>
                                  <p className="text-[10.5px] font-medium text-[#64748B] dark:text-slate-400 truncate">
                                    {formatCurriculumDateDisplay(s.date)}
                                    {s.startTime ? ` · ${s.startTime}` : ''}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 4 Clean & Truthful Program-Scoped Executive Metric Cards (1:1 with Mobile AdminKidsHub lines 1117-1178) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Enrolled Kids */}
                <div className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
                      <Users className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-black text-[#0F172A] dark:text-white">
                      {allChildren.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                      Enrolled Kids
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      Total registered
                    </p>
                  </div>
                </div>

                {/* 2. Checked-In */}
                <div className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-black text-[#34D399]">
                      {sessionCustodyRecords.filter((c) => c.status === 'active').length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                      Checked-In
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                      {activeSession?.programTitle || 'No active session'}
                    </p>
                  </div>
                </div>

                {/* 3. Faculty On Duty */}
                <div className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                      <Clock className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-black text-[#F59E0B] dark:text-[#FBBF24]">
                      {activeSession
                        ? `${sessionTeacherAtt.length}/${
                            activeSession.assignedTeacherIds?.length || teachers.length || 0
                          }`
                        : '0/0'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                      Faculty On Duty
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      Present / Assigned
                    </p>
                  </div>
                </div>

                {/* 4. Face Scans */}
                <div className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-500 flex items-center justify-center">
                      <Camera className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-black text-[#8B5CF6] dark:text-[#A78BFA]">
                      {
                        sessionAttendanceLogs.filter(
                          (a) => a.status !== 'absent' && a.method === 'face_scan'
                        ).length
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                      Face Scans
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      Verified this session
                    </p>
                  </div>
                </div>
              </div>

              {/* Active Attendance Stations matching Mobile AdminKidsHub lines 1180-1265 */}
              <div className="space-y-2">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  ACTIVE ATTENDANCE STATIONS ·{' '}
                  {activeSession ? activeSession.programTitle.toUpperCase() : 'NO SESSION SELECTED'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setKioskOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-blue-400 flex items-center justify-between gap-3 text-left shadow-xs cursor-pointer transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center shrink-0">
                        <Camera className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-extrabold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                          Entrance Check-In
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {activeSession
                            ? `Face, QR · ${formatCurriculumDateDisplay(activeSession.date)}`
                            : 'Open Check-In Kiosk'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-blue-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setKioskOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-emerald-400 flex items-center justify-between gap-3 text-left shadow-xs cursor-pointer transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-extrabold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                          Teacher Exit
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {activeSession
                            ? `Dismissal · ${formatCurriculumDateDisplay(activeSession.date)}`
                            : 'Dismissal scanner'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-emerald-500 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Management Portals — 2x4 Grid (All 8 Portals matching Mobile AdminKidsHub lines 1268-1412) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                    MANAGEMENT PORTALS
                  </p>
                  <button
                    type="button"
                    onClick={() => setPromotionOpen(true)}
                    className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Promotion Wizard ({promotionCandidates.length} eligible)
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => setTab('children')}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-blue-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-blue-500/12 text-blue-500 flex items-center justify-center">
                        <Users className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      Children Roster
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {allChildren.length} enrolled · Medical &amp; alerts
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('classes')}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-emerald-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center">
                        <Calendar className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      Classrooms
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {classes.length} rooms · Capacities &amp; age tiers
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTeachersOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-amber-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-500 flex items-center justify-center">
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      Faculty &amp; Helpers
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {teachers.length} members ·{' '}
                      {sessionTeacherAtt.length > 0 ? sessionTeacherAtt.length : todayTeacherAtt.length} on duty
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setContentOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-purple-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-purple-500/12 text-purple-500 flex items-center justify-center">
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      Bible LMS CMS
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {stories.length} stories · {quizzes.length} quizzes · {songs.length} songs
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('curriculum')}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-pink-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-pink-500/12 text-pink-500 flex items-center justify-center">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      52-Wk Curriculum
                    </p>
                    <p className="text-[11px] text-slate-500">
                      52 weekly scripture &amp; memory plans
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAiStudioOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-violet-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-violet-500/12 text-violet-500 flex items-center justify-center">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      Rhema AI Studio
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Automated crafts, stories &amp; quiz maker
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVbsCertOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-rose-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center">
                        <Award className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      VBS &amp; Camps
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Vacation Bible School registrations
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReportsOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-emerald-400 text-left space-y-1.5 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center">
                        <TrendingUp className="w-4 h-4" />
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-bold text-xs sm:text-sm text-[#0F172A] dark:text-white">
                      Safety Reports
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Attendance logs, incident records &amp; PDF
                    </p>
                  </button>
                </div>
              </div>

              {/* Live Checked-In Custody Board */}
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-[#0F172A] dark:text-white text-sm sm:text-base">
                    Live Checked-In Children ({checkedInChildren.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setKioskOpen(true)}
                    className="text-xs font-bold text-[#059669] hover:underline cursor-pointer"
                  >
                    Open Check-In Kiosk ›
                  </button>
                </div>

                {checkedInChildren.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    No children are currently checked in.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {checkedInChildren.map((child) => (
                      <div
                        key={child.id}
                        className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#0F172A] dark:text-white truncate">
                            {child.fullName}
                          </p>
                          <p className="text-xs text-emerald-800 dark:text-emerald-300">
                            Code: <span className="font-black">{child.activePickupCode}</span> ·{' '}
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
                          className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-bold shrink-0 cursor-pointer"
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
                      placeholder="Filter children by name, phone, or ID..."
                      className="w-full pl-10 pr-4 py-2 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 rounded-xl focus:outline-none"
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
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                          childFilter === f.id
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                    {selectedClassFilterId && (
                      <button
                        type="button"
                        onClick={() => setSelectedClassFilterId('')}
                        className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
                      >
                        Clear Class ×
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredChildren.map((child) => {
                  const isIn = child.custodyStatus === 'checked_in';
                  const consent = resolveChildConsentInfo(child);
                  return (
                    <div
                      key={child.id}
                      className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-amber-100 flex items-center justify-center font-bold overflow-hidden shrink-0">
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
                            <p className="font-bold text-[#0F172A] dark:text-white truncate">
                              {child.fullName}
                            </p>
                            {isIn && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                                {child.activePickupCode}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            Age: {child.age} · {child.gender === 'male' ? 'Boy' : 'Girl'} ·{' '}
                            {child.assignedClassName || 'Class'}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[10px] font-bold text-[#0F172A] dark:text-slate-200">
                              ID: {child.childId}
                            </span>
                            {!consent.isConfirmed && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                Consent Pending
                              </span>
                            )}
                            {child.medical?.hasAllergies && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />{' '}
                                {child.medical.allergiesList?.length
                                  ? child.medical.allergiesList.join(', ')
                                  : 'Allergy'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                              Parent: {child.parentName} ({child.parentPhone || 'No phone'})
                            </p>
                            <span className="text-[10.5px] font-bold text-[#0F172A] dark:text-slate-300 shrink-0">
                              {child.guardians ? child.guardians.length : 1} Pickups · View ›
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-[#EBE6DC] dark:border-[#222F3E]">
                        <button
                          type="button"
                          onClick={() => setInspectedChild(child)}
                          className="flex-1 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-white text-xs font-bold cursor-pointer"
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
                            className="flex-1 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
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
                            className="flex-1 py-2 rounded-xl bg-[#10B981] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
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

          {/* ═══════════════ TAB 3: CLASSES (1:1 WITH MOBILE) ═══════════════ */}
          {tab === 'classes' && (
            <div className="space-y-4">
              {/* Annual Age Promotion Center Banner matching Mobile AdminKidsHub lines 1530-1565 */}
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-[#0F172A] dark:text-white shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                      Annual Age Promotion Center
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {promotionCandidates.length > 0
                        ? `${promotionCandidates.length} children ready to graduate to next Sunday School tier`
                        : 'All children currently in their age-appropriate classes'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPromotionOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold shrink-0 cursor-pointer"
                >
                  {promotionCandidates.length > 0
                    ? `Review (${promotionCandidates.length})`
                    : 'Manage'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-[#0F172A] dark:text-white shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-white">
                      Sunday School Classes ({classes.length})
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Create, edit, or delete classrooms
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingClass(null);
                    setClassModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create Class
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {classes.map((cls) => {
                  const enrolledInClass = allChildren.filter((c) =>
                    c.assignedClassId ? c.assignedClassId === cls.id : c.assignedTier === cls.tier
                  );
                  const pct = Math.min(
                    100,
                    Math.round((enrolledInClass.length / Math.max(1, cls.maxCapacity)) * 100)
                  );
                  const barColor =
                    enrolledInClass.length >= cls.maxCapacity
                      ? 'bg-[#EF4444]'
                      : pct > 75
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#10B981]';
                  const barText =
                    enrolledInClass.length >= cls.maxCapacity
                      ? 'text-[#EF4444]'
                      : pct > 75
                      ? 'text-[#F59E0B]'
                      : 'text-[#10B981]';
                  return (
                    <div
                      key={cls.id}
                      className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B] dark:text-slate-300 text-[10px] font-bold">
                            {cls.tier === 'mixed'
                              ? 'Mixed Age Group · All Ages'
                              : `Age ${cls.ageRange?.min ?? 0}–${cls.ageRange?.max ?? 14} yrs`}
                          </span>
                          <h3 className="font-extrabold text-[#0F172A] dark:text-white text-lg mt-1.5 truncate">
                            {cls.name}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {cls.roomNumber} · {cls.schedule?.dayOfWeek || 'Sunday'}s{' '}
                            {cls.schedule?.startTime || '09:30'}–{cls.schedule?.endTime || '11:30'}
                          </p>
                        </div>
                        <div className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-right shrink-0">
                          <p className={`text-xs font-extrabold ${barText}`}>
                            {enrolledInClass.length} / {cls.maxCapacity}
                          </p>
                          <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                            {pct}% Capacity
                          </p>
                        </div>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full ${barColor} rounded-full`} style={{ width: `${pct}%` }} />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EBE6DC] dark:border-[#222F3E]">
                        <span className="text-xs text-[#0F172A] dark:text-slate-300 font-semibold truncate">
                          Lead: {cls.leadTeacherName || 'TBD'}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setClassToDelete({ cls, enrolledCount: enrolledInClass.length })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FECACA] dark:border-red-900 text-[#EF4444] text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClass(cls);
                              setClassModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedClassFilterId(cls.id);
                              setTab('children');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-[11px] font-extrabold cursor-pointer"
                          >
                            Roster ({enrolledInClass.length}) ›
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ═══════════════ TAB 4: CURRICULUM (1:1 WITH MOBILE) ═══════════════ */}
          {tab === 'curriculum' && (() => {
            const activeLesson = activeLessonResolution.lesson;
            const activeMode = activeLessonResolution.mode;
            const activeDate = activeLessonResolution.activeDate;

            let nextLesson: KidsCurriculumLesson | null = null;
            let nextLessonDate: string | null = null;
            if (activeMode === '52_week' && activeLesson) {
              nextLesson =
                fiftyTwoWeekLessons.find((l) => l.weekNumber === activeLesson.weekNumber + 1) ||
                null;
              if (nextLesson && curriculumConfig?.officialLaunchDate) {
                nextLessonDate = getCurriculumWeekDate(
                  curriculumConfig.officialLaunchDate,
                  nextLesson.weekNumber
                );
              }
            } else if (activeMode === 'custom' && activeLesson) {
              const idx = customLessons.findIndex((l) => l.id === activeLesson.id);
              nextLesson =
                idx >= 0 && idx + 1 < customLessons.length ? customLessons[idx + 1] : null;
              nextLessonDate = nextLesson?.scheduledDate || null;
            }

            return (
              <div className="space-y-4">
                {/* Hero Header Card matching Mobile AdminKidsHub lines 1742-1760 */}
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 sm:p-5 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </span>
                      <div>
                        <h2 className="font-extrabold text-[#0F172A] dark:text-white text-base">
                          {activeMode === '52_week'
                            ? '52-Week Bilingual Curriculum'
                            : 'Custom Weekly Curriculum'}
                        </h2>
                        <p className="text-xs text-[#64748B] dark:text-slate-400">
                          {activeMode === '52_week'
                            ? `${fiftyTwoWeekLessons.length || 52} Weeks · ${
                                curriculumConfig?.officialLaunchDate
                                  ? `Starts ${formatCurriculumDateDisplay(curriculumConfig.officialLaunchDate)}`
                                  : 'Start date not confirmed yet'
                              }`
                            : `${customLessons.length} Custom Weekly Lessons · Admin Scheduled Dates`}
                        </p>
                      </div>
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
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                          activeMode === '52_week'
                            ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A]'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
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
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                          activeMode === 'custom'
                            ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A]'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Custom Lessons
                      </button>
                    </div>
                  </div>

                  {activeMode === '52_week' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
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
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-200 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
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
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-200 rounded-xl"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          onClick={() => setContentOpen(true)}
                          className="w-full py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
                        >
                          Manage 52-Week &amp; Custom Curriculum
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3 Launcher Cards matching Mobile AdminKidsHub lines 1763-1818 */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setContentOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#10B981] flex items-center gap-3 text-left shadow-xs cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-[#10B981] flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-xs sm:text-sm text-[#10B981]">
                        Manage 52-Week &amp; Custom Curriculum
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        Toggle 52-Week Plan, confirm start date, or create custom weekly schedules
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#10B981] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setContentOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#FBBF24] flex items-center gap-3 text-left shadow-xs cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-xs sm:text-sm text-[#D97706] dark:text-[#FBBF24]">
                        Open Bible Learning Center CMS
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        Manage {stories.length} stories, {quizzes.length} interactive quizzes &amp;{' '}
                        {songs.length} action songs
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#FBBF24] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAiStudioOpen(true)}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131C27] border border-[#8B5CF6] flex items-center gap-3 text-left shadow-xs cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-violet-500/20 text-[#7C3AED] dark:text-[#C084FC] flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-xs sm:text-sm text-[#7C3AED] dark:text-[#C084FC]">
                        Launch Rhema AI Studio
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        Generate bilingual lesson plans, 4-choice quizzes, storybooks &amp; craft ideas
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8B5CF6] shrink-0" />
                  </button>
                </div>

                {/* Active Lesson & Next Lesson Bilingual Cards (1:1 Mobile lines 1821-1870) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {activeLesson ? (
                    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#10B981] shadow-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase text-[#10B981]">
                          {activeMode === '52_week'
                            ? `WEEK ${activeLesson.weekNumber}`
                            : 'CUSTOM SCHEDULE'}
                          {activeDate
                            ? ` · ${formatCurriculumDateDisplay(activeDate).toUpperCase()}`
                            : ' · ACTIVE SUNDAY'}
                        </span>
                        <span className="text-[11px] font-bold text-[#10B981]">
                          ✓ Live Across App
                        </span>
                      </div>
                      <h3 className="font-extrabold text-base text-[#0F172A] dark:text-white">
                        {activeLesson.title}
                      </h3>
                      {!!activeLesson.titleTelugu && (
                        <p className="text-xs font-bold text-[#D97706] dark:text-[#FBBF24]">
                          {activeLesson.titleTelugu}
                        </p>
                      )}
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {activeLesson.scriptureRef} · {activeLesson.scriptureRefTelugu}
                      </p>
                      <p className="text-xs text-[#0F172A] dark:text-slate-200 italic pt-1">
                        &ldquo;{activeLesson.memoryVerse.verseEnglish}&rdquo;
                      </p>
                      {!!activeLesson.memoryVerse.verseTelugu && (
                        <p className="text-xs text-[#64748B] dark:text-slate-400">
                          &ldquo;{activeLesson.memoryVerse.verseTelugu}&rdquo; —{' '}
                          {activeLesson.memoryVerse.reference}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setContentOpen(true)}
                      className="p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#F59E0B] text-left shadow-xs cursor-pointer"
                    >
                      <p className="font-extrabold text-sm text-[#0F172A] dark:text-white">
                        No Custom Weekly Lesson Scheduled Yet
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                        Tap &ldquo;Manage 52-Week &amp; Custom Curriculum&rdquo; above to create
                        your first custom lesson.
                      </p>
                    </button>
                  )}

                  {nextLesson && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase text-[#64748B] dark:text-slate-400">
                          {activeMode === '52_week'
                            ? `WEEK ${nextLesson.weekNumber}`
                            : 'UPCOMING'}
                          {nextLessonDate
                            ? ` · ${formatCurriculumDateDisplay(nextLessonDate).toUpperCase()}`
                            : ' · NEXT SUNDAY'}
                        </span>
                        <span className="text-[11px] font-bold text-[#10B981]">✓ Upcoming</span>
                      </div>
                      <h3 className="font-extrabold text-base text-[#0F172A] dark:text-white">
                        {nextLesson.title} ({nextLesson.titleTelugu})
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {nextLesson.scriptureRef} · {nextLesson.scriptureRefTelugu}
                      </p>
                      <p className="text-xs text-[#0F172A] dark:text-slate-200 italic pt-1">
                        &ldquo;{nextLesson.memoryVerse.verseEnglish}&rdquo; —{' '}
                        {nextLesson.memoryVerse.reference}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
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

        {/* Manage All Program Sessions Drawer / Modal (triggered by "Manage All (N)") */}
        {manageSessionsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="px-5 py-4 bg-[#14332C] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base">Program Sessions ({filteredSessions.length})</h3>
                  <p className="text-[11px] text-white/75">
                    Select, edit, add, or delete Sunday School &amp; special event sessions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManageSessionsOpen(false)}
                  className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
                {filteredSessions.map((sess) => {
                  const isSel = activeSession?.id === sess.id;
                  const sVis = getKidsProgramVisual(sess.programType, false);
                  return (
                    <div
                      key={sess.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        isSel
                          ? 'border-[#10B981] bg-emerald-50/50 dark:bg-emerald-950/20'
                          : 'border-[#EBE6DC] dark:border-[#222F3E] bg-[#F8FAFC] dark:bg-slate-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSessionId(sess.id);
                          setManageSessionsOpen(false);
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                          style={{ backgroundColor: sVis.softBg }}
                        >
                          {sVis.emoji || '📖'}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[#0F172A] dark:text-white truncate">
                            {sess.programTitle}
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-slate-400">
                            {formatCurriculumDateDisplay(sess.date)}
                            {sess.startTime ? ` · ${sess.startTime}` : ''} ·{' '}
                            {sess.attendanceFinalized ? 'Finalized' : sess.status}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSession(sess);
                            setManageSessionsOpen(false);
                            setSessionModalOpen(true);
                          }}
                          className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(sess)}
                          className="p-2 rounded-xl bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FECACA] dark:border-red-900 text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="p-4 border-t border-[#EBE6DC] dark:border-[#222F3E] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession(null);
                    setManageSessionsOpen(false);
                    setSessionModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Program Session
                </button>
              </div>
            </div>
          </div>
        )}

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

        <AdminAIStudioModal
          open={aiStudioOpen}
          churchId={churchId}
          onClose={() => setAiStudioOpen(false)}
          onSaved={showToast}
        />

        <KidsCertificateModal data={certData} onClose={() => setCertData(null)} />

        {classToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-[#0F172A] dark:text-white">
                    Delete Classroom?
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                    Remove <span className="font-bold text-[#0F172A] dark:text-white">{classToDelete.cls.name}</span>
                    {classToDelete.enrolledCount > 0
                      ? ` (${classToDelete.enrolledCount} enrolled children will remain registered and can be reassigned)`
                      : ''}
                    ?
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deletingClass}
                  onClick={() => setClassToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingClass}
                  onClick={async () => {
                    setDeletingClass(true);
                    try {
                      await deleteKidsClass(churchId, classToDelete.cls.id);
                      showToast(`Classroom "${classToDelete.cls.name}" deleted.`);
                      setClassToDelete(null);
                    } finally {
                      setDeletingClass(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#EF4444] text-white text-xs font-extrabold cursor-pointer"
                >
                  {deletingClass ? 'Deleting...' : 'Delete Class'}
                </button>
              </div>
            </div>
          </div>
        )}
      </AdminNavigationShell>
    </ProtectedRoute>
  );
}
