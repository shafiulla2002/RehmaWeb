'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  Trash2,
  Plus,
  ShieldAlert,
  UserCheck,
  LogOut,
  ArrowUpRight,
  Trophy,
  Download,
  Award,
  KeyRound,
  BookOpen,
  HelpCircle,
  Music,
  Calendar,
} from 'lucide-react';
import {
  ChildRecord,
  KidsAttendanceLogRecord,
  KidsAttendanceSession,
  KidsBibleStory,
  KidsCertificateSettings,
  KidsClassRecord,
  KidsClassTier,
  KidsCurriculumLesson,
  KidsProgramType,
  KidsQuiz,
  KidsTeacherAttendanceRecord,
  KidsTeacherRecord,
  KidsTeacherRole,
  KidsVBSEventRecord,
  KidsWorshipSong,
  KIDS_PROGRAM_LABELS,
  getRecommendedClassTier,
  resolveChildConsentInfo,
} from '@/types/kids';
import {
  bulkPromoteChildren,
  checkInChild,
  checkOutChild,
  checkPromotionEligibility,
  createKidsClass,
  createProgramSession,
  deleteChild,
  deleteCurriculumLesson,
  deleteKidsClass,
  deleteProgramSession,
  deleteQuiz,
  deleteSong,
  deleteStory,
  deleteTeacher,
  saveCertificateSettings,
  saveCurriculumLesson,
  saveQuiz,
  saveSong,
  saveStory,
  saveTeacher,
  saveVBSEventDetails,
  toggleEmergencyHold,
  updateKidsClass,
  updateProgramSession,
  updateVBSHouseScore,
} from '@/lib/kidsService';

/* ───────────────────────────────────────────────────────────────
   1. PROGRAM SESSION CREATE / EDIT MODAL
   ─────────────────────────────────────────────────────────────── */
export function AdminSessionModal({
  open,
  onClose,
  churchId,
  editingSession,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  churchId: string;
  editingSession?: KidsAttendanceSession | null;
  onSaved: (msg: string) => void;
}) {
  const [programType, setProgramType] = useState<KidsProgramType>('sunday_school');
  const [programTitle, setProgramTitle] = useState('Sunday School');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('09:30 AM');
  const [endTime, setEndTime] = useState('11:30 AM');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingSession) {
      setProgramType(editingSession.programType || 'sunday_school');
      setProgramTitle(editingSession.programTitle || 'Sunday School');
      setDate(editingSession.date || new Date().toISOString().split('T')[0]);
      setStartTime(editingSession.startTime || '09:30 AM');
      setEndTime(editingSession.endTime || '11:30 AM');
      setDescription(editingSession.description || '');
    } else {
      setProgramType('sunday_school');
      setProgramTitle('Sunday School');
      setDate(new Date().toISOString().split('T')[0]);
      setStartTime('09:30 AM');
      setEndTime('11:30 AM');
      setDescription('');
    }
  }, [open, editingSession]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingSession) {
        await updateProgramSession(churchId, editingSession.id, {
          programType,
          programTitle,
          date,
          startTime,
          endTime,
          description,
        });
        onSaved('Program session updated.');
      } else {
        await createProgramSession(churchId, {
          programType,
          programTitle,
          date,
          startTime,
          endTime,
          description,
          status: 'active',
        });
        onSaved('New program session started.');
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#14332C] text-white flex items-center justify-between">
          <h3 className="font-bold text-base">
            {editingSession ? 'Edit Program Session' : 'Create Kids Program Session'}
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Program Type</label>
            <select
              value={programType}
              onChange={(e) => {
                const pt = e.target.value as KidsProgramType;
                setProgramType(pt);
                if (!editingSession) setProgramTitle(KIDS_PROGRAM_LABELS[pt]);
              }}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
            >
              {Object.entries(KIDS_PROGRAM_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Session Title *</label>
            <input
              type="text"
              required
              value={programTitle}
              onChange={(e) => setProgramTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Start</label>
              <input
                type="text"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">End</label>
              <input
                type="text"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            {editingSession && (
              <button
                type="button"
                onClick={async () => {
                  await deleteProgramSession(churchId, editingSession.id);
                  onSaved('Session deleted.');
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold mr-auto"
              >
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#14332C] text-white text-xs font-bold"
            >
              {saving ? 'Saving...' : 'Save Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   2. CLASS CREATE / EDIT MODAL
   ─────────────────────────────────────────────────────────────── */
export function AdminClassModal({
  open,
  onClose,
  churchId,
  editingClass,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  churchId: string;
  editingClass?: KidsClassRecord | null;
  onSaved: (msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [tier, setTier] = useState<KidsClassTier>('primary');
  const [minAge, setMinAge] = useState(6);
  const [maxAge, setMaxAge] = useState(8);
  const [roomNumber, setRoomNumber] = useState('Room 201');
  const [maxCapacity, setMaxCapacity] = useState(25);
  const [leadTeacherName, setLeadTeacherName] = useState('');
  const [leadTeacherPhone, setLeadTeacherPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingClass) {
      setName(editingClass.name);
      setTier(editingClass.tier);
      setMinAge(editingClass.ageRange?.min ?? 0);
      setMaxAge(editingClass.ageRange?.max ?? 17);
      setRoomNumber(editingClass.roomNumber || '');
      setMaxCapacity(editingClass.maxCapacity || 25);
      setLeadTeacherName(editingClass.leadTeacherName || '');
      setLeadTeacherPhone(editingClass.leadTeacherPhone || '');
    } else {
      setName('');
      setTier('primary');
      setMinAge(6);
      setMaxAge(8);
      setRoomNumber('Room 201');
      setMaxCapacity(25);
      setLeadTeacherName('');
      setLeadTeacherPhone('');
    }
  }, [open, editingClass]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Partial<KidsClassRecord> = {
        name: name.trim(),
        tier,
        ageRange: { min: Number(minAge), max: Number(maxAge) },
        roomNumber: roomNumber.trim(),
        maxCapacity: Number(maxCapacity),
        leadTeacherName: leadTeacherName.trim() || 'Faculty',
        leadTeacherPhone: leadTeacherPhone.trim(),
        isActive: true,
      };
      if (editingClass) {
        await updateKidsClass(churchId, editingClass.id, payload);
        onSaved(`Class "${name}" updated.`);
      } else {
        await createKidsClass(churchId, payload);
        onSaved(`Class "${name}" created.`);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#14332C] text-white flex items-center justify-between">
          <h3 className="font-bold text-base">
            {editingClass ? `Edit ${editingClass.name}` : 'Create Sunday School Class'}
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Classroom Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Primary Stars"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Age Tier</label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as KidsClassTier)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              >
                <option value="nursery">Nursery</option>
                <option value="beginners">Beginners</option>
                <option value="primary">Primary</option>
                <option value="junior">Junior</option>
                <option value="teens">Teens</option>
                <option value="mixed">Mixed (All Ages)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Room Number</label>
              <input
                type="text"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Min Age</label>
              <input
                type="number"
                value={minAge}
                onChange={(e) => setMinAge(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Max Age</label>
              <input
                type="number"
                value={maxAge}
                onChange={(e) => setMaxAge(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Capacity</label>
              <input
                type="number"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lead Teacher Name</label>
              <input
                type="text"
                value={leadTeacherName}
                onChange={(e) => setLeadTeacherName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Teacher Phone</label>
              <input
                type="text"
                value={leadTeacherPhone}
                onChange={(e) => setLeadTeacherPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            {editingClass && (
              <button
                type="button"
                onClick={async () => {
                  await deleteKidsClass(churchId, editingClass.id);
                  onSaved('Class deleted.');
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold mr-auto"
              >
                Delete Class
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#14332C] text-white text-xs font-bold"
            >
              {saving ? 'Saving...' : 'Save Class'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   3. CHILD INSPECTOR MODAL
   ─────────────────────────────────────────────────────────────── */
export function AdminChildInspectorModal({
  child,
  onClose,
  churchId,
  adminId,
  adminName,
  activeSession,
  onEdit,
  onPrintCert,
  onToast,
}: {
  child: ChildRecord | null;
  onClose: () => void;
  churchId: string;
  adminId: string;
  adminName: string;
  activeSession: KidsAttendanceSession | null;
  onEdit: (c: ChildRecord) => void;
  onPrintCert: (c: ChildRecord) => void;
  onToast: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!child) return null;

  const consent = resolveChildConsentInfo(child);
  const isIn = child.custodyStatus === 'checked_in';
  const isHold = child.custodyStatus === 'emergency_hold';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-[#14332C] to-emerald-800 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base sm:text-lg">{child.fullName}</h3>
            <p className="text-xs text-emerald-100">
              {child.childId} • {child.assignedClassName} • {child.age} yrs
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          {/* Status & Quick Custody */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-500">Custody Status</p>
              <p className="font-extrabold text-slate-900">
                {isIn
                  ? `Checked In (Code: ${child.activePickupCode})`
                  : isHold
                  ? 'EMERGENCY HOLD'
                  : 'Checked Out'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isIn ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await checkOutChild(churchId, {
                        child,
                        pickedUpByName: child.parentName || 'Parent',
                        bypassCodeCheck: true,
                      });
                      onToast(`${child.fullName} checked out.`);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" /> Check Out
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || isHold}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const res = await checkInChild(churchId, {
                        child,
                        checkedInByMemberId: adminId,
                        checkedInByName: adminName,
                        method: 'manual',
                        programSessionId: activeSession?.id,
                        programType: activeSession?.programType,
                        programTitle: activeSession?.programTitle,
                      });
                      onToast(`Checked in! Pickup Code: ${res.pickupCode}`);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-40"
                >
                  <UserCheck className="w-3.5 h-3.5" /> Check In
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await toggleEmergencyHold(churchId, child.id, !isHold);
                    onToast(isHold ? 'Emergency hold lifted.' : 'Emergency custody hold activated!');
                  } finally {
                    setBusy(false);
                  }
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  isHold
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-700 hover:bg-red-200'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                {isHold ? 'Release Hold' : 'Emergency Hold'}
              </button>
            </div>
          </div>

          {/* Household & Consent */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1">
              <p className="font-bold text-slate-500 uppercase text-[10px]">Primary Parent</p>
              <p className="font-bold text-slate-900">{child.parentName}</p>
              <p className="text-slate-600">{child.parentPhone || 'No phone'}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1">
              <p className="font-bold text-slate-500 uppercase text-[10px]">Parent Consent</p>
              <p className="font-bold text-slate-900">{consent.status.replace('_', ' ')}</p>
              <p className="text-slate-600">
                Indep. Leave Class: {consent.canLeaveClassroomIndependently ? 'Yes' : 'No'}
              </p>
            </div>
          </div>

          {/* Medical */}
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
            <p className="font-bold text-rose-900">Medical &amp; Allergy Safety</p>
            <p className="text-rose-800">
              Allergies:{' '}
              {child.medical?.allergiesList?.length
                ? child.medical.allergiesList.join(', ')
                : 'None reported'}{' '}
              • Blood Group: {child.medical?.bloodGroup || 'N/A'}
            </p>
            {child.medical?.medicalAlertNotes && (
              <p className="text-rose-900">{child.medical.medicalAlertNotes}</p>
            )}
          </div>

          {/* Guardians */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase text-slate-500">
              Authorized Pickups ({child.guardians?.length || 0})
            </p>
            {(child.guardians || []).map((g) => (
              <div
                key={g.id}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs"
              >
                <span className="font-bold text-slate-800">
                  {g.name} ({g.relationship})
                </span>
                <span className="text-slate-500">{g.phone}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={async () => {
              await deleteChild(churchId, child.id);
              onToast(`${child.fullName} removed from roster.`);
              onClose();
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove Child
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onPrintCert(child);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold"
            >
              <Award className="w-3.5 h-3.5" /> Certificate
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(child);
              }}
              className="px-4 py-2 rounded-xl bg-[#14332C] text-white text-xs font-bold"
            >
              Edit Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   4. PROMOTION ELIGIBILITY WIZARD MODAL
   ─────────────────────────────────────────────────────────────── */
export function AdminPromotionModal({
  open,
  onClose,
  churchId,
  childrenList,
  adminId,
  onToast,
}: {
  open: boolean;
  onClose: () => void;
  churchId: string;
  childrenList: ChildRecord[];
  adminId: string;
  onToast: (msg: string) => void;
}) {
  const [promoting, setPromoting] = useState(false);
  if (!open) return null;

  const candidates = checkPromotionEligibility(childrenList);

  const handleBulkPromote = async () => {
    setPromoting(true);
    try {
      const res = await bulkPromoteChildren(churchId, candidates, adminId);
      onToast(`Successfully promoted ${res.promotedCount} children to age-matched classrooms!`);
      onClose();
    } finally {
      setPromoting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-700 to-violet-700 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">Age-Based Class Promotion Wizard</h3>
            <p className="text-xs text-indigo-100">
              Automatically identifies children ready for the next Sunday School tier
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1 space-y-3">
          {candidates.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="font-bold text-slate-800">All Children Are Up-to-Date!</p>
              <p className="text-xs text-slate-500">
                Every child is already placed in the classroom tier matching their current age.
              </p>
            </div>
          ) : (
            candidates.map((item) => (
              <div
                key={item.child.id}
                className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-slate-900 text-sm">
                    {item.child.fullName} ({item.currentAge} yrs)
                  </p>
                  <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5">
                    <span>{item.currentClassName}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="font-bold text-indigo-700">{item.recommendedClassName}</span>
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
          >
            Close
          </button>
          {candidates.length > 0 && (
            <button
              type="button"
              disabled={promoting}
              onClick={handleBulkPromote}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              {promoting ? 'Promoting...' : `Promote All (${candidates.length})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   5. TEACHERS & SAFEGUARDING DIRECTORY MODAL
   ─────────────────────────────────────────────────────────────── */
export function AdminTeachersModal({
  open,
  onClose,
  churchId,
  teachers,
  todayTeacherAttendance,
  onToast,
}: {
  open: boolean;
  onClose: () => void;
  churchId: string;
  teachers: KidsTeacherRecord[];
  todayTeacherAttendance: KidsTeacherAttendanceRecord[];
  onToast: (msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<KidsTeacherRole>('lead_teacher');
  const [tier, setTier] = useState<KidsClassTier>('primary');
  const [pinCode, setPinCode] = useState('');
  const [safeguardingStatus, setSafeguardingStatus] =
    useState<KidsTeacherRecord['safeguardingStatus']>('verified');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const clockedInIds = new Set(todayTeacherAttendance.map((a) => a.teacherDocId));

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const rec = getRecommendedClassTier(
        tier === 'nursery' ? 1 : tier === 'beginners' ? 4 : tier === 'primary' ? 7 : tier === 'junior' ? 10 : 14
      );
      await saveTeacher(churchId, {
        name: name.trim(),
        phone: phone.trim(),
        role,
        assignedClassTier: tier,
        assignedClassName: rec.displayName,
        roomNumber: rec.roomDefault,
        pinCode: pinCode.trim() || undefined,
        safeguardingStatus,
        backgroundCheckPassed: safeguardingStatus === 'verified',
      });
      setName('');
      setPhone('');
      setPinCode('');
      onToast('Teacher added to safeguarding directory.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-[#14332C] text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">Teachers, Safeguarding &amp; Kiosk PINs</h3>
            <p className="text-xs text-emerald-100">
              {clockedInIds.size} of {teachers.length} teachers clocked in today
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          <form
            onSubmit={handleAddTeacher}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              + Add Teacher / Volunteer
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                maxLength={4}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="4-digit PIN (auto if blank)"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as KidsTeacherRole)}
                className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-xl"
              >
                <option value="lead_teacher">Lead Teacher</option>
                <option value="assistant_teacher">Assistant</option>
                <option value="volunteer">Volunteer</option>
                <option value="director">Director</option>
              </select>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as KidsClassTier)}
                className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-xl"
              >
                <option value="nursery">Nursery</option>
                <option value="beginners">Beginners</option>
                <option value="primary">Primary</option>
                <option value="junior">Junior</option>
                <option value="teens">Teens</option>
                <option value="mixed">Mixed</option>
              </select>
              <select
                value={safeguardingStatus}
                onChange={(e) =>
                  setSafeguardingStatus(e.target.value as KidsTeacherRecord['safeguardingStatus'])
                }
                className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-xl"
              >
                <option value="verified">Verified</option>
                <option value="pending">Pending</option>
                <option value="in_review">In Review</option>
              </select>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Staff
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {teachers.map((t) => {
              const clockedIn = clockedInIds.has(t.id);
              return (
                <div
                  key={t.id}
                  className="p-3.5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm text-slate-900">{t.name}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          t.safeguardingStatus === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t.safeguardingStatus}
                      </span>
                      {clockedIn && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800">
                          Clocked In Today
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.assignedClassName} • PIN: <span className="font-bold">{t.pinCode}</span> •{' '}
                      {t.phone}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {t.safeguardingStatus !== 'verified' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await saveTeacher(churchId, {
                            id: t.id,
                            safeguardingStatus: 'verified',
                            backgroundCheckPassed: true,
                          });
                          onToast(`${t.name} marked safeguarding verified.`);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-bold"
                      >
                        Verify
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteTeacher(churchId, t.id);
                        onToast('Teacher removed.');
                      }}
                      className="p-2 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   6. VBS HOUSE CUP & CERTIFICATE SETTINGS MODAL
   ─────────────────────────────────────────────────────────────── */
export function AdminVBSAndCertModal({
  open,
  onClose,
  churchId,
  vbsEvent,
  certSettings,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  churchId: string;
  vbsEvent: KidsVBSEventRecord | null;
  certSettings: KidsCertificateSettings | null;
  onSaved: (msg: string) => void;
}) {
  const [dirName, setDirName] = useState(certSettings?.directorName || '');
  const [pastorName, setPastorName] = useState(certSettings?.pastorName || '');
  const [churchName, setChurchName] = useState(certSettings?.churchName || '');
  const [vbsTitle, setVbsTitle] = useState(vbsEvent?.title || '');

  useEffect(() => {
    if (!open) return;
    setDirName(certSettings?.directorName || 'Sis. Jayanthi Admin');
    setPastorName(certSettings?.pastorName || 'Rev. Dr. Pramod');
    setChurchName(certSettings?.churchName || 'Rhema Christian Ministry');
    setVbsTitle(vbsEvent?.title || 'VBS 2026: Kingdom Champions!');
  }, [open, certSettings, vbsEvent]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-gradient-to-r from-purple-700 to-indigo-700 text-white flex items-center justify-between">
          <h3 className="font-bold text-base">VBS House Cup &amp; Certificate Settings</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {vbsEvent && (
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" /> Live VBS House Scores
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={vbsTitle}
                  onChange={(e) => setVbsTitle(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs bg-white border border-purple-200 rounded-xl"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await saveVBSEventDetails(churchId, vbsEvent.id, { title: vbsTitle });
                    onSaved('VBS event title updated.');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-purple-700 text-white text-xs font-bold"
                >
                  Save Title
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(vbsEvent.houses || []).map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl bg-white border flex items-center justify-between"
                    style={{ borderColor: h.color }}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{h.name}</p>
                      <p className="text-lg font-black" style={{ color: h.color }}>
                        {h.score} pts
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => updateVBSHouseScore(churchId, vbsEvent.id, h.id, -10)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold"
                      >
                        -10
                      </button>
                      <button
                        type="button"
                        onClick={() => updateVBSHouseScore(churchId, vbsEvent.id, h.id, 10)}
                        className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        onClick={() => updateVBSHouseScore(churchId, vbsEvent.id, h.id, 25)}
                        className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold"
                      >
                        +25
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Certificate Signatories */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
              <Award className="w-4 h-4" /> Printable Certificate Leadership Names
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Church Name</label>
                <input
                  type="text"
                  value={churchName}
                  onChange={(e) => setChurchName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Kids Director</label>
                <input
                  type="text"
                  value={dirName}
                  onChange={(e) => setDirName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Senior Pastor</label>
                <input
                  type="text"
                  value={pastorName}
                  onChange={(e) => setPastorName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await saveCertificateSettings(churchId, {
                  churchName,
                  directorName: dirName,
                  pastorName,
                });
                onSaved('Certificate leadership details saved.');
              }}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
            >
              Save Certificate Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   7. LEARNING CONTENT STUDIO MODAL (STORIES, QUIZZES, SONGS, CURRICULUM)
   ─────────────────────────────────────────────────────────────── */
export function AdminContentModal({
  open,
  onClose,
  churchId,
  stories,
  quizzes,
  songs,
  lessons,
  onToast,
}: {
  open: boolean;
  onClose: () => void;
  churchId: string;
  stories: KidsBibleStory[];
  quizzes: KidsQuiz[];
  songs: KidsWorshipSong[];
  lessons: KidsCurriculumLesson[];
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'stories' | 'quizzes' | 'songs' | 'curriculum'>('stories');

  // Story form
  const [stTitle, setStTitle] = useState('');
  const [stTitleTe, setStTitleTe] = useState('');
  const [stRef, setStRef] = useState('');
  const [stSummary, setStSummary] = useState('');

  // Song form
  const [sgTitle, setSgTitle] = useState('');
  const [sgTitleTe, setSgTitleTe] = useState('');
  const [sgYtId, setSgYtId] = useState('');
  const [sgLyricsEn, setSgLyricsEn] = useState('');

  // Quiz form
  const [qzTitle, setQzTitle] = useState('');
  const [qzRef, setQzRef] = useState('');
  const [qzQ, setQzQ] = useState('');
  const [qzOpts, setQzOpts] = useState('Answer A, Answer B, Answer C, Answer D');
  const [qzCorrectIdx, setQzCorrectIdx] = useState(0);

  // Custom lesson form
  const [lsTitle, setLsTitle] = useState('');
  const [lsRef, setLsRef] = useState('');
  const [lsBigIdea, setLsBigIdea] = useState('');
  const [lsVerse, setLsVerse] = useState('');
  const [lsDate, setLsDate] = useState(new Date().toISOString().split('T')[0]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-[#14332C] text-white flex items-center justify-between">
          <h3 className="font-bold text-base">Learning Content &amp; Curriculum Studio</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex gap-1.5 overflow-x-auto">
          {[
            { id: 'stories' as const, label: `Stories (${stories.length})`, icon: BookOpen },
            { id: 'quizzes' as const, label: `Quizzes (${quizzes.length})`, icon: HelpCircle },
            { id: 'songs' as const, label: `Songs (${songs.length})`, icon: Music },
            { id: 'curriculum' as const, label: `Lessons (${lessons.length})`, icon: Calendar },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  tab === t.id ? 'bg-[#14332C] text-white' : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {tab === 'stories' && (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveStory(churchId, {
                    title: stTitle,
                    titleTelugu: stTitleTe,
                    scriptureRef: stRef,
                    summary: stSummary,
                    pages: [
                      {
                        pageNumber: 1,
                        heading: stTitle,
                        textEnglish: stSummary,
                        textTelugu: stTitleTe,
                        illustrationEmoji: '📖',
                      },
                    ],
                  });
                  setStTitle('');
                  setStTitleTe('');
                  setStRef('');
                  setStSummary('');
                  onToast('Bible story published!');
                }}
                className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2.5"
              >
                <p className="text-xs font-bold text-amber-900">+ Add Bilingual Bible Story</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Title (English)"
                    value={stTitle}
                    onChange={(e) => setStTitle(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl"
                  />
                  <input
                    placeholder="Title (Telugu)"
                    value={stTitleTe}
                    onChange={(e) => setStTitleTe(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl"
                  />
                  <input
                    required
                    placeholder="Scripture Ref (e.g. Luke 15)"
                    value={stRef}
                    onChange={(e) => setStRef(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Story summary / opening page..."
                  value={stSummary}
                  onChange={(e) => setStSummary(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                >
                  Publish Story
                </button>
              </form>
              <div className="space-y-2">
                {stories.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-2xl bg-white border border-slate-200 flex justify-between items-center"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{s.title}</p>
                      <p className="text-[11px] text-slate-500">{s.scriptureRef}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteStory(churchId, s.id).then(() => onToast('Story removed.'))}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'quizzes' && (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const opts = qzOpts
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  await saveQuiz(churchId, {
                    title: qzTitle,
                    scriptureRef: qzRef,
                    pointsReward: 50,
                    questions: [
                      {
                        id: `q_${Date.now()}`,
                        questionEnglish: qzQ,
                        questionTelugu: '',
                        options: opts,
                        correctIndex: Number(qzCorrectIdx),
                        explanation: `Scripture ref: ${qzRef}`,
                      },
                    ],
                  });
                  setQzTitle('');
                  setQzRef('');
                  setQzQ('');
                  onToast('Quiz published!');
                }}
                className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2.5"
              >
                <p className="text-xs font-bold text-indigo-900">+ Add Bible Quiz</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Quiz Title"
                    value={qzTitle}
                    onChange={(e) => setQzTitle(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-indigo-200 rounded-xl"
                  />
                  <input
                    required
                    placeholder="Scripture Reference"
                    value={qzRef}
                    onChange={(e) => setQzRef(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-indigo-200 rounded-xl"
                  />
                </div>
                <input
                  required
                  placeholder="Question 1"
                  value={qzQ}
                  onChange={(e) => setQzQ(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-indigo-200 rounded-xl"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Options comma-separated"
                    value={qzOpts}
                    onChange={(e) => setQzOpts(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-indigo-200 rounded-xl"
                  />
                  <input
                    type="number"
                    min={0}
                    max={3}
                    placeholder="Correct Index (0-3)"
                    value={qzCorrectIdx}
                    onChange={(e) => setQzCorrectIdx(Number(e.target.value))}
                    className="px-3 py-2 text-xs bg-white border border-indigo-200 rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                >
                  Publish Quiz
                </button>
              </form>
              <div className="space-y-2">
                {quizzes.map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-2xl bg-white border border-slate-200 flex justify-between items-center"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{q.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {q.questions?.length || 0} questions
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteQuiz(churchId, q.id).then(() => onToast('Quiz deleted.'))}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'songs' && (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveSong(churchId, {
                    title: sgTitle,
                    titleTelugu: sgTitleTe,
                    youtubeVideoId: sgYtId,
                    lyricsEnglish: sgLyricsEn,
                  });
                  setSgTitle('');
                  setSgTitleTe('');
                  setSgYtId('');
                  setSgLyricsEn('');
                  onToast('Worship song added!');
                }}
                className="p-4 rounded-2xl bg-pink-50/60 border border-pink-200 space-y-2.5"
              >
                <p className="text-xs font-bold text-pink-900">+ Add Action / Worship Song</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Song Title"
                    value={sgTitle}
                    onChange={(e) => setSgTitle(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-pink-200 rounded-xl"
                  />
                  <input
                    placeholder="Telugu Title"
                    value={sgTitleTe}
                    onChange={(e) => setSgTitleTe(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-pink-200 rounded-xl"
                  />
                  <input
                    placeholder="YouTube Video ID (e.g. owx3ao42kwI)"
                    value={sgYtId}
                    onChange={(e) => setSgYtId(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-pink-200 rounded-xl"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="English lyrics..."
                  value={sgLyricsEn}
                  onChange={(e) => setSgLyricsEn(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-pink-200 rounded-xl"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-pink-600 text-white text-xs font-bold"
                >
                  Save Song
                </button>
              </form>
              <div className="space-y-2">
                {songs.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-2xl bg-white border border-slate-200 flex justify-between items-center"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{s.title}</p>
                      <p className="text-[11px] text-slate-500">{s.duration}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteSong(churchId, s.id).then(() => onToast('Song deleted.'))}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'curriculum' && (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveCurriculumLesson(churchId, {
                    type: 'custom',
                    weekNumber: lessons.length + 1,
                    scheduledDate: lsDate,
                    quarter: 'Q1',
                    quarterTheme: 'Custom Weekly Lesson',
                    title: lsTitle,
                    titleTelugu: '',
                    scriptureRef: lsRef,
                    scriptureRefTelugu: '',
                    bigIdea: lsBigIdea,
                    bigIdeaTelugu: '',
                    memoryVerse: {
                      reference: lsRef,
                      referenceTelugu: '',
                      verseEnglish: lsVerse,
                      verseTelugu: '',
                    },
                    teacherPrep: { prayerFocus: '', prayerFocusTelugu: '', suppliesNeeded: [], schedule: [] },
                    academicYear: '2026-2027',
                  });
                  setLsTitle('');
                  setLsRef('');
                  setLsBigIdea('');
                  setLsVerse('');
                  onToast('Custom lesson saved!');
                }}
                className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5"
              >
                <p className="text-xs font-bold text-emerald-900">+ Add Custom Weekly Lesson</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Lesson Title"
                    value={lsTitle}
                    onChange={(e) => setLsTitle(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                  />
                  <input
                    required
                    placeholder="Scripture Reference"
                    value={lsRef}
                    onChange={(e) => setLsRef(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                  />
                  <input
                    type="date"
                    value={lsDate}
                    onChange={(e) => setLsDate(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                  />
                </div>
                <input
                  required
                  placeholder="Big Idea"
                  value={lsBigIdea}
                  onChange={(e) => setLsBigIdea(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                />
                <input
                  placeholder="Memory Verse Text"
                  value={lsVerse}
                  onChange={(e) => setLsVerse(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  Save Lesson
                </button>
              </form>
              <div className="space-y-2">
                {lessons.slice(0, 12).map((l) => (
                  <div
                    key={l.id}
                    className="p-3 rounded-2xl bg-white border border-slate-200 flex justify-between items-center"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Week {l.weekNumber}: {l.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {l.type === 'custom' ? `Custom • ${l.scheduledDate || ''}` : '52-Week Plan'} •{' '}
                        {l.scriptureRef}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCurriculumLesson(churchId, l.id).then(() => onToast('Lesson deleted.'))}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   8. ATTENDANCE REPORTS & CSV EXPORT MODAL
   ─────────────────────────────────────────────────────────────── */
export function AdminKidsReportsModal({
  open,
  onClose,
  childrenList,
  attendanceLogs,
  programSessions,
}: {
  open: boolean;
  onClose: () => void;
  childrenList: ChildRecord[];
  attendanceLogs: KidsAttendanceLogRecord[];
  programSessions: KidsAttendanceSession[];
}) {
  if (!open) return null;

  const downloadCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#14332C] text-white flex items-center justify-between">
          <h3 className="font-bold text-base">Rhema Kids Reports &amp; CSV Export</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <p className="text-xl font-black text-slate-900">{childrenList.length}</p>
              <p className="text-[11px] text-slate-500">Enrolled Kids</p>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p className="text-xl font-black text-emerald-700">{programSessions.length}</p>
              <p className="text-[11px] text-emerald-700">Program Sessions</p>
            </div>
            <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
              <p className="text-xl font-black text-indigo-700">{attendanceLogs.length}</p>
              <p className="text-[11px] text-indigo-700">Attendance Logs</p>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() =>
                downloadCsv('rhema-kids-roster.csv', [
                  ['Child ID', 'Full Name', 'Age', 'Gender', 'Class', 'Parent', 'Phone', 'Custody'],
                  ...childrenList.map((c) => [
                    c.childId,
                    c.fullName,
                    String(c.age),
                    c.gender,
                    c.assignedClassName || '',
                    c.parentName,
                    c.parentPhone,
                    c.custodyStatus,
                  ]),
                ])
              }
              className="w-full p-3.5 rounded-2xl bg-[#14332C] hover:bg-[#1D4B41] text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" /> Export Full Children Roster (CSV)
            </button>

            <button
              type="button"
              onClick={() =>
                downloadCsv('rhema-kids-attendance.csv', [
                  ['Date', 'Program', 'Child Name', 'Child ID', 'Class', 'Status'],
                  ...attendanceLogs.map((l) => [
                    l.sessionDate,
                    l.programTitle || 'Sunday School',
                    l.childName,
                    l.childId,
                    l.className || '',
                    l.status || 'present',
                  ]),
                ])
              }
              className="w-full p-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" /> Export Attendance Records (CSV)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
