'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Upload,
  UserPlus,
  HeartPulse,
  ShieldCheck,
  Plus,
  Trash2,
  CheckCircle2,
  Sparkles,
  Search,
} from 'lucide-react';
import {
  AuthorizedGuardian,
  ChildRecord,
  KidsClassRecord,
  KidsClassTier,
  KidsGender,
  calculateChildAge,
  getRecommendedClassTier,
  isChildEligibleForClass,
} from '@/types/kids';
import {
  SimpleChurchMember,
  fetchChurchMembersForKids,
  registerChild,
  updateChildProfile,
  uploadKidsPhoto,
} from '@/lib/kidsService';

interface KidsEnrollModalProps {
  open: boolean;
  onClose: () => void;
  churchId: string;
  classes: KidsClassRecord[];
  parentMemberId: string;
  familyId: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string;
  editingChild?: ChildRecord | null;
  staffDirectMode?: boolean;
  enrollingStaffName?: string;
  enrollingStaffRole?: 'teacher' | 'admin';
  onSaved?: (msg: string) => void;
}

export function KidsEnrollModal({
  open,
  onClose,
  churchId,
  classes,
  parentMemberId,
  familyId,
  parentName,
  parentPhone,
  parentEmail,
  editingChild,
  staffDirectMode = false,
  enrollingStaffName,
  enrollingStaffRole = 'teacher',
  onSaved,
}: KidsEnrollModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('2018-06-15');
  const [gender, setGender] = useState<KidsGender>('male');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [selectedClassId, setSelectedClassId] = useState('');
  const [allergiesText, setAllergiesText] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('Mother');

  const [guardians, setGuardians] = useState<AuthorizedGuardian[]>([]);
  const [newGuardianName, setNewGuardianName] = useState('');
  const [newGuardianRel, setNewGuardianRel] =
    useState<AuthorizedGuardian['relationship']>('Mother');
  const [newGuardianPhone, setNewGuardianPhone] = useState('');

  const [canLeaveClassroom, setCanLeaveClassroom] = useState(false);
  const [canLeavePremises, setCanLeavePremises] = useState(false);
  const [teacherInstructions, setTeacherInstructions] = useState('');

  // Staff Direct Mode parent picker
  const [churchMembers, setChurchMembers] = useState<SimpleChurchMember[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedParentMember, setSelectedParentMember] = useState<SimpleChurchMember | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingChild) {
      setFirstName(editingChild.firstName || '');
      setLastName(editingChild.lastName || '');
      setDob(editingChild.dob || '2018-06-15');
      setGender(editingChild.gender || 'male');
      setPhotoUrl(editingChild.photoUrl || '');
      setSelectedClassId(editingChild.assignedClassId || '');
      setAllergiesText((editingChild.medical?.allergiesList || []).join(', '));
      setBloodGroup(editingChild.medical?.bloodGroup || '');
      setMedicalNotes(editingChild.medical?.medicalAlertNotes || '');
      setEmergencyName(editingChild.medical?.emergencyContact?.name || parentName || '');
      setEmergencyPhone(editingChild.medical?.emergencyContact?.phone || parentPhone || '');
      setEmergencyRelation(editingChild.medical?.emergencyContact?.relationship || 'Mother');
      setGuardians(editingChild.guardians || []);
      setCanLeaveClassroom(Boolean(editingChild.consentPermissions?.canLeaveClassroomIndependently));
      setCanLeavePremises(Boolean(editingChild.consentPermissions?.canLeavePremisesIndependently));
      setTeacherInstructions(editingChild.consentPermissions?.teacherInstructions || editingChild.notes || '');
    } else {
      setFirstName('');
      setLastName('');
      setDob('2019-01-15');
      setGender('male');
      setPhotoUrl('');
      setSelectedClassId('');
      setAllergiesText('');
      setBloodGroup('');
      setMedicalNotes('');
      setEmergencyName(parentName || '');
      setEmergencyPhone(parentPhone || '');
      setEmergencyRelation('Mother');
      setGuardians(
        parentName
          ? [
              {
                id: parentMemberId || 'primary_parent',
                name: parentName,
                relationship: 'Father',
                phone: parentPhone || '',
                isPrimaryContact: true,
                canPickup: true,
              },
            ]
          : []
      );
      setCanLeaveClassroom(false);
      setCanLeavePremises(false);
      setTeacherInstructions('');
      setSelectedParentMember(null);
      setMemberSearch('');
    }
  }, [open, editingChild, parentName, parentPhone, parentMemberId]);

  useEffect(() => {
    if (open && staffDirectMode && !editingChild) {
      fetchChurchMembersForKids(churchId)
        .then(setChurchMembers)
        .catch(() => setChurchMembers([]));
    }
  }, [open, staffDirectMode, editingChild, churchId]);

  if (!open) return null;

  const calculatedAge = calculateChildAge(dob);
  const recommended = getRecommendedClassTier(calculatedAge);
  const activeClass =
    classes.find((c) => c.id === selectedClassId) ||
    classes.find((c) => c.tier === recommended.tier) ||
    null;

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await uploadKidsPhoto(file, 'children', churchId);
      setPhotoUrl(url);
    } catch (err: any) {
      setError(err?.message || 'Could not upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddGuardian = () => {
    if (!newGuardianName.trim() || !newGuardianPhone.trim()) return;
    setGuardians((prev) => [
      ...prev,
      {
        id: `g_${Date.now()}`,
        name: newGuardianName.trim(),
        relationship: newGuardianRel,
        phone: newGuardianPhone.trim(),
        isPrimaryContact: prev.length === 0,
        canPickup: true,
      },
    ]);
    setNewGuardianName('');
    setNewGuardianPhone('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firstName.trim()) {
      setError("Please enter the child's first name.");
      return;
    }
    if (!dob.trim()) {
      setError("Please enter the child's date of birth.");
      return;
    }
    if (staffDirectMode && !editingChild && !selectedParentMember) {
      setError('Please select a parent / guardian from Church Members.');
      return;
    }

    setSaving(true);
    try {
      const allergiesList = allergiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const resolvedTier: KidsClassTier = activeClass?.tier || recommended.tier;
      const resolvedClassName = activeClass?.name || recommended.displayName;
      const resolvedClassId = activeClass?.id || '';

      if (editingChild) {
        await updateChildProfile(churchId, editingChild.id, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          dob,
          gender,
          photoUrl,
          assignedClassId: resolvedClassId,
          assignedClassName: resolvedClassName,
          assignedTier: resolvedTier,
          medical: {
            hasAllergies: allergiesList.length > 0,
            allergiesList,
            medicalAlertNotes: medicalNotes.trim(),
            bloodGroup: bloodGroup.trim(),
            emergencyContact: {
              name: emergencyName.trim() || editingChild.parentName,
              phone: emergencyPhone.trim() || editingChild.parentPhone,
              relationship: emergencyRelation.trim() || 'Parent',
            },
          },
          guardians,
          notes: teacherInstructions.trim(),
          consentPermissions: {
            canLeaveClassroomIndependently: canLeaveClassroom,
            canLeavePremisesIndependently: canLeavePremises,
            teacherInstructions: teacherInstructions.trim(),
            status: 'confirmed',
            updatedByMemberId: parentMemberId,
            updatedByName: parentName,
          },
          parentConsentStatus: 'confirmed',
          parentConsentConfirmed: true,
        });
        onSaved?.(`${firstName.trim()}'s profile has been updated.`);
      } else {
        const effParentId = selectedParentMember?.id || parentMemberId;
        const effFamilyId = selectedParentMember?.accountId || selectedParentMember?.id || familyId;
        const effParentName = selectedParentMember?.name || parentName || 'Parent';
        const effParentPhone = selectedParentMember?.phone || parentPhone || '';
        const effParentEmail = selectedParentMember?.email || parentEmail || '';

        const finalGuardians =
          guardians.length > 0
            ? guardians
            : [
                {
                  id: effParentId || 'p1',
                  name: effParentName,
                  relationship: 'Father' as const,
                  phone: effParentPhone,
                  isPrimaryContact: true,
                  canPickup: true,
                },
              ];

        await registerChild(churchId, {
          familyId: effFamilyId,
          parentMemberId: effParentId,
          parentName: effParentName,
          parentPhone: effParentPhone,
          parentEmail: effParentEmail,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          dob,
          gender,
          photoUrl,
          assignedClassId: resolvedClassId,
          assignedClassName: resolvedClassName,
          assignedTier: resolvedTier,
          allergiesList,
          medicalNotes: medicalNotes.trim(),
          bloodGroup: bloodGroup.trim(),
          emergencyContact: {
            name: emergencyName.trim() || effParentName,
            phone: emergencyPhone.trim() || effParentPhone,
            relationship: emergencyRelation.trim() || 'Parent',
          },
          guardians: finalGuardians,
          notes: teacherInstructions.trim(),
          enrollmentSource: staffDirectMode ? 'teacher_direct' : 'parent_self',
          enrolledByTeacherName: enrollingStaffName,
          enrolledByRole: staffDirectMode ? enrollingStaffRole : undefined,
          parentConsentStatus: staffDirectMode ? 'pending_review' : 'confirmed',
          parentConsentConfirmed: !staffDirectMode,
          consentPermissions: {
            canLeaveClassroomIndependently: canLeaveClassroom,
            canLeavePremisesIndependently: canLeavePremises,
            teacherInstructions: teacherInstructions.trim(),
            status: staffDirectMode ? 'pending_review' : 'confirmed',
          },
        });
        onSaved?.(`${firstName.trim()} is now enrolled in ${resolvedClassName}!`);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save child profile.');
    } finally {
      setSaving(false);
    }
  };

  const filteredMembers = churchMembers
    .filter(
      (m) =>
        !memberSearch.trim() ||
        m.name.toLowerCase().includes(memberSearch.toLowerCase()) ||
        (m.phone || '').includes(memberSearch.trim())
    )
    .slice(0, 8);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#14332C] to-[#1D4B41] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-200">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg leading-tight">
                {editingChild
                  ? `Edit ${editingChild.firstName}'s Profile`
                  : staffDirectMode
                  ? 'Direct Sunday School Enrollment'
                  : 'Enroll Child in Rhema Kids'}
              </h3>
              <p className="text-xs text-emerald-100/80">
                Bilingual classes, medical safety alerts &amp; digital pickup protection
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
              {error}
            </div>
          )}

          {/* Staff Parent Linker */}
          {staffDirectMode && !editingChild && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-indigo-800">
                1. Select Parent / Household Member *
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search parent name or phone..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-indigo-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
              {selectedParentMember ? (
                <div className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-emerald-300">
                  <div>
                    <p className="text-sm font-bold text-slate-800">{selectedParentMember.name}</p>
                    <p className="text-xs text-slate-500">{selectedParentMember.phone || 'No phone'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedParentMember(null)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                  {filteredMembers.map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => {
                        setSelectedParentMember(m);
                        setEmergencyName(m.name);
                        setEmergencyPhone(m.phone || '');
                      }}
                      className="text-left p-2.5 rounded-xl bg-white hover:bg-indigo-100/60 border border-slate-200 transition"
                    >
                      <p className="text-xs font-bold text-slate-800 truncate">{m.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{m.phone || 'No phone'}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Photo + Basic Info */}
          <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="w-24 h-24 rounded-3xl bg-amber-50 border-2 border-dashed border-amber-300 overflow-hidden flex items-center justify-center">
                {photoUrl ? (
                  <img src={photoUrl} alt="Child" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-3xl">{gender === 'female' ? '👧' : '👦'}</span>
                )}
              </div>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition">
                <Upload className="w-3.5 h-3.5" />
                {uploadingPhoto ? 'Uploading...' : 'Child Photo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoSelect}
                  disabled={uploadingPhoto}
                />
              </label>
            </div>

            <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">First Name *</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Samuel"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Kumar"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Date of Birth * <span className="text-emerald-700 font-bold">({calculatedAge} yrs)</span>
                </label>
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Gender</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['male', 'female'] as KidsGender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                        gender === g
                          ? 'bg-[#14332C] text-white border-[#14332C]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {g === 'male' ? '👦 Boy' : '👧 Girl'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Classroom Assignment */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Sunday School Classroom
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                Recommended: {recommended.displayName} ({recommended.ageRange})
              </span>
            </div>
            <select
              value={activeClass?.id || ''}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <option value="">Auto-assign ({recommended.displayName})</option>
              {classes.map((cls) => {
                const eligible = isChildEligibleForClass(calculatedAge, cls);
                return (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} — {cls.roomNumber} ({cls.ageRange?.min}–{cls.ageRange?.max} yrs)
                    {!eligible ? ' [Age outside tier]' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Medical & Allergies */}
          <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200/80 space-y-3">
            <div className="flex items-center gap-2 text-rose-800 font-bold text-xs uppercase tracking-wider">
              <HeartPulse className="w-4 h-4" /> Medical &amp; Safety Alerts
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Allergies (comma separated)
                </label>
                <input
                  type="text"
                  value={allergiesText}
                  onChange={(e) => setAllergiesText(e.target.value)}
                  placeholder="e.g. Peanuts, Dust, Dairy (leave empty if none)"
                  className="w-full px-3 py-2 text-sm bg-white border border-rose-200 rounded-xl focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Blood Group</label>
                <input
                  type="text"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  placeholder="e.g. O+"
                  className="w-full px-3 py-2 text-sm bg-white border border-rose-200 rounded-xl focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Special Care / Medical Notes for Teachers
              </label>
              <input
                type="text"
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
                placeholder="Any asthma inhaler, dietary restriction, or comfort notes"
                className="w-full px-3 py-2 text-sm bg-white border border-rose-200 rounded-xl focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="Emergency contact name"
                className="px-3 py-2 text-xs bg-white border border-rose-200 rounded-xl"
              />
              <input
                type="text"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="Emergency phone"
                className="px-3 py-2 text-xs bg-white border border-rose-200 rounded-xl"
              />
              <input
                type="text"
                value={emergencyRelation}
                onChange={(e) => setEmergencyRelation(e.target.value)}
                placeholder="Relationship"
                className="px-3 py-2 text-xs bg-white border border-rose-200 rounded-xl"
              />
            </div>
          </div>

          {/* Authorized Guardians */}
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-3">
            <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" /> Authorized Pickup Guardians ({guardians.length})
            </div>
            <div className="space-y-2">
              {guardians.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between px-3 py-2 bg-white rounded-xl border border-emerald-100"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      {g.name}{' '}
                      <span className="text-[11px] font-medium text-emerald-700">({g.relationship})</span>
                    </p>
                    <p className="text-[11px] text-slate-500">{g.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuardians((prev) => prev.filter((x) => x.id !== g.id))}
                    className="p-1.5 text-slate-400 hover:text-red-600 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newGuardianName}
                onChange={(e) => setNewGuardianName(e.target.value)}
                placeholder="Guardian name"
                className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
              />
              <select
                value={newGuardianRel}
                onChange={(e) =>
                  setNewGuardianRel(e.target.value as AuthorizedGuardian['relationship'])
                }
                className="px-2.5 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
              >
                <option value="Mother">Mother</option>
                <option value="Father">Father</option>
                <option value="Grandfather">Grandfather</option>
                <option value="Grandmother">Grandmother</option>
                <option value="Uncle">Uncle</option>
                <option value="Aunt">Aunt</option>
                <option value="Guardian">Guardian</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="text"
                value={newGuardianPhone}
                onChange={(e) => setNewGuardianPhone(e.target.value)}
                placeholder="Phone number"
                className="px-3 py-2 text-xs bg-white border border-emerald-200 rounded-xl"
              />
              <button
                type="button"
                onClick={handleAddGuardian}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Consent & Release Permissions */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Consent &amp; Dismissal Permissions
            </p>
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={canLeaveClassroom}
                onChange={(e) => setCanLeaveClassroom(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-600"
              />
              <span>Allow child to leave classroom independently after service (e.g., Teens/Junior)</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={canLeavePremises}
                onChange={(e) => setCanLeavePremises(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-600"
              />
              <span>Allow child to walk home / leave church premises without guardian escort</span>
            </label>
            <input
              type="text"
              value={teacherInstructions}
              onChange={(e) => setTeacherInstructions(e.target.value)}
              placeholder="Additional pickup or teacher instructions..."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
            />
          </div>

          {/* Footer Submit */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14332C] hover:bg-[#1D4B41] text-white text-xs sm:text-sm font-bold shadow-md disabled:opacity-60 transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving
                ? 'Saving...'
                : editingChild
                ? 'Save Changes'
                : 'Complete Enrollment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
