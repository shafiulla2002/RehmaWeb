import { getFunctions, httpsCallable } from 'firebase/functions';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  getDatabase,
  ref as rtdbRef,
  onValue,
  limitToLast,
  query,
  update,
  type Database,
} from 'firebase/database';
import { app, auth, storage as defaultStorage } from './firebase';
import type {
  AdminMatrimonyCounts,
  AdminMatrimonyPlansAndSubsResponse,
  AdminMatrimonyProfileDetail,
  AdminMatrimonyProfileSummary,
  GetMatrimonyInterestsHubResponse,
  GetMatrimonyMatchesResponse,
  MatrimonyChatContact,
  MatrimonyChatMessage,
  MatrimonyHiddenProfileItem,
  MatrimonyMatchCandidate,
  MatrimonyMatchTab,
  MatrimonyMatchesFilter,
  MatrimonyMembershipInfo,
  MatrimonyNotificationFeedItem,
  MatrimonyNotificationPreferences,
  MatrimonyPhotoRequestItem,
  MatrimonyPlanSpec,
  MatrimonyStatusResponse,
  MemberEntitlements,
  SearchMatrimonyByIdResponse,
  StartRegistrationResponse,
} from '@/types/matrimony';

const MATRIMONY_FUNCTIONS_REGION = 'us-central1';
const DEFAULT_PROJECT_ID = 'rhema-global-ministries';
export const MATRIMONY_BUCKET_URL = 'gs://rhema-global-ministries-matrimony';
const RTDB_URL = 'https://rhema-global-ministries-default-rtdb.firebaseio.com';
const STORAGE_CACHE_PREFIX = '@rhema_web_matrimony_v2_';

const DEFAULT_TTL_MS = 2 * 60 * 1000;
const PLANS_TTL_MS = 10 * 60 * 1000;
const ADMIN_TTL_MS = 90 * 1000;

const matrimonyFunctions = getFunctions(app, MATRIMONY_FUNCTIONS_REGION);
let _matrimonyStorage: ReturnType<typeof getStorage> | null = null;
let _matrimonyRtdb: Database | null = null;

function getMatrimonyStorage() {
  if (_matrimonyStorage) return _matrimonyStorage;
  try {
    _matrimonyStorage = getStorage(app, MATRIMONY_BUCKET_URL);
  } catch {
    _matrimonyStorage = defaultStorage;
  }
  return _matrimonyStorage;
}

export function getMatrimonyRtdb(): Database {
  if (!_matrimonyRtdb) {
    _matrimonyRtdb = getDatabase(app, RTDB_URL);
  }
  return _matrimonyRtdb;
}

export function getMatrimonyRoomId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export interface HomeSummaryPayload {
  success: boolean;
  registered?: boolean;
  profileStatus?: string;
  unreadNotificationsCount?: number;
  viewerEntitlements?: MemberEntitlements;
  status?: MatrimonyStatusResponse;
  registration?: StartRegistrationResponse;
  allMatches?: GetMatrimonyMatchesResponse;
  newMatches?: GetMatrimonyMatchesResponse;
  viewedYou?: GetMatrimonyMatchesResponse;
  viewedByYou?: GetMatrimonyMatchesResponse;
}

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

interface UidCacheStore {
  uid: string;
  hydrated: boolean;
  cacheVersion: number;
  inflight: Map<string, Promise<any>>;
  resolvedUrls: Map<string, string>;
  registration: CacheEntry<StartRegistrationResponse> | null;
  status: CacheEntry<MatrimonyStatusResponse> | null;
  homeSummary: CacheEntry<HomeSummaryPayload> | null;
  matchesByKey: Map<string, CacheEntry<GetMatrimonyMatchesResponse>>;
  interestsHub: CacheEntry<GetMatrimonyInterestsHubResponse> | null;
  chatContacts: CacheEntry<{
    success: boolean;
    contacts: MatrimonyChatContact[];
    canMessage?: boolean;
    viewerTier?: string;
  }> | null;
  plans: CacheEntry<{ success: boolean; plans: MatrimonyPlanSpec[] }> | null;
  entitlements: CacheEntry<{ success: boolean; entitlements: MemberEntitlements }> | null;
  notificationsFeed: CacheEntry<{
    success: boolean;
    notifications: MatrimonyNotificationFeedItem[];
    unreadCount: number;
  }> | null;
  photoRequests: CacheEntry<{ success: boolean; requests: MatrimonyPhotoRequestItem[] }> | null;
  hiddenProfiles: {
    dont_show: CacheEntry<{ success: boolean; profiles: MatrimonyHiddenProfileItem[] }> | null;
    blocked: CacheEntry<{ success: boolean; profiles: MatrimonyHiddenProfileItem[] }> | null;
  };
  adminDashboard: CacheEntry<{ success: boolean; counts: AdminMatrimonyCounts }> | null;
  adminProfilesByKey: Map<
    string,
    CacheEntry<{ success: boolean; profiles: AdminMatrimonyProfileSummary[]; counts?: AdminMatrimonyCounts }>
  >;
  adminProfileDetailByUid: Map<string, CacheEntry<AdminMatrimonyProfileDetail>>;
  adminPlansAndSubs: CacheEntry<AdminMatrimonyPlansAndSubsResponse> | null;
  lastPrefetchAt: number;
}

let activeStore: UidCacheStore | null = null;
let diskPersistTimer: ReturnType<typeof setTimeout> | null = null;

function getStore(): UidCacheStore {
  const uid = auth.currentUser?.uid || 'anon';
  if (activeStore && activeStore.uid === uid) return activeStore;
  activeStore = {
    uid,
    hydrated: false,
    cacheVersion: 0,
    inflight: new Map(),
    resolvedUrls: new Map(),
    registration: null,
    status: null,
    homeSummary: null,
    matchesByKey: new Map(),
    interestsHub: null,
    chatContacts: null,
    plans: null,
    entitlements: null,
    notificationsFeed: null,
    photoRequests: null,
    hiddenProfiles: { dont_show: null, blocked: null },
    adminDashboard: null,
    adminProfilesByKey: new Map(),
    adminProfileDetailByUid: new Map(),
    adminPlansAndSubs: null,
    lastPrefetchAt: 0,
  };
  hydrateFromLocalStorage(activeStore);
  return activeStore;
}

function hydrateFromLocalStorage(s: UidCacheStore): void {
  if (s.hydrated || typeof window === 'undefined' || !s.uid || s.uid === 'anon') return;
  s.hydrated = true;
  try {
    const raw = localStorage.getItem(`${STORAGE_CACHE_PREFIX}${s.uid}`);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const savedAt = typeof parsed?.savedAt === 'number' ? parsed.savedAt : 0;
    if (Date.now() - savedAt > 24 * 60 * 60 * 1000) return;

    // Seed with fetchedAt = 0 (warm snapshot rendered immediately at 0ms while SWR updates)
    if (parsed.registration) s.registration = { data: parsed.registration, fetchedAt: 0 };
    if (parsed.status) s.status = { data: parsed.status, fetchedAt: 0 };
    if (parsed.homeSummary) s.homeSummary = { data: parsed.homeSummary, fetchedAt: 0 };
    if (parsed.interestsHub) s.interestsHub = { data: parsed.interestsHub, fetchedAt: 0 };
    if (parsed.chatContacts) s.chatContacts = { data: parsed.chatContacts, fetchedAt: 0 };
    if (parsed.plans) s.plans = { data: parsed.plans, fetchedAt: 0 };
    if (parsed.entitlements) s.entitlements = { data: parsed.entitlements, fetchedAt: 0 };
    if (parsed.notificationsFeed) s.notificationsFeed = { data: parsed.notificationsFeed, fetchedAt: 0 };
    if (parsed.photoRequests) s.photoRequests = { data: parsed.photoRequests, fetchedAt: 0 };
    if (parsed.adminDashboard) s.adminDashboard = { data: parsed.adminDashboard, fetchedAt: 0 };
    if (parsed.adminPlansAndSubs) s.adminPlansAndSubs = { data: parsed.adminPlansAndSubs, fetchedAt: 0 };
    if (parsed.defaultMatches && parsed.defaultMatchesKey) {
      s.matchesByKey.set(parsed.defaultMatchesKey, { data: parsed.defaultMatches, fetchedAt: 0 });
    }
    if (parsed.adminAllProfiles) {
      s.adminProfilesByKey.set('all:', { data: parsed.adminAllProfiles, fetchedAt: 0 });
    }
  } catch {
    // ignore corrupt cache
  }
}

function schedulePersistToLocalStorage(): void {
  if (typeof window === 'undefined') return;
  const s = getStore();
  if (!s.uid || s.uid === 'anon') return;
  if (diskPersistTimer) clearTimeout(diskPersistTimer);
  diskPersistTimer = setTimeout(() => {
    diskPersistTimer = null;
    try {
      const defaultMatchesKey = stableMatchesKey({
        tab: 'all',
        matchBasis: 'partner_preferences',
        sortBy: 'best_match',
        filters: {},
      });
      const payload = {
        savedAt: Date.now(),
        registration: s.registration?.data || null,
        status: s.status?.data || null,
        homeSummary: s.homeSummary?.data || null,
        defaultMatchesKey,
        defaultMatches: s.matchesByKey.get(defaultMatchesKey)?.data || null,
        interestsHub: s.interestsHub?.data || null,
        chatContacts: s.chatContacts?.data || null,
        plans: s.plans?.data || null,
        entitlements: s.entitlements?.data || null,
        notificationsFeed: s.notificationsFeed?.data || null,
        photoRequests: s.photoRequests?.data || null,
        adminDashboard: s.adminDashboard?.data || null,
        adminPlansAndSubs: s.adminPlansAndSubs?.data || null,
        adminAllProfiles: s.adminProfilesByKey.get('all:')?.data || null,
      };
      localStorage.setItem(`${STORAGE_CACHE_PREFIX}${s.uid}`, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, 350);
}

function stableMatchesKey(params: {
  tab?: MatrimonyMatchTab;
  matchBasis?: 'partner_preferences' | 'all_filters';
  matchTier?: 'regular' | 'prime';
  sortBy?: string;
  filters?: MatrimonyMatchesFilter;
} = {}): string {
  const raw = params.filters || {};
  const norm: Record<string, unknown> = {};
  Object.keys(raw)
    .sort()
    .forEach((k) => {
      const v = (raw as Record<string, unknown>)[k];
      if (v === undefined || v === null || v === '' || v === false) return;
      norm[k] = Array.isArray(v) ? [...v].sort() : v;
    });
  return JSON.stringify({
    tab: params.tab || 'all',
    matchBasis: params.matchBasis || 'partner_preferences',
    matchTier: params.matchTier || 'regular',
    sortBy: params.sortBy || 'best_match',
    filters: norm,
  });
}

function isFresh<T>(entry: CacheEntry<T> | null | undefined, maxAgeMs: number): boolean {
  return Boolean(entry && entry.fetchedAt > 0 && Date.now() - entry.fetchedAt < maxAgeMs);
}

function patchCandidateInList(
  list: MatrimonyMatchCandidate[] | undefined,
  uid: string,
  updater: (c: MatrimonyMatchCandidate) => MatrimonyMatchCandidate | null
): MatrimonyMatchCandidate[] {
  if (!Array.isArray(list)) return [];
  const out: MatrimonyMatchCandidate[] = [];
  for (const item of list) {
    if (item.uid === uid) {
      const next = updater(item);
      if (next) out.push(next);
    } else {
      out.push(item);
    }
  }
  return out;
}

function patchCachedMatches(
  uid: string,
  updater: (c: MatrimonyMatchCandidate) => MatrimonyMatchCandidate | null
) {
  const s = getStore();
  if (s.homeSummary?.data) {
    const d = s.homeSummary.data;
    if (d.allMatches) d.allMatches = { ...d.allMatches, matches: patchCandidateInList(d.allMatches.matches, uid, updater) };
    if (d.newMatches) d.newMatches = { ...d.newMatches, matches: patchCandidateInList(d.newMatches.matches, uid, updater) };
    if (d.viewedYou) d.viewedYou = { ...d.viewedYou, matches: patchCandidateInList(d.viewedYou.matches, uid, updater) };
    if (d.viewedByYou) d.viewedByYou = { ...d.viewedByYou, matches: patchCandidateInList(d.viewedByYou.matches, uid, updater) };
  }
  s.matchesByKey.forEach((entry) => {
    if (entry.data?.matches) {
      entry.data = {
        ...entry.data,
        matches: patchCandidateInList(entry.data.matches, uid, updater),
      };
    }
  });
  if (s.interestsHub?.data) {
    const mapEntries = (entries: typeof s.interestsHub.data.received) =>
      (entries || []).map((e) => {
        if (e.candidate?.uid !== uid) return e;
        const nextCand = updater(e.candidate);
        return nextCand ? { ...e, candidate: nextCand } : e;
      });
    s.interestsHub.data = {
      ...s.interestsHub.data,
      received: mapEntries(s.interestsHub.data.received),
      sent: mapEntries(s.interestsHub.data.sent),
    };
  }
  schedulePersistToLocalStorage();
}

function isNonRetryableFirebaseError(err: unknown): boolean {
  const code = String((err as { code?: string })?.code || '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    code.includes('failed-precondition') ||
    code.includes('invalid-argument') ||
    code.includes('not-found') ||
    code.includes('already-exists') ||
    code.includes('resource-exhausted')
  );
}

async function callMatrimonyFn<T>(
  functionName: string,
  payload: Record<string, unknown> = {},
  timeoutMs = 25000
): Promise<T> {
  // Primary: native Firebase SDK httpsCallable (fastest & handles Gen2 + auth seamlessly)
  try {
    const fn = httpsCallable<Record<string, unknown>, T>(matrimonyFunctions, functionName, {
      timeout: timeoutMs,
    });
    const res = await fn(payload);
    return res.data;
  } catch (callableErr) {
    if (isNonRetryableFirebaseError(callableErr)) {
      throw callableErr;
    }
    // Fallback to HTTP endpoint only on unexpected transport error
    const user = auth.currentUser;
    const projectId = app.options.projectId || DEFAULT_PROJECT_ID;
    const url = `https://${MATRIMONY_FUNCTIONS_REGION}-${projectId}.cloudfunctions.net/${functionName}`;
    const token = user ? await user.getIdToken() : null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ data: payload }),
        ...(controller ? { signal: controller.signal } : {}),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || json?.error) {
        const msg = json?.error?.message || `Request failed (${response.status})`;
        const err: Error & { code?: string; details?: unknown } = new Error(msg);
        err.code = json?.error?.status || `http-${response.status}`;
        err.details = json?.error?.details;
        throw err;
      }
      return (json?.result ?? json?.data) as T;
    } catch {
      throw callableErr;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}

export function resolveMatrimonyEntryView(
  res: StartRegistrationResponse
): 'welcome' | 'photos' | 'approval' | 'status' | 'portal' {
  if (!res.eligible) return 'welcome';
  const status = res.profile?.profileStatus;
  const stage = res.profile?.onboardingStage;
  const isRegistered =
    res.registered !== false &&
    Boolean(res.profile) &&
    Boolean(status) &&
    status !== 'not_started' &&
    status !== 'deleted' &&
    stage !== 'not_started';

  if (!isRegistered) return 'welcome';
  if (
    status === 'pending' ||
    status === 'rejected' ||
    status === 'correction_requested' ||
    status === 'suspended' ||
    status === 'inactive'
  ) {
    return 'status';
  }
  const hasPrimaryPhoto = Boolean(res.profile?.profilePhoto);
  if (!hasPrimaryPhoto || stage === 'photos_pending') return 'photos';
  if (status === 'draft') {
    return stage === 'approval_pending_submit' ? 'approval' : 'photos';
  }
  if (status !== 'approved') return 'status';
  return 'portal';
}

export function formatHeightCm(cm?: number | null): string {
  if (!cm || cm <= 0) return '—';
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}" (${cm} cm)`;
}

export async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({ base64, mimeType: file.type || 'image/jpeg' });
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function resolvePhotoUrl(pathOrUrl?: string | null): Promise<string | null> {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return null;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  const s = getStore();
  const cached = s.resolvedUrls.get(trimmed);
  if (cached) return cached;
  try {
    const url = await getDownloadURL(storageRef(getMatrimonyStorage(), trimmed));
    if (url) s.resolvedUrls.set(trimmed, url);
    return url;
  } catch {
    try {
      const url = await getDownloadURL(storageRef(defaultStorage, trimmed));
      if (url) s.resolvedUrls.set(trimmed, url);
      return url;
    } catch {
      return null;
    }
  }
}

export interface FetchCacheOpts {
  force?: boolean;
  maxAgeMs?: number;
}

export const webMatrimonyApi = {
  resolvePhotoUrl,

  clearAllCaches(): void {
    const s = getStore();
    s.cacheVersion += 1;
    s.inflight.clear();
    s.registration = null;
    s.status = null;
    s.homeSummary = null;
    s.matchesByKey.clear();
    s.interestsHub = null;
    s.chatContacts = null;
    s.plans = null;
    s.entitlements = null;
    s.notificationsFeed = null;
    s.photoRequests = null;
    s.hiddenProfiles = { dont_show: null, blocked: null };
    s.adminDashboard = null;
    s.adminProfilesByKey.clear();
    s.adminProfileDetailByUid.clear();
    s.adminPlansAndSubs = null;
    if (typeof window !== 'undefined' && s.uid && s.uid !== 'anon') {
      localStorage.removeItem(`${STORAGE_CACHE_PREFIX}${s.uid}`);
    }
  },

  // Synchronous instant cache getters for 0ms render
  getCachedRegistration(): StartRegistrationResponse | null {
    return getStore().registration?.data || null;
  },
  getCachedHomeSummary(): HomeSummaryPayload | null {
    return getStore().homeSummary?.data || null;
  },
  getCachedMatches(params: {
    tab?: MatrimonyMatchTab;
    matchBasis?: 'partner_preferences' | 'all_filters';
    matchTier?: 'regular' | 'prime';
    sortBy?: string;
    filters?: MatrimonyMatchesFilter;
  } = {}): GetMatrimonyMatchesResponse | null {
    return getStore().matchesByKey.get(stableMatchesKey(params))?.data || null;
  },
  getCachedInterestsHub(): GetMatrimonyInterestsHubResponse | null {
    return getStore().interestsHub?.data || null;
  },
  getCachedChatContacts() {
    return getStore().chatContacts?.data || null;
  },
  getCachedPlans(): MatrimonyPlanSpec[] | null {
    return getStore().plans?.data?.plans || null;
  },
  getCachedEntitlements(): MemberEntitlements | null {
    return getStore().entitlements?.data?.entitlements || null;
  },
  getCachedNotificationsFeed() {
    return getStore().notificationsFeed?.data || null;
  },
  getCachedPhotoRequests() {
    return getStore().photoRequests?.data || null;
  },
  getCachedAdminProfiles(
    status: string = 'all',
    search?: string
  ): { success: boolean; profiles: AdminMatrimonyProfileSummary[]; counts?: AdminMatrimonyCounts } | null {
    const key = `${status}:${(search || '').trim().toLowerCase()}`;
    return getStore().adminProfilesByKey.get(key)?.data || null;
  },
  getCachedAdminPlansAndSubs(): AdminMatrimonyPlansAndSubsResponse | null {
    return getStore().adminPlansAndSubs?.data || null;
  },
  getCachedAdminProfileDetail(targetUid: string): AdminMatrimonyProfileDetail | null {
    return getStore().adminProfileDetailByUid.get(targetUid)?.data || null;
  },

  /** Background pre-warmer so clicking Matches / Interests / Messages / Plans / Settings is instant */
  async prefetchMemberWorkspace(): Promise<void> {
    const s = getStore();
    if (!s.uid || s.uid === 'anon') return;
    if (Date.now() - s.lastPrefetchAt < 45_000) return;
    s.lastPrefetchAt = Date.now();
    await Promise.allSettled([
      this.getMatches({ tab: 'all', matchBasis: 'partner_preferences', sortBy: 'best_match', limit: 40 }),
      this.getInterestsHub(),
      this.getChatContacts(),
      this.getPlans(),
      this.getNotificationsFeed(),
      this.getPhotoRequests(),
    ]);
  },

  async startRegistration(opts: FetchCacheOpts = {}): Promise<StartRegistrationResponse> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.registration, maxAge) && s.registration) {
      return s.registration.data;
    }
    const key = 'startRegistration';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<StartRegistrationResponse>('startMatrimonyRegistration', {});
      if (res.profile && !res.profile.signedProfilePhoto && res.profile.profilePhoto) {
        res.profile.signedProfilePhoto = await resolvePhotoUrl(res.profile.profilePhoto);
      }
      if (
        res.profile &&
        Array.isArray(res.profile.gallery) &&
        res.profile.gallery.length > 0 &&
        !(res.profile.signedGallery?.length)
      ) {
        const resolved = await Promise.all(res.profile.gallery.map((g) => resolvePhotoUrl(g)));
        res.profile.signedGallery = resolved.filter((u): u is string => Boolean(u));
      }
      s.registration = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async getStatus(opts: FetchCacheOpts = {}): Promise<MatrimonyStatusResponse> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.status, maxAge) && s.status) return s.status.data;
    const key = 'getStatus';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<MatrimonyStatusResponse>('getMatrimonyStatus', {});
      if (!res.signedProfilePhoto && res.profile?.profilePhoto) {
        res.signedProfilePhoto = await resolvePhotoUrl(res.profile.profilePhoto);
      }
      s.status = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async saveDraft(
    section:
      | 'basic'
      | 'personal'
      | 'religious'
      | 'location'
      | 'professional'
      | 'additional'
      | 'interests'
      | 'consent'
      | 'details'
      | 'preferences'
      | 'photos'
      | 'privacy'
      | 'notifications'
      | 'complete',
    data: Record<string, unknown>
  ): Promise<{ success: boolean; section: string; saved: boolean }> {
    const res = await callMatrimonyFn<{ success: boolean; section: string; saved: boolean }>(
      'saveMatrimonyDraft',
      { section, data }
    );
    const s = getStore();
    s.registration = null;
    s.homeSummary = null;
    s.matchesByKey.clear();
    return res;
  },

  async uploadPhotoFile(
    file: File,
    isPrimary: boolean
  ): Promise<{ storagePath: string; signedUrl: string | null }> {
    const { base64, mimeType } = await fileToBase64(file);
    try {
      const res = await callMatrimonyFn<{
        success: boolean;
        storagePath: string;
        signedUrl: string | null;
      }>('uploadMatrimonyPhoto', { base64, mimeType, isPrimary });
      if (!res.signedUrl && res.storagePath) {
        res.signedUrl = await resolvePhotoUrl(res.storagePath);
      }
      getStore().registration = null;
      return { storagePath: res.storagePath, signedUrl: res.signedUrl };
    } catch {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Sign in required to upload photo.');
      const ext = mimeType.includes('png') ? 'png' : 'jpg';
      const path = `photos/${uid}/${isPrimary ? 'primary' : 'gallery'}_${Date.now()}.${ext}`;
      const ref = storageRef(getMatrimonyStorage(), path);
      await uploadBytes(ref, file, { contentType: mimeType });
      const url = await getDownloadURL(ref);
      getStore().registration = null;
      return { storagePath: path, signedUrl: url };
    }
  },

  async uploadChatImageFile(file: File): Promise<string> {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sign in required to send image.');
    const ext = file.type.includes('png') ? 'png' : 'jpg';
    const path = `matrimony_chat_images/${uid}/${Date.now()}.${ext}`;
    try {
      const ref = storageRef(getMatrimonyStorage(), path);
      await uploadBytes(ref, file, { contentType: file.type || 'image/jpeg' });
      return await getDownloadURL(ref);
    } catch {
      const ref = storageRef(defaultStorage, path);
      await uploadBytes(ref, file, { contentType: file.type || 'image/jpeg' });
      return await getDownloadURL(ref);
    }
  },

  async submitProfile(): Promise<{ success: boolean; profileStatus: string; verificationStatus: string }> {
    const res = await callMatrimonyFn<{ success: boolean; profileStatus: string; verificationStatus: string }>(
      'submitMatrimonyProfile',
      {}
    );
    const s = getStore();
    s.registration = null;
    s.status = null;
    return res;
  },

  async getHomeSummary(opts: FetchCacheOpts = {}): Promise<HomeSummaryPayload> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.homeSummary, maxAge) && s.homeSummary) {
      return s.homeSummary.data;
    }
    const key = 'getHomeSummary';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<HomeSummaryPayload>('getMatrimonyHomeSummary', {});
      const now = Date.now();
      if (res?.success) {
        s.homeSummary = { data: res, fetchedAt: now };
        if (res.registration) s.registration = { data: res.registration, fetchedAt: now };
        if (res.status) s.status = { data: res.status, fetchedAt: now };
        if (res.viewerEntitlements) {
          s.entitlements = {
            data: { success: true, entitlements: res.viewerEntitlements },
            fetchedAt: now,
          };
        }
        if (res.allMatches) {
          s.matchesByKey.set(
            stableMatchesKey({ tab: 'all', matchBasis: 'partner_preferences', sortBy: 'best_match', filters: {} }),
            { data: res.allMatches, fetchedAt: now }
          );
        }
        if (res.newMatches) {
          s.matchesByKey.set(
            stableMatchesKey({ tab: 'newly_joined', matchBasis: 'partner_preferences', sortBy: 'best_match', filters: {} }),
            { data: res.newMatches, fetchedAt: now }
          );
        }
        schedulePersistToLocalStorage();
      }
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async getMatches(
    params: {
      tab?: MatrimonyMatchTab;
      matchBasis?: 'partner_preferences' | 'all_filters';
      matchTier?: 'regular' | 'prime';
      sortBy?: string;
      filters?: MatrimonyMatchesFilter;
      offset?: number;
      limit?: number;
    } = {},
    opts: FetchCacheOpts = {}
  ): Promise<GetMatrimonyMatchesResponse> {
    const s = getStore();
    const cacheKey = stableMatchesKey(params);
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.matchesByKey.get(cacheKey), maxAge)) {
      return s.matchesByKey.get(cacheKey)!.data;
    }
    const inflightKey = `matches:${cacheKey}`;
    if (!opts.force && s.inflight.has(inflightKey)) return s.inflight.get(inflightKey)!;

    const req = (async () => {
      const res = await callMatrimonyFn<GetMatrimonyMatchesResponse>('getMatrimonyMatches', params);
      const now = Date.now();
      s.matchesByKey.set(cacheKey, { data: res, fetchedAt: now });
      if (res.viewerEntitlements) {
        s.entitlements = { data: { success: true, entitlements: res.viewerEntitlements }, fetchedAt: now };
      }
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(inflightKey));

    s.inflight.set(inflightKey, req);
    return req;
  },

  async searchById(profileCode: string): Promise<SearchMatrimonyByIdResponse> {
    const cleaned = String(profileCode || '').replace(/\s+/g, '').toUpperCase();
    if (!cleaned) {
      return {
        success: true,
        found: false,
        reason: 'not_found',
        message: 'Please enter a valid Matrimony ID.',
      };
    }

    const numericTarget = /^\d+$/.test(cleaned)
      ? new Set([
          `RMT${cleaned}`,
          `RMT${cleaned.padStart(3, '0')}`,
          `RM${cleaned}`,
          `RM${cleaned.padStart(4, '0')}`,
        ])
      : null;

    // Instant local hit check across cached matches
    const s = getStore();
    for (const entry of s.matchesByKey.values()) {
      const found = entry.data.matches?.find((m) => {
        const code = String(m.profileCode || '').replace(/\s+/g, '').toUpperCase();
        const mid = String(m.matrimonyId || '').replace(/\s+/g, '').toUpperCase();
        return (
          code === cleaned ||
          mid === cleaned ||
          (numericTarget ? numericTarget.has(code) || numericTarget.has(mid) : false)
        );
      });
      if (found) {
        return {
          success: true,
          found: true,
          profile: found,
          viewerPhoto: entry.data.viewerPhoto ?? null,
        };
      }
    }
    return callMatrimonyFn<SearchMatrimonyByIdResponse>('searchMatrimonyById', { profileCode: cleaned });
  },

  async searchByNameOrKeyword(queryText: string): Promise<MatrimonyMatchCandidate[]> {
    const q = String(queryText || '').trim().toLowerCase();
    if (!q) return [];
    const s = getStore();
    const seen = new Set<string>();
    const pool: MatrimonyMatchCandidate[] = [];

    const collectFrom = (list?: MatrimonyMatchCandidate[]) => {
      for (const m of list || []) {
        if (!m?.uid || seen.has(m.uid)) continue;
        seen.add(m.uid);
        pool.push(m);
      }
    };

    if (s.homeSummary?.data) {
      collectFrom(s.homeSummary.data.allMatches?.matches);
      collectFrom(s.homeSummary.data.newMatches?.matches);
      collectFrom(s.homeSummary.data.viewedYou?.matches);
      collectFrom(s.homeSummary.data.viewedByYou?.matches);
    }
    for (const entry of s.matchesByKey.values()) {
      collectFrom(entry.data.matches);
    }

    if (pool.length === 0) {
      const fresh = await this.getMatches({
        tab: 'all',
        matchBasis: 'all_filters',
        sortBy: 'best_match',
        filters: {},
        limit: 80,
      });
      collectFrom(fresh.matches);
    }

    return pool.filter((m) => {
      const fields = [
        m.displayName,
        m.profileCode,
        m.matrimonyId,
        m.location?.city,
        m.location?.state,
        m.location?.village,
        m.career?.profession,
        m.education?.qualification,
        m.faithSummary?.denomination,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase());
      return fields.some((f) => f.includes(q));
    });
  },

  async toggleShortlist(targetUid: string): Promise<{ success: boolean; shortlisted: boolean }> {
    const res = await callMatrimonyFn<{ success: boolean; shortlisted: boolean }>(
      'toggleMatrimonyShortlist',
      { targetUid }
    );
    patchCachedMatches(targetUid, (c) => ({ ...c, isShortlisted: res.shortlisted }));
    return res;
  },

  async recordProfileView(targetUid: string): Promise<{ success: boolean; recorded: boolean }> {
    return callMatrimonyFn('recordMatrimonyProfileView', { targetUid });
  },

  async sendInterest(targetUid: string): Promise<{ success: boolean; status: string; isMutual?: boolean }> {
    const res = await callMatrimonyFn<{ success: boolean; status: string; isMutual?: boolean }>(
      'sendMatrimonyInterest',
      { targetUid }
    );
    const nextStatus = res.isMutual ? 'accepted' : 'sent_pending';
    patchCachedMatches(targetUid, (c) => ({ ...c, interestStatus: nextStatus }));
    getStore().interestsHub = null;
    return res;
  },

  async getInterestsHub(opts: FetchCacheOpts = {}): Promise<GetMatrimonyInterestsHubResponse> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.interestsHub, maxAge) && s.interestsHub) {
      return s.interestsHub.data;
    }
    const key = 'interestsHub';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<GetMatrimonyInterestsHubResponse>('getMatrimonyInterestsHub', {});
      s.interestsHub = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async respondInterest(
    targetUid: string,
    action: 'accept' | 'decline' | 'cancel' | 'withdraw' | 'withdraw_accept'
  ): Promise<{ success: boolean; status: string }> {
    const res = await callMatrimonyFn<{ success: boolean; status: string }>(
      'respondMatrimonyInterest',
      { targetUid, action }
    );
    const mappedStatus =
      action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : null;
    patchCachedMatches(targetUid, (c) => ({ ...c, interestStatus: mappedStatus }));
    const s = getStore();
    if (s.interestsHub?.data) {
      s.interestsHub = {
        ...s.interestsHub,
        fetchedAt: 0,
        data: {
          ...s.interestsHub.data,
          received: (s.interestsHub.data.received || []).map((e) =>
            e.candidate?.uid === targetUid && mappedStatus
              ? { ...e, status: mappedStatus as 'accepted' | 'declined' }
              : e
          ),
          sent:
            action === 'cancel' || action === 'withdraw'
              ? (s.interestsHub.data.sent || []).filter((e) => e.candidate?.uid !== targetUid)
              : s.interestsHub.data.sent || [],
        },
      };
    }
    return res;
  },

  async unlockContact(targetUid: string): Promise<{
    success: boolean;
    alreadyUnlocked: boolean;
    contactPhone: string | null;
    dob: string | null;
    contactNumbersViewedCount: number;
    contactNumbersRemaining: number;
  }> {
    const res = await callMatrimonyFn<{
      success: boolean;
      alreadyUnlocked: boolean;
      contactPhone: string | null;
      dob: string | null;
      contactNumbersViewedCount: number;
      contactNumbersRemaining: number;
    }>('unlockMatrimonyContact', { targetUid });
    patchCachedMatches(targetUid, (c) => ({
      ...c,
      contactPhone: res.contactPhone ?? c.contactPhone,
      dob: res.dob ?? c.dob,
      isContactUnlocked: true,
    }));
    getStore().entitlements = null;
    return res;
  },

  async dismissMatch(
    targetUid: string,
    type: 'dont_show' | 'blocked'
  ): Promise<{ success: boolean; dismissed: boolean }> {
    const res = await callMatrimonyFn<{ success: boolean; dismissed: boolean }>(
      'dismissMatrimonyMatch',
      { targetUid, type }
    );
    patchCachedMatches(targetUid, () => null);
    getStore().hiddenProfiles[type] = null;
    return res;
  },

  async restoreDismissedMatches(
    type: 'dont_show' | 'blocked' | 'all',
    targetUid?: string
  ): Promise<{ success: boolean; restoredCount: number }> {
    const res = await callMatrimonyFn<{ success: boolean; restoredCount: number }>(
      'restoreMatrimonyMatches',
      {
        type,
        ...(targetUid ? { targetUid } : {}),
      }
    );
    const s = getStore();
    s.matchesByKey.clear();
    s.homeSummary = null;
    s.hiddenProfiles = { dont_show: null, blocked: null };
    return res;
  },

  async getHiddenProfiles(type: 'dont_show' | 'blocked'): Promise<{
    success: boolean;
    profiles: MatrimonyHiddenProfileItem[];
  }> {
    const res = await callMatrimonyFn<{ success: boolean; profiles: MatrimonyHiddenProfileItem[] }>(
      'getMatrimonyHiddenProfiles',
      { type }
    );
    getStore().hiddenProfiles[type] = { data: res, fetchedAt: Date.now() };
    return res;
  },

  async getCandidatePhotos(targetUid: string): Promise<{
    success: boolean;
    targetUid?: string;
    isPhotoProtected?: boolean;
    hasAccess?: boolean;
    profilePhoto?: string | null;
    gallery?: string[];
  }> {
    return callMatrimonyFn('getMatrimonyCandidatePhotos', { targetUid });
  },

  async savePrivacySettings(data: {
    photoVisibility?: 'approved_members' | 'contacted_and_paid' | 'matches_only' | 'protect_photo';
    mobilePrivacy?: 'show_all' | 'messages_only';
    profileVisibility?: 'discoverable' | 'hidden';
  }) {
    return this.saveDraft('privacy', data as Record<string, unknown>);
  },

  async resetProfile(): Promise<{ success: boolean; profileStatus: string }> {
    const res = await callMatrimonyFn<{ success: boolean; profileStatus: string }>(
      'resetMatrimonyProfile',
      {}
    );
    this.clearAllCaches();
    return res;
  },

  async requestPhotoAccess(targetUid: string): Promise<{ success: boolean; status: string }> {
    return callMatrimonyFn('requestMatrimonyPhotoAccess', { targetUid });
  },

  async getPhotoRequests(opts: FetchCacheOpts = {}): Promise<{ success: boolean; requests: MatrimonyPhotoRequestItem[] }> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.photoRequests, maxAge) && s.photoRequests) return s.photoRequests.data;
    const key = 'photoRequests';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<{ success: boolean; requests: MatrimonyPhotoRequestItem[] }>(
        'getMatrimonyPhotoRequests',
        {}
      );
      s.photoRequests = { data: res, fetchedAt: Date.now() };
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async respondPhotoRequest(
    requesterUid: string,
    action: 'approve' | 'decline'
  ): Promise<{ success: boolean; status: string }> {
    const res = await callMatrimonyFn<{ success: boolean; status: string }>(
      'respondMatrimonyPhotoRequest',
      { requesterUid, action }
    );
    getStore().photoRequests = null;
    return res;
  },

  async getNotificationsFeed(opts: FetchCacheOpts = {}): Promise<{
    success: boolean;
    notifications: MatrimonyNotificationFeedItem[];
    unreadCount: number;
  }> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.notificationsFeed, maxAge) && s.notificationsFeed) {
      return s.notificationsFeed.data;
    }
    const key = 'notificationsFeed';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<{
        success: boolean;
        notifications: MatrimonyNotificationFeedItem[];
        unreadCount: number;
      }>('getMatrimonyNotificationsFeed', {});
      s.notificationsFeed = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async manageNotification(
    action: 'mark_read' | 'mark_all_read' | 'delete',
    notificationId?: string
  ): Promise<{ success: boolean }> {
    const res = await callMatrimonyFn<{ success: boolean }>('manageMatrimonyNotification', {
      action,
      ...(notificationId ? { notificationId } : {}),
    });
    getStore().notificationsFeed = null;
    return res;
  },

  async saveNotificationPreferences(prefs: Partial<MatrimonyNotificationPreferences>) {
    return this.saveDraft('notifications', prefs as Record<string, unknown>);
  },

  async reportProfile(params: {
    targetUid: string;
    category: string;
    reason?: string;
    source?: 'profile' | 'chat';
    alsoHide?: boolean;
  }): Promise<{ success: boolean; reportId: string; hidden: boolean }> {
    const res = await callMatrimonyFn<{ success: boolean; reportId: string; hidden: boolean }>(
      'reportMatrimonyProfile',
      {
        targetUid: params.targetUid,
        category: params.category,
        reason: params.reason?.trim() || params.category,
        source: params.source || 'profile',
        alsoHide: Boolean(params.alsoHide),
      }
    );
    if (params.alsoHide) patchCachedMatches(params.targetUid, () => null);
    return res;
  },

  async getChatContacts(opts: FetchCacheOpts = {}): Promise<{
    success: boolean;
    contacts: MatrimonyChatContact[];
    canMessage?: boolean;
    viewerTier?: string;
  }> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.chatContacts, maxAge) && s.chatContacts) return s.chatContacts.data;
    const key = 'chatContacts';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<{
        success: boolean;
        contacts: MatrimonyChatContact[];
        canMessage?: boolean;
        viewerTier?: string;
      }>('getMatrimonyChatContacts', {});
      s.chatContacts = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async ensureChatRoom(targetUid: string): Promise<{ success: boolean; roomId: string }> {
    return callMatrimonyFn('ensureMatrimonyChatRoom', { targetUid });
  },

  async notifyChatMessage(targetUid: string, previewText: string): Promise<void> {
    await callMatrimonyFn('notifyMatrimonyChatMessage', { targetUid, previewText }).catch(
      () => undefined
    );
  },

  async sendChatMessage(params: {
    targetUid: string;
    text: string;
    type?: 'text' | 'image';
    imageUrl?: string | null;
  }): Promise<{ success: boolean; messageId?: string }> {
    const res = await callMatrimonyFn<{ success: boolean; messageId?: string }>(
      'sendMatrimonyMessage',
      params
    );
    if (res?.success) {
      this.notifyChatMessage(params.targetUid, params.text || '📷 Photo').catch(() => {});
    }
    return res;
  },

  subscribeRoomMessages(
    roomId: string,
    myUid: string,
    callback: (messages: MatrimonyChatMessage[]) => void
  ): () => void {
    const db = getMatrimonyRtdb();
    const msgQuery = query(rtdbRef(db, `matrimony_chats/${roomId}/messages`), limitToLast(100));
    const unsub = onValue(msgQuery, (snap) => {
      const val = snap.val() as Record<string, Record<string, any>> | null;
      if (!val) {
        callback([]);
        return;
      }
      const list: MatrimonyChatMessage[] = Object.keys(val)
        .filter((k) => !val[k]?.deletedFor?.[myUid])
        .map((k) => {
          const m = val[k];
          const rawText = String(m.text || '');
          const isEncrypted = rawText.startsWith('{"v":') || rawText.startsWith('e2ee:');
          return {
            id: String(m.id || k),
            senderUid: String(m.senderUid || ''),
            text: m.deletedForEveryone
              ? 'This message was deleted'
              : isEncrypted
              ? '🔒 Encrypted message (view in mobile app)'
              : rawText,
            type: (m.type === 'image' ? 'image' : 'text') as 'text' | 'image',
            imageUrl: m.imageUrl || null,
            replyTo: m.replyTo || null,
            createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
            deliveredBy: m.deliveredBy || {},
            readBy: m.readBy || {},
            deletedForEveryone: Boolean(m.deletedForEveryone),
            deletedFor: m.deletedFor || {},
          };
        })
        .sort((a, b) => a.createdAt - b.createdAt);

      const unreadPeerIds = list
        .filter((m) => m.senderUid && m.senderUid !== myUid && !m.readBy?.[myUid])
        .map((m) => m.id);
      if (unreadPeerIds.length > 0) {
        const now = Date.now();
        const updates: Record<string, unknown> = {
          [`matrimony_inbox/${myUid}/${roomId}/unreadCount`]: 0,
        };
        unreadPeerIds.forEach((id) => {
          updates[`matrimony_chats/${roomId}/messages/${id}/readBy/${myUid}`] = now;
        });
        update(rtdbRef(db), updates).catch(() => {});
      }

      callback(list);
    });
    return unsub;
  },

  async getPlans(opts: FetchCacheOpts = {}): Promise<{ success: boolean; plans: MatrimonyPlanSpec[] }> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? PLANS_TTL_MS;
    if (!opts.force && isFresh(s.plans, maxAge) && s.plans) return s.plans.data;
    const key = 'plans';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<{ success: boolean; plans: MatrimonyPlanSpec[] }>(
        'getMatrimonyPlans',
        {}
      );
      s.plans = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async getMemberEntitlements(opts: FetchCacheOpts = {}): Promise<{ success: boolean; entitlements: MemberEntitlements }> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? DEFAULT_TTL_MS;
    if (!opts.force && isFresh(s.entitlements, maxAge) && s.entitlements) return s.entitlements.data;
    const key = 'entitlements';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<{ success: boolean; entitlements: MemberEntitlements }>(
        'getMemberEntitlements',
        {}
      );
      s.entitlements = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async createUpgradeOrder(plan: string): Promise<{
    success: boolean;
    orderId: string;
    amount: number;
    amountInr: number;
    currency: string;
    keyId: string;
    plan: string;
    planName: string;
  }> {
    return callMatrimonyFn('createMatrimonyUpgradeOrder', { plan });
  },

  async verifyUpgradePayment(payload: {
    plan: string;
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }): Promise<{
    success: boolean;
    membership: MatrimonyMembershipInfo;
    entitlements?: MemberEntitlements;
  }> {
    const res = await callMatrimonyFn<{
      success: boolean;
      membership: MatrimonyMembershipInfo;
      entitlements?: MemberEntitlements;
    }>('verifyMatrimonyUpgradePayment', payload);
    const s = getStore();
    s.entitlements = null;
    s.registration = null;
    s.homeSummary = null;
    return res;
  },

  async deactivateMyAccount(active: boolean): Promise<{ success: boolean; selfDeactivated: boolean; visibility: string }> {
    const res = await callMatrimonyFn<{ success: boolean; selfDeactivated: boolean; visibility: string }>(
      'deactivateMyMatrimonyAccount',
      { active }
    );
    this.clearAllCaches();
    return res;
  },

  async deleteMyAccount(reason: string, details?: string): Promise<{ success: boolean; deleted: boolean }> {
    const res = await callMatrimonyFn<{ success: boolean; deleted: boolean }>(
      'deleteMyMatrimonyAccount',
      { reason, ...(details ? { details } : {}) }
    );
    this.clearAllCaches();
    return res;
  },

  // ================== ADMIN CLOUD FUNCTION ENDPOINTS (WITH SWR CACHE) ==================
  async adminGetDashboard(opts: FetchCacheOpts = {}): Promise<{ success: boolean; counts: AdminMatrimonyCounts }> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? ADMIN_TTL_MS;
    if (!opts.force && isFresh(s.adminDashboard, maxAge) && s.adminDashboard) return s.adminDashboard.data;
    const key = 'adminDashboard';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<{ success: boolean; counts: AdminMatrimonyCounts }>(
        'getMatrimonyAdminDashboard',
        {}
      );
      s.adminDashboard = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async adminGetProfiles(
    status: 'pending' | 'approved' | 'rejected' | 'inactive' | 'reported' | 'draft' | 'all' = 'all',
    search?: string,
    opts: FetchCacheOpts = {}
  ): Promise<{
    success: boolean;
    profiles: AdminMatrimonyProfileSummary[];
    counts?: AdminMatrimonyCounts;
  }> {
    const s = getStore();
    const cleanSearch = (search || '').trim();
    const cacheKey = `${status}:${cleanSearch.toLowerCase()}`;
    const maxAge = opts.maxAgeMs ?? ADMIN_TTL_MS;
    if (!opts.force && isFresh(s.adminProfilesByKey.get(cacheKey), maxAge)) {
      return s.adminProfilesByKey.get(cacheKey)!.data;
    }
    const inflightKey = `adminProfiles:${cacheKey}`;
    if (!opts.force && s.inflight.has(inflightKey)) return s.inflight.get(inflightKey)!;

    const req = (async () => {
      const res = await callMatrimonyFn<{
        success: boolean;
        profiles: AdminMatrimonyProfileSummary[];
        counts?: AdminMatrimonyCounts;
      }>('getMatrimonyPendingProfiles', {
        status,
        ...(cleanSearch ? { search: cleanSearch } : {}),
      });
      if (Array.isArray(res.profiles)) {
        res.profiles = await Promise.all(
          res.profiles.map(async (p) => {
            const resolvedPhoto =
              p.signedProfilePhoto ||
              p.signedPhoto ||
              (p.profilePhoto ? await resolvePhotoUrl(p.profilePhoto) : null);
            return {
              ...p,
              signedPhoto: resolvedPhoto,
              signedProfilePhoto: resolvedPhoto,
            };
          })
        );
      }
      s.adminProfilesByKey.set(cacheKey, { data: res, fetchedAt: Date.now() });
      if (res.counts) {
        s.adminDashboard = { data: { success: true, counts: res.counts }, fetchedAt: Date.now() };
      }
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(inflightKey));

    s.inflight.set(inflightKey, req);
    return req;
  },

  async adminGetProfileDetail(
    targetUid: string,
    opts: FetchCacheOpts = {}
  ): Promise<AdminMatrimonyProfileDetail> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? ADMIN_TTL_MS;
    if (!opts.force && isFresh(s.adminProfileDetailByUid.get(targetUid), maxAge)) {
      return s.adminProfileDetailByUid.get(targetUid)!.data;
    }
    const key = `adminDetail:${targetUid}`;
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<AdminMatrimonyProfileDetail>('getMatrimonyAdminProfileDetail', {
        targetUid,
      });
      if (res.profile) {
        if (!res.profile.signedProfilePhoto && res.profile.profilePhoto) {
          res.profile.signedProfilePhoto = await resolvePhotoUrl(res.profile.profilePhoto);
        }
        if (
          Array.isArray(res.profile.gallery) &&
          res.profile.gallery.length > 0 &&
          (!res.profile.signedGallery || res.profile.signedGallery.length < res.profile.gallery.length)
        ) {
          const resolved = await Promise.all(res.profile.gallery.map((g) => resolvePhotoUrl(g)));
          res.profile.signedGallery = resolved.filter((u): u is string => Boolean(u));
        }
      }
      s.adminProfileDetailByUid.set(targetUid, { data: res, fetchedAt: Date.now() });
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async adminApproveProfile(targetUid: string) {
    const res = await callMatrimonyFn<{ success: boolean; profileStatus: string }>('approveMatrimonyProfile', {
      targetUid,
    });
    const s = getStore();
    s.adminProfileDetailByUid.delete(targetUid);
    s.adminProfilesByKey.clear();
    return res;
  },

  async adminRejectProfile(targetUid: string, reason?: string) {
    const res = await callMatrimonyFn<{ success: boolean; profileStatus: string }>('rejectMatrimonyProfile', {
      targetUid,
      reason: reason?.trim() || 'Profile requires updates before approval.',
    });
    const s = getStore();
    s.adminProfileDetailByUid.delete(targetUid);
    s.adminProfilesByKey.clear();
    return res;
  },

  async adminRequestCorrection(targetUid: string, reason?: string) {
    const res = await callMatrimonyFn<{ success: boolean; profileStatus: string }>('requestMatrimonyCorrection', {
      targetUid,
      reason: reason?.trim() || 'Please update the requested profile details and resubmit.',
    });
    const s = getStore();
    s.adminProfileDetailByUid.delete(targetUid);
    s.adminProfilesByKey.clear();
    return res;
  },

  async adminInactivateProfile(targetUid: string, reason?: string) {
    const res = await callMatrimonyFn<{ success: boolean; profileStatus: string }>('inactivateMatrimonyProfile', {
      targetUid,
      reason: reason?.trim() || 'Profile temporarily set inactive by Church Administration.',
    });
    const s = getStore();
    s.adminProfileDetailByUid.delete(targetUid);
    s.adminProfilesByKey.clear();
    return res;
  },

  async adminActivateProfile(targetUid: string) {
    const res = await callMatrimonyFn<{ success: boolean; profileStatus: string }>('activateMatrimonyProfile', {
      targetUid,
    });
    const s = getStore();
    s.adminProfileDetailByUid.delete(targetUid);
    s.adminProfilesByKey.clear();
    return res;
  },

  async adminRemoveForAbuse(targetUid: string, reason?: string) {
    const res = await callMatrimonyFn<{ success: boolean; removed: boolean }>('removeMatrimonyProfileForAbuse', {
      targetUid,
      reason: reason?.trim() || 'Removed by Church Administration due to policy violation.',
    });
    const s = getStore();
    s.adminProfileDetailByUid.delete(targetUid);
    s.adminProfilesByKey.clear();
    return res;
  },

  async adminDeleteProfile(targetUid: string, reason?: string) {
    const res = await callMatrimonyFn<{ success: boolean; deleted: boolean }>('deleteMatrimonyProfile', {
      targetUid,
      ...(reason?.trim() ? { reason: reason.trim() } : {}),
    });
    const s = getStore();
    s.adminProfileDetailByUid.delete(targetUid);
    s.adminProfilesByKey.clear();
    return res;
  },

  async adminResolveReport(
    reportId: string,
    resolutionStatus: 'resolved' | 'dismissed',
    resolutionNote?: string
  ) {
    const res = await callMatrimonyFn<{ success: boolean; reportId: string; status: string }>(
      'resolveMatrimonyReport',
      {
        reportId,
        resolutionStatus,
        ...(resolutionNote?.trim() ? { resolutionNote: resolutionNote.trim() } : {}),
      }
    );
    getStore().adminProfileDetailByUid.clear();
    return res;
  },

  async adminGetPlansAndSubs(opts: FetchCacheOpts = {}): Promise<AdminMatrimonyPlansAndSubsResponse> {
    const s = getStore();
    const maxAge = opts.maxAgeMs ?? ADMIN_TTL_MS;
    if (!opts.force && isFresh(s.adminPlansAndSubs, maxAge) && s.adminPlansAndSubs) {
      return s.adminPlansAndSubs.data;
    }
    const key = 'adminPlansAndSubs';
    if (!opts.force && s.inflight.has(key)) return s.inflight.get(key)!;

    const req = (async () => {
      const res = await callMatrimonyFn<AdminMatrimonyPlansAndSubsResponse>('adminGetMatrimonyPlansAndSubs', {});
      s.adminPlansAndSubs = { data: res, fetchedAt: Date.now() };
      schedulePersistToLocalStorage();
      return res;
    })().finally(() => s.inflight.delete(key));

    s.inflight.set(key, req);
    return req;
  },

  async adminUpsertPlan(planData: Record<string, unknown>): Promise<{ success: boolean; plan: MatrimonyPlanSpec }> {
    const res = await callMatrimonyFn<{ success: boolean; plan: MatrimonyPlanSpec }>(
      'adminUpsertMatrimonyPlan',
      planData
    );
    const s = getStore();
    s.plans = null;
    s.adminPlansAndSubs = null;
    return res;
  },

  async adminGrantComplimentarySubscription(payload: {
    targetUid: string;
    planId?: string;
    tier?: 'silver' | 'gold' | 'platinum';
    durationMonths?: number;
    note?: string;
    action?: 'grant' | 'revoke';
  }): Promise<{
    success: boolean;
    tier?: string;
    status?: string;
    subscriptionId?: string;
    validUntilMs?: number;
  }> {
    const res = await callMatrimonyFn<{
      success: boolean;
      tier?: string;
      status?: string;
      subscriptionId?: string;
      validUntilMs?: number;
    }>('adminGrantComplimentarySubscription', payload);
    const s = getStore();
    s.adminPlansAndSubs = null;
    s.adminProfilesByKey.clear();
    return res;
  },

  async seedTestUsers(): Promise<{
    success: boolean;
    createdCount: number;
    maleCount: number;
    femaleCount: number;
  }> {
    const res = await callMatrimonyFn<{
      success: boolean;
      createdCount: number;
      maleCount: number;
      femaleCount: number;
    }>('seedMatrimonyTestUsers', {}, 120_000);
    getStore().adminProfilesByKey.clear();
    getStore().adminDashboard = null;
    return res;
  },

  async deleteTestUsers(): Promise<{
    success: boolean;
    deletedCount: number;
  }> {
    const res = await callMatrimonyFn<{
      success: boolean;
      deletedCount: number;
    }>('deleteMatrimonyTestUsers', {}, 120_000);
    getStore().adminProfilesByKey.clear();
    getStore().adminDashboard = null;
    return res;
  },
};
