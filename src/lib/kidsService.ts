/**
 * Rhema Kids Ministry & Sunday School Firestore Service (Web SDK)
 * Mirrors Rhema mobile app KidsMinistryService.ts on the exact canonical collections
 * under `Rhema Church/{churchId}/kids_*` and `churches/{churchId}/kids_settings/*`.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  increment,
  serverTimestamp,
  arrayUnion,
} from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from './firebase';

export const RHEMA_ROOT_COLLECTION = 'Rhema Church';
export const RHEMA_CHURCH_ID = 'rhema';
import {
  ChildRecord,
  KidsClassRecord,
  KidsClassTier,
  KidsSessionRecord,
  KidsAttendanceSession,
  KidsAttendanceLogRecord,
  KidsTeacherRecord,
  KidsTeacherAttendanceRecord,
  KidsBibleStory,
  KidsQuiz,
  KidsWorshipSong,
  KidsCurriculumLesson,
  KidsCurriculumConfig,
  CurriculumMode,
  KidsVBSEventRecord,
  KidsBadge,
  KidsCertificateSettings,
  AuthorizedGuardian,
  ChildConsentPermissions,
  KidsProgramType,
  KidsProgramAttendanceEntry,
  calculateChildAge,
  getRecommendedClassTier,
  formatChildId,
  generateDynamicPickupCode,
  toIsoDateString,
  getNextSundayDateString,
} from '@/types/kids';

function sanitizeForFirestore<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const record = obj as Record<string, any>;
    // Preserve Firestore FieldValue / Timestamp objects as-is
    if (record._methodName || typeof record.toDate === 'function') {
      return obj;
    }
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(record)) {
      if (value !== undefined) {
        clean[key] = sanitizeForFirestore(value);
      }
    }
    return clean as T;
  }
  return obj;
}

function getChurchDocRef(churchId?: string) {
  return doc(db, RHEMA_ROOT_COLLECTION, churchId || RHEMA_CHURCH_ID);
}

function kidsCol(churchId: string, name: string) {
  return collection(db, RHEMA_ROOT_COLLECTION, churchId || RHEMA_CHURCH_ID, name);
}

function getSettingsDocRef(churchId: string, settingId: string) {
  return doc(db, 'churches', churchId || RHEMA_CHURCH_ID, 'kids_settings', settingId);
}

function sortByDateDesc<T extends { createdAt?: any; enrolledAt?: any; date?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const tA = a.createdAt?.toMillis?.() || a.enrolledAt?.toMillis?.() || (a.date ? new Date(a.date).getTime() : 0);
    const tB = b.createdAt?.toMillis?.() || b.enrolledAt?.toMillis?.() || (b.date ? new Date(b.date).getTime() : 0);
    return tB - tA;
  });
}

// ─── PHOTO / FILE UPLOAD ────────────────────────────────────────

export async function uploadKidsPhoto(
  file: File,
  folder: 'children' | 'teachers' | 'media' = 'children',
  churchId?: string
): Promise<string> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const ext = file.name.split('.').pop() || 'jpg';
  const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const fileRef = storageRef(storage, `churches/${cId}/kids_ministry/${folder}/${fileName}`);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

// ─── CLASSES & CURRICULUM TIERS ─────────────────────────────────

export async function getOrInitKidsClasses(churchId?: string): Promise<KidsClassRecord[]> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const colRef = kidsCol(cId, 'kids_classes');
  const snap = await getDocs(colRef);

  if (!snap.empty) {
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
  }

  const defaults: Omit<KidsClassRecord, 'id'>[] = [
    {
      classId: 'CLASS-NURSERY',
      churchId: cId,
      name: 'Nursery Angels',
      tier: 'nursery',
      ageRange: { min: 0, max: 2 },
      roomNumber: 'Room 101',
      maxCapacity: 15,
      currentEnrolledCount: 0,
      leadTeacherId: '',
      leadTeacherName: 'Pastor & Volunteers',
      schedule: { dayOfWeek: 'Sunday', startTime: '09:30', endTime: '11:30' },
      academicYear: '2026-2027',
      isActive: true,
    },
    {
      classId: 'CLASS-BEGINNERS',
      churchId: cId,
      name: 'Beginners Kingdom',
      tier: 'beginners',
      ageRange: { min: 3, max: 5 },
      roomNumber: 'Room 102',
      maxCapacity: 20,
      currentEnrolledCount: 0,
      leadTeacherId: '',
      leadTeacherName: 'Sis. Jayanthi Admin',
      schedule: { dayOfWeek: 'Sunday', startTime: '09:30', endTime: '11:30' },
      academicYear: '2026-2027',
      isActive: true,
    },
    {
      classId: 'CLASS-PRIMARY',
      churchId: cId,
      name: 'Primary Stars',
      tier: 'primary',
      ageRange: { min: 6, max: 8 },
      roomNumber: 'Room 201',
      maxCapacity: 25,
      currentEnrolledCount: 0,
      leadTeacherId: '',
      leadTeacherName: 'Bro. Sunil Babu',
      schedule: { dayOfWeek: 'Sunday', startTime: '09:30', endTime: '11:30' },
      academicYear: '2026-2027',
      isActive: true,
    },
    {
      classId: 'CLASS-JUNIOR',
      churchId: cId,
      name: 'Junior Champions',
      tier: 'junior',
      ageRange: { min: 9, max: 12 },
      roomNumber: 'Room 204',
      maxCapacity: 25,
      currentEnrolledCount: 0,
      leadTeacherId: '',
      leadTeacherName: 'Bro. Rajesh Yeddula',
      schedule: { dayOfWeek: 'Sunday', startTime: '09:30', endTime: '11:30' },
      academicYear: '2026-2027',
      isActive: true,
    },
    {
      classId: 'CLASS-TEENS',
      churchId: cId,
      name: 'Teens for Christ',
      tier: 'teens',
      ageRange: { min: 13, max: 17 },
      roomNumber: 'Youth Hall',
      maxCapacity: 30,
      currentEnrolledCount: 0,
      leadTeacherId: '',
      leadTeacherName: 'Youth Pastor',
      schedule: { dayOfWeek: 'Sunday', startTime: '09:30', endTime: '11:30' },
      academicYear: '2026-2027',
      isActive: true,
    },
  ];

  const results: KidsClassRecord[] = [];
  for (const item of defaults) {
    const docRef = await addDoc(colRef, sanitizeForFirestore(item));
    results.push({ id: docRef.id, ...item });
  }
  return results;
}

export function subscribeToClasses(
  churchId: string,
  callback: (classes: KidsClassRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  const order: Record<string, number> = {
    nursery: 1,
    beginners: 2,
    primary: 3,
    junior: 4,
    teens: 5,
    mixed: 6,
  };
  return onSnapshot(
    kidsCol(cId, 'kids_classes'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as KidsClassRecord[];
      list.sort((a, b) => (order[a.tier] || 99) - (order[b.tier] || 99));
      callback(list);
    },
    () => callback([])
  );
}

export async function createKidsClass(
  churchId: string,
  cls: Partial<KidsClassRecord>
): Promise<string> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const payload: Omit<KidsClassRecord, 'id'> = {
    classId: cls.classId || `CLASS-${Date.now().toString().slice(-4)}`,
    churchId: cId,
    name: cls.name || 'New Classroom',
    tier: cls.tier || 'mixed',
    ageRange: cls.ageRange || { min: 0, max: 17 },
    roomNumber: cls.roomNumber || 'Room 101',
    maxCapacity: cls.maxCapacity || 25,
    currentEnrolledCount: cls.currentEnrolledCount || 0,
    leadTeacherId: cls.leadTeacherId || '',
    leadTeacherName: cls.leadTeacherName || 'Faculty Teacher',
    leadTeacherPhone: cls.leadTeacherPhone || '',
    schedule: cls.schedule || { dayOfWeek: 'Sunday', startTime: '09:30', endTime: '11:30' },
    academicYear: cls.academicYear || '2026-2027',
    isActive: cls.isActive !== undefined ? cls.isActive : true,
  };
  const docRef = await addDoc(kidsCol(cId, 'kids_classes'), sanitizeForFirestore(payload));
  return docRef.id;
}

export async function updateKidsClass(
  churchId: string,
  classDocId: string,
  updates: Partial<KidsClassRecord>
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await updateDoc(doc(kidsCol(cId, 'kids_classes'), classDocId), sanitizeForFirestore(updates));
}

export async function deleteKidsClass(churchId: string, classDocId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await deleteDoc(doc(kidsCol(cId, 'kids_classes'), classDocId));
}

// ─── CHILDREN ENROLLMENT, PROFILE, GUARDIANS & CONSENT ──────────

export async function registerChild(
  churchId: string,
  data: {
    familyId: string;
    parentMemberId: string;
    parentName: string;
    parentPhone: string;
    parentEmail?: string;
    firstName: string;
    lastName?: string;
    dob: string;
    gender: 'male' | 'female';
    photoUrl?: string;
    assignedClassId?: string;
    assignedClassName?: string;
    assignedTier?: KidsClassTier;
    allergiesList?: string[];
    medicalNotes?: string;
    bloodGroup?: string;
    emergencyContact?: { name: string; phone: string; relationship: string };
    guardians?: AuthorizedGuardian[];
    notes?: string;
    memberContactId?: string;
    isSyncedFromMember?: boolean;
    enrollmentSource?: ChildRecord['enrollmentSource'];
    enrolledByTeacherId?: string;
    enrolledByTeacherName?: string;
    enrolledByRole?: 'teacher' | 'admin';
    parentConsentStatus?: 'confirmed' | 'pending_review';
    parentConsentConfirmed?: boolean;
    consentPermissions?: ChildConsentPermissions;
  }
): Promise<ChildRecord> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const age = calculateChildAge(data.dob);
  const recommended = getRecommendedClassTier(age);
  const fullName = `${data.firstName.trim()} ${(data.lastName || '').trim()}`.trim();

  // Count existing for KID code
  const existingSnap = await getDocs(kidsCol(cId, 'kids_children'));
  const counter = existingSnap.size + 1;
  const childId = formatChildId(counter);
  const now = serverTimestamp();

  const newRecord: Record<string, any> = {
    childId,
    churchId: cId,
    familyId: data.familyId || data.parentMemberId,
    parentMemberId: data.parentMemberId,
    parentName: data.parentName || 'Parent',
    parentPhone: data.parentPhone || '',
    parentEmail: data.parentEmail || '',

    firstName: data.firstName.trim(),
    lastName: (data.lastName || '').trim(),
    fullName,
    dob: data.dob,
    age,
    gender: data.gender || 'male',
    photoUrl: data.photoUrl || '',
    faceEnrolled: Boolean(data.photoUrl),
    ...(data.photoUrl ? { faceEnrolledAt: now } : {}),

    assignedClassId: data.assignedClassId || '',
    assignedClassName: data.assignedClassName || recommended.displayName,
    assignedTier: data.assignedTier || recommended.tier,
    academicYear: '2026-2027',

    enrollmentStatus: 'active',
    custodyStatus: 'checked_out',

    medical: {
      hasAllergies: Boolean(data.allergiesList && data.allergiesList.length > 0),
      allergiesList: data.allergiesList || [],
      medicalAlertNotes: data.medicalNotes || '',
      bloodGroup: data.bloodGroup || '',
      emergencyContact: data.emergencyContact || {
        name: data.parentName || 'Parent',
        phone: data.parentPhone || '',
        relationship: 'Parent',
      },
    },

    guardians:
      data.guardians && data.guardians.length > 0
        ? data.guardians
        : [
            {
              id: data.parentMemberId || 'p1',
              name: data.parentName || 'Parent',
              relationship: 'Father',
              phone: data.parentPhone || '',
              isPrimaryContact: true,
              canPickup: true,
            },
          ],

    notes: data.notes || '',
    ...(data.memberContactId ? { memberContactId: data.memberContactId } : {}),
    ...(data.isSyncedFromMember ? { isSyncedFromMember: true } : {}),
    ...(data.enrollmentSource ? { enrollmentSource: data.enrollmentSource } : {}),
    ...(data.enrolledByTeacherId ? { enrolledByTeacherId: data.enrolledByTeacherId } : {}),
    ...(data.enrolledByTeacherName ? { enrolledByTeacherName: data.enrolledByTeacherName } : {}),
    ...(data.enrolledByRole ? { enrolledByRole: data.enrolledByRole } : {}),
    ...(data.parentConsentStatus ? { parentConsentStatus: data.parentConsentStatus } : {}),
    ...(data.parentConsentConfirmed !== undefined
      ? { parentConsentConfirmed: data.parentConsentConfirmed }
      : {}),
    ...(data.consentPermissions
      ? { consentPermissions: data.consentPermissions }
      : data.enrollmentSource !== 'teacher_direct' && data.parentConsentStatus !== 'pending_review'
      ? {
          consentPermissions: {
            canLeaveClassroomIndependently: false,
            canLeavePremisesIndependently: false,
            teacherInstructions: data.notes || '',
            status: 'confirmed',
            updatedAt: now,
            updatedByMemberId: data.parentMemberId,
            updatedByName: data.parentName || '',
          },
        }
      : {}),
    enrolledAt: now,
    updatedAt: now,
  };

  // Mirror into Rhema Church/{cId}/members if originated from Kids UI without an existing memberContactId
  if (!data.memberContactId && (data.familyId || data.parentMemberId)) {
    try {
      const membersRef = kidsCol(cId, 'members');
      const famId = data.familyId || data.parentMemberId;
      const existingFamSnap = await getDocs(query(membersRef, where('accountId', '==', famId)));
      const normNewName = fullName.toLowerCase().replace(/\s+/g, ' ');
      const matchedMemberDoc = existingFamSnap.docs.find((d) => {
        if (d.id === data.parentMemberId) return false;
        const m = d.data();
        const mName = String(m.name || `${m.firstName || ''} ${m.lastName || ''}`)
          .trim()
          .toLowerCase()
          .replace(/\s+/g, ' ');
        return mName === normNewName;
      });

      if (matchedMemberDoc) {
        await updateDoc(
          matchedMemberDoc.ref,
          sanitizeForFirestore({
            isKidMember: true,
            removedFromKids: false,
            dob: data.dob,
            ...(data.photoUrl ? { profilePhoto: data.photoUrl } : {}),
            updatedAt: now,
          })
        );
        newRecord.memberContactId = matchedMemberDoc.id;
        newRecord.isSyncedFromMember = true;
      } else {
        const addedMem = await addDoc(
          membersRef,
          sanitizeForFirestore({
            firstName: data.firstName.trim(),
            lastName: (data.lastName || '').trim(),
            name: fullName,
            displayName: fullName,
            relation: data.gender === 'female' ? 'Daughter' : 'Son',
            gender: data.gender === 'female' ? 'Female' : 'Male',
            dob: data.dob,
            accountId: famId,
            parentMemberId: data.parentMemberId,
            referencePhone: data.parentPhone || '',
            profilePhoto: data.photoUrl || '',
            isKidMember: true,
            role: 'member',
            status: 'active',
            createdAt: now,
            updatedAt: now,
          })
        );
        newRecord.memberContactId = addedMem.id;
        newRecord.isSyncedFromMember = true;
      }
    } catch {
      // Non-fatal: still create the kids_children document
    }
  }

  const docRef = await addDoc(kidsCol(cId, 'kids_children'), sanitizeForFirestore(newRecord));
  return { id: docRef.id, ...(newRecord as any) };
}

export async function updateChildProfile(
  churchId: string,
  childDocId: string,
  updates: Partial<ChildRecord>
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const payload: any = {
    ...updates,
    updatedAt: serverTimestamp(),
  };
  if (updates.dob) {
    payload.age = calculateChildAge(updates.dob);
  }
  if (updates.firstName !== undefined || updates.lastName !== undefined) {
    const snap = await getDoc(doc(kidsCol(cId, 'kids_children'), childDocId));
    const existing = snap.data() as ChildRecord | undefined;
    const fn = (updates.firstName ?? existing?.firstName ?? '').trim();
    const ln = (updates.lastName ?? existing?.lastName ?? '').trim();
    payload.fullName = `${fn} ${ln}`.trim();
  }
  await updateDoc(doc(kidsCol(cId, 'kids_children'), childDocId), sanitizeForFirestore(payload));
}

export async function deleteChild(churchId: string, childDocId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const childRef = doc(kidsCol(cId, 'kids_children'), childDocId);
  const childSnap = await getDoc(childRef);
  const childData = childSnap.data() as ChildRecord | undefined;
  if (childData?.memberContactId) {
    try {
      await updateDoc(doc(kidsCol(cId, 'members'), childData.memberContactId), {
        removedFromKids: true,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore if member doc doesn't exist
    }
  }
  await deleteDoc(childRef);
}

export function subscribeToParentChildren(
  churchId: string,
  familyId: string,
  parentMemberId: string,
  callback: (children: ChildRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  const unsub = onSnapshot(
    kidsCol(cId, 'kids_children'),
    (snap) => {
      const all = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as ChildRecord[];
      const matched = all.filter(
        (c) =>
          (familyId && c.familyId === familyId) ||
          (parentMemberId && c.parentMemberId === parentMemberId)
      );
      callback(sortByDateDesc(matched));
    },
    () => callback([])
  );
  return unsub;
}

export function subscribeToAllChildren(
  churchId: string,
  callback: (children: ChildRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_children'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as ChildRecord[];
      callback(sortByDateDesc(list));
    },
    () => callback([])
  );
}

export async function syncMemberChildrenToKidsMinistry(
  churchId: string,
  familyId?: string
): Promise<{ synced: number; created: number }> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const kidRelations = ['Son', 'Daughter', 'Child', 'Grandson', 'Granddaughter', 'Nephew', 'Niece'];

  const membersCol = kidsCol(cId, 'members');
  const membersSnap = familyId
    ? await getDocs(query(membersCol, where('accountId', '==', familyId)))
    : await getDocs(membersCol);

  if (membersSnap.empty) return { synced: 0, created: 0 };

  const childDocs = membersSnap.docs.filter((d) => {
    const m = d.data();
    if (m.removedFromKids === true) return false;
    const rel = (m.relation || m.Relation || '').trim();
    const isKid =
      m.isKidMember === true || kidRelations.some((r) => r.toLowerCase() === rel.toLowerCase());
    if (!isKid) return false;
    if (m.dob && calculateChildAge(m.dob) > 17) return false;
    return true;
  });

  if (childDocs.length === 0) return { synced: 0, created: 0 };

  const existingSnap = familyId
    ? await getDocs(query(kidsCol(cId, 'kids_children'), where('familyId', '==', familyId)))
    : await getDocs(kidsCol(cId, 'kids_children'));

  const existingKids = existingSnap.docs.map((d) => ({
    docId: d.id,
    ...(d.data() as ChildRecord),
  }));

  let created = 0;
  let synced = 0;

  for (const mDoc of childDocs) {
    const mData = mDoc.data();
    const memberContactId = mDoc.id;
    const mFamilyId = mData.accountId || familyId || memberContactId;
    const firstName =
      (mData.firstName || mData.FirstName || '').trim() ||
      (mData.name ? mData.name.split(' ')[0] : 'Child');
    const lastName =
      (mData.lastName || mData.LastName || '').trim() ||
      (mData.name ? mData.name.split(' ').slice(1).join(' ') : '');
    const fullName = `${firstName} ${lastName}`.trim() || mData.name || 'Child';
    const dob = mData.dob || mData.dateOfBirth || mData.DOB || '2020-01-01';
    const gender: 'male' | 'female' =
      (mData.gender || mData.Gender || '').toLowerCase() === 'female' ? 'female' : 'male';

    const match = existingKids.find(
      (k) =>
        (k.memberContactId && k.memberContactId === memberContactId) ||
        (k.familyId === mFamilyId &&
          (k.fullName || '').toLowerCase() === fullName.toLowerCase())
    );

    if (match) {
      const updates: Partial<ChildRecord> = {};
      if (!match.memberContactId) {
        updates.memberContactId = memberContactId;
        updates.isSyncedFromMember = true;
      }
      if (mData.dob && match.dob !== mData.dob) {
        updates.dob = mData.dob;
        updates.age = calculateChildAge(mData.dob);
      }
      if (Object.keys(updates).length > 0) {
        await updateChildProfile(cId, match.docId, updates);
        synced++;
      }
    } else {
      let parentName = 'Parent';
      let parentPhone = mData.referencePhone || mData.phone || '';
      let parentEmail = '';
      try {
        const pDoc = await getDoc(doc(membersCol, mFamilyId));
        if (pDoc.exists()) {
          const pd = pDoc.data();
          parentName =
            pd.name || `${pd.firstName || ''} ${pd.lastName || ''}`.trim() || 'Parent';
          parentPhone = pd.phone || pd.MobilePhone || parentPhone;
          parentEmail = pd.email || '';
        }
      } catch {
        // ignore
      }

      await registerChild(cId, {
        familyId: mFamilyId,
        parentMemberId: mFamilyId,
        parentName,
        parentPhone,
        parentEmail,
        firstName,
        lastName,
        dob,
        gender,
        photoUrl: mData.profilePhoto || mData.photoUrl || '',
        guardians: [
          {
            id: mFamilyId,
            name: parentName,
            relationship: mData.relation === 'Daughter' || mData.relation === 'Son' ? 'Father' : 'Guardian',
            phone: parentPhone,
            isPrimaryContact: true,
            canPickup: true,
          },
        ],
        notes: 'Auto-synced from Church Member Registration',
        memberContactId,
        isSyncedFromMember: true,
        enrollmentSource: 'member_sync',
      });
      created++;
    }
  }

  return { synced, created };
}

export async function confirmChildParentConsent(
  churchId: string,
  childDocId: string,
  params: {
    confirmedByMemberId: string;
    confirmedByName: string;
    canLeaveClassroomIndependently?: boolean;
    canLeavePremisesIndependently?: boolean;
    teacherInstructions?: string;
  }
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const now = serverTimestamp();
  await updateDoc(
    doc(kidsCol(cId, 'kids_children'), childDocId),
    sanitizeForFirestore({
      parentConsentStatus: 'confirmed',
      parentConsentConfirmed: true,
      parentConsentConfirmedAt: now,
      parentConsentConfirmedBy: params.confirmedByName,
      consentPermissions: {
        canLeaveClassroomIndependently: Boolean(params.canLeaveClassroomIndependently),
        canLeavePremisesIndependently: Boolean(params.canLeavePremisesIndependently),
        teacherInstructions: params.teacherInstructions || '',
        status: 'confirmed',
        updatedAt: now,
        updatedByMemberId: params.confirmedByMemberId,
        updatedByName: params.confirmedByName,
      },
      updatedAt: now,
    })
  );
}

export async function addAuthorizedGuardian(
  churchId: string,
  childDocId: string,
  guardian: Omit<AuthorizedGuardian, 'id'>,
  currentGuardians: AuthorizedGuardian[]
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const newG: AuthorizedGuardian = {
    ...guardian,
    id: `guard_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  };
  await updateDoc(doc(kidsCol(cId, 'kids_children'), childDocId), {
    guardians: sanitizeForFirestore([...currentGuardians, newG]),
    updatedAt: serverTimestamp(),
  });
}

export async function removeAuthorizedGuardian(
  churchId: string,
  childDocId: string,
  guardianId: string,
  currentGuardians: AuthorizedGuardian[]
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const next = currentGuardians.filter((g) => g.id !== guardianId);
  await updateDoc(doc(kidsCol(cId, 'kids_children'), childDocId), {
    guardians: sanitizeForFirestore(next),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleEmergencyHold(
  churchId: string,
  childDocId: string,
  hold: boolean
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await updateDoc(doc(kidsCol(cId, 'kids_children'), childDocId), {
    custodyStatus: hold ? 'emergency_hold' : 'checked_out',
    updatedAt: serverTimestamp(),
  });
}

// ─── PROMOTION ENGINE ───────────────────────────────────────────

export async function promoteChild(params: {
  churchId?: string;
  childDocId: string;
  childName: string;
  previousTier?: KidsClassTier;
  targetTier: KidsClassTier;
  targetClassId?: string;
  targetClassName: string;
  promotedByAdminId?: string;
  notes?: string;
}): Promise<void> {
  const cId = params.churchId || RHEMA_CHURCH_ID;
  const now = serverTimestamp();

  const childUpdate: Record<string, any> = {
    assignedTier: params.targetTier,
    assignedClassName: params.targetClassName,
    lastPromotedAt: now,
    updatedAt: now,
  };
  if (params.targetClassId) {
    childUpdate.assignedClassId = params.targetClassId;
  }

  await updateDoc(doc(kidsCol(cId, 'kids_children'), params.childDocId), childUpdate);
  await addDoc(kidsCol(cId, 'kids_audit_logs'), {
    action: 'CLASS_PROMOTION',
    childDocId: params.childDocId,
    childName: params.childName,
    previousTier: params.previousTier || 'unassigned',
    targetTier: params.targetTier,
    targetClassName: params.targetClassName,
    promotedByAdminId: params.promotedByAdminId || 'admin',
    notes: params.notes || 'Age-based Sunday School promotion',
    timestamp: now,
  });
}

export function checkPromotionEligibility(children: ChildRecord[]): Array<{
  child: ChildRecord;
  currentTier: KidsClassTier;
  currentClassName: string;
  recommendedTier: KidsClassTier;
  recommendedClassName: string;
  currentAge: number;
}> {
  const candidates: Array<{
    child: ChildRecord;
    currentTier: KidsClassTier;
    currentClassName: string;
    recommendedTier: KidsClassTier;
    recommendedClassName: string;
    currentAge: number;
  }> = [];

  for (const c of children) {
    if (c.assignedTier === 'mixed') continue;
    const currentAge = calculateChildAge(c.dob);
    const recommended = getRecommendedClassTier(currentAge);
    if (c.assignedTier && c.assignedTier !== recommended.tier) {
      candidates.push({
        child: c,
        currentTier: c.assignedTier,
        currentClassName: c.assignedClassName || c.assignedTier,
        recommendedTier: recommended.tier,
        recommendedClassName: recommended.displayName,
        currentAge,
      });
    }
  }
  return candidates;
}

export async function bulkPromoteChildren(
  churchId: string,
  candidates: Array<{
    child: ChildRecord;
    recommendedTier: KidsClassTier;
    recommendedClassName: string;
  }>,
  adminId?: string
): Promise<{ promotedCount: number }> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const batch = writeBatch(db);
  const now = serverTimestamp();

  let count = 0;
  for (const item of candidates) {
    const childRef = doc(kidsCol(cId, 'kids_children'), item.child.id);
    batch.update(childRef, {
      assignedTier: item.recommendedTier,
      assignedClassName: item.recommendedClassName,
      lastPromotedAt: now,
      updatedAt: now,
    });
    count++;
  }

  if (count > 0) {
    await batch.commit();
    await addDoc(kidsCol(cId, 'kids_audit_logs'), {
      action: 'BULK_CLASS_PROMOTION',
      promotedCount: count,
      promotedByAdminId: adminId || 'admin',
      timestamp: now,
    });
  }
  return { promotedCount: count };
}

// ─── CHECK-IN, CHECK-OUT & CUSTODY SESSIONS ─────────────────────

export async function checkInChild(
  churchId: string,
  params: {
    child: ChildRecord;
    checkedInByMemberId: string;
    checkedInByName: string;
    method: 'face_scan' | 'qr_code' | 'manual';
    classId?: string;
    className?: string;
    programSessionId?: string;
    programType?: KidsProgramType;
    programTitle?: string;
    teacherName?: string;
    notes?: string;
  }
): Promise<{ session: KidsSessionRecord; pickupCode: string }> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const { child } = params;
  const today = toIsoDateString(new Date());
  const pickupCode = generateDynamicPickupCode();
  const now = serverTimestamp();
  const programType = params.programType || 'sunday_school';
  const programTitle = params.programTitle || 'Sunday School';
  const programSessionId = params.programSessionId || `sess_${today}_${programType}`;
  const className = params.className || child.assignedClassName || 'Sunday School';
  const classId = params.classId || child.assignedClassId || '';

  const sessionData: Record<string, any> = {
    sessionId: `CUST-${Date.now().toString().slice(-6)}`,
    programSessionId,
    programType,
    programTitle,
    churchId: cId,
    familyId: child.familyId || '',
    parentMemberId: child.parentMemberId || '',
    parentPhone: child.parentPhone || '',
    childId: child.childId,
    childDocId: child.id,
    childName: child.fullName,
    childPhotoUrl: child.photoUrl || '',
    classId,
    className,
    teacherName: params.teacherName || '',
    sessionDate: today,
    pickupCode,
    checkInTime: now,
    checkedInByMemberId: params.checkedInByMemberId,
    checkedInByName: params.checkedInByName,
    checkedInMethod: params.method,
    status: 'active',
    allergyFlag: Boolean(child.medical?.hasAllergies),
    notes: params.notes || '',
  };

  const sessRef = await addDoc(kidsCol(cId, 'kids_sessions'), sanitizeForFirestore(sessionData));

  await updateDoc(
    doc(kidsCol(cId, 'kids_children'), child.id),
    sanitizeForFirestore({
      custodyStatus: 'checked_in',
      currentSessionId: sessRef.id,
      activePickupCode: pickupCode,
      lastCheckInAt: now,
      updatedAt: now,
    })
  );

  await addDoc(
    kidsCol(cId, 'kids_attendance'),
    sanitizeForFirestore({
      programSessionId,
      programType,
      programTitle,
      familyId: child.familyId || '',
      parentMemberId: child.parentMemberId || '',
      parentPhone: child.parentPhone || '',
      childDocId: child.id,
      childId: child.childId,
      childName: child.fullName,
      classId,
      className,
      classTier: child.assignedTier || 'primary',
      teacherName: params.teacherName || '',
      sessionDate: today,
      status: 'present',
      checkInTime: now,
      method: params.method,
      createdAt: now,
    })
  );

  await addDoc(
    kidsCol(cId, 'kids_audit_logs'),
    sanitizeForFirestore({
      action: 'CHILD_CHECK_IN',
      childDocId: child.id,
      childId: child.childId,
      childName: child.fullName,
      pickupCode,
      programSessionId,
      programTitle,
      performedByName: params.checkedInByName,
      method: params.method,
      timestamp: now,
    })
  );

  return {
    session: { id: sessRef.id, ...(sessionData as any) },
    pickupCode,
  };
}

export async function checkOutChild(
  churchId: string,
  params: {
    child: ChildRecord;
    sessionId?: string;
    pickupCodeEntered?: string;
    pickedUpByName: string;
    pickedUpByPhone?: string;
    verifiedByTeacherId?: string;
    bypassCodeCheck?: boolean;
  }
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const { child } = params;

  if (!params.bypassCodeCheck && child.activePickupCode && params.pickupCodeEntered) {
    if (
      child.activePickupCode.trim().toUpperCase() !==
      params.pickupCodeEntered.trim().toUpperCase()
    ) {
      throw new Error('Pickup security code does not match. Please verify the guardian code.');
    }
  }

  const now = serverTimestamp();
  const targetSessionId = params.sessionId || child.currentSessionId;

  if (targetSessionId) {
    try {
      await updateDoc(
        doc(kidsCol(cId, 'kids_sessions'), targetSessionId),
        sanitizeForFirestore({
          status: 'checked_out',
          checkOutTime: now,
          checkedOutByName: params.pickedUpByName,
          checkedOutByPhone: params.pickedUpByPhone || '',
          verifiedByTeacherId: params.verifiedByTeacherId || '',
        })
      );
    } catch {
      // ignore if session doc missing
    }
  }

  await updateDoc(
    doc(kidsCol(cId, 'kids_children'), child.id),
    sanitizeForFirestore({
      custodyStatus: 'checked_out',
      currentSessionId: '',
      activePickupCode: '',
      lastCheckOutAt: now,
      updatedAt: now,
    })
  );

  await addDoc(
    kidsCol(cId, 'kids_audit_logs'),
    sanitizeForFirestore({
      action: 'CHILD_CHECK_OUT',
      childDocId: child.id,
      childId: child.childId,
      childName: child.fullName,
      pickedUpByName: params.pickedUpByName,
      pickedUpByPhone: params.pickedUpByPhone || '',
      timestamp: now,
    })
  );
}

export function subscribeToTodayActiveSessions(
  churchId: string,
  callback: (sessions: KidsSessionRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  const today = toIsoDateString(new Date());
  const q = query(
    kidsCol(cId, 'kids_sessions'),
    where('sessionDate', '==', today),
    where('status', '==', 'active')
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    },
    () => callback([])
  );
}

export function subscribeToParentCustodyRecords(
  churchId: string,
  familyId: string,
  parentMemberId: string,
  callback: (records: KidsSessionRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_sessions'),
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }) as KidsSessionRecord)
        .filter(
          (r) =>
            !r.deletedByParent &&
            ((familyId && r.familyId === familyId) ||
              (parentMemberId && r.parentMemberId === parentMemberId))
        );
      callback(list);
    },
    () => callback([])
  );
}

export function subscribeToAllAttendanceLogs(
  churchId: string,
  callback: (logs: KidsAttendanceLogRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    query(kidsCol(cId, 'kids_attendance'), orderBy('createdAt', 'desc'), limit(250)),
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    },
    () => callback([])
  );
}

export function subscribeToAuditLogs(
  churchId: string,
  callback: (logs: any[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    query(kidsCol(cId, 'kids_audit_logs'), orderBy('timestamp', 'desc'), limit(100)),
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    },
    () => callback([])
  );
}

export async function deleteChildAttendanceHistoryRecord(
  churchId: string,
  childDocId: string,
  entry: KidsProgramAttendanceEntry
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await updateDoc(doc(kidsCol(cId, 'kids_children'), childDocId), {
    hiddenProgramSessionIds: arrayUnion(entry.programSessionId),
    updatedAt: serverTimestamp(),
  });
  if (entry.custodyRecordId) {
    await updateDoc(doc(kidsCol(cId, 'kids_sessions'), entry.custodyRecordId), {
      deletedByParent: true,
    }).catch(() => {});
  }
}

// ─── PROGRAM ATTENDANCE SESSIONS ────────────────────────────────

export function subscribeToProgramSessions(
  churchId: string,
  callback: (sessions: KidsAttendanceSession[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_program_sessions'),
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      })) as KidsAttendanceSession[];
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      callback(list);
    },
    () => callback([])
  );
}

/**
 * Realtime subscription to active custody records scoped to a specific program session.
 * Mirrors mobile KidsMinistryService.subscribeToSessionCustodyRecords.
 */
export function subscribeToSessionCustodyRecords(
  churchId: string,
  session: KidsAttendanceSession,
  callback: (records: KidsSessionRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_sessions'),
    (snap) => {
      const all: KidsSessionRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      const filtered = all.filter((r) => {
        if ((r as any).deletedByParent) return false;
        if (r.programSessionId && r.programSessionId === session.id) return true;
        if (
          !r.programSessionId &&
          r.sessionDate === session.date &&
          session.programType === 'sunday_school'
        ) {
          return true;
        }
        return false;
      });
      callback(filtered);
    },
    () => callback([])
  );
}

/**
 * Realtime subscription to attendance logs scoped to a specific program session.
 */
export function subscribeToSessionAttendanceLogs(
  churchId: string,
  session: KidsAttendanceSession,
  callback: (logs: KidsAttendanceLogRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_attendance'),
    (snap) => {
      const all: KidsAttendanceLogRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      const filtered = all.filter((r) => {
        if ((r as any).deletedByParent) return false;
        if (r.programSessionId && r.programSessionId === session.id) return true;
        if (
          !r.programSessionId &&
          r.sessionDate === session.date &&
          session.programType === 'sunday_school'
        ) {
          return true;
        }
        return false;
      });
      callback(filtered);
    },
    () => callback([])
  );
}

/**
 * Realtime subscription to teacher attendance scoped to a specific program session.
 */
export function subscribeToSessionTeacherAttendance(
  churchId: string,
  session: KidsAttendanceSession,
  callback: (records: KidsTeacherAttendanceRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_teacher_attendance'),
    (snap) => {
      const all: KidsTeacherAttendanceRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      const filtered = all.filter((r) => {
        if ((r as any).deletedByParent) return false;
        if (r.programSessionId && r.programSessionId === session.id) return true;
        if (
          !r.programSessionId &&
          r.date === session.date &&
          session.programType === 'sunday_school'
        ) {
          return true;
        }
        return false;
      });
      callback(filtered);
    },
    () => callback([])
  );
}

export async function createProgramSession(
  churchId: string,
  data: Partial<KidsAttendanceSession>
): Promise<KidsAttendanceSession> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const dateStr = data.date || toIsoDateString(new Date());
  const pType = data.programType || 'sunday_school';
  const sessionId = data.id || `sess_${dateStr}_${pType}_${Date.now().toString().slice(-4)}`;
  const now = serverTimestamp();

  const payload: Omit<KidsAttendanceSession, 'id'> = {
    churchId: cId,
    programType: pType,
    programTitle: data.programTitle || 'Sunday School',
    date: dateStr,
    startTime: data.startTime || '09:30 AM',
    endTime: data.endTime || '11:30 AM',
    assignedTeacherIds: data.assignedTeacherIds || [],
    description: data.description || '',
    status: data.status || 'active',
    attendanceFinalized: false,
    presentCount: 0,
    absentCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(kidsCol(cId, 'kids_program_sessions'), sessionId), sanitizeForFirestore(payload));
  return { id: sessionId, ...payload };
}

export async function updateProgramSession(
  churchId: string,
  sessionId: string,
  updates: Partial<KidsAttendanceSession>
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await updateDoc(
    doc(kidsCol(cId, 'kids_program_sessions'), sessionId),
    sanitizeForFirestore({ ...updates, updatedAt: serverTimestamp() })
  );
}

export async function deleteProgramSession(churchId: string, sessionId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await deleteDoc(doc(kidsCol(cId, 'kids_program_sessions'), sessionId));
}

export async function finalizeProgramAttendance(
  churchId: string,
  params: {
    session: KidsAttendanceSession;
    enrolledChildren: ChildRecord[];
    finalizedByMemberId: string;
    finalizedByName: string;
  }
): Promise<{ presentCount: number; absentCount: number; alreadyFinalized: boolean }> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const { session, enrolledChildren } = params;
  const sessRef = doc(kidsCol(cId, 'kids_program_sessions'), session.id);

  const freshSessSnap = await getDoc(sessRef);
  const freshData = freshSessSnap.data() as KidsAttendanceSession | undefined;
  if (freshData?.attendanceFinalized) {
    return {
      presentCount: freshData.presentCount || 0,
      absentCount: freshData.absentCount || 0,
      alreadyFinalized: true,
    };
  }

  const [custodySnap, attSnap] = await Promise.all([
    getDocs(query(kidsCol(cId, 'kids_sessions'), where('programSessionId', '==', session.id))),
    getDocs(query(kidsCol(cId, 'kids_attendance'), where('programSessionId', '==', session.id))),
  ]);

  const presentChildIds = new Set<string>();
  custodySnap.docs.forEach((d) => {
    const r = d.data();
    if (r?.childDocId) presentChildIds.add(r.childDocId);
  });
  attSnap.docs.forEach((d) => {
    const r = d.data();
    if (r?.childDocId && r?.status !== 'absent') presentChildIds.add(r.childDocId);
  });

  if (session.programType === 'sunday_school') {
    const legacySnap = await getDocs(
      query(kidsCol(cId, 'kids_sessions'), where('sessionDate', '==', session.date))
    );
    legacySnap.docs.forEach((d) => {
      const r = d.data();
      if (!r?.programSessionId && r?.childDocId) presentChildIds.add(r.childDocId);
    });
  }

  const activeEnrolled = enrolledChildren.filter(
    (c) => c.enrollmentStatus !== 'inactive' && c.enrollmentStatus !== 'graduated'
  );
  const absentChildren = activeEnrolled.filter((c) => !presentChildIds.has(c.id));
  const presentCount = presentChildIds.size;
  const absentCount = absentChildren.length;
  const now = serverTimestamp();

  await setDoc(
    sessRef,
    sanitizeForFirestore({
      attendanceFinalized: true,
      status: 'completed',
      attendanceFinalizedAt: now,
      attendanceFinalizedBy: params.finalizedByMemberId,
      attendanceFinalizedByName: params.finalizedByName,
      presentCount,
      absentCount,
      updatedAt: now,
    }),
    { merge: true }
  );

  const attCol = kidsCol(cId, 'kids_attendance');
  for (let i = 0; i < absentChildren.length; i += 20) {
    const chunk = absentChildren.slice(i, i + 20);
    await Promise.all(
      chunk.map((child) =>
        setDoc(
          doc(attCol, `absent_${session.id}_${child.id}`),
          sanitizeForFirestore({
            childDocId: child.id,
            childId: child.childId,
            childName: child.fullName,
            familyId: child.familyId || '',
            parentMemberId: child.parentMemberId || '',
            parentPhone: child.parentPhone || '',
            classId: child.assignedClassId || '',
            className: child.assignedClassName || 'Sunday School',
            classTier: child.assignedTier || 'primary',
            sessionDate: session.date,
            programSessionId: session.id,
            programType: session.programType,
            programTitle: session.programTitle,
            status: 'absent',
            finalizedByMemberId: params.finalizedByMemberId,
            finalizedByName: params.finalizedByName,
            finalizedAt: now,
            createdAt: now,
          }),
          { merge: true }
        )
      )
    );
  }

  return { presentCount, absentCount, alreadyFinalized: false };
}

// ─── TEACHERS & SAFEGUARDING ────────────────────────────────────

export async function getOrInitKidsTeachers(churchId?: string): Promise<KidsTeacherRecord[]> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const colRef = kidsCol(cId, 'kids_teachers');
  const snap = await getDocs(colRef);

  if (!snap.empty) {
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
  }

  const now = serverTimestamp();
  const defaults: Omit<KidsTeacherRecord, 'id'>[] = [
    {
      teacherId: 'TCH-2026-0001',
      churchId: cId,
      name: 'Bro. Sunil Babu',
      phone: '+919876543211',
      email: 'sunil.babu@rhema.org',
      role: 'lead_teacher',
      assignedClassTier: 'primary',
      assignedClassName: 'Primary Stars',
      roomNumber: 'Room 201',
      safeguardingStatus: 'verified',
      safeguardingVerifiedDate: '2026-01-10',
      backgroundCheckPassed: true,
      faceEnrolled: true,
      pinCode: '1001',
      status: 'active',
      attendanceCount: 14,
      createdAt: now,
      updatedAt: now,
    },
    {
      teacherId: 'TCH-2026-0002',
      churchId: cId,
      name: 'Bro. Rajesh Yeddula',
      phone: '+919876543212',
      email: 'rajesh.yeddula@rhema.org',
      role: 'lead_teacher',
      assignedClassTier: 'junior',
      assignedClassName: 'Junior Champions',
      roomNumber: 'Room 204',
      safeguardingStatus: 'verified',
      safeguardingVerifiedDate: '2026-01-08',
      backgroundCheckPassed: true,
      faceEnrolled: true,
      pinCode: '1002',
      status: 'active',
      attendanceCount: 18,
      createdAt: now,
      updatedAt: now,
    },
    {
      teacherId: 'TCH-2026-0003',
      churchId: cId,
      name: 'Sis. Jayanthi Admin',
      phone: '+919876543213',
      email: 'jayanthi@rhema.org',
      role: 'lead_teacher',
      assignedClassTier: 'beginners',
      assignedClassName: 'Beginners Kingdom',
      roomNumber: 'Room 102',
      safeguardingStatus: 'verified',
      safeguardingVerifiedDate: '2026-01-12',
      backgroundCheckPassed: true,
      faceEnrolled: true,
      pinCode: '1003',
      status: 'active',
      attendanceCount: 16,
      createdAt: now,
      updatedAt: now,
    },
    {
      teacherId: 'TCH-2026-0004',
      churchId: cId,
      name: 'Sis. Mary Grace',
      phone: '+919876543214',
      email: 'mary.grace@rhema.org',
      role: 'lead_teacher',
      assignedClassTier: 'nursery',
      assignedClassName: 'Nursery Angels',
      roomNumber: 'Room 101',
      safeguardingStatus: 'verified',
      safeguardingVerifiedDate: '2026-01-15',
      backgroundCheckPassed: true,
      faceEnrolled: true,
      pinCode: '1004',
      status: 'active',
      attendanceCount: 12,
      createdAt: now,
      updatedAt: now,
    },
    {
      teacherId: 'TCH-2026-0005',
      churchId: cId,
      name: 'Youth Pastor Caleb',
      phone: '+919876543215',
      email: 'caleb@rhema.org',
      role: 'director',
      assignedClassTier: 'teens',
      assignedClassName: 'Teens for Christ',
      roomNumber: 'Youth Hall',
      safeguardingStatus: 'verified',
      safeguardingVerifiedDate: '2026-01-05',
      backgroundCheckPassed: true,
      faceEnrolled: true,
      pinCode: '1005',
      status: 'active',
      attendanceCount: 20,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const results: KidsTeacherRecord[] = [];
  for (const t of defaults) {
    const ref = await addDoc(colRef, sanitizeForFirestore(t));
    results.push({ id: ref.id, ...t });
  }
  return results;
}

export function subscribeToTeachers(
  churchId: string,
  callback: (teachers: KidsTeacherRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_teachers'),
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    },
    () => callback([])
  );
}

export async function saveTeacher(
  churchId: string,
  teacher: Partial<KidsTeacherRecord>
): Promise<string> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const now = serverTimestamp();
  if (teacher.id) {
    const { id, ...rest } = teacher;
    await updateDoc(
      doc(kidsCol(cId, 'kids_teachers'), id),
      sanitizeForFirestore({ ...rest, updatedAt: now })
    );
    return id;
  }
  const payload: Omit<KidsTeacherRecord, 'id'> = {
    teacherId: `TCH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    churchId: cId,
    name: teacher.name || 'Teacher',
    phone: teacher.phone || '',
    email: teacher.email || '',
    photoUrl: teacher.photoUrl || '',
    role: teacher.role || 'lead_teacher',
    assignedClassTier: teacher.assignedClassTier || 'primary',
    assignedClassName: teacher.assignedClassName || 'Primary Stars',
    roomNumber: teacher.roomNumber || 'Room 201',
    safeguardingStatus: teacher.safeguardingStatus || 'pending',
    safeguardingVerifiedDate: teacher.safeguardingVerifiedDate || '',
    backgroundCheckPassed: Boolean(teacher.backgroundCheckPassed),
    faceEnrolled: Boolean(teacher.photoUrl),
    pinCode: teacher.pinCode || String(Math.floor(1000 + Math.random() * 9000)),
    status: teacher.status || 'active',
    attendanceCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const docRef = await addDoc(kidsCol(cId, 'kids_teachers'), sanitizeForFirestore(payload));
  return docRef.id;
}

export async function deleteTeacher(churchId: string, teacherDocId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await deleteDoc(doc(kidsCol(cId, 'kids_teachers'), teacherDocId));
}

export async function verifyTeacherPin(
  churchId: string,
  pin: string
): Promise<KidsTeacherRecord | null> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const q = query(kidsCol(cId, 'kids_teachers'), where('pinCode', '==', pin.trim()));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const doc0 = snap.docs[0];
  return { id: doc0.id, ...(doc0.data() as any) };
}

export async function teacherCheckIn(
  churchId: string,
  params: {
    teacher: KidsTeacherRecord;
    method: 'face_scan' | 'pin';
    programSessionId?: string;
    programType?: KidsProgramType;
    programTitle?: string;
  }
): Promise<{ record: KidsTeacherAttendanceRecord; alreadyCheckedIn: boolean }> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const today = toIsoDateString(new Date());
  const attRef = kidsCol(cId, 'kids_teacher_attendance');
  const programSessionId =
    params.programSessionId || `sess_${today}_${params.programType || 'sunday_school'}`;
  const programType = params.programType || 'sunday_school';
  const programTitle = params.programTitle || 'Sunday School';

  const dupQuery = params.programSessionId
    ? query(
        attRef,
        where('teacherDocId', '==', params.teacher.id),
        where('programSessionId', '==', params.programSessionId)
      )
    : query(
        attRef,
        where('teacherDocId', '==', params.teacher.id),
        where('date', '==', today)
      );

  const existingSnap = await getDocs(dupQuery);
  if (!existingSnap.empty) {
    const existingDoc = existingSnap.docs[0];
    return {
      record: { id: existingDoc.id, ...(existingDoc.data() as any) },
      alreadyCheckedIn: true,
    };
  }

  const now = serverTimestamp();
  const attData = {
    teacherDocId: params.teacher.id,
    teacherId: params.teacher.teacherId,
    teacherName: params.teacher.name,
    date: today,
    programSessionId,
    programType,
    programTitle,
    checkInTime: now,
    method: params.method,
    classTier: params.teacher.assignedClassTier,
    className: params.teacher.assignedClassName,
    status: 'present',
    createdAt: now,
  };

  const docRef = await addDoc(attRef, sanitizeForFirestore(attData));
  await updateDoc(doc(kidsCol(cId, 'kids_teachers'), params.teacher.id), {
    attendanceCount: increment(1),
    lastCheckInAt: now,
    updatedAt: now,
  });

  return {
    record: { id: docRef.id, ...(attData as any) },
    alreadyCheckedIn: false,
  };
}

export function subscribeToTodayTeacherAttendance(
  churchId: string,
  callback: (records: KidsTeacherAttendanceRecord[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  const today = toIsoDateString(new Date());
  return onSnapshot(
    query(kidsCol(cId, 'kids_teacher_attendance'), where('date', '==', today)),
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    },
    () => callback([])
  );
}

// ─── BIBLE LEARNING CENTER (STORIES, QUIZZES, SONGS, CURRICULUM) ──

export async function getOrInitStories(churchId?: string): Promise<KidsBibleStory[]> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const colRef = kidsCol(cId, 'kids_stories');
  const snap = await getDocs(colRef);
  if (!snap.empty) {
    return sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
  }

  const now = serverTimestamp();
  const defaults: Omit<KidsBibleStory, 'id'>[] = [
    {
      storyId: 'STORY-001',
      churchId: cId,
      title: 'David and Goliath',
      titleTelugu: 'దావీదు మరియు గొల్యాతు',
      scriptureRef: '1 Samuel 17',
      theme: 'Courage & Faith',
      coverEmoji: '⚔️',
      readTime: '6 min',
      summary: 'How a young shepherd boy defeated a giant champion through steadfast trust in God.',
      summaryTelugu: 'ఒక యువ గొర్రెల కాపరి దేవునియందు నమ్మకముతో గొల్యాతును ఎలా ఓడించాడో ఈ కథ తెలుపుతుంది.',
      isPublished: true,
      pages: [
        {
          pageNumber: 1,
          heading: 'The Giant Challenger',
          illustrationEmoji: '🛡️',
          textEnglish:
            'Every morning and evening for forty days, a giant named Goliath defied the army of Israel. The soldiers were terrified!',
          textTelugu:
            'నలభై దినములు ప్రతి ఉదయము మరియు సాయంత్రము గొల్యాతు ఇశ్రాయేలు సైన్యమును సవాలు చేసెను.',
        },
        {
          pageNumber: 2,
          heading: 'Five Smooth Stones',
          illustrationEmoji: '🪨',
          textEnglish:
            'Young David refused heavy armor. He chose five smooth stones from the stream and trusted in the LORD Almighty!',
          textTelugu:
            'దావీదు వాగులోనుండి ఐదు నునుపైన రాళ్ళను ఏరుకొని యెహోవా నామమున బయలుదేరెను.',
        },
        {
          pageNumber: 3,
          heading: 'The Victory of the Lord',
          illustrationEmoji: '🏆',
          textEnglish:
            'David said: "I come against you in the name of the LORD Almighty!" With one stone, the giant fell!',
          textTelugu: 'యెహోవా పేరట విసిరిన ఒక్క రాతితోనే గొల్యాతు నేలకూల్చెను!',
        },
      ],
      reflectionQuestions: [
        {
          questionEnglish: 'Why was David not afraid of Goliath?',
          questionTelugu: 'దావీదు గొల్యాతును చూచి ఎందుకు భయపడలేదు?',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      storyId: 'STORY-002',
      churchId: cId,
      title: "Daniel in the Lions' Den",
      titleTelugu: 'సింహాల బోనులో దానియేలు',
      scriptureRef: 'Daniel 6',
      theme: 'Prayer & Faithfulness',
      coverEmoji: '🦁',
      readTime: '5 min',
      summary: "Daniel remained faithful in daily prayer, and God sent an angel to shut the lions' mouths.",
      summaryTelugu: 'దానియేలు దినమునకు మూడు మార్లు ప్రార్థించెను; దేవుడు సింహాల నోళ్ళు మూయించెను.',
      isPublished: true,
      pages: [
        {
          pageNumber: 1,
          heading: 'Three Times a Day',
          illustrationEmoji: '🙏',
          textEnglish:
            'Daniel opened his window toward Jerusalem and knelt down to pray three times every single day.',
          textTelugu: 'దానియేలు ప్రతిదినము మూడుసార్లు దేవునికి మోకరించి ప్రార్థించుచుండెను.',
        },
        {
          pageNumber: 2,
          heading: 'The Angel of Protection',
          illustrationEmoji: '✨',
          textEnglish:
            '"My God sent His angel, and He shut the lions\' mouths so they have not hurt me!"',
          textTelugu: '"నా దేవుడు తన దూతను పంపి సింహముల నోళ్ళు మూయించెను!"',
        },
      ],
      reflectionQuestions: [
        {
          questionEnglish: 'How often did Daniel pray each day?',
          questionTelugu: 'దానియేలు ప్రతిరోజూ ఎన్నిసార్లు ప్రార్థన చేసాడు?',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const results: KidsBibleStory[] = [];
  for (const s of defaults) {
    const ref = await addDoc(colRef, sanitizeForFirestore(s));
    results.push({ id: ref.id, ...s });
  }
  return results;
}

export function subscribeToStories(
  churchId: string,
  callback: (stories: KidsBibleStory[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_stories'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as KidsBibleStory[];
      callback(sortByDateDesc(list));
    },
    () => callback([])
  );
}

export async function saveStory(
  churchId: string,
  story: Partial<KidsBibleStory>
): Promise<string> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const now = serverTimestamp();
  if (story.id) {
    const { id, ...rest } = story;
    await updateDoc(doc(kidsCol(cId, 'kids_stories'), id), sanitizeForFirestore({ ...rest, updatedAt: now }));
    return id;
  }
  const payload: Omit<KidsBibleStory, 'id'> = {
    storyId: story.storyId || `STORY-${Date.now().toString().slice(-4)}`,
    churchId: cId,
    title: story.title || 'Bible Story',
    titleTelugu: story.titleTelugu || story.title || '',
    scriptureRef: story.scriptureRef || 'Bible',
    theme: story.theme || 'Faith',
    coverEmoji: story.coverEmoji || '📖',
    coverImageUrl: story.coverImageUrl || '',
    readTime: story.readTime || '5 min',
    summary: story.summary || '',
    summaryTelugu: story.summaryTelugu || '',
    pages: story.pages || [],
    reflectionQuestions: story.reflectionQuestions || [],
    isPublished: story.isPublished !== undefined ? story.isPublished : true,
    createdAt: now,
    updatedAt: now,
  };
  const ref = await addDoc(kidsCol(cId, 'kids_stories'), sanitizeForFirestore(payload));
  return ref.id;
}

export async function deleteStory(churchId: string, storyDocId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await deleteDoc(doc(kidsCol(cId, 'kids_stories'), storyDocId));
}

export async function getOrInitQuizzes(churchId?: string): Promise<KidsQuiz[]> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const colRef = kidsCol(cId, 'kids_quizzes');
  const snap = await getDocs(colRef);
  if (!snap.empty) {
    return sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
  }

  const now = serverTimestamp();
  const defaults: Omit<KidsQuiz, 'id'>[] = [
    {
      quizId: 'QUIZ-001',
      churchId: cId,
      title: 'Heroes of Faith Challenge',
      titleTelugu: 'విశ్వాస వీరుల క్విజ్',
      scriptureRef: 'Hebrews 11 & 1 Samuel 17',
      pointsReward: 100,
      badgeReward: '🏅 Faith Champion',
      coverEmoji: '🏆',
      difficulty: 'beginner',
      isPublished: true,
      questions: [
        {
          id: 'q1',
          questionEnglish: 'How many smooth stones did David pick from the stream?',
          questionTelugu: 'దావీదు వాగులోనుండి ఎన్ని నునుపైన రాళ్ళను ఏరుకొనెను?',
          options: ['Three stones', 'Five stones', 'Seven stones', 'Twelve stones'],
          correctIndex: 1,
          explanation: 'David chose five smooth stones from the stream (1 Samuel 17:40).',
        },
        {
          id: 'q2',
          questionEnglish: 'How many times a day did Daniel pray to God?',
          questionTelugu: 'దానియేలు ప్రతిరోజూ ఎన్నిసార్లు ప్రార్థించెను?',
          options: ['Once', 'Twice', 'Three times', 'Seven times'],
          correctIndex: 2,
          explanation: 'Daniel knelt and prayed three times a day (Daniel 6:10).',
        },
        {
          id: 'q3',
          questionEnglish: 'Who built the Ark to survive the great flood?',
          questionTelugu: 'జలప్రళయము నుండి రక్షించుటకు ఓడను కట్టినదెవరు?',
          options: ['Abraham', 'Moses', 'Noah', 'David'],
          correctIndex: 2,
          explanation: 'Noah obeyed God and built the Ark (Genesis 6).',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const results: KidsQuiz[] = [];
  for (const q of defaults) {
    const ref = await addDoc(colRef, sanitizeForFirestore(q));
    results.push({ id: ref.id, ...q });
  }
  return results;
}

export function subscribeToQuizzes(
  churchId: string,
  callback: (quizzes: KidsQuiz[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_quizzes'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as KidsQuiz[];
      callback(sortByDateDesc(list));
    },
    () => callback([])
  );
}

export async function saveQuiz(churchId: string, quiz: Partial<KidsQuiz>): Promise<string> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const now = serverTimestamp();
  if (quiz.id) {
    const { id, ...rest } = quiz;
    await updateDoc(doc(kidsCol(cId, 'kids_quizzes'), id), sanitizeForFirestore({ ...rest, updatedAt: now }));
    return id;
  }
  const payload: Omit<KidsQuiz, 'id'> = {
    quizId: quiz.quizId || `QUIZ-${Date.now().toString().slice(-4)}`,
    churchId: cId,
    title: quiz.title || 'Bible Quiz',
    titleTelugu: quiz.titleTelugu || quiz.title || '',
    scriptureRef: quiz.scriptureRef || 'Bible',
    pointsReward: quiz.pointsReward || 50,
    badgeReward: quiz.badgeReward || '🌟 Quiz Star',
    coverEmoji: quiz.coverEmoji || '🧠',
    difficulty: quiz.difficulty || 'beginner',
    isPublished: quiz.isPublished !== undefined ? quiz.isPublished : true,
    questions: quiz.questions || [],
    createdAt: now,
    updatedAt: now,
  };
  const ref = await addDoc(kidsCol(cId, 'kids_quizzes'), sanitizeForFirestore(payload));
  return ref.id;
}

export async function deleteQuiz(churchId: string, quizDocId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await deleteDoc(doc(kidsCol(cId, 'kids_quizzes'), quizDocId));
}

export async function getOrInitSongs(churchId?: string): Promise<KidsWorshipSong[]> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const colRef = kidsCol(cId, 'kids_songs');
  const snap = await getDocs(colRef);
  if (!snap.empty) {
    return sortByDateDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
  }

  const now = serverTimestamp();
  const defaults: Omit<KidsWorshipSong, 'id'>[] = [
    {
      songId: 'SONG-001',
      churchId: cId,
      title: 'Jesus Loves Me This I Know',
      titleTelugu: 'యేసు నన్ను ప్రేమించును',
      category: 'action_song',
      youtubeVideoId: 'owx3ao42kwI',
      duration: '2:45',
      coverEmoji: '🎵',
      isPublished: true,
      lyricsEnglish:
        'Jesus loves me! This I know,\nFor the Bible tells me so.\nLittle ones to Him belong;\nThey are weak, but He is strong.\n\nYes, Jesus loves me! Yes, Jesus loves me!',
      lyricsTelugu:
        'యేసు నన్ను ప్రేమించును\nసత్య వేదం తెలుపును\nచిన్నవారందరు తనవారు\nఆయన బలవంతుడు!',
      createdAt: now,
      updatedAt: now,
    },
    {
      songId: 'SONG-002',
      churchId: cId,
      title: 'My God Is So Big',
      titleTelugu: 'మా దేవుడు మహా గొప్పవాడు',
      category: 'action_dance',
      youtubeVideoId: '1b8yE8V0sYw',
      duration: '2:15',
      coverEmoji: '🙌',
      isPublished: true,
      lyricsEnglish:
        "My God is so big, so strong and so mighty,\nThere's nothing my God cannot do!\nThe mountains are His, the rivers are His,\nThe stars are His handiwork too!",
      lyricsTelugu:
        'మా దేవుడు ఎంతో గొప్పవాడు, బలవంతుడు!\nఆయన చేయలేనిది ఏదీ లేదు!',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const results: KidsWorshipSong[] = [];
  for (const s of defaults) {
    const ref = await addDoc(colRef, sanitizeForFirestore(s));
    results.push({ id: ref.id, ...s });
  }
  return results;
}

export function subscribeToSongs(
  churchId: string,
  callback: (songs: KidsWorshipSong[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_songs'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as KidsWorshipSong[];
      callback(sortByDateDesc(list));
    },
    () => callback([])
  );
}

export async function saveSong(churchId: string, song: Partial<KidsWorshipSong>): Promise<string> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const now = serverTimestamp();
  if (song.id) {
    const { id, ...rest } = song;
    await updateDoc(doc(kidsCol(cId, 'kids_songs'), id), sanitizeForFirestore({ ...rest, updatedAt: now }));
    return id;
  }
  const payload: Omit<KidsWorshipSong, 'id'> = {
    songId: song.songId || `SONG-${Date.now().toString().slice(-4)}`,
    churchId: cId,
    title: song.title || 'Action Song',
    titleTelugu: song.titleTelugu || song.title || '',
    category: song.category || 'action_song',
    youtubeVideoId: song.youtubeVideoId || '',
    audioUrl: song.audioUrl || '',
    thumbnailUrl: song.thumbnailUrl || '',
    lyricsEnglish: song.lyricsEnglish || '',
    lyricsTelugu: song.lyricsTelugu || '',
    duration: song.duration || '3:00',
    coverEmoji: song.coverEmoji || '🎵',
    isPublished: song.isPublished !== undefined ? song.isPublished : true,
    createdAt: now,
    updatedAt: now,
  };
  const ref = await addDoc(kidsCol(cId, 'kids_songs'), sanitizeForFirestore(payload));
  return ref.id;
}

export async function deleteSong(churchId: string, songDocId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await deleteDoc(doc(kidsCol(cId, 'kids_songs'), songDocId));
}

// ─── CURRICULUM & LAUNCH SETTINGS ───────────────────────────────

export async function getOrInitCurriculum(churchId?: string): Promise<KidsCurriculumLesson[]> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const colRef = kidsCol(cId, 'kids_curriculum');
  const snap = await getDocs(colRef);
  if (!snap.empty) {
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }) as KidsCurriculumLesson)
      .sort((a, b) => (a.weekNumber || 0) - (b.weekNumber || 0));
  }

  const now = serverTimestamp();
  const sampleWeek1: Omit<KidsCurriculumLesson, 'id'> = {
    type: '52_week',
    weekNumber: 1,
    quarter: 'Q1',
    quarterTheme: 'Q1: Beginnings & God’s Creation',
    title: 'God Creates a Wonderful World',
    titleTelugu: 'దేవుడు అద్భుతమైన లోకాన్ని సృష్టించెను',
    scriptureRef: 'Genesis 1:1-31',
    scriptureRefTelugu: 'ఆదికాండము 1:1-31',
    bigIdea: 'God spoke everything into existence and calls His creation very good!',
    bigIdeaTelugu: 'దేవుడు తన వాక్కుతో సమస్తమును సృష్టించి, అది చాలా మంచిదని పలికెను!',
    memoryVerse: {
      reference: 'Genesis 1:1',
      referenceTelugu: 'ఆదికాండము 1:1',
      verseEnglish: 'In the beginning God created the heavens and the earth.',
      verseTelugu: 'ఆదియందు దేవుడు భూమ్యాకాశములను సృజించెను.',
    },
    teacherPrep: {
      prayerFocus: 'Pray children marvel at God as Creator and know they are fearfully made.',
      prayerFocusTelugu: 'పిల్లలు సృష్టికర్తయైన దేవుని మహిమను గుర్తించాలని ప్రార్థించండి.',
      suppliesNeeded: ['Creation flashcards', 'Coloring sheets', 'Globe or nature pictures'],
      schedule: [
        { timeMinutes: 10, segment: 'Welcome & Worship', description: 'Sing Creation Praise songs' },
        { timeMinutes: 20, segment: 'Bible Story', description: 'Seven Days of Creation walkthrough' },
        { timeMinutes: 15, segment: 'Memory Verse & Craft', description: 'Recite Genesis 1:1' },
      ],
    },
    tierGuides: {
      nursery: {
        tier: 'nursery',
        tierName: 'Nursery Angels',
        focusAge: '0-2 yrs',
        objective: 'God made the sun, moon, and me!',
        objectiveTelugu: 'దేవుడు సూర్యుని, చంద్రుని మరియు నన్ను సృష్టించెను!',
        activityName: 'Creation Peek-a-Boo',
        activityInstructions: 'Show sun and animal plushies while saying "God made this!"',
        activityInstructionsTelugu: 'జంతువుల బొమ్మలను చూపిస్తూ దేవుడు వీటిని చేసెనని చెప్పండి.',
        discussionQuestions: ['Who made the stars and animals?'],
      },
      beginners: {
        tier: 'beginners',
        tierName: 'Beginners Kingdom',
        focusAge: '3-5 yrs',
        objective: 'God created the world in six days and rested on the seventh.',
        objectiveTelugu: 'దేవుడు ఆరు దినములలో లోకమును సృష్టించెను.',
        activityName: 'Creation Wheel Craft',
        activityInstructions: 'Color each segment for Days 1 to 6.',
        activityInstructionsTelugu: 'సృష్టి దినముల చక్రమునకు రంగులు వేయించండి.',
        discussionQuestions: ['What is your favorite animal God made?'],
      },
      primary: {
        tier: 'primary',
        tierName: 'Primary Stars',
        focusAge: '6-8 yrs',
        objective: 'Understand the order of creation and human stewardship.',
        objectiveTelugu: 'సృష్టి క్రమమును మరియు మన బాధ్యతను తెలుసుకొనుట.',
        activityName: 'Day-by-Day Relay',
        activityInstructions: 'Match Creation Day cards 1-7 in order.',
        activityInstructionsTelugu: 'సృష్టి దినముల కార్డులను వరుసగా పేర్చండి.',
        discussionQuestions: ['Why did God say creation was "very good"?'],
      },
      junior: {
        tier: 'junior',
        tierName: 'Junior Champions',
        focusAge: '9-12 yrs',
        objective: 'Explore Genesis 1 & Psalm 19: creation declares God’s glory.',
        objectiveTelugu: 'సృష్టి దేవుని మహిమను వివరించుచున్నదని గ్రహించుట.',
        activityName: 'Creation Scavenger Hunt',
        activityInstructions: 'Find verse proofs of God’s creativity in nature.',
        activityInstructionsTelugu: 'ప్రకృతిలో దేవుని జ్ఞానమును గుర్తించండి.',
        discussionQuestions: ['How should we care for God’s creation today?'],
      },
      teens: {
        tier: 'teens',
        tierName: 'Teens for Christ',
        focusAge: '13-17 yrs',
        objective: 'Apologetics of intelligent design and purpose in Christ.',
        objectiveTelugu: 'క్రీస్తులో సృష్టి ఉద్దేశ్యమును అర్థం చేసుకొనుట.',
        activityName: 'Worldview Roundtable',
        activityInstructions: 'Discuss Colossians 1:16 and purpose.',
        activityInstructionsTelugu: 'కొలొస్సయులకు 1:16 పై చర్చించండి.',
        discussionQuestions: ['How does knowing you are made in God’s image shape your identity?'],
      },
    },
    isCurrentWeek: true,
    academicYear: '2026-2027',
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(colRef, 'week_1'), sanitizeForFirestore(sampleWeek1));
  return [{ id: 'week_1', ...sampleWeek1 }];
}

export function subscribeToCurriculum(
  churchId: string,
  callback: (lessons: KidsCurriculumLesson[]) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_curriculum'),
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      })) as KidsCurriculumLesson[];
      list.sort((a, b) => (a.weekNumber || 0) - (b.weekNumber || 0));
      callback(list);
    },
    () => callback([])
  );
}

export async function saveCurriculumLesson(
  churchId: string,
  lesson: Partial<KidsCurriculumLesson>
): Promise<string> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const now = serverTimestamp();
  const docId =
    lesson.id ||
    (lesson.type === 'custom'
      ? `custom_${Date.now()}`
      : `week_${lesson.weekNumber || Date.now()}`);
  await setDoc(
    doc(kidsCol(cId, 'kids_curriculum'), docId),
    sanitizeForFirestore({ ...lesson, updatedAt: now }),
    { merge: true }
  );
  return docId;
}

export async function deleteCurriculumLesson(churchId: string, lessonId: string): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await deleteDoc(doc(kidsCol(cId, 'kids_curriculum'), lessonId));
}

function getCurriculumConfigDocRef(churchId?: string) {
  return doc(
    db,
    RHEMA_ROOT_COLLECTION,
    churchId || RHEMA_CHURCH_ID,
    'kids_settings',
    'curriculum_config'
  );
}

export function subscribeToCurriculumConfig(
  churchId: string,
  callback: (config: KidsCurriculumConfig) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  const defaultConfig: KidsCurriculumConfig = {
    mode: '52_week',
    is52WeekEnabled: true,
    isLaunched: false,
    officialLaunchDate: null,
    manualOverrideWeek: null,
    customActiveLessonId: null,
  };
  return onSnapshot(
    getCurriculumConfigDocRef(cId),
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data() as KidsCurriculumConfig;
        const is52WeekEnabled =
          raw.is52WeekEnabled !== undefined
            ? raw.is52WeekEnabled
            : raw.mode !== 'custom';
        const mode: CurriculumMode = raw.mode || (is52WeekEnabled ? '52_week' : 'custom');
        callback({
          ...defaultConfig,
          ...raw,
          mode,
          is52WeekEnabled,
        });
      } else {
        callback(defaultConfig);
      }
    },
    () => callback(defaultConfig)
  );
}

export async function saveCurriculumConfig(
  churchId: string,
  config: Partial<KidsCurriculumConfig>
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await setDoc(
    getCurriculumConfigDocRef(cId),
    sanitizeForFirestore({ ...config, updatedAt: serverTimestamp() }),
    { merge: true }
  );
}

export async function launch52WeekCurriculum(
  churchId: string,
  launchDate?: string
): Promise<void> {
  await saveCurriculumConfig(churchId, {
    mode: '52_week',
    is52WeekEnabled: true,
    isLaunched: true,
    officialLaunchDate: launchDate || getNextSundayDateString(),
    manualOverrideWeek: null,
  });
}

// ─── VBS HOUSE CUP & BADGES ─────────────────────────────────────

export async function getOrInitVBSEvent(churchId?: string): Promise<KidsVBSEventRecord> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const colRef = kidsCol(cId, 'kids_events');
  const snap = await getDocs(colRef);
  if (!snap.empty) {
    const doc0 = snap.docs[0];
    return { id: doc0.id, ...(doc0.data() as any) };
  }

  const now = serverTimestamp();
  const defaultVBS: Omit<KidsVBSEventRecord, 'id'> = {
    eventId: 'VBS-2026',
    churchId: cId,
    title: 'VBS 2026: Kingdom Champions!',
    titleTelugu: 'VBS 2026: దేవుని రాజ్యపు వీరులు!',
    themeVerse: '"I can do all things through Christ who strengthens me." - Phil 4:13',
    themeVerseTelugu: '"నన్ను బలపరచువానియందే నేను సమస్తమును చేయగలను." - ఫిలిప్పీ 4:13',
    startDate: '2026-05-12',
    endDate: '2026-05-16',
    status: 'active',
    houses: [
      { id: 'house_red', name: 'Red Lions of Judah', nameTelugu: 'యూదా సింహాలు', color: '#EF4444', score: 150, memberCount: 0 },
      { id: 'house_blue', name: 'Blue Eagles of Faith', nameTelugu: 'విశ్వాస గరుత్మంతులు', color: '#3B82F6', score: 140, memberCount: 0 },
      { id: 'house_green', name: 'Green Olive Branches', nameTelugu: 'పచ్చని ఒలీవ కొమ్మలు', color: '#10B981', score: 135, memberCount: 0 },
      { id: 'house_gold', name: 'Gold Crown Challengers', nameTelugu: 'బంగారు కిరీట వీరులు', color: '#F59E0B', score: 160, memberCount: 0 },
    ],
    totalRegistered: 0,
    createdAt: now,
    updatedAt: now,
  };

  const docRef = await addDoc(colRef, sanitizeForFirestore(defaultVBS));
  return { id: docRef.id, ...defaultVBS };
}

export function subscribeToVBSEvent(
  churchId: string,
  callback: (event: KidsVBSEventRecord | null) => void
): () => void {
  const cId = churchId || RHEMA_CHURCH_ID;
  return onSnapshot(
    kidsCol(cId, 'kids_events'),
    (snap) => {
      if (snap.empty) {
        callback(null);
      } else {
        const d0 = snap.docs[0];
        callback({ id: d0.id, ...(d0.data() as any) });
      }
    },
    () => callback(null)
  );
}

export async function updateVBSHouseScore(
  churchId: string,
  eventId: string,
  houseId: string,
  deltaPoints: number
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const eventRef = doc(kidsCol(cId, 'kids_events'), eventId);
  const snap = await getDoc(eventRef);
  if (!snap.exists()) return;
  const eventData = snap.data() as KidsVBSEventRecord;
  const updatedHouses = (eventData.houses || []).map((h) =>
    h.id === houseId ? { ...h, score: Math.max(0, (h.score || 0) + deltaPoints) } : h
  );
  await updateDoc(eventRef, {
    houses: updatedHouses,
    updatedAt: serverTimestamp(),
  });
}

export async function saveVBSEventDetails(
  churchId: string,
  eventId: string,
  updates: Partial<KidsVBSEventRecord>
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await updateDoc(
    doc(kidsCol(cId, 'kids_events'), eventId),
    sanitizeForFirestore({ ...updates, updatedAt: serverTimestamp() })
  );
}

export function getKingdomBadges(): KidsBadge[] {
  return [
    {
      id: 'badge_1',
      title: 'Faithful Spark',
      titleTelugu: 'నమ్మకమైన బిడ్డ',
      description: 'Attended 4 consecutive Sundays in class',
      emoji: '🕯️',
      color: '#F59E0B',
      pointsRequired: 50,
      category: 'attendance',
    },
    {
      id: 'badge_2',
      title: 'Memory Verse Pro',
      titleTelugu: 'కంఠస్థ వాక్య వీరుడు',
      description: 'Mastered 3 bilingual memory verses',
      emoji: '📜',
      color: '#3B82F6',
      pointsRequired: 100,
      category: 'scripture',
    },
    {
      id: 'badge_3',
      title: 'Quiz Champion',
      titleTelugu: 'క్విజ్ విజేత',
      description: 'Scored 100% on a Bible Story Quiz',
      emoji: '🏆',
      color: '#10B981',
      pointsRequired: 150,
      category: 'quiz',
    },
    {
      id: 'badge_4',
      title: 'VBS Kingdom Hero',
      titleTelugu: 'VBS విజేత',
      description: 'Completed full Vacation Bible School',
      emoji: '👑',
      color: '#8B5CF6',
      pointsRequired: 200,
      category: 'vbs',
    },
  ];
}

// ─── CERTIFICATE SETTINGS ───────────────────────────────────────

export async function getCertificateSettings(churchId?: string): Promise<KidsCertificateSettings> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const fallback: KidsCertificateSettings = {
    directorName: 'Sis. Jayanthi Admin',
    directorTitle: 'Children’s Ministry Director',
    pastorName: 'Rev. Dr. Pramod',
    pastorTitle: 'Senior Pastor',
    churchName: 'Rhema Christian Ministry',
  };
  try {
    const snap = await getDoc(getSettingsDocRef(cId, 'certificate'));
    if (snap.exists()) return { ...fallback, ...(snap.data() as KidsCertificateSettings) };
    const churchSnap = await getDoc(getChurchDocRef(cId));
    const churchData = churchSnap.data() as any;
    return {
      ...fallback,
      churchName: churchData?.name || fallback.churchName,
    };
  } catch {
    return fallback;
  }
}

export async function saveCertificateSettings(
  churchId: string,
  settings: KidsCertificateSettings
): Promise<void> {
  const cId = churchId || RHEMA_CHURCH_ID;
  await setDoc(
    getSettingsDocRef(cId, 'certificate'),
    sanitizeForFirestore({ ...settings, updatedAt: serverTimestamp() }),
    { merge: true }
  );
}

// ─── MEMBER / HOUSEHOLD RESOLUTION HELPERS ──────────────────────

export interface SimpleChurchMember {
  id: string;
  accountId?: string;
  name: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  relation?: string;
  profilePhoto?: string;
}

export async function resolveFamilyIdForUser(
  churchId: string,
  uid: string,
  phone?: string
): Promise<{ memberId: string; familyId: string; memberName?: string; memberPhone?: string }> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const membersRef = kidsCol(cId, 'members');
  if (uid) {
    try {
      const mSnap = await getDoc(doc(membersRef, uid));
      if (mSnap.exists()) {
        const d = mSnap.data() as any;
        return {
          memberId: mSnap.id,
          familyId: d.accountId || mSnap.id,
          memberName: d.name || `${d.firstName || ''} ${d.lastName || ''}`.trim(),
          memberPhone: d.phone || d.mobileNumber || d.phoneNumber || phone || '',
        };
      }
    } catch {
      // ignore
    }
  }
  if (phone) {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length >= 8) {
      const allSnap = await getDocs(membersRef);
      for (const mDoc of allSnap.docs) {
        const d = mDoc.data() as any;
        const cand = String(d.phone || d.mobileNumber || d.phoneNumber || '').replace(/\D/g, '');
        if (cand.endsWith(cleanPhone) || cleanPhone.endsWith(cand.slice(-10))) {
          return {
            memberId: mDoc.id,
            familyId: d.accountId || mDoc.id,
            memberName: d.name || `${d.firstName || ''} ${d.lastName || ''}`.trim(),
            memberPhone: d.phone || d.mobileNumber || phone,
          };
        }
      }
    }
  }
  return { memberId: uid, familyId: uid, memberPhone: phone };
}

export async function fetchChurchMembersForKids(churchId?: string): Promise<SimpleChurchMember[]> {
  const cId = churchId || RHEMA_CHURCH_ID;
  const snap = await getDocs(kidsCol(cId, 'members'));
  return snap.docs
    .map((d) => {
      const m = d.data() as any;
      const name = (m.name || `${m.firstName || ''} ${m.lastName || ''}`).trim() || 'Member';
      return {
        id: d.id,
        accountId: m.accountId || d.id,
        name,
        firstName: m.firstName,
        lastName: m.lastName,
        phone: m.phone || m.mobileNumber || m.phoneNumber || m.referencePhone || '',
        email: m.email || '',
        relation: m.relation || '',
        profilePhoto: m.profilePhoto || m.photoUrl || '',
      };
    })
    .filter((m) => !['Son', 'Daughter', 'Child'].includes(m.relation || ''))
    .sort((a, b) => a.name.localeCompare(b.name));
}

