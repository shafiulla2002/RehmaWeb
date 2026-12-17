'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  QrCode,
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
} from 'lucide-react';
import {
  AuthorizedGuardian,
  ChildRecord,
  KidsAttendanceSession,
  KidsCertificateData,
  KidsClassRecord,
  KidsProgramAttendanceEntry,
  KidsSessionRecord,
  KidsAttendanceLogRecord,
  KidsTeacherRecord,
  buildChildProgramAttendanceEntries,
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
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/* ───────────────────────────────────────────────────────────────
   1. PARENT ATTENDANCE, PICKUP CODE & SAFETY MANAGER MODAL
   ─────────────────────────────────────────────────────────────── */
export function KidsSafetyModal({
  open,
  initialTab = 'status',
  child,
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
  const [tab, setTab] = useState<'status' | 'history' | 'guardians' | 'consent'>(initialTab);
  const [gName, setGName] = useState('');
  const [gRel, setGRel] = useState<AuthorizedGuardian['relationship']>('Mother');
  const [gPhone, setGPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const consentInfo = resolveChildConsentInfo(child);
  const [canLeaveClass, setCanLeaveClass] = useState(consentInfo.canLeaveClassroomIndependently);
  const [canLeavePremises, setCanLeavePremises] = useState(
    consentInfo.canLeavePremisesIndependently
  );
  const [instructions, setInstructions] = useState(consentInfo.teacherInstructions);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (child) {
      const info = resolveChildConsentInfo(child);
      setCanLeaveClass(info.canLeaveClassroomIndependently);
      setCanLeavePremises(info.canLeavePremisesIndependently);
      setInstructions(info.teacherInstructions);
    }
  }, [child]);

  if (!open || !child) return null;

  const entries = buildChildProgramAttendanceEntries({
    child,
    programSessions,
    custodyRecords,
    attendanceLogs,
    classes,
    teachers,
  });

  const handleAddGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim() || !gPhone.trim()) return;
    setSaving(true);
    try {
      await addAuthorizedGuardian(
        churchId,
        child.id,
        {
          name: gName.trim(),
          relationship: gRel,
          phone: gPhone.trim(),
          isPrimaryContact: false,
          canPickup: true,
        },
        child.guardians || []
      );
      setGName('');
      setGPhone('');
      onToast?.('Authorized guardian added.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveGuardian = async (gid: string) => {
    if ((child.guardians || []).length <= 1) {
      onToast?.('At least one primary guardian must remain on file.');
      return;
    }
    await removeAuthorizedGuardian(churchId, child.id, gid, child.guardians || []);
    onToast?.('Guardian removed.');
  };

  const handleSaveConsent = async () => {
    setSaving(true);
    try {
      await confirmChildParentConsent(churchId, child.id, {
        confirmedByMemberId: parentMemberId,
        confirmedByName: parentName,
        canLeaveClassroomIndependently: canLeaveClass,
        canLeavePremisesIndependently: canLeavePremises,
        teacherInstructions: instructions,
      });
      onToast?.('Consent & dismissal permissions confirmed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHistory = async (entry: KidsProgramAttendanceEntry) => {
    await deleteChildAttendanceHistoryRecord(churchId, child.id, entry);
    onToast?.('Attendance record removed from history view.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#14332C] to-emerald-800 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base sm:text-lg">
              {child.fullName} — Safety &amp; Attendance
            </h3>
            <p className="text-xs text-emerald-100">
              {child.childId} • {child.assignedClassName || 'Sunday School'}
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

        {/* Subtabs */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex gap-1.5 overflow-x-auto">
          {[
            { id: 'status' as const, label: 'Pickup Pass', icon: QrCode },
            { id: 'history' as const, label: `History (${entries.length})`, icon: History },
            { id: 'guardians' as const, label: `Guardians (${child.guardians?.length || 0})`, icon: Users },
            { id: 'consent' as const, label: 'Consent & Safety', icon: ShieldCheck },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  tab === t.id
                    ? 'bg-[#14332C] text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {tab === 'status' && (
            <div className="space-y-4">
              {child.custodyStatus === 'checked_in' ? (
                <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-300 text-center space-y-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Currently Checked In
                  </span>
                  <p className="text-xs text-slate-600 font-semibold">
                    Present this security pickup code to the classroom teacher at dismissal:
                  </p>
                  <div className="inline-block px-8 py-4 rounded-2xl bg-white border-2 border-emerald-500 shadow-sm">
                    <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">
                      Active Pickup Code
                    </p>
                    <p className="text-3xl sm:text-4xl font-black tracking-[0.2em] text-[#14332C] mt-1">
                      {child.activePickupCode || 'RK-0000'}
                    </p>
                  </div>
                  <p className="text-xs text-emerald-900">
                    Classroom: <span className="font-bold">{child.assignedClassName}</span> • Check-in:{' '}
                    {formatTimestamp(child.lastCheckInAt)}
                  </p>
                </div>
              ) : child.custodyStatus === 'emergency_hold' ? (
                <div className="p-5 rounded-2xl bg-red-50 border border-red-300 flex items-center gap-3 text-red-900">
                  <AlertTriangle className="w-6 h-6 text-red-600 shrink-0" />
                  <div>
                    <p className="font-bold text-sm">Emergency Custody Hold Active</p>
                    <p className="text-xs">
                      Please contact the Children&apos;s Ministry Coordinator or church office immediately.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-800">
                    {child.firstName} is currently Checked Out
                  </p>
                  <p className="text-xs text-slate-500">
                    A live security pickup code (RK-XXXX) appears here automatically as soon as your
                    child is checked in at the classroom or kiosk.
                  </p>
                </div>
              )}

              {/* Medical Quick Alert */}
              {child.medical?.hasAllergies && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                  <span className="font-bold">Medical / Allergy Alert: </span>
                  {child.medical.allergiesList.join(', ')}
                  {child.medical.medicalAlertNotes ? ` — ${child.medical.medicalAlertNotes}` : ''}
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-3">
              {entries.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm">
                  No program attendance history recorded yet for {child.firstName}.
                </div>
              ) : (
                entries.map((entry) => {
                  const visual = getKidsProgramVisual(entry.programType);
                  const badgeCls =
                    entry.attendanceStatus === 'present'
                      ? 'bg-emerald-100 text-emerald-800'
                      : entry.attendanceStatus === 'checked_out'
                      ? 'bg-blue-100 text-blue-800'
                      : entry.attendanceStatus === 'absent'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-slate-100 text-slate-600';

                  return (
                    <div
                      key={entry.programSessionId}
                      className="p-3.5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm">{visual.emoji}</span>
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {entry.programTitle}
                          </p>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${badgeCls}`}>
                            {entry.attendanceStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {entry.date} • {entry.classroomName} • {entry.teacherName}
                        </p>
                        {(entry.checkInTime || entry.checkOutTime) && (
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            In: {formatTimestamp(entry.checkInTime)} • Out:{' '}
                            {formatTimestamp(entry.checkOutTime)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(entry)}
                        title="Remove from my view"
                        className="p-2 text-slate-400 hover:text-red-600 transition shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'guardians' && (
            <div className="space-y-4">
              <div className="space-y-2">
                {(child.guardians || []).map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-800">
                        {g.name}{' '}
                        <span className="text-xs font-medium text-emerald-700">
                          ({g.relationship})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">{g.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveGuardian(g.id)}
                      className="p-2 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddGuardian}
                className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5"
              >
                <p className="text-xs font-bold text-emerald-900">Add Authorized Pickup Person</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={gName}
                    onChange={(e) => setGName(e.target.value)}
                    placeholder="Full name"
                    className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                  />
                  <select
                    value={gRel}
                    onChange={(e) => setGRel(e.target.value as AuthorizedGuardian['relationship'])}
                    className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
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
                    className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Guardian
                </button>
              </form>
            </div>
          )}

          {tab === 'consent' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    Consent Status
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      consentInfo.isConfirmed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {consentInfo.isConfirmed ? 'Confirmed by Parent' : 'Pending Parent Review'}
                  </span>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canLeaveClass}
                    onChange={(e) => setCanLeaveClass(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>Child may exit classroom independently after service</span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canLeavePremises}
                    onChange={(e) => setCanLeavePremises(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>Child may leave church premises unaccompanied</span>
                </label>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Special pickup / teacher instructions..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                />
                <button
                  type="button"
                  onClick={handleSaveConsent}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14332C] hover:bg-[#1D4B41] text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" /> Confirm &amp; Save Consent
                </button>
              </div>
            </div>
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
