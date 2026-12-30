'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  History,
  Users,
  CheckCircle2,
  Plus,
  Trash2,
  Printer,
  KeyRound,
  UserCheck,
  LogOut,
  Search,
  AlertTriangle,
  Award,
  UserPlus,
  Calendar,
  Clock,
  MapPin,
  LayoutGrid,
  Edit3,
  DoorOpen,
  Lock,
  FileText,
  Phone,
} from 'lucide-react';
import {
  AuthorizedGuardian,
  ChildRecord,
  KidsAttendanceDisplayStatus,
  KidsAttendanceSession,
  KidsCertificateData,
  KidsClassRecord,
  KidsProgramAttendanceEntry,
  KidsProgramType,
  KidsSessionRecord,
  KidsAttendanceLogRecord,
  KidsTeacherRecord,
  buildChildProgramAttendanceEntries,
  formatCurriculumDateDisplay,
  getKidsProgramVisual,
  resolveChildConsentInfo,
} from '@/types/kids';
import {
  addAuthorizedGuardian,
  checkInChild,
  checkOutChild,
  confirmChildParentConsent,
  deleteChildAttendanceHistoryRecord,
  removeAuthorizedGuardian,
  teacherCheckIn,
  verifyTeacherPin,
} from '@/lib/kidsService';

function formatTimestamp(ts: any): string {
  if (!ts) return '—';
  try {
    const d = ts?.toDate
      ? ts.toDate()
      : typeof ts?.seconds === 'number'
      ? new Date(ts.seconds * 1000)
      : new Date(ts);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  } catch {
    return '—';
  }
}

function formatDateTimeDisplay(val: any): string {
  if (!val) return 'Not updated yet';
  try {
    const d = val?.toDate
      ? val.toDate()
      : typeof val?.seconds === 'number'
      ? new Date(val.seconds * 1000)
      : new Date(val);
    if (isNaN(d.getTime())) return 'Not updated yet';
    const datePart = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return 'Not updated yet';
  }
}

const PROGRAM_FILTER_CHIPS: Array<{ id: 'all' | KidsProgramType; label: string }> = [
  { id: 'all', label: 'All Programs' },
  { id: 'sunday_school', label: 'Sunday School' },
  { id: 'vbs', label: 'VBS' },
  { id: 'special_meeting', label: 'Special Meetings' },
  { id: 'bible_study', label: 'Bible Study' },
  { id: 'childrens_worship', label: 'Worship' },
  { id: 'summer_camp', label: 'Summer Camp' },
];

function getAttendanceStatusMeta(status: KidsAttendanceDisplayStatus) {
  switch (status) {
    case 'present':
      return {
        label: 'Present',
        description: 'Checked in safely and currently in the classroom.',
        pillCls: 'bg-[#DCFCE7] text-[#047857] border-[#86EFAC]',
        bannerCls: 'bg-[#DCFCE7]/80 dark:bg-emerald-950/30 border-[#86EFAC] dark:border-emerald-800 text-[#047857] dark:text-emerald-300',
        dotCls: 'bg-[#10B981]',
        stripeCls: 'bg-[#10B981]',
      };
    case 'checked_out':
      return {
        label: 'Present · Checked Out',
        description: 'Attended this program and safely handed over to pickup guardian.',
        pillCls: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
        bannerCls: 'bg-[#DBEAFE]/80 dark:bg-blue-950/30 border-[#93C5FD] dark:border-blue-800 text-[#1D4ED8] dark:text-blue-300',
        dotCls: 'bg-[#3B82F6]',
        stripeCls: 'bg-[#3B82F6]',
      };
    case 'absent':
      return {
        label: 'Absent',
        description: 'Attendance for this program has been finalized; child was not checked in.',
        pillCls: 'bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5]',
        bannerCls: 'bg-[#FEE2E2]/80 dark:bg-red-950/30 border-[#FCA5A5] dark:border-red-800 text-[#DC2626] dark:text-red-300',
        dotCls: 'bg-[#EF4444]',
        stripeCls: 'bg-[#EF4444]',
      };
    case 'not_checked_in':
    default:
      return {
        label: 'Not Yet Checked In',
        description: 'This program has not been checked into yet and attendance is not finalized.',
        pillCls: 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]',
        bannerCls: 'bg-[#FEF3C7]/85 dark:bg-amber-950/30 border-[#FCD34D] dark:border-amber-800 text-[#B45309] dark:text-amber-300',
        dotCls: 'bg-[#F59E0B]',
        stripeCls: 'bg-[#F59E0B]',
      };
  }
}

/* ───────────────────────────────────────────────────────────────
   1. PARENT ATTENDANCE, PICKUP CODE & SAFETY MANAGER MODAL
   (1:1 match with Mobile KidsAttendanceSafetyModal.tsx)
   ─────────────────────────────────────────────────────────────── */
export function KidsSafetyModal({
  open,
  initialTab = 'status',
  child,
  childrenList = [],
  onSelectChild,
  churchId,
  parentMemberId,
  parentName,
  programSessions,
  custodyRecords,
  attendanceLogs,
  classes,
  teachers,
  onClose,
  onToast,
}: {
  open: boolean;
  initialTab?: 'status' | 'history' | 'guardians' | 'consent';
  child: ChildRecord | null;
  childrenList?: ChildRecord[];
  onSelectChild?: (childId: string) => void;
  churchId: string;
  parentMemberId: string;
  parentName: string;
  programSessions: KidsAttendanceSession[];
  custodyRecords: KidsSessionRecord[];
  attendanceLogs: KidsAttendanceLogRecord[];
  classes: KidsClassRecord[];
  teachers: KidsTeacherRecord[];
  onClose: () => void;
  onToast?: (msg: string) => void;
}) {
  const modalMode: 'attendance' | 'consent' =
    initialTab === 'consent' || initialTab === 'guardians' ? 'consent' : 'attendance';

  const [section, setSection] = useState<'overview' | 'history'>(
    initialTab === 'history' ? 'history' : 'overview'
  );
  const [selectedProgramSessionId, setSelectedProgramSessionId] = useState<string>('');
  const [historyProgramFilter, setHistoryProgramFilter] = useState<'all' | KidsProgramType>('all');
  const [historyDateFilter, setHistoryDateFilter] = useState<string>('');
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

  // Consent & Guardians edit form state
  const [isEditingConsent, setIsEditingConsent] = useState(
    initialTab === 'guardians'
  );
  const [gName, setGName] = useState('');
  const [gRel, setGRel] = useState<AuthorizedGuardian['relationship']>('Mother');
  const [gPhone, setGPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const activeChild = child || childrenList[0] || null;
  const familyChildren = childrenList.length > 0 ? childrenList : activeChild ? [activeChild] : [];
  const consentInfo = resolveChildConsentInfo(activeChild);
  const [canLeaveClass, setCanLeaveClass] = useState(consentInfo.canLeaveClassroomIndependently);
  const [canLeavePremises, setCanLeavePremises] = useState(
    consentInfo.canLeavePremisesIndependently
  );
  const [instructions, setInstructions] = useState(consentInfo.teacherInstructions);

  useEffect(() => {
    if (!open) return;
    setSection(initialTab === 'history' ? 'history' : 'overview');
    setHistoryProgramFilter('all');
    setHistoryDateFilter('');
    setIsEditingConsent(initialTab === 'guardians');
  }, [initialTab, open]);

  useEffect(() => {
    if (activeChild) {
      const info = resolveChildConsentInfo(activeChild);
      setCanLeaveClass(info.canLeaveClassroomIndependently);
      setCanLeavePremises(info.canLeavePremisesIndependently);
      setInstructions(info.teacherInstructions);
    }
  }, [activeChild]);

  const entries = useMemo(
    () =>
      buildChildProgramAttendanceEntries({
        child: activeChild,
        programSessions,
        custodyRecords,
        attendanceLogs,
        classes,
        teachers,
      }),
    [activeChild, programSessions, custodyRecords, attendanceLogs, classes, teachers]
  );

  useEffect(() => {
    if (entries.length === 0) {
      setSelectedProgramSessionId('');
      return;
    }
    setSelectedProgramSessionId((prev) => {
      if (prev && entries.some((e) => e.programSessionId === prev)) return prev;
      const presentEntry = entries.find((e) => e.attendanceStatus === 'present');
      return (presentEntry || entries[0]).programSessionId;
    });
  }, [entries]);

  const selectedEntry = useMemo(
    () =>
      entries.find((e) => e.programSessionId === selectedProgramSessionId) || entries[0] || null,
    [entries, selectedProgramSessionId]
  );

  const filteredHistory = useMemo(
    () =>
      entries.filter((entry) => {
        if (historyProgramFilter !== 'all' && entry.programType !== historyProgramFilter) {
          return false;
        }
        if (historyDateFilter && entry.date !== historyDateFilter) {
          return false;
        }
        return true;
      }),
    [entries, historyProgramFilter, historyDateFilter]
  );

  const historySummary = useMemo(() => {
    const attended = entries.filter(
      (e) => e.attendanceStatus === 'present' || e.attendanceStatus === 'checked_out'
    ).length;
    const absent = entries.filter((e) => e.attendanceStatus === 'absent').length;
    return { attended, absent, total: entries.length };
  }, [entries]);

  if (!open || !activeChild) return null;

  const handleAddGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim() || !gPhone.trim()) return;
    setSaving(true);
    try {
      await addAuthorizedGuardian(
        churchId,
        activeChild.id,
        {
          name: gName.trim(),
          relationship: gRel,
          phone: gPhone.trim(),
          isPrimaryContact: false,
          canPickup: true,
        },
        activeChild.guardians || []
      );
      setGName('');
      setGPhone('');
      onToast?.('Authorized guardian added.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveGuardian = async (gid: string) => {
    if ((activeChild.guardians || []).length <= 1) {
      onToast?.('At least one primary guardian must remain on file.');
      return;
    }
    await removeAuthorizedGuardian(churchId, activeChild.id, gid, activeChild.guardians || []);
    onToast?.('Guardian removed.');
  };

  const handleSaveConsent = async () => {
    setSaving(true);
    try {
      await confirmChildParentConsent(churchId, activeChild.id, {
        confirmedByMemberId: parentMemberId,
        confirmedByName: parentName,
        canLeaveClassroomIndependently: canLeaveClass,
        canLeavePremisesIndependently: canLeavePremises,
        teacherInstructions: instructions,
      });
      setIsEditingConsent(false);
      onToast?.('Consent & dismissal permissions confirmed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHistory = async (entry: KidsProgramAttendanceEntry) => {
    setDeletingSessionId(entry.programSessionId);
    try {
      await deleteChildAttendanceHistoryRecord(churchId, activeChild.id, entry);
      onToast?.('Attendance record removed from history view.');
    } finally {
      setDeletingSessionId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-[#FAF8F4] dark:bg-[#0D131D] w-full max-w-2xl rounded-3xl shadow-2xl border border-[#EBE6DC] dark:border-[#222F3E] overflow-hidden max-h-[90vh] flex flex-col">
        {/* Top Header matching Mobile KidsAttendanceSafetyModal */}
        <div className="px-5 py-4 bg-white dark:bg-[#131C27] border-b border-[#EBE6DC] dark:border-[#222F3E] flex items-center justify-between gap-3">
          <div className="w-8 shrink-0" />
          <div className="text-center min-w-0 flex-1">
            <h3 className="font-extrabold text-base sm:text-lg text-[#0F172A] dark:text-white truncate">
              {modalMode === 'consent' ? 'Parent Consent & Safety' : 'Child Attendance'}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
              {modalMode === 'consent'
                ? 'Release permissions, approved pickups & emergency info'
                : 'Check-in times, pickup security & program history'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Switcher (Program Overview | History (N)) */}
        {modalMode === 'attendance' && (
          <div className="px-5 py-3 bg-white dark:bg-[#131C27] border-b border-[#EBE6DC] dark:border-[#222F3E]">
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F4F1EA] dark:bg-slate-800/80 border border-[#E5DEC9] dark:border-slate-700">
              <button
                type="button"
                onClick={() => setSection('overview')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  section === 'overview'
                    ? 'bg-[#0F172A] dark:bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#64748B] dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Program Overview
              </button>
              <button
                type="button"
                onClick={() => setSection('history')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  section === 'history'
                    ? 'bg-[#0F172A] dark:bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#64748B] dark:text-slate-300'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>History</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    section === 'history'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#E2E8F0] dark:bg-slate-700 text-[#0F172A] dark:text-white'
                  }`}
                >
                  {entries.length}
                </span>
              </button>
            </div>
          </div>
        )}

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {/* Selected Child Identity & Integrated Switcher Card */}
          <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-12 h-12 rounded-full bg-[#EDE9FE] dark:bg-[#231B3C] border-2 border-[#7C3AED] flex items-center justify-center font-extrabold text-[#7C3AED] overflow-hidden shrink-0">
                  {activeChild.photoUrl ? (
                    <img
                      src={activeChild.photoUrl}
                      alt={activeChild.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>
                      {(activeChild.firstName || activeChild.fullName || 'K')
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#7C3AED] dark:text-violet-400">
                    {modalMode === 'consent' ? 'SAFETY PROFILE' : 'ATTENDANCE PROFILE'}
                  </p>
                  <p className="font-extrabold text-sm sm:text-base text-[#0F172A] dark:text-white truncate">
                    {activeChild.fullName}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                    {activeChild.childId ? `${activeChild.childId} · ` : ''}Age {activeChild.age} ·{' '}
                    {activeChild.assignedClassName || 'Sunday School'}
                  </p>
                </div>
              </div>

              {modalMode === 'consent' ? (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-extrabold shrink-0 ${
                    consentInfo.isConfirmed
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                      : 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]'
                  }`}
                >
                  {consentInfo.isConfirmed ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  {consentInfo.isConfirmed ? 'Approved' : 'Pending'}
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-extrabold shrink-0 ${
                    activeChild.custodyStatus === 'checked_in'
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                      : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#64748B] dark:text-slate-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      activeChild.custodyStatus === 'checked_in' ? 'bg-[#10B981]' : 'bg-[#94A3B8]'
                    }`}
                  />
                  {activeChild.custodyStatus === 'checked_in' ? 'In Class' : 'Enrolled'}
                </span>
              )}
            </div>

            {familyChildren.length > 1 && (
              <div className="pt-3 border-t border-[#EBE6DC] dark:border-[#222F3E] space-y-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  SWITCH CHILD
                </p>
                <div className="flex flex-wrap gap-2">
                  {familyChildren.map((ch) => {
                    const sel = ch.id === activeChild.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          if (ch.id !== activeChild.id) {
                            onSelectChild?.(ch.id);
                            setSelectedProgramSessionId('');
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border cursor-pointer transition ${
                          sel
                            ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                            : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            ch.custodyStatus === 'checked_in'
                              ? sel
                                ? 'bg-emerald-200'
                                : 'bg-emerald-500'
                              : sel
                              ? 'bg-violet-200'
                              : 'bg-slate-400'
                          }`}
                        />
                        {ch.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ══════════ MODE 1 · TAB 1: PROGRAM OVERVIEW ══════════ */}
          {modalMode === 'attendance' && section === 'overview' && (
            <>
              {entries.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-8 text-center space-y-2">
                  <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                    No Program Sessions Found
                  </p>
                  <p className="text-xs text-slate-500">
                    When church admins create Sunday School or special event sessions, check-in
                    status and history appear here.
                  </p>
                </div>
              ) : (
                <>
                  {/* Select Program Session Strip */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                        SELECT PROGRAM SESSION
                      </span>
                      <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
                        {entries.length} {entries.length === 1 ? 'program' : 'programs'}
                      </span>
                    </div>
                    <div className="flex gap-2.5 overflow-x-auto pb-1">
                      {entries.map((entry) => {
                        const sel = selectedEntry?.programSessionId === entry.programSessionId;
                        const st = getAttendanceStatusMeta(entry.attendanceStatus);
                        const pVis = getKidsProgramVisual(entry.programType, false);
                        return (
                          <button
                            key={entry.programSessionId}
                            type="button"
                            onClick={() => setSelectedProgramSessionId(entry.programSessionId)}
                            style={
                              sel
                                ? {
                                    borderColor: pVis.accentColor,
                                    backgroundColor: pVis.softBg,
                                  }
                                : undefined
                            }
                            className={`min-w-[165px] p-3 rounded-2xl border text-left shrink-0 cursor-pointer transition space-y-1.5 ${
                              sel
                                ? 'border-[1.5px]'
                                : 'bg-white dark:bg-[#131C27] border-[#EBE6DC] dark:border-[#222F3E]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-base">{pVis.emoji || '📖'}</span>
                              <span className={`w-2 h-2 rounded-full ${st.dotCls}`} />
                            </div>
                            <p className="text-xs font-extrabold text-[#0F172A] dark:text-white truncate">
                              {entry.programTitle}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                              {formatCurriculumDateDisplay(entry.date)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Program Attendance Hero Card */}
                  {selectedEntry && (() => {
                    const meta = getAttendanceStatusMeta(selectedEntry.attendanceStatus);
                    const pVis = getKidsProgramVisual(selectedEntry.programType, false);
                    const normTitle = (selectedEntry.programTitle || '').trim().toLowerCase();
                    const showCat =
                      normTitle !== pVis.label.trim().toLowerCase() &&
                      normTitle !== pVis.shortLabel.trim().toLowerCase();

                    return (
                      <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] shadow-xs">
                        <div className="h-1.5" style={{ backgroundColor: pVis.accentColor }} />
                        <div className="p-4 sm:p-5 space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-12 h-12 rounded-2xl border flex items-center justify-center text-2xl shrink-0"
                                style={{
                                  backgroundColor: pVis.softBg,
                                  borderColor: pVis.softBorder,
                                }}
                              >
                                {pVis.emoji || '📖'}
                              </div>
                              <div className="min-w-0">
                                {showCat && (
                                  <p
                                    className="text-[10px] font-extrabold uppercase tracking-wider"
                                    style={{ color: pVis.accentColor }}
                                  >
                                    {pVis.shortLabel}
                                  </p>
                                )}
                                <h4 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-white truncate">
                                  {selectedEntry.programTitle}
                                </h4>
                                <p className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                  <Calendar className="w-3.5 h-3.5" />
                                  {formatCurriculumDateDisplay(selectedEntry.date)}
                                  {selectedEntry.startTime ? ` · ${selectedEntry.startTime}` : ''}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full border text-[11px] font-extrabold shrink-0 ${meta.pillCls}`}
                            >
                              {meta.label}
                            </span>
                          </div>

                          {/* Status Explanation Banner */}
                          <div className={`p-3 rounded-2xl border text-xs font-medium ${meta.bannerCls}`}>
                            {meta.description}
                          </div>

                          {/* Active Security Pickup Code Ticket */}
                          {selectedEntry.attendanceStatus === 'present' &&
                            (selectedEntry.pickupCode || activeChild.activePickupCode) && (
                              <div className="p-3.5 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FCD34D] dark:border-amber-700 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                                    <KeyRound className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#D97706]">
                                      SECURITY PICKUP CODE
                                    </p>
                                    <p className="text-[11px] text-[#64748B] dark:text-slate-300">
                                      Show this code to the teacher at pickup
                                    </p>
                                  </div>
                                </div>
                                <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#F59E0B] font-black text-base tracking-widest text-[#0F172A] dark:text-white">
                                  {selectedEntry.pickupCode || activeChild.activePickupCode}
                                </div>
                              </div>
                            )}

                          {/* 2x2 Check-In / Check-Out / Classroom / Teacher Details Grid */}
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                                  <Clock className="w-3.5 h-3.5" />
                                </span>
                                <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                                  Check-In
                                </span>
                              </div>
                              <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                                {formatTimestamp(selectedEntry.checkInTime)}
                              </p>
                            </div>

                            <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-blue-500/15 text-blue-600 flex items-center justify-center">
                                  <Clock className="w-3.5 h-3.5" />
                                </span>
                                <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                                  Check-Out
                                </span>
                              </div>
                              <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                                {selectedEntry.checkOutTime
                                  ? formatTimestamp(selectedEntry.checkOutTime)
                                  : selectedEntry.attendanceStatus === 'present'
                                  ? 'In class'
                                  : '—'}
                              </p>
                            </div>

                            <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center">
                                  <MapPin className="w-3.5 h-3.5" />
                                </span>
                                <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                                  Classroom
                                </span>
                              </div>
                              <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                                {selectedEntry.classroomName}
                              </p>
                            </div>

                            <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-purple-500/15 text-purple-600 flex items-center justify-center">
                                  <UserCheck className="w-3.5 h-3.5" />
                                </span>
                                <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                                  Teacher
                                </span>
                              </div>
                              <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                                {selectedEntry.teacherName}
                              </p>
                            </div>
                          </div>

                          {selectedEntry.checkedOutByName && (
                            <div className="p-3 rounded-2xl bg-[#F0FDF4] dark:bg-emerald-950/30 border border-[#BBF7D0] dark:border-emerald-800 flex items-center gap-2 text-xs text-[#0F172A] dark:text-emerald-200">
                              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>
                                Handed over to{' '}
                                <span className="font-extrabold">
                                  {selectedEntry.checkedOutByName}
                                </span>
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </>
          )}

          {/* ══════════ MODE 1 · TAB 2: PROGRAM-WISE HISTORY ══════════ */}
          {modalMode === 'attendance' && section === 'history' && (() => {
            const decidedTotal = historySummary.attended + historySummary.absent;
            const attendancePct =
              decidedTotal > 0 ? Math.round((historySummary.attended / decidedTotal) * 100) : 0;

            return (
              <>
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      {(activeChild.firstName || activeChild.fullName).toUpperCase()}’S SUMMARY
                    </span>
                    {decidedTotal > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[11px] font-extrabold">
                        {attendancePct}% Attended
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 divide-x divide-[#EBE6DC] dark:divide-[#222F3E] rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 py-2.5 text-center">
                    <div>
                      <p className="text-lg font-black text-[#10B981]">{historySummary.attended}</p>
                      <p className="text-[11px] font-semibold text-[#64748B]">Present</p>
                    </div>
                    <div>
                      <p className="text-lg font-black text-[#EF4444]">{historySummary.absent}</p>
                      <p className="text-[11px] font-semibold text-[#64748B]">Absent</p>
                    </div>
                    <div>
                      <p className="text-lg font-black text-[#0F172A] dark:text-white">
                        {historySummary.total}
                      </p>
                      <p className="text-[11px] font-semibold text-[#64748B]">Programs</p>
                    </div>
                  </div>
                  {decidedTotal > 0 && (
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#10B981] rounded-full"
                        style={{ width: `${attendancePct}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Filter History Card */}
                <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-2.5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      FILTER HISTORY
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        value={historyDateFilter}
                        onChange={(e) => setHistoryDateFilter(e.target.value)}
                        className="px-2.5 py-1 text-xs rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-white"
                      />
                      {historyDateFilter && (
                        <button
                          type="button"
                          onClick={() => setHistoryDateFilter('')}
                          className="text-xs font-bold text-[#EF4444] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {PROGRAM_FILTER_CHIPS.map((chip) => {
                      const sel = historyProgramFilter === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => setHistoryProgramFilter(chip.id)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                            sel
                              ? 'bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] border-[#0F172A] dark:border-white'
                              : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredHistory.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-8 text-center space-y-1.5">
                    <Calendar className="w-7 h-7 text-slate-400 mx-auto" />
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                      No Matching Records
                    </p>
                    <p className="text-xs text-slate-500">
                      Try selecting &ldquo;All Programs&rdquo; or clearing the date filter.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredHistory.map((entry) => {
                      const st = getAttendanceStatusMeta(entry.attendanceStatus);
                      const pVis = getKidsProgramVisual(entry.programType, false);
                      const isDeleting = deletingSessionId === entry.programSessionId;

                      return (
                        <div
                          key={entry.programSessionId}
                          className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] overflow-hidden flex shadow-xs"
                        >
                          <div className={`w-1.5 shrink-0 ${st.stripeCls}`} />
                          <div className="p-3.5 flex-1 space-y-2.5 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0"
                                  style={{ backgroundColor: pVis.softBg }}
                                >
                                  {pVis.emoji || '📖'}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-sm font-extrabold text-[#0F172A] dark:text-white truncate">
                                    {entry.programTitle}
                                  </p>
                                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                                    {formatCurriculumDateDisplay(entry.date)} · {entry.classroomName}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${st.pillCls}`}
                              >
                                {st.label}
                              </span>
                            </div>

                            <div className="pt-2 border-t border-[#EBE6DC] dark:border-[#222F3E] flex items-center justify-between gap-2">
                              <div className="space-y-0.5 min-w-0">
                                <p className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1 truncate">
                                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                                  {entry.teacherName}
                                </p>
                                {entry.checkInTime ? (
                                  <p className="text-xs font-bold text-[#0F172A] dark:text-white flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-emerald-500" />
                                    {formatTimestamp(entry.checkInTime)}
                                    {entry.checkOutTime
                                      ? ` – ${formatTimestamp(entry.checkOutTime)}`
                                      : ''}
                                  </p>
                                ) : entry.attendanceStatus === 'absent' ? (
                                  <p className="text-xs font-bold text-[#EF4444]">
                                    Finalized Absent
                                  </p>
                                ) : (
                                  <p className="text-xs font-bold text-[#D97706]">
                                    Pending Check-In
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={Boolean(deletingSessionId)}
                                onClick={() => handleDeleteHistory(entry)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FECACA] dark:border-red-900 text-[#EF4444] text-[11px] font-bold shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                {isDeleting ? '...' : 'Delete'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}

          {/* ══════════ MODE 2: PARENT CONSENT & SAFETY ══════════ */}
          {modalMode === 'consent' && (
            <>
              {!isEditingConsent ? (
                <>
                  {/* Release Consent Status Hero Card */}
                  <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 sm:p-5 space-y-3.5 shadow-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                          RELEASE CONSENT STATUS
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          {consentInfo.isConfirmed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                          ) : (
                            <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
                          )}
                          <h4 className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-white">
                            {consentInfo.status === 'confirmed'
                              ? 'Consent Approved'
                              : consentInfo.status === 'pending_review'
                              ? 'Pending Parent Review'
                              : 'Consent Not Submitted'}
                          </h4>
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                          Last updated {formatDateTimeDisplay(consentInfo.updatedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsEditingConsent(true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-extrabold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                              consentInfo.canLeaveClassroomIndependently
                                ? 'bg-[#DCFCE7] text-[#10B981]'
                                : 'bg-[#DBEAFE] text-[#3B82F6]'
                            }`}
                          >
                            <DoorOpen className="w-4 h-4" />
                          </span>
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                              Leave Classroom Alone
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                              {consentInfo.canLeaveClassroomIndependently
                                ? 'Allowed to exit room at dismissal'
                                : 'Teacher waits for guardian at door'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[10.5px] font-extrabold ${
                            consentInfo.canLeaveClassroomIndependently
                              ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#059669]'
                              : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                          }`}
                        >
                          {consentInfo.canLeaveClassroomIndependently ? 'Allowed' : 'Escort'}
                        </span>
                      </div>

                      <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                              consentInfo.canLeavePremisesIndependently
                                ? 'bg-[#FEF3C7] text-[#F59E0B]'
                                : 'bg-[#DCFCE7] text-[#10B981]'
                            }`}
                          >
                            <LogOut className="w-4 h-4" />
                          </span>
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                              Leave Church Premises Alone
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                              {consentInfo.canLeavePremisesIndependently
                                ? 'Allowed to exit premises alone'
                                : 'Released only to authorized pickups'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[10.5px] font-extrabold ${
                            consentInfo.canLeavePremisesIndependently
                              ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#D97706]'
                              : 'bg-[#DCFCE7] border-[#86EFAC] text-[#059669]'
                          }`}
                        >
                          {consentInfo.canLeavePremisesIndependently ? 'Allowed' : 'Protected'}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/40 border border-[#E2E8F0] dark:border-slate-700 flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-300">
                      <Lock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      <span>
                        Faculty strictly enforce these rules for {activeChild.firstName}. Missing
                        or unclear consent defaults to guarded pickup only.
                      </span>
                    </div>
                  </div>

                  {/* Instructions for Teachers Card */}
                  <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-2 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400 inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#7C3AED]" /> INSTRUCTIONS FOR TEACHERS
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingConsent(true)}
                        className="text-xs font-extrabold text-[#7C3AED] hover:underline cursor-pointer"
                      >
                        Edit ›
                      </button>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 text-xs text-[#0F172A] dark:text-slate-200">
                      {consentInfo.teacherInstructions ||
                        'No special dismissal instructions added yet.'}
                    </div>
                  </div>

                  {/* Authorized Pickup Guardians Card */}
                  <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                        AUTHORIZED PICKUP GUARDIANS ({consentInfo.authorizedPickups.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingConsent(true)}
                        className="text-xs font-extrabold text-[#7C3AED] hover:underline cursor-pointer"
                      >
                        Manage ›
                      </button>
                    </div>

                    {(consentInfo.authorizedPickups.length > 0
                      ? consentInfo.authorizedPickups
                      : [
                          {
                            id: 'primary',
                            name: activeChild.parentName || 'Primary Parent',
                            relationship: 'Parent' as const,
                            phone: activeChild.parentPhone || '',
                          },
                        ]
                    ).map((g) => (
                      <div
                        key={g.id}
                        className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 flex items-center gap-3"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#EDE9FE] text-[#7C3AED] font-extrabold text-sm flex items-center justify-center shrink-0">
                          {g.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                            {g.name}{' '}
                            <span className="text-xs font-semibold text-[#059669]">
                              ({g.relationship})
                            </span>
                          </p>
                          {g.phone && (
                            <p className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {g.phone}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  {/* Edit Consent Form */}
                  <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
                        1. RELEASE PERMISSIONS
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingConsent(false)}
                        className="text-xs font-bold text-slate-500 hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <label className="flex items-start gap-2.5 text-xs text-[#0F172A] dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={canLeaveClass}
                        onChange={(e) => setCanLeaveClass(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span>Leave Classroom Alone — Child may exit classroom independently</span>
                    </label>
                    <label className="flex items-start gap-2.5 text-xs text-[#0F172A] dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={canLeavePremises}
                        onChange={(e) => setCanLeavePremises(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span>Leave Church Premises Alone — Child may exit premises unaccompanied</span>
                    </label>
                    <textarea
                      rows={2}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Special dismissal or teacher instructions..."
                      className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-xl"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingConsent(false)}
                        disabled={saving}
                        className="px-4 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#0F172A] dark:text-white cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveConsent}
                        disabled={saving}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Save Consent &amp; Safety
                      </button>
                    </div>
                  </div>

                  {/* Authorized Pickups Editor */}
                  <div className="rounded-2xl bg-white dark:bg-[#131C27] border border-[#EBE6DC] dark:border-[#222F3E] p-4 space-y-3 shadow-xs">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
                      2. AUTHORIZED PICKUP PERSONS ({(activeChild.guardians || []).length})
                    </p>
                    <div className="space-y-2">
                      {(activeChild.guardians || []).map((g) => (
                        <div
                          key={g.id}
                          className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#EBE6DC] dark:border-slate-700 flex items-center justify-between"
                        >
                          <div>
                            <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                              {g.name}{' '}
                              <span className="text-xs font-medium text-emerald-600">
                                ({g.relationship})
                              </span>
                            </p>
                            <p className="text-xs text-slate-500">{g.phone}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveGuardian(g.id)}
                            className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={handleAddGuardian}
                      className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 space-y-2.5"
                    >
                      <p className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                        Add Authorized Pickup Person
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          value={gName}
                          onChange={(e) => setGName(e.target.value)}
                          placeholder="Full name"
                          className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl"
                        />
                        <select
                          value={gRel}
                          onChange={(e) =>
                            setGRel(e.target.value as AuthorizedGuardian['relationship'])
                          }
                          className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl"
                        >
                          <option value="Mother">Mother</option>
                          <option value="Father">Father</option>
                          <option value="Grandmother">Grandmother</option>
                          <option value="Grandfather">Grandfather</option>
                          <option value="Aunt">Aunt</option>
                          <option value="Uncle">Uncle</option>
                          <option value="Guardian">Guardian</option>
                        </select>
                        <input
                          type="text"
                          required
                          value={gPhone}
                          onChange={(e) => setGPhone(e.target.value)}
                          placeholder="Phone number"
                          className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Guardian
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   2. PRINTABLE KINGDOM CERTIFICATE MODAL
   ─────────────────────────────────────────────────────────────── */
export function KidsCertificateModal({
  data,
  onClose,
}: {
  data: KidsCertificateData | null;
  onClose: () => void;
}) {
  if (!data) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between print:hidden">
          <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" /> Printable Kingdom Certificate
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-10 bg-[#FFFCF3]">
          <div className="border-[6px] border-double border-amber-500 rounded-2xl p-6 sm:p-10 text-center space-y-5 bg-white shadow-inner">
            <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-amber-700">
              {data.churchName} • Rhema Kids Ministry
            </p>
            <div className="text-4xl">🏆</div>
            <h2 className="text-2xl sm:text-3xl font-serif font-extrabold text-[#14332C]">
              Certificate of Achievement
            </h2>
            <p className="text-xs text-slate-500 uppercase tracking-widest">
              This is proudly presented to
            </p>
            <div className="py-2 border-b-2 border-amber-300 max-w-md mx-auto">
              <p className="text-2xl sm:text-3xl font-black text-amber-700">{data.childName}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {data.childId} • {data.tierOrHouse}
              </p>
            </div>
            <p className="text-sm font-bold text-slate-800">{data.eventName}</p>
            {data.eventNameTelugu && (
              <p className="text-xs text-amber-900">{data.eventNameTelugu}</p>
            )}
            <p className="text-xs italic text-slate-600 max-w-lg mx-auto">
              &ldquo;{data.verse}&rdquo;
            </p>

            <div className="grid grid-cols-3 gap-4 pt-6 text-xs text-slate-700">
              <div>
                <div className="border-t border-slate-300 pt-1.5 font-bold">{data.directorName}</div>
                <div className="text-[10px] text-slate-500">
                  {data.directorTitle || 'Ministry Director'}
                </div>
              </div>
              <div>
                <div className="border-t border-slate-300 pt-1.5 font-bold">{data.dateIssued}</div>
                <div className="text-[10px] text-slate-500">{data.academicYear}</div>
              </div>
              <div>
                <div className="border-t border-slate-300 pt-1.5 font-bold">{data.pastorName}</div>
                <div className="text-[10px] text-slate-500">{data.pastorTitle || 'Senior Pastor'}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   3. TEACHER / STAFF CHECK-IN & CUSTODY KIOSK MODAL
   ─────────────────────────────────────────────────────────────── */
export function KidsTeacherKioskModal({
  open,
  onClose,
  churchId,
  allChildren,
  teachers,
  activeSession,
  staffMemberId,
  staffName,
  onOpenEnroll,
  onToast,
}: {
  open: boolean;
  onClose: () => void;
  churchId: string;
  allChildren: ChildRecord[];
  teachers: KidsTeacherRecord[];
  activeSession: KidsAttendanceSession | null;
  staffMemberId: string;
  staffName: string;
  onOpenEnroll: () => void;
  onToast?: (msg: string) => void;
}) {
  const [mode, setMode] = useState<'pin_pad' | 'roster'>('pin_pad');
  const [pin, setPin] = useState('');
  const [verifiedTeacher, setVerifiedTeacher] = useState<KidsTeacherRecord | null>(null);
  const [search, setSearch] = useState('');
  const [pickupCodeInput, setPickupCodeInput] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!open) return null;

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    const match = await verifyTeacherPin(churchId, pin.trim());
    if (!match) {
      onToast?.('Invalid 4-digit teacher PIN. Check Safeguarding directory.');
      return;
    }
    const res = await teacherCheckIn(churchId, {
      teacher: match,
      method: 'pin',
      programSessionId: activeSession?.id,
      programType: activeSession?.programType,
      programTitle: activeSession?.programTitle,
    });
    setVerifiedTeacher(match);
    setMode('roster');
    onToast?.(
      res.alreadyCheckedIn
        ? `Welcome back, ${match.name}! Already clocked in for today.`
        : `${match.name} clocked in successfully!`
    );
  };

  const handleChildCheckIn = async (child: ChildRecord) => {
    setBusyId(child.id);
    try {
      const res = await checkInChild(churchId, {
        child,
        checkedInByMemberId: verifiedTeacher?.id || staffMemberId,
        checkedInByName: verifiedTeacher?.name || staffName || 'Teacher Kiosk',
        method: 'manual',
        programSessionId: activeSession?.id,
        programType: activeSession?.programType,
        programTitle: activeSession?.programTitle,
        teacherName: verifiedTeacher?.name || staffName,
      });
      onToast?.(`${child.fullName} checked in! Pickup Code: ${res.pickupCode}`);
    } catch (err: any) {
      onToast?.(err?.message || 'Check-in failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleChildCheckOut = async (child: ChildRecord) => {
    setBusyId(child.id);
    try {
      await checkOutChild(churchId, {
        child,
        pickupCodeEntered: pickupCodeInput[child.id] || '',
        pickedUpByName: child.parentName || 'Parent',
        verifiedByTeacherId: verifiedTeacher?.id || staffMemberId,
        bypassCodeCheck: !pickupCodeInput[child.id],
      });
      onToast?.(`${child.fullName} safely checked out.`);
    } catch (err: any) {
      onToast?.(err?.message || 'Check-out failed');
    } finally {
      setBusyId(null);
    }
  };

  const filteredChildren = allChildren.filter(
    (c) =>
      !search.trim() ||
      c.fullName.toLowerCase().includes(search.toLowerCase()) ||
      (c.childId || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.activePickupCode || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-[#14332C] to-[#1D4B41] text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base sm:text-lg">
              Rhema Kids Teacher &amp; Volunteer Kiosk
            </h3>
            <p className="text-xs text-emerald-100">
              {activeSession
                ? `${activeSession.programTitle} (${activeSession.date})`
                : 'Sunday School Check-In Desk'}
              {verifiedTeacher ? ` • Signed in: ${verifiedTeacher.name}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setMode('pin_pad')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                mode === 'pin_pad'
                  ? 'bg-[#14332C] text-white'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" /> Teacher PIN Clock-In
            </button>
            <button
              type="button"
              onClick={() => setMode('roster')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                mode === 'roster'
                  ? 'bg-[#14332C] text-white'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" /> Check-In / Pick-Up Roster ({allChildren.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenEnroll();
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
          >
            <UserPlus className="w-3.5 h-3.5" /> Direct Enroll
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {mode === 'pin_pad' ? (
            <div className="max-w-sm mx-auto py-4 space-y-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                <KeyRound className="w-7 h-7" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900">Faculty 4-Digit PIN Clock-In</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your assigned 4-digit PIN (e.g. 1001–1005) to record teacher attendance and
                  unlock fast classroom check-in.
                </p>
              </div>
              <form onSubmit={handleVerifyPin} className="space-y-3">
                <input
                  type="password"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter 4-digit PIN"
                  className="w-full text-center text-2xl font-bold tracking-[0.4em] px-4 py-3 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-[#14332C] hover:bg-[#1D4B41] text-white text-sm font-bold shadow"
                >
                  Verify PIN &amp; Clock In
                </button>
              </form>
              {teachers.length > 0 && (
                <p className="text-[11px] text-slate-400">
                  {teachers.length} verified teachers registered in Safeguarding Directory
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search child name, KID-ID, or Pickup Code (RK-...)..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-2.5">
                {filteredChildren.map((c) => {
                  const isIn = c.custodyStatus === 'checked_in';
                  return (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 font-bold flex items-center justify-center overflow-hidden shrink-0">
                          {c.photoUrl ? (
                            <img src={c.photoUrl} alt={c.fullName} className="w-full h-full object-cover" />
                          ) : (
                            c.firstName?.[0] || 'K'
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {c.fullName}{' '}
                            <span className="text-xs font-normal text-slate-500">({c.age}y)</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {c.assignedClassName} • {c.childId}
                            {isIn && c.activePickupCode ? (
                              <span className="ml-2 font-bold text-emerald-700">
                                Code: {c.activePickupCode}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isIn ? (
                          <>
                            <input
                              type="text"
                              placeholder="RK-XXXX (opt)"
                              value={pickupCodeInput[c.id] || ''}
                              onChange={(e) =>
                                setPickupCodeInput((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
                                }))
                              }
                              className="w-28 px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl"
                            />
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => handleChildCheckOut(c)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
                            >
                              <LogOut className="w-3.5 h-3.5" /> Check Out
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => handleChildCheckIn(c)}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Check In
                          </button>
                        )}
                      </div>
                    </div>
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
