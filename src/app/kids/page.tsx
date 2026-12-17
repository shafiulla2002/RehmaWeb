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
  buildChildProgramAttendanceEntries,
  resolveActiveCurriculumLesson,
  resolveChildConsentInfo,
  resolveLessonTierKey,
  formatCurriculumDateDisplay,
} from '@/types/kids';
import {
  RHEMA_CHURCH_ID,
  confirmChildParentConsent,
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
  KeyRound,
  Edit3,
  CheckCircle2,
  MapPin,
  Clock,
  ChevronRight,
  ChevronDown,
  Shield,
  Users,
  Plus,
} from 'lucide-react';

type KidsTab = 'home' | 'classroom' | 'learning' | 'vbs';

const KIDS_BIBLE_QUOTES = [
  {
    ref: 'Matthew 19:14',
    text: 'Let the little children come to Me, and do not hinder them, for the kingdom of heaven belongs to such as these.',
  },
  {
    ref: 'Proverbs 22:6',
    text: 'Start children off on the way they should go, and even when they are old they will not turn from it.',
  },
  {
    ref: '1 Timothy 4:12',
    text: 'Don’t let anyone look down on you because you are young, but set an example for the believers in speech, in conduct, in love, in faith and in purity.',
  },
  {
    ref: 'Psalm 127:3',
    text: 'Children are a heritage from the Lord, offspring a reward from Him.',
  },
];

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
  const [childPickerOpen, setChildPickerOpen] = useState(false);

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
  const [confirmingConsent, setConfirmingConsent] = useState(false);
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

  const activeEntries = useMemo(
    () =>
      buildChildProgramAttendanceEntries({
        child: selectedChild,
        programSessions,
        custodyRecords,
        attendanceLogs,
        classes,
        teachers,
      }),
    [selectedChild, programSessions, custodyRecords, attendanceLogs, classes, teachers]
  );
  const activeTodayEntry = activeEntries[0] || null;

  const badges = useMemo(() => getKingdomBadges(), []);
  const consentInfo = resolveChildConsentInfo(selectedChild);
  const childNeedsConsent =
    Boolean(selectedChild) &&
    (consentInfo.status === 'pending_review' || consentInfo.status === 'not_submitted');

  const goalsCompleted =
    (selectedChild ? 1 : 0) +
    (consentInfo.isConfirmed ? 1 : 0) +
    (activeTodayEntry?.attendanceStatus === 'present' ||
    selectedChild?.custodyStatus === 'checked_in'
      ? 1
      : 0);
  const progressPct = Math.round((goalsCompleted / 3) * 100);
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const dailyQuote = KIDS_BIBLE_QUOTES[new Date().getDay() % KIDS_BIBLE_QUOTES.length];

  const handleConfirmParentConsentQuick = async () => {
    if (!selectedChild) return;
    setConfirmingConsent(true);
    try {
      await confirmChildParentConsent(churchId, selectedChild.id, {
        confirmedByMemberId: resolvedMember.memberId,
        confirmedByName: resolvedMember.memberName || fullName,
      });
      showToast(`Confirmed consent for ${selectedChild.firstName}!`);
    } finally {
      setConfirmingConsent(false);
    }
  };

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
      {/* Mobile-Aligned Rhema Kids Canvas (same to same as KidsMinistryScreen.tsx) */}
      <div className="max-w-5xl mx-auto pb-20 space-y-4">
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl bg-[#0F172A] text-white text-xs sm:text-sm font-bold shadow-xl border border-amber-400/30 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {toast}
          </div>
        )}

        {/* ── MODERN CHILD-FRIENDLY TOP HEADER (Same to same as Mobile KidsMinistryScreen) ── */}
        <div className="bg-white dark:bg-[#131C27] border border-[#E5DEC9] dark:border-[#222F3E] rounded-2xl px-4 py-3 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Greeting Child Profile Selector Pill */}
            {selectedChild ? (
              <div className="relative flex-1 min-w-[210px] max-w-md">
                <button
                  type="button"
                  onClick={() => setChildPickerOpen((p) => !p)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-2xl bg-[#FBF9F5] dark:bg-slate-800/80 border border-[#E5DEC9] dark:border-slate-700 text-left hover:border-[#FF6B4A]/50 transition cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/50 border border-[#E5DEC9] dark:border-slate-700 flex items-center justify-center font-extrabold text-[#0F172A] dark:text-white overflow-hidden shrink-0">
                    {selectedChild.photoUrl ? (
                      <img
                        src={selectedChild.photoUrl}
                        alt={selectedChild.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>
                        {(selectedChild.firstName || selectedChild.fullName || 'K')
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-white truncate">
                      Hi, {selectedChild.firstName || selectedChild.fullName} 👋
                    </p>
                    <p className="text-[11px] font-medium text-[#5C665F] dark:text-slate-400 truncate">
                      Age {selectedChild.age} ·{' '}
                      {selectedClass?.name || selectedChild.assignedClassName || 'Sunday School'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-[#F1F5F9] dark:bg-slate-700 border border-[#E2E8F0] dark:border-slate-600 text-[11px] font-bold text-[#475569] dark:text-slate-200 shrink-0">
                    {myChildren.length > 1 && <span>{myChildren.length}</span>}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                </button>

                {/* Dropdown Family Switcher matching Mobile Modal */}
                {childPickerOpen && (
                  <div className="absolute left-0 top-full mt-2 w-full min-w-[270px] z-30 bg-white dark:bg-[#131C27] border border-[#E5DEC9] dark:border-[#222F3E] rounded-2xl shadow-xl p-3 space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-extrabold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" /> Family Profiles
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setChildPickerOpen(false);
                          setEditingChild(null);
                          setEnrollStaffDirect(false);
                          setEnrollOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add Kid
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto">
                      {myChildren.map((k) => {
                        const sel = k.id === selectedChild.id;
                        return (
                          <button
                            key={k.id}
                            type="button"
                            onClick={() => {
                              setSelectedChildId(k.id);
                              setChildPickerOpen(false);
                            }}
                            className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition cursor-pointer ${
                              sel
                                ? 'bg-[#F8FAFC] dark:bg-slate-800 border-slate-400 dark:border-slate-500'
                                : 'bg-white dark:bg-[#131C27] border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-xs font-bold text-slate-900 overflow-hidden shrink-0">
                              {k.photoUrl ? (
                                <img
                                  src={k.photoUrl}
                                  alt={k.fullName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (k.firstName || 'K').charAt(0).toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#0F172A] dark:text-white truncate">
                                {k.fullName}
                              </p>
                              <p className="text-[10.5px] text-slate-500 truncate">
                                Age {k.age} · {k.assignedClassName}
                              </p>
                            </div>
                            {sel && (
                              <span className="px-2 py-0.5 rounded-full bg-[#0F172A] text-white text-[9px] font-bold">
                                ACTIVE
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <h1 className="text-xl sm:text-2xl font-serif font-extrabold text-[#0F172A] dark:text-white">
                  {language === 'en' ? 'Rhema Kids' : t('nav.kidsMinistry')}
                </h1>
                <p className="text-xs text-[#5C665F] dark:text-slate-400">
                  Sunday School, Bible Stories, Quizzes &amp; Safe Custody Pass
                </p>
              </div>
            )}

            {/* Quick Header Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {selectedChild && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingChild(selectedChild);
                      setEnrollStaffDirect(false);
                      setEnrollOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F4EFE6] dark:bg-slate-800 border border-[#E5DEC9] dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-slate-200 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#FF6B4A]" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenCertificate(selectedChild)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/50 border border-[#FDE68A] dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" /> Cert
                  </button>
                </>
              )}
              {isTeacherOrAdmin && (
                <button
                  type="button"
                  onClick={() => setKioskOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 text-xs font-bold text-violet-800 dark:text-violet-200 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" /> Kiosk
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingChild(null);
                  setEnrollStaffDirect(false);
                  setEnrollOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Kid
              </button>
            </div>
          </div>

          {/* Mobile-Aligned Top Tab Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {[
              { id: 'home' as KidsTab, label: 'Home' },
              { id: 'classroom' as KidsTab, label: 'Classroom' },
              { id: 'learning' as KidsTab, label: 'Learning Center' },
              { id: 'vbs' as KidsTab, label: 'VBS & Badges' },
            ].map((tb) => {
              const active = activeTab === tb.id;
              return (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => {
                    if (tb.id === 'learning') setLearningFilter('all');
                    setActiveTab(tb.id);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                    active
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-[#0F172A] dark:border-white'
                      : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tb.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State matching Mobile KidsMinistryScreen lines 1068-1086 */}
        {!loading && myChildren.length === 0 && activeTab === 'home' && (
          <div className="rounded-3xl bg-white dark:bg-[#131C27] border border-[#E5DEC9] dark:border-[#222F3E] p-8 text-center space-y-3 shadow-xs">
            <div className="w-20 h-20 rounded-3xl bg-[#F6F2FF] dark:bg-[#1A162D] border border-[#E5DCFD] dark:border-[#342A5E] mx-auto flex items-center justify-center text-4xl">
              👶🏽
            </div>
            <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-white">
              Welcome to Rhema Kids!
            </h2>
            <p className="text-xs sm:text-sm text-[#5C665F] dark:text-slate-400 max-w-md mx-auto">
              Register your children to access Sunday School, bilingual Bible stories, quizzes, and
              action songs.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingChild(null);
                setEnrollStaffDirect(false);
                setEnrollOpen(true);
              }}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-extrabold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Kid
            </button>
          </div>
        )}

        {/* ═══════════════ TAB 1: HOME DASHBOARD (1:1 MOBILE LAYOUT) ═══════════════ */}
        {activeTab === 'home' && (
          <div className="space-y-4">
            {/* 1. Lavender BIBLE QUOTE FOR KIDS Card (exact Mobile colors #F6F2FF / #E5DCFD) */}
            <div className="relative overflow-hidden rounded-2xl bg-[#F6F2FF] dark:bg-[#1A162D] border border-[#E5DCFD] dark:border-[#342A5E] p-4 sm:p-5 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#EDE9FE] dark:bg-[#8B5CF6]/25 text-[#6D28D9] dark:text-[#DDD6FE] text-[10px] font-extrabold tracking-wider uppercase">
                  BIBLE QUOTE FOR KIDS
                </span>
                <span className="text-xs font-extrabold text-[#6D28D9] dark:text-[#C4B5FD]">
                  {dailyQuote.ref}
                </span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-slate-100 leading-relaxed">
                “{dailyQuote.text}”
              </p>
            </div>

            {/* 2. Pending Parent Review & Consent Prompt (matching Mobile lines 1158-1220) */}
            {selectedChild && childNeedsConsent && (
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border-[1.5px] border-[#F59E0B] p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2 text-[#F59E0B]">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-extrabold uppercase tracking-wide">
                    REVIEW &amp; CONFIRM SUNDAY SCHOOL CONSENT
                  </span>
                </div>
                <p className="text-xs text-[#0F172A] dark:text-slate-200 leading-relaxed">
                  {selectedChild.fullName} (DOB: {selectedChild.dob} ·{' '}
                  {selectedChild.assignedClassName}) — please review release permissions and confirm
                  parental consent.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    disabled={confirmingConsent}
                    onClick={handleConfirmParentConsentQuick}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {confirmingConsent ? 'Confirming...' : 'Confirm Details & Approve Consent'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSafetyModalState({ open: true, tab: 'consent' })}
                    className="py-2.5 px-4 rounded-xl text-xs font-extrabold text-[#D97706] hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                  >
                    Review Release Permissions &amp; Guardians ›
                  </button>
                </div>
              </div>
            )}

            {/* 3. Soft Peach Sunday School Classroom & Progress Card with Circular Ring (exact Mobile lines 1223-1370) */}
            <div
              onClick={() => setActiveTab('classroom')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setActiveTab('classroom')}
              className="relative overflow-hidden rounded-3xl bg-[#FFF3EB] dark:bg-[#1E1410] border border-[#FED7AA] dark:border-orange-900/40 p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer hover:shadow-md transition"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#FF6B4A]/20 text-[#FF6B4A] text-[10px] font-extrabold tracking-wider uppercase">
                    SUNDAY SCHOOL
                  </span>
                  {selectedChild?.custodyStatus === 'checked_in' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857] text-[10px] font-extrabold">
                      Checked In ✓ {selectedChild.activePickupCode ? `(${selectedChild.activePickupCode})` : ''}
                    </span>
                  )}
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold text-[#0F172A] dark:text-white truncate">
                  {selectedClass?.name || selectedChild?.assignedClassName || 'Sunday School'}
                </h2>
                <p className="text-xs font-medium text-[#64748B] dark:text-slate-300 truncate">
                  {selectedClass?.roomNumber || 'Room 204'} ·{' '}
                  {selectedClass?.schedule?.dayOfWeek || 'Sunday'}s{' '}
                  {selectedClass?.schedule?.startTime || '09:30 AM'}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/10 text-[11px] font-bold text-[#0F172A] dark:text-white">
                    {goalsCompleted}/3 Goals
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/20 text-[11px] font-bold text-[#047857] dark:text-emerald-300">
                    {activeTodayEntry?.attendanceStatus === 'present' ||
                    selectedChild?.custodyStatus === 'checked_in'
                      ? 'Present ✓'
                      : activeTodayEntry?.attendanceStatus === 'checked_out'
                      ? 'Checked Out ✓'
                      : activeTodayEntry?.attendanceStatus === 'absent'
                      ? 'Absent'
                      : 'Enrolled ✓'}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#FF6B4A]">
                    Class <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>

              {/* SVG Circular Progress Ring */}
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <svg width="64" height="64" className="-rotate-90">
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    stroke="rgba(255, 107, 74, 0.2)"
                    strokeWidth="5.5"
                    fill="none"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    stroke="#FF6B4A"
                    strokeWidth="5.5"
                    fill="none"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute text-xs font-black text-[#0F172A] dark:text-white">
                  {progressPct}%
                </span>
              </div>
            </div>

            {/* 4. Categories — Exact 3×3 Bento Grid with #F4EFE6 label pills & Coral arrows (Mobile lines 1373-1525) */}
            <div className="space-y-2.5">
              <h2 className="text-base font-extrabold text-[#0F172A] dark:text-white px-0.5">
                Categories
              </h2>
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                {[
                  {
                    key: 'stories',
                    label: 'Bible Stories',
                    emoji: '📖',
                    iconBg: 'bg-amber-50 border-amber-200 text-amber-600',
                    Icon: BookOpen,
                    badgeDot: null as string | null,
                    onClick: () => openLearningCategory('stories'),
                  },
                  {
                    key: 'quizzes',
                    label: 'Kids Quizzes',
                    emoji: '🏆',
                    iconBg: 'bg-indigo-50 border-indigo-200 text-indigo-600',
                    Icon: HelpCircle,
                    badgeDot: null as string | null,
                    onClick: () => openLearningCategory('quizzes'),
                  },
                  {
                    key: 'lessons',
                    label: 'Weekly Lessons',
                    emoji: '✨',
                    iconBg: 'bg-sky-50 border-sky-200 text-sky-600',
                    Icon: Sparkles,
                    badgeDot: null as string | null,
                    onClick: () => setLessonModalOpen(true),
                  },
                  {
                    key: 'songs',
                    label: 'Action Songs',
                    emoji: '🎵',
                    iconBg: 'bg-pink-50 border-pink-200 text-pink-600',
                    Icon: Music,
                    badgeDot: null as string | null,
                    onClick: () => openLearningCategory('songs'),
                  },
                  {
                    key: 'classroom',
                    label: 'My Classroom',
                    emoji: '🏫',
                    iconBg: 'bg-orange-50 border-orange-200 text-orange-600',
                    Icon: School,
                    badgeDot: null as string | null,
                    onClick: () => setActiveTab('classroom'),
                  },
                  {
                    key: 'attendance',
                    label: 'Attendance',
                    emoji: '✅',
                    iconBg: 'bg-emerald-50 border-emerald-200 text-emerald-600',
                    Icon: QrCode,
                    badgeDot: selectedChild?.custodyStatus === 'checked_in' ? '#10B981' : null,
                    onClick: () =>
                      selectedChild
                        ? setSafetyModalState({ open: true, tab: 'status' })
                        : showToast('Enroll a child first to view Attendance & Pickup Pass.'),
                  },
                  {
                    key: 'history',
                    label: 'History',
                    emoji: '🕒',
                    iconBg: 'bg-violet-50 border-violet-200 text-violet-600',
                    Icon: History,
                    badgeDot: null as string | null,
                    onClick: () =>
                      selectedChild
                        ? setSafetyModalState({ open: true, tab: 'history' })
                        : showToast('Enroll a child first to view Attendance History.'),
                  },
                  {
                    key: 'consent_safety',
                    label: 'Consent & Safety',
                    emoji: '🛡️',
                    iconBg: 'bg-rose-50 border-rose-200 text-rose-600',
                    Icon: ShieldCheck,
                    badgeDot: selectedChild ? (consentInfo.isConfirmed ? '#10B981' : '#F59E0B') : null,
                    onClick: () =>
                      selectedChild
                        ? setSafetyModalState({ open: true, tab: 'consent' })
                        : showToast('Enroll a child first to manage Consent & Guardians.'),
                  },
                  {
                    key: 'enroll_child',
                    label: 'Enroll Child',
                    emoji: '👶',
                    iconBg: 'bg-teal-50 border-teal-200 text-teal-600',
                    Icon: UserPlus,
                    badgeDot: null as string | null,
                    onClick: () => {
                      setEditingChild(null);
                      setEnrollStaffDirect(false);
                      setEnrollOpen(true);
                    },
                  },
                ].map((cat) => {
                  const Icon = cat.Icon;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={cat.onClick}
                      className="bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] rounded-2xl p-3 flex flex-col items-center justify-center gap-2 hover:shadow-sm active:scale-[0.98] transition cursor-pointer"
                    >
                      <div
                        className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${cat.iconBg}`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="w-full px-2 py-1 rounded-full bg-[#F4EFE6] dark:bg-[#1A2234] border border-[#E5DEC9] dark:border-[#2D374E] flex items-center justify-center gap-1">
                        {cat.badgeDot && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.badgeDot }}
                          />
                        )}
                        <span className="text-[11px] font-bold text-[#0F172A] dark:text-slate-100 truncate">
                          {cat.label}
                        </span>
                        <ChevronRight className="w-3 h-3 text-[#FF6B4A] shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. This Sunday's Lesson Card (matching Mobile KidsMinistryScreen lines 1527-1620) */}
            {activeLessonResolution.lesson && (
              <div className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0F172A] dark:text-white px-0.5">
                  This Sunday&apos;s Lesson
                </h2>
                <div
                  onClick={() => setLessonModalOpen(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setLessonModalOpen(true)}
                  className="rounded-3xl bg-[#EFF6FF] dark:bg-[#0F1B2E] border border-[#BFDBFE] dark:border-[#1E3A5F] p-5 space-y-3 cursor-pointer hover:shadow-md transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-white dark:bg-sky-900/50 text-[#0284C7] dark:text-sky-300 text-[11px] font-extrabold uppercase">
                      {activeLessonResolution.mode === 'custom' && activeLessonResolution.activeDate
                        ? formatCurriculumDateDisplay(activeLessonResolution.activeDate)
                        : `Week ${activeLessonResolution.lesson.weekNumber} Lesson`}
                    </span>
                    <span className="text-xs font-bold text-[#0284C7] dark:text-sky-300 inline-flex items-center gap-0.5">
                      Open Guide <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold text-[#0F172A] dark:text-white">
                      {activeLessonResolution.lesson.title}
                    </h3>
                    {activeLessonResolution.lesson.titleTelugu && (
                      <p className="text-xs font-bold text-[#0284C7] dark:text-sky-300 mt-0.5">
                        {activeLessonResolution.lesson.titleTelugu}
                      </p>
                    )}
                    <p className="text-xs text-[#475569] dark:text-slate-300 mt-1">
                      {activeLessonResolution.lesson.bigIdea}
                    </p>
                  </div>

                  {activeLessonResolution.lesson.memoryVerse?.verseEnglish && (
                    <div className="p-3.5 rounded-2xl bg-white/85 dark:bg-slate-900/60 border border-[#DBEAFE] dark:border-slate-700 space-y-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0284C7] dark:text-sky-300">
                        Memory Verse · {activeLessonResolution.lesson.memoryVerse.reference}
                      </p>
                      <p className="text-xs font-semibold italic text-[#0F172A] dark:text-slate-100">
                        “{activeLessonResolution.lesson.memoryVerse.verseEnglish}”
                      </p>
                      {activeLessonResolution.lesson.memoryVerse.verseTelugu && (
                        <p className="text-xs text-[#475569] dark:text-slate-300">
                          {activeLessonResolution.lesson.memoryVerse.verseTelugu}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 6. Popular Learning Cards (Stories, Quizzes, Action Songs) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-[#0F172A] dark:text-white text-sm flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#FF6B4A]" /> Bible Stories
                  </h3>
                  <button
                    type="button"
                    onClick={() => openLearningCategory('stories')}
                    className="text-xs font-bold text-[#FF6B4A] cursor-pointer"
                  >
                    See all ›
                  </button>
                </div>
                <div className="space-y-2">
                  {stories.slice(0, 3).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStory(st)}
                      className="w-full p-3 rounded-xl bg-[#FBF9F5] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 flex items-center gap-3 text-left cursor-pointer hover:bg-amber-50/70"
                    >
                      <span className="text-2xl">{st.coverEmoji || '📖'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white truncate">
                          {st.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {st.scriptureRef} · {st.readTime || '5 min'}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#FF6B4A]">Read ›</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-[#0F172A] dark:text-white text-sm flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-indigo-600" /> Quizzes &amp; Worship Songs
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('learning')}
                    className="text-xs font-bold text-indigo-600 cursor-pointer"
                  >
                    Explore ›
                  </button>
                </div>
                <div className="space-y-2">
                  {quizzes.slice(0, 2).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setActiveQuiz(q)}
                      className="w-full p-3 rounded-xl bg-[#F6F2FF] dark:bg-slate-800/60 border border-[#E5DCFD] dark:border-slate-700 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="text-2xl">{q.coverEmoji || '🏆'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white truncate">
                          {q.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {q.questions?.length || 0} Qs · +{q.pointsReward} pts
                        </p>
                      </div>
                      <span className="text-xs font-bold text-indigo-600">Play ›</span>
                    </button>
                  ))}
                  {songs.slice(0, 1).map((song) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => setActiveSong(song)}
                      className="w-full p-3 rounded-xl bg-[#FDF2F8] dark:bg-slate-800/60 border border-[#FBCFE8] dark:border-slate-700 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="text-2xl">{song.coverEmoji || '🎵'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white truncate">
                          {song.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          Action Song · {song.duration}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-pink-600">Sing ›</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════ TAB 2: MY CLASSROOM ═══════════════ */}
        {activeTab === 'classroom' && (
          <div className="space-y-4">
            {selectedClass ? (
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] dark:border-[#222F3E] pb-4">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFF3EB] text-[#FF6B4A] text-[10.5px] font-extrabold uppercase tracking-wider">
                      {selectedClass.tier} Tier · {selectedClass.ageRange?.min}–
                      {selectedClass.ageRange?.max} yrs
                    </span>
                    <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-white mt-1.5">
                      {selectedClass.name}
                    </h2>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-500 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#FF6B4A]" /> {selectedClass.roomNumber}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#FF6B4A]" />{' '}
                        {selectedClass.schedule?.dayOfWeek} {selectedClass.schedule?.startTime} –{' '}
                        {selectedClass.schedule?.endTime}
                      </span>
                    </div>
                  </div>
                  {selectedChild && (
                    <button
                      type="button"
                      onClick={() => setSafetyModalState({ open: true, tab: 'status' })}
                      className="px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Pickup Code &amp; History
                    </button>
                  )}
                </div>

                {/* Teacher Card */}
                <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                      Classroom Lead Teacher
                    </p>
                    <p className="text-base font-bold text-[#0F172A] dark:text-white">
                      {selectedClass.leadTeacherName || 'Sunday School Faculty'}
                    </p>
                    {selectedClass.leadTeacherPhone && (
                      <p className="text-xs text-slate-500">{selectedClass.leadTeacherPhone}</p>
                    )}
                  </div>
                  {selectedClass.leadTeacherPhone && (
                    <div className="flex gap-2">
                      <a
                        href={`tel:${selectedClass.leadTeacherPhone}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-white"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-600" /> Call
                      </a>
                      <a
                        href={`https://wa.me/${selectedClass.leadTeacherPhone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] text-white text-xs font-bold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </a>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {classes.map((cls) => (
                    <div
                      key={cls.id}
                      className={`p-4 rounded-2xl border ${
                        selectedClass?.id === cls.id
                          ? 'bg-[#FFF3EB] dark:bg-orange-950/30 border-[#FED7AA]'
                          : 'bg-[#F8FAFC] dark:bg-slate-800/50 border-[#E2E8F0] dark:border-slate-700'
                      }`}
                    >
                      <p className="font-bold text-[#0F172A] dark:text-white text-sm">{cls.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Ages {cls.ageRange?.min}–{cls.ageRange?.max} • {cls.roomNumber}
                      </p>
                      <p className="text-xs text-[#FF6B4A] font-semibold mt-1">
                        Teacher: {cls.leadTeacherName || 'Faculty'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ═══════════════ TAB 3: LEARNING CENTER ═══════════════ */}
        {activeTab === 'learning' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'all' as const, label: 'All' },
                { id: 'stories' as const, label: `Stories (${stories.length})` },
                { id: 'quizzes' as const, label: `Quizzes (${quizzes.length})` },
                { id: 'songs' as const, label: `Songs (${songs.length})` },
                { id: 'lessons' as const, label: `Lessons (${lessons.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLearningFilter(f.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                    learningFilter === f.id
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-[#0F172A]'
                      : 'bg-white dark:bg-[#131C27] border-[#E2E8F0] dark:border-[#222F3E] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {(learningFilter === 'all' || learningFilter === 'stories') && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {stories.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-3xl">{st.coverEmoji || '📖'}</span>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {st.readTime || '5 min'}
                        </span>
                      </div>
                      <h3 className="font-bold text-[#0F172A] dark:text-white">{st.title}</h3>
                      <p className="text-xs text-amber-700 font-semibold">{st.titleTelugu}</p>
                      <p className="text-xs text-slate-500 line-clamp-2">{st.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveStory(st)}
                      className="w-full py-2 rounded-xl bg-[#FF6B4A] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer"
                    >
                      Open Story Reader
                    </button>
                  </div>
                ))}
              </div>
            )}

            {(learningFilter === 'all' || learningFilter === 'quizzes') && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {quizzes.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-3xl">{q.coverEmoji || '🏆'}</span>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                          +{q.pointsReward} pts
                        </span>
                      </div>
                      <h3 className="font-bold text-[#0F172A] dark:text-white">{q.title}</h3>
                      <p className="text-xs text-slate-500">
                        {q.questions?.length || 0} questions · {q.scriptureRef}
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
            )}

            {(learningFilter === 'all' || learningFilter === 'songs') && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {songs.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-3xl">{s.coverEmoji || '🎵'}</span>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-800">
                          {s.duration}
                        </span>
                      </div>
                      <h3 className="font-bold text-[#0F172A] dark:text-white">{s.title}</h3>
                      <p className="text-xs text-pink-700 font-semibold">{s.titleTelugu}</p>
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
            )}

            {(learningFilter === 'all' || learningFilter === 'lessons') && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lessons.slice(0, 6).map((l) => (
                  <div
                    key={l.id}
                    className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase text-sky-700">
                        Week {l.weekNumber} • {l.scriptureRef}
                      </p>
                      <p className="font-bold text-[#0F172A] dark:text-white truncate">{l.title}</p>
                      <p className="text-xs text-slate-500 truncate">{l.bigIdea}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLessonModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══════════════ TAB 4: VBS & REWARDS ═══════════════ */}
        {activeTab === 'vbs' && (
          <div className="space-y-4">
            {vbsEvent && (
              <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 space-y-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10.5px] font-bold uppercase">
                    VBS House Cup Leaderboard
                  </span>
                  <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-white mt-1.5">
                    {vbsEvent.title}
                  </h2>
                  <p className="text-xs text-purple-700 font-semibold">{vbsEvent.titleTelugu}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[...(vbsEvent.houses || [])]
                    .sort((a, b) => (b.score || 0) - (a.score || 0))
                    .map((h, idx) => (
                      <div
                        key={h.id}
                        className="p-4 rounded-2xl border bg-[#F8FAFC] dark:bg-slate-800/60 space-y-1"
                        style={{ borderColor: h.color }}
                      >
                        <span className="text-xs font-bold text-slate-500">#{idx + 1}</span>
                        <p className="font-extrabold text-[#0F172A] dark:text-white text-sm">
                          {h.name}
                        </p>
                        <p className="text-2xl font-black" style={{ color: h.color }}>
                          {h.score} <span className="text-xs font-bold text-slate-500">pts</span>
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="font-extrabold text-[#0F172A] dark:text-white text-base flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" /> Kingdom Milestone Badges
                </h3>
                {selectedChild && (
                  <button
                    type="button"
                    onClick={() => handleOpenCertificate(selectedChild)}
                    className="px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Print {selectedChild.firstName}&apos;s Certificate
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {badges.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-[#FBF9F5] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 space-y-1"
                  >
                    <span className="text-3xl">{b.emoji}</span>
                    <p className="font-bold text-[#0F172A] dark:text-white text-sm">{b.title}</p>
                    <p className="text-[11px] text-amber-700 font-semibold">{b.titleTelugu}</p>
                    <p className="text-xs text-slate-500">{b.description}</p>
                  </div>
                ))}
              </div>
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
