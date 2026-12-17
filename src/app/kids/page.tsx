'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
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
  KidsSessionRecord,
  KidsTeacherRecord,
  KidsVBSEventRecord,
  KidsWorshipSong,
  resolveActiveCurriculumLesson,
  resolveChildConsentInfo,
  resolveLessonTierKey,
  formatCurriculumDateDisplay,
} from '@/types/kids';
import {
  RHEMA_CHURCH_ID,
  getCertificateSettings,
  getKingdomBadges,
  getOrInitCurriculum,
  getOrInitKidsClasses,
  getOrInitKidsTeachers,
  getOrInitQuizzes,
  getOrInitSongs,
  getOrInitStories,
  getOrInitVBSEvent,
  resolveFamilyIdForUser,
  subscribeToAllAttendanceLogs,
  subscribeToAllChildren,
  subscribeToClasses,
  subscribeToCurriculum,
  subscribeToCurriculumConfig,
  subscribeToParentChildren,
  subscribeToParentCustodyRecords,
  subscribeToProgramSessions,
  subscribeToQuizzes,
  subscribeToSongs,
  subscribeToStories,
  subscribeToTeachers,
  subscribeToVBSEvent,
  syncMemberChildrenToKidsMinistry,
} from '@/lib/kidsService';
import { KidsEnrollModal } from '@/components/kids/KidsEnrollModal';
import {
  KidsLessonDetailModal,
  KidsQuizPlayerModal,
  KidsSongPlayerModal,
  KidsStoryReaderModal,
} from '@/components/kids/KidsLearningModals';
import {
  KidsCertificateModal,
  KidsSafetyModal,
  KidsTeacherKioskModal,
} from '@/components/kids/KidsSafetyModals';
import {
  Baby,
  BookOpen,
  HelpCircle,
  Music,
  School,
  QrCode,
  History,
  ShieldCheck,
  UserPlus,
  Sparkles,
  Trophy,
  Award,
  Phone,
  MessageCircle,
  Calendar,
  KeyRound,
  AlertCircle,
  Edit3,
  CheckCircle2,
  MapPin,
  Clock,
  ChevronRight,
} from 'lucide-react';

type KidsTab = 'home' | 'classroom' | 'learning' | 'vbs';

export default function RhemaKidsPage() {
  const { user, profile, role } = useAuth();
  const { t, language } = useLanguage();
  const churchId = profile?.churchId || RHEMA_CHURCH_ID;
  const uid = profile?.uid || user?.uid || '';
  const phone = profile?.phone || user?.phoneNumber || '';
  const fullName = profile?.fullName || 'Parent';

  const [resolvedMember, setResolvedMember] = useState<{
    memberId: string;
    familyId: string;
    memberName?: string;
    memberPhone?: string;
  }>({ memberId: uid, familyId: uid, memberName: fullName, memberPhone: phone });

  const [activeTab, setActiveTab] = useState<KidsTab>('home');
  const [myChildren, setMyChildren] = useState<ChildRecord[]>([]);
  const [allChildren, setAllChildren] = useState<ChildRecord[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [classes, setClasses] = useState<KidsClassRecord[]>([]);
  const [teachers, setTeachers] = useState<KidsTeacherRecord[]>([]);
  const [stories, setStories] = useState<KidsBibleStory[]>([]);
  const [quizzes, setQuizzes] = useState<KidsQuiz[]>([]);
  const [songs, setSongs] = useState<KidsWorshipSong[]>([]);
  const [lessons, setLessons] = useState<KidsCurriculumLesson[]>([]);
  const [curriculumConfig, setCurriculumConfig] = useState<KidsCurriculumConfig | null>(null);
  const [vbsEvent, setVbsEvent] = useState<KidsVBSEventRecord | null>(null);
  const [programSessions, setProgramSessions] = useState<KidsAttendanceSession[]>([]);
  const [custodyRecords, setCustodyRecords] = useState<KidsSessionRecord[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<KidsAttendanceLogRecord[]>([]);
  const [certSettings, setCertSettings] = useState<KidsCertificateSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildRecord | null>(null);
  const [enrollStaffDirect, setEnrollStaffDirect] = useState(false);

  const [safetyModalState, setSafetyModalState] = useState<{
    open: boolean;
    tab: 'status' | 'history' | 'guardians' | 'consent';
  }>({ open: false, tab: 'status' });

  const [activeStory, setActiveStory] = useState<KidsBibleStory | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<KidsQuiz | null>(null);
  const [activeSong, setActiveSong] = useState<KidsWorshipSong | null>(null);
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [certData, setCertData] = useState<KidsCertificateData | null>(null);
  const [kioskOpen, setKioskOpen] = useState(false);
  const [learningFilter, setLearningFilter] = useState<
    'all' | 'stories' | 'quizzes' | 'songs' | 'lessons'
  >('all');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!uid && !phone) return;
    resolveFamilyIdForUser(churchId, uid, phone).then((res) => {
      setResolvedMember(res);
      syncMemberChildrenToKidsMinistry(churchId, res.familyId).catch(() => {});
    });
  }, [churchId, uid, phone]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getOrInitKidsClasses(churchId),
      getOrInitKidsTeachers(churchId),
      getOrInitStories(churchId),
      getOrInitQuizzes(churchId),
      getOrInitSongs(churchId),
      getOrInitCurriculum(churchId),
      getOrInitVBSEvent(churchId),
      getCertificateSettings(churchId),
    ]).then((results) => {
      if (!active) return;
      const certRes = results[7];
      if (certRes.status === 'fulfilled') setCertSettings(certRes.value);
      setLoading(false);
    });

    const unsubs = [
      subscribeToClasses(churchId, setClasses),
      subscribeToTeachers(churchId, setTeachers),
      subscribeToStories(churchId, setStories),
      subscribeToQuizzes(churchId, setQuizzes),
      subscribeToSongs(churchId, setSongs),
      subscribeToCurriculum(churchId, setLessons),
      subscribeToCurriculumConfig(churchId, setCurriculumConfig),
      subscribeToVBSEvent(churchId, setVbsEvent),
      subscribeToProgramSessions(churchId, setProgramSessions),
      subscribeToAllAttendanceLogs(churchId, setAttendanceLogs),
    ];

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [churchId]);

  useEffect(() => {
    const fId = resolvedMember.familyId;
    const mId = resolvedMember.memberId;
    if (!fId && !mId) return;
    const u1 = subscribeToParentChildren(churchId, fId, mId, (kids) => {
      setMyChildren(kids);
      setSelectedChildId((prev) =>
        prev && kids.some((k) => k.id === prev) ? prev : kids[0]?.id || ''
      );
    });
    const u2 = subscribeToParentCustodyRecords(churchId, fId, mId, setCustodyRecords);
    return () => {
      u1();
      u2();
    };
  }, [churchId, resolvedMember.familyId, resolvedMember.memberId]);

  const isTeacherOrAdmin = useMemo(() => {
    if (role === 'admin' || role === 'superadmin') return true;
    const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);
    return teachers.some(
      (t) =>
        (t.memberId && (t.memberId === resolvedMember.memberId || t.memberId === uid)) ||
        (cleanPhone && t.phone?.replace(/\D/g, '').endsWith(cleanPhone))
    );
  }, [role, teachers, resolvedMember.memberId, uid, phone]);

  useEffect(() => {
    if (!isTeacherOrAdmin) return;
    return subscribeToAllChildren(churchId, setAllChildren);
  }, [churchId, isTeacherOrAdmin]);

  const selectedChild = useMemo(
    () => myChildren.find((c) => c.id === selectedChildId) || myChildren[0] || null,
    [myChildren, selectedChildId]
  );

  const selectedClass = useMemo(() => {
    if (!selectedChild) return classes[0] || null;
    return (
      classes.find((c) => selectedChild.assignedClassId && c.id === selectedChild.assignedClassId) ||
      classes.find((c) => selectedChild.assignedTier && c.tier === selectedChild.assignedTier) ||
      null
    );
  }, [selectedChild, classes]);

  const activeLessonResolution = useMemo(
    () => resolveActiveCurriculumLesson({ config: curriculumConfig, lessons }),
    [curriculumConfig, lessons]
  );

  const activeSession = useMemo(
    () => programSessions.find((s) => s.status === 'active') || programSessions[0] || null,
    [programSessions]
  );

  const badges = useMemo(() => getKingdomBadges(), []);
  const consentInfo = resolveChildConsentInfo(selectedChild);
  const childNeedsConsent =
    Boolean(selectedChild) &&
    (consentInfo.status === 'pending_review' || consentInfo.status === 'not_submitted');

  const handleOpenCertificate = (child: ChildRecord) => {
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

  const openLearningCategory = (cat: 'stories' | 'quizzes' | 'songs' | 'lessons') => {
    setLearningFilter(cat);
    setActiveTab('learning');
  };

  return (
    <AppShell>
      {/* Edge-to-Edge Warm Peach Signature Header (Matches Sermons, Songs & Mobile App) */}
      <div className="space-y-6 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6">
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl bg-[#0F172A] text-white text-sm font-bold shadow-xl border border-amber-400/30 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
            {toast}
          </div>
        )}

        <div className="bg-gradient-to-b from-[#FFE4CC] via-[#FFD3AE] to-[#FFBF8C] dark:from-[#2D180C] dark:via-[#1E120A] dark:to-[#131C27] border-b border-[#FA6203]/15 dark:border-[#222F3E] pt-6 pb-5 px-4 sm:px-8 text-[#0F172A] dark:text-white">
          <div className="max-w-6xl mx-auto space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/75 dark:bg-amber-950/50 border border-[#FA6203]/20 text-[10.5px] font-extrabold uppercase tracking-wider text-[#C2410C] dark:text-amber-300">
                  <Baby className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Rhema Kids & Sunday School' : t('nav.kidsMinistry')}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold font-serif text-[#0F172A] dark:text-white tracking-tight mt-1">
                  {language === 'en' ? 'Rhema Kids' : t('nav.kidsMinistry')}
                </h1>
                <p className="text-xs font-medium text-[#0F172A]/75 dark:text-slate-300 mt-0.5">
                  Growing little hearts for Jesus • Bilingual Bible stories, Sunday lessons &amp; safe check-in
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Pill Tab Switcher matching Holy Bible & Worship Songbook */}
                <div className="inline-flex rounded-2xl border border-[#FA6203]/20 dark:border-slate-700 p-1 bg-white/85 dark:bg-slate-900 shadow-xs overflow-x-auto max-w-full">
                  {[
                    { id: 'home' as KidsTab, label: 'Home' },
                    { id: 'classroom' as KidsTab, label: 'Classroom' },
                    { id: 'learning' as KidsTab, label: 'Learning' },
                    { id: 'vbs' as KidsTab, label: 'VBS & Badges' },
                  ].map((tb) => (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => {
                        if (tb.id === 'learning') setLearningFilter('all');
                        setActiveTab(tb.id);
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                        activeTab === tb.id
                          ? 'bg-[#0F172A] dark:bg-[#E5C158] text-white dark:text-[#0F172A] shadow-xs'
                          : 'text-slate-700 dark:text-slate-300 hover:text-slate-950'
                      }`}
                    >
                      {tb.label}
                    </button>
                  ))}
                </div>

                {isTeacherOrAdmin && (
                  <button
                    type="button"
                    onClick={() => setKioskOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-800 hover:bg-white border border-[#FA6203]/20 dark:border-slate-700 text-[#0F172A] dark:text-amber-300 text-xs font-bold shadow-xs cursor-pointer transition"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#C2410C] dark:text-amber-300" />
                    Teacher Kiosk
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingChild(null);
                    setEnrollStaffDirect(false);
                    setEnrollOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#086B43] hover:bg-[#065233] text-white text-xs font-bold shadow-xs cursor-pointer transition"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Enroll Child
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Canvas matching Rhema Web Warm Ivory Container */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 space-y-5">
          {/* Household Child Switcher Bar */}
          {myChildren.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                  My Enrolled Children ({myChildren.length})
                </span>
                {selectedChild && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSafetyModalState({ open: true, tab: 'status' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-[#086B43] dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      {selectedChild.custodyStatus === 'checked_in'
                        ? `Pickup Code: ${selectedChild.activePickupCode}`
                        : 'Pickup Pass'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingChild(selectedChild);
                        setEnrollStaffDirect(false);
                        setEnrollOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F7F5EE] dark:bg-slate-800 hover:bg-[#EBE6DC] text-[#18221B] dark:text-slate-200 text-xs font-bold border border-[#EBE6DC] dark:border-slate-700 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenCertificate(selectedChild)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-300 text-xs font-bold border border-amber-200 dark:border-amber-800 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" /> Certificate
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {myChildren.map((child) => {
                  const isSel = selectedChild?.id === child.id;
                  const isIn = child.custodyStatus === 'checked_in';
                  return (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => setSelectedChildId(child.id)}
                      className={`flex items-center gap-3 px-3.5 py-2 rounded-2xl border text-left transition shrink-0 cursor-pointer ${
                        isSel
                          ? 'bg-[#0F172A] dark:bg-[#E5C158] text-white dark:text-[#0F172A] border-[#0F172A] dark:border-[#E5C158] shadow-xs'
                          : 'bg-[#F7F5EE] dark:bg-slate-800/70 text-[#18221B] dark:text-slate-200 border-[#EBE6DC] dark:border-slate-700 hover:bg-[#EBE6DC]/50'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-amber-200/40 flex items-center justify-center font-bold overflow-hidden shrink-0">
                        {child.photoUrl ? (
                          <img
                            src={child.photoUrl}
                            alt={child.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{child.gender === 'female' ? '👧' : '👦'}</span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-bold leading-tight">{child.fullName}</p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            isSel
                              ? 'text-slate-300 dark:text-[#0F172A]/75'
                              : 'text-[#5C665F] dark:text-slate-400'
                          }`}
                        >
                          {child.assignedClassName || 'Sunday School'} • {child.age} yrs
                          {isIn ? ' • ✅ Checked In' : ''}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pending Consent Action Alert */}
          {selectedChild && childNeedsConsent && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-amber-950 dark:text-amber-200">
                    Parent Consent Confirmation Needed for {selectedChild.firstName}
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300/85">
                    Please review release permissions &amp; authorized pickup contacts for safe dismissal.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSafetyModalState({ open: true, tab: 'consent' })}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                Confirm Consent
              </button>
            </div>
          )}

          {/* Empty State */}
          {!loading && myChildren.length === 0 && activeTab === 'home' && (
            <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-dashed border-[#C89D35] dark:border-amber-800/60 p-6 sm:p-8 text-center space-y-3 shadow-xs">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 mx-auto flex items-center justify-center text-3xl">
                🧒
              </div>
              <h2 className="text-lg font-extrabold font-serif text-[#0F172A] dark:text-white">
                No Children Enrolled Yet
              </h2>
              <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
                Enroll your children in Rhema Kids to receive digital check-in pickup passes (RK-XXXX),
                classroom assignments, allergy safety alerts, and bilingual Bible lessons!
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingChild(null);
                  setEnrollStaffDirect(false);
                  setEnrollOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#086B43] hover:bg-[#065233] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
              >
                <UserPlus className="w-4 h-4" /> Enroll Your First Child
              </button>
            </div>
          )}

          {/* ═══════════════ TAB 1: KIDS HOME ═══════════════ */}
          {activeTab === 'home' && (
            <div className="space-y-5">
              {/* Mobile-Aligned Peach Classroom Card + Bible Promise Split Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Soft Peach Classroom Progress Card (1:1 with Mobile KidsMinistryScreen) */}
                <button
                  type="button"
                  onClick={() => setActiveTab('classroom')}
                  className="text-left rounded-2xl bg-[#FFF5F0] dark:bg-[#1E1410] border border-[#FED7AA] dark:border-orange-900/40 p-5 shadow-xs hover:shadow-md transition flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-300 text-[10px] font-extrabold uppercase tracking-wider shadow-2xs">
                        Sunday School
                      </span>
                      {selectedChild?.custodyStatus === 'checked_in' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Checked In ✓
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold font-serif text-[#0F172A] dark:text-white truncate">
                      {selectedClass?.name || selectedChild?.assignedClassName || 'Sunday School Classroom'}
                    </h2>
                    <p className="text-xs text-[#5C665F] dark:text-slate-300">
                      {selectedClass?.roomNumber || 'Room 201'} ·{' '}
                      {selectedClass?.schedule?.dayOfWeek || 'Sunday'}s{' '}
                      {selectedClass?.schedule?.startTime || '09:30 AM'}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-white dark:bg-orange-950/50 border border-[#FED7AA] dark:border-orange-900/40 flex items-center justify-center text-[#EA580C] shrink-0">
                    <ChevronRight className="w-5 h-5" />
                  </div>
                </button>

                {/* Daily Bible Quote Banner matching Mobile */}
                <div className="rounded-2xl bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7] dark:from-[#261F0D] dark:to-[#1E1A10] border border-[#FDE68A] dark:border-amber-900/40 p-5 flex items-center justify-between gap-4 shadow-xs">
                  <div className="space-y-1">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      ✨ Today&apos;s Kingdom Promise
                    </span>
                    <p className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-amber-50 leading-snug">
                      &ldquo;Let the little children come to Me, and do not hinder them, for the
                      kingdom of heaven belongs to such as these.&rdquo;
                    </p>
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                      — Matthew 19:14 • మత్తయి 19:14
                    </p>
                  </div>
                  <span className="text-3xl shrink-0">📖</span>
                </div>
              </div>

              {/* Explore Categories Grid matching Rhema Web card tokens */}
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 sm:p-5 shadow-xs space-y-3">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                  Explore Rhema Kids
                </h2>
                <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
                  {[
                    {
                      label: 'Bible Stories',
                      sub: `${stories.length} stories`,
                      icon: BookOpen,
                      cls: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300',
                      onClick: () => openLearningCategory('stories'),
                    },
                    {
                      label: 'Bible Quizzes',
                      sub: `${quizzes.length} quizzes`,
                      icon: HelpCircle,
                      cls: 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900/50 text-indigo-800 dark:text-indigo-300',
                      onClick: () => openLearningCategory('quizzes'),
                    },
                    {
                      label: 'Sunday Lessons',
                      sub: 'Weekly plan',
                      icon: Sparkles,
                      cls: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-[#086B43] dark:text-emerald-300',
                      onClick: () => setLessonModalOpen(true),
                    },
                    {
                      label: 'Action Songs',
                      sub: `${songs.length} songs`,
                      icon: Music,
                      cls: 'bg-pink-50 dark:bg-pink-950/30 border-pink-200 dark:border-pink-900/50 text-pink-800 dark:text-pink-300',
                      onClick: () => openLearningCategory('songs'),
                    },
                    {
                      label: 'My Classroom',
                      sub: selectedClass?.roomNumber || 'View class',
                      icon: School,
                      cls: 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/50 text-sky-800 dark:text-sky-300',
                      onClick: () => setActiveTab('classroom'),
                    },
                    {
                      label: 'Pickup Pass',
                      sub:
                        selectedChild?.custodyStatus === 'checked_in' ? 'Code active' : 'Status',
                      icon: QrCode,
                      cls: 'bg-teal-50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-900/50 text-teal-800 dark:text-teal-300',
                      onClick: () =>
                        selectedChild
                          ? setSafetyModalState({ open: true, tab: 'status' })
                          : showToast('Enroll a child first to view their pickup pass.'),
                    },
                    {
                      label: 'History',
                      sub: 'All programs',
                      icon: History,
                      cls: 'bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900/50 text-violet-800 dark:text-violet-300',
                      onClick: () =>
                        selectedChild
                          ? setSafetyModalState({ open: true, tab: 'history' })
                          : showToast('Enroll a child first to view attendance history.'),
                    },
                    {
                      label: 'Safety & Consent',
                      sub: 'Guardians',
                      icon: ShieldCheck,
                      cls: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300',
                      onClick: () =>
                        selectedChild
                          ? setSafetyModalState({ open: true, tab: 'consent' })
                          : showToast('Enroll a child first to manage consent & guardians.'),
                    },
                    {
                      label: 'VBS House Cup',
                      sub: 'Points & badges',
                      icon: Trophy,
                      cls: 'bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-900/50 text-orange-800 dark:text-orange-300',
                      onClick: () => setActiveTab('vbs'),
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.onClick}
                        className={`p-3 sm:p-3.5 rounded-2xl border text-left hover:scale-[1.02] transition flex flex-col gap-1.5 cursor-pointer ${item.cls}`}
                      >
                        <Icon className="w-5 h-5" />
                        <div>
                          <p className="text-xs sm:text-sm font-extrabold leading-tight">
                            {item.label}
                          </p>
                          <p className="text-[10.5px] opacity-80 mt-0.5 truncate">{item.sub}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* This Sunday's Active Curriculum Card */}
              {activeLessonResolution.lesson && (
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#086B43] dark:text-emerald-300 text-[11px] font-bold">
                      <Calendar className="w-3.5 h-3.5" />
                      This Sunday&apos;s Lesson • Week {activeLessonResolution.lesson.weekNumber} (
                      {formatCurriculumDateDisplay(activeLessonResolution.activeDate)})
                    </div>
                    <h3 className="text-lg font-extrabold font-serif text-[#0F172A] dark:text-white">
                      {activeLessonResolution.lesson.title}
                    </h3>
                    {activeLessonResolution.lesson.titleTelugu && (
                      <p className="text-xs font-semibold text-[#086B43] dark:text-emerald-400">
                        {activeLessonResolution.lesson.titleTelugu}
                      </p>
                    )}
                    <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-300">
                      <span className="font-bold text-[#0F172A] dark:text-white">Big Idea:</span>{' '}
                      {activeLessonResolution.lesson.bigIdea}
                    </p>
                    {activeLessonResolution.lesson.memoryVerse?.verseEnglish && (
                      <p className="text-xs italic text-[#5C665F] dark:text-slate-400">
                        &ldquo;{activeLessonResolution.lesson.memoryVerse.verseEnglish}&rdquo; —{' '}
                        {activeLessonResolution.lesson.memoryVerse.reference}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setLessonModalOpen(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#086B43] hover:bg-[#065233] text-white text-xs font-bold shadow-xs shrink-0 cursor-pointer"
                  >
                    Open Lesson &amp; Tier Guides
                  </button>
                </div>
              )}

              {/* Popular Stories & Quizzes Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-[#0F172A] dark:text-white text-sm sm:text-base flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#C89D35]" /> Interactive Bible Stories
                    </h3>
                    <button
                      type="button"
                      onClick={() => openLearningCategory('stories')}
                      className="text-xs font-bold text-[#086B43] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {stories.slice(0, 3).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setActiveStory(st)}
                        className="w-full p-3 rounded-xl bg-[#FBF9F4] dark:bg-slate-800/60 hover:bg-amber-50 border border-[#EBE6DC] dark:border-slate-700 flex items-center gap-3 text-left transition cursor-pointer"
                      >
                        <span className="text-2xl">{st.coverEmoji || '📖'}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                            {st.title}
                          </p>
                          <p className="text-xs text-[#5C665F] dark:text-slate-400 truncate">
                            {st.scriptureRef} • {st.readTime || '5 min'}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#C2410C] dark:text-amber-300">
                          Read
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-[#0F172A] dark:text-white text-sm sm:text-base flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Quizzes
                      &amp; Worship Songs
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('learning')}
                      className="text-xs font-bold text-[#086B43] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Open hub
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {quizzes.slice(0, 2).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setActiveQuiz(q)}
                        className="w-full p-3 rounded-xl bg-[#F7F5EE] dark:bg-slate-800/60 hover:bg-indigo-50 border border-[#EBE6DC] dark:border-slate-700 flex items-center gap-3 text-left transition cursor-pointer"
                      >
                        <span className="text-2xl">{q.coverEmoji || '🏆'}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                            {q.title}
                          </p>
                          <p className="text-xs text-[#5C665F] dark:text-slate-400 truncate">
                            {q.questions?.length || 0} questions • +{q.pointsReward} pts
                          </p>
                        </div>
                        <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                          Play
                        </span>
                      </button>
                    ))}
                    {songs.slice(0, 1).map((song) => (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => setActiveSong(song)}
                        className="w-full p-3 rounded-xl bg-[#FFF5F7] dark:bg-slate-800/60 hover:bg-pink-50 border border-[#EBE6DC] dark:border-slate-700 flex items-center gap-3 text-left transition cursor-pointer"
                      >
                        <span className="text-2xl">{song.coverEmoji || '🎵'}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                            {song.title}
                          </p>
                          <p className="text-xs text-[#5C665F] dark:text-slate-400 truncate">
                            Action Song • {song.duration}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-pink-700 dark:text-pink-300">
                          Sing
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════ TAB 2: MY CLASSROOM ═══════════════ */}
          {activeTab === 'classroom' && (
            <div className="space-y-5">
              {selectedClass ? (
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 sm:p-6 shadow-xs space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-[#086B43] dark:text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                        {selectedClass.tier} Tier • {selectedClass.ageRange?.min}–
                        {selectedClass.ageRange?.max} yrs
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold font-serif text-[#0F172A] dark:text-white mt-2">
                        {selectedClass.name}
                      </h2>
                      <div className="flex flex-wrap gap-4 text-xs text-[#5C665F] dark:text-slate-400 mt-1.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#086B43]" />{' '}
                          {selectedClass.roomNumber}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#086B43]" />{' '}
                          {selectedClass.schedule?.dayOfWeek} {selectedClass.schedule?.startTime} –{' '}
                          {selectedClass.schedule?.endTime}
                        </span>
                      </div>
                    </div>

                    {selectedChild && (
                      <button
                        type="button"
                        onClick={() => setSafetyModalState({ open: true, tab: 'status' })}
                        className="px-4 py-2.5 rounded-xl bg-[#086B43] hover:bg-[#065233] text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        Check Pickup Code / History
                      </button>
                    )}
                  </div>

                  {/* Teacher Contact Card */}
                  <div className="p-4 rounded-2xl bg-[#F7F5EE] dark:bg-slate-800/70 border border-[#EBE6DC] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                        Classroom Lead Teacher
                      </p>
                      <p className="text-base font-bold text-[#0F172A] dark:text-white">
                        {selectedClass.leadTeacherName || 'Sunday School Faculty'}
                      </p>
                      {selectedClass.leadTeacherPhone && (
                        <p className="text-xs text-[#5C665F] dark:text-slate-400">
                          {selectedClass.leadTeacherPhone}
                        </p>
                      )}
                    </div>
                    {selectedClass.leadTeacherPhone && (
                      <div className="flex items-center gap-2">
                        <a
                          href={`tel:${selectedClass.leadTeacherPhone}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-white"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#086B43]" /> Call
                        </a>
                        <a
                          href={`https://wa.me/${selectedClass.leadTeacherPhone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#086B43] hover:bg-[#065233] text-white text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </a>
                      </div>
                    )}
                  </div>

                  {/* All Church Classrooms Directory */}
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400 mb-3">
                      All Sunday School Classes
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {classes.map((cls) => (
                        <div
                          key={cls.id}
                          className={`p-4 rounded-2xl border ${
                            selectedClass?.id === cls.id
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                              : 'bg-[#F7F5EE] dark:bg-slate-800/50 border-[#EBE6DC] dark:border-slate-700'
                          }`}
                        >
                          <p className="font-bold text-[#0F172A] dark:text-white text-sm">
                            {cls.name}
                          </p>
                          <p className="text-xs text-[#5C665F] dark:text-slate-400 mt-0.5">
                            Ages {cls.ageRange?.min}–{cls.ageRange?.max} • {cls.roomNumber}
                          </p>
                          <p className="text-xs text-[#086B43] dark:text-emerald-400 font-semibold mt-1">
                            Teacher: {cls.leadTeacherName || 'Faculty'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] text-sm text-[#5C665F]">
                  Loading classroom directory...
                </div>
              )}
            </div>
          )}

          {/* ═══════════════ TAB 3: LEARNING CENTER ═══════════════ */}
          {activeTab === 'learning' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all' as const, label: 'All Content' },
                  { id: 'stories' as const, label: `Bible Stories (${stories.length})` },
                  { id: 'quizzes' as const, label: `Quizzes (${quizzes.length})` },
                  { id: 'songs' as const, label: `Action Songs (${songs.length})` },
                  { id: 'lessons' as const, label: `Curriculum (${lessons.length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLearningFilter(f.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      learningFilter === f.id
                        ? 'bg-[#0F172A] dark:bg-[#E5C158] text-white dark:text-[#0F172A]'
                        : 'bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {(learningFilter === 'all' || learningFilter === 'stories') && (
                <div className="space-y-3">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                    Bilingual Bible Stories
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {stories.map((st) => (
                      <div
                        key={st.id}
                        className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex flex-col justify-between gap-3 shadow-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-3xl">{st.coverEmoji || '📖'}</span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              {st.readTime || '5 min'}
                            </span>
                          </div>
                          <h3 className="font-bold text-[#0F172A] dark:text-white">{st.title}</h3>
                          <p className="text-xs font-medium text-[#C2410C] dark:text-amber-300">
                            {st.titleTelugu}
                          </p>
                          <p className="text-xs text-[#5C665F] dark:text-slate-400 line-clamp-2">
                            {st.summary}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveStory(st)}
                          className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Open Story Reader
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(learningFilter === 'all' || learningFilter === 'quizzes') && (
                <div className="space-y-3">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                    Interactive Kids Quizzes
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {quizzes.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex flex-col justify-between gap-3 shadow-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-3xl">{q.coverEmoji || '🏆'}</span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                              +{q.pointsReward} pts
                            </span>
                          </div>
                          <h3 className="font-bold text-[#0F172A] dark:text-white">{q.title}</h3>
                          <p className="text-xs text-indigo-700 dark:text-indigo-300 font-medium">
                            {q.titleTelugu}
                          </p>
                          <p className="text-xs text-[#5C665F] dark:text-slate-400">
                            {q.questions?.length || 0} questions • {q.scriptureRef}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveQuiz(q)}
                          className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Start Quiz
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(learningFilter === 'all' || learningFilter === 'songs') && (
                <div className="space-y-3">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                    Action &amp; Worship Songs
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {songs.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex flex-col justify-between gap-3 shadow-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-3xl">{s.coverEmoji || '🎵'}</span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-800">
                              {s.duration}
                            </span>
                          </div>
                          <h3 className="font-bold text-[#0F172A] dark:text-white">{s.title}</h3>
                          <p className="text-xs text-pink-700 dark:text-pink-300 font-medium">
                            {s.titleTelugu}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveSong(s)}
                          className="w-full py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Watch &amp; Sing Along
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(learningFilter === 'all' || learningFilter === 'lessons') && (
                <div className="space-y-3">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5C665F] dark:text-slate-400">
                    Sunday School Curriculum Lessons
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {lessons.slice(0, 6).map((l) => (
                      <div
                        key={l.id}
                        className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex items-center justify-between gap-3 shadow-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase text-[#086B43] dark:text-emerald-400">
                            Week {l.weekNumber} • {l.scriptureRef}
                          </p>
                          <p className="font-bold text-[#0F172A] dark:text-white truncate">
                            {l.title}
                          </p>
                          <p className="text-xs text-[#5C665F] dark:text-slate-400 truncate">
                            {l.bigIdea}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLessonModalOpen(true)}
                          className="px-3.5 py-2 rounded-xl bg-[#086B43] hover:bg-[#065233] text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═══════════════ TAB 4: VBS & REWARDS ═══════════════ */}
          {activeTab === 'vbs' && (
            <div className="space-y-5">
              {vbsEvent && (
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 sm:p-6 shadow-xs space-y-4">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[11px] font-bold uppercase">
                      VBS House Cup Leaderboard
                    </span>
                    <h2 className="text-xl font-extrabold font-serif text-[#0F172A] dark:text-white mt-2">
                      {vbsEvent.title}
                    </h2>
                    <p className="text-xs text-purple-700 dark:text-purple-300 font-medium">
                      {vbsEvent.titleTelugu}
                    </p>
                    <p className="text-xs italic text-[#5C665F] dark:text-slate-400 mt-1">
                      {vbsEvent.themeVerse}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {[...(vbsEvent.houses || [])]
                      .sort((a, b) => (b.score || 0) - (a.score || 0))
                      .map((h, idx) => (
                        <div
                          key={h.id}
                          className="p-4 rounded-2xl border bg-[#F7F5EE] dark:bg-slate-800/60 space-y-1.5"
                          style={{ borderColor: h.color }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#5C665F]">#{idx + 1}</span>
                            <span
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: h.color }}
                            />
                          </div>
                          <p className="font-extrabold text-[#0F172A] dark:text-white text-sm">
                            {h.name}
                          </p>
                          <p className="text-[11px] text-[#5C665F] dark:text-slate-400">
                            {h.nameTelugu}
                          </p>
                          <p className="text-2xl font-black pt-1" style={{ color: h.color }}>
                            {h.score}{' '}
                            <span className="text-xs font-bold text-[#5C665F]">pts</span>
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="font-extrabold text-[#0F172A] dark:text-white text-base flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#C89D35]" /> Kingdom Milestone Badges
                  </h3>
                  {selectedChild && (
                    <button
                      type="button"
                      onClick={() => handleOpenCertificate(selectedChild)}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Print {selectedChild.firstName}&apos;s Certificate
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {badges.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-2xl bg-[#F7F5EE] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 space-y-1.5"
                    >
                      <span className="text-3xl">{b.emoji}</span>
                      <p className="font-bold text-[#0F172A] dark:text-white text-sm">{b.title}</p>
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                        {b.titleTelugu}
                      </p>
                      <p className="text-xs text-[#5C665F] dark:text-slate-400">{b.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <KidsEnrollModal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        churchId={churchId}
        classes={classes}
        parentMemberId={resolvedMember.memberId}
        familyId={resolvedMember.familyId}
        parentName={resolvedMember.memberName || fullName}
        parentPhone={resolvedMember.memberPhone || phone}
        editingChild={editingChild}
        staffDirectMode={enrollStaffDirect}
        enrollingStaffName={fullName}
        enrollingStaffRole={role === 'admin' || role === 'superadmin' ? 'admin' : 'teacher'}
        onSaved={showToast}
      />

      <KidsSafetyModal
        open={safetyModalState.open}
        initialTab={safetyModalState.tab}
        child={selectedChild}
        churchId={churchId}
        parentMemberId={resolvedMember.memberId}
        parentName={resolvedMember.memberName || fullName}
        programSessions={programSessions}
        custodyRecords={custodyRecords}
        attendanceLogs={attendanceLogs}
        classes={classes}
        teachers={teachers}
        onClose={() => setSafetyModalState((s) => ({ ...s, open: false }))}
        onToast={showToast}
      />

      <KidsStoryReaderModal story={activeStory} onClose={() => setActiveStory(null)} />
      <KidsQuizPlayerModal quiz={activeQuiz} onClose={() => setActiveQuiz(null)} />
      <KidsSongPlayerModal song={activeSong} onClose={() => setActiveSong(null)} />
      <KidsLessonDetailModal
        lesson={lessonModalOpen ? activeLessonResolution.lesson : null}
        scheduledDate={activeLessonResolution.activeDate}
        defaultTier={
          selectedChild
            ? resolveLessonTierKey(selectedChild.assignedTier, selectedChild.age)
            : 'primary'
        }
        onClose={() => setLessonModalOpen(false)}
      />
      <KidsCertificateModal data={certData} onClose={() => setCertData(null)} />
      <KidsTeacherKioskModal
        open={kioskOpen}
        onClose={() => setKioskOpen(false)}
        churchId={churchId}
        allChildren={allChildren}
        teachers={teachers}
        activeSession={activeSession}
        staffMemberId={resolvedMember.memberId}
        staffName={fullName}
        onOpenEnroll={() => {
          setEditingChild(null);
          setEnrollStaffDirect(true);
          setEnrollOpen(true);
        }}
        onToast={showToast}
      />
    </AppShell>
  );
}
