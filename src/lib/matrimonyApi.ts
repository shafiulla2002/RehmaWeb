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

async function callMatrimonyFn<T>(
  functionName: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  const user = auth.currentUser;
  const projectId = app.options.projectId || DEFAULT_PROJECT_ID;
  const url = `https://${MATRIMONY_FUNCTIONS_REGION}-${projectId}.cloudfunctions.net/${functionName}`;

  try {
    const token = user ? await user.getIdToken() : null;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ data: payload }),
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
  } catch (fetchErr) {
    // Fallback to Firebase SDK httpsCallable for CORS/proxy edge cases
    try {
      const fn = httpsCallable<Record<string, unknown>, T>(matrimonyFunctions, functionName);
      const res = await fn(payload);
      return res.data;
    } catch {
      throw fetchErr;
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
  try {
    return await getDownloadURL(storageRef(getMatrimonyStorage(), trimmed));
  } catch {
    try {
      return await getDownloadURL(storageRef(defaultStorage, trimmed));
    } catch {
      return null;
    }
  }
}

export const webMatrimonyApi = {
  resolvePhotoUrl,

  async startRegistration(): Promise<StartRegistrationResponse> {
    const res = await callMatrimonyFn<StartRegistrationResponse>('startMatrimonyRegistration', {});
    if (res.profile && !res.profile.signedProfilePhoto && res.profile.profilePhoto) {
      res.profile.signedProfilePhoto = await resolvePhotoUrl(res.profile.profilePhoto);
    }
    if (res.profile && Array.isArray(res.profile.gallery) && res.profile.gallery.length > 0 && !(res.profile.signedGallery?.length)) {
      const resolved = await Promise.all(res.profile.gallery.map((g) => resolvePhotoUrl(g)));
      res.profile.signedGallery = resolved.filter((u): u is string => Boolean(u));
    }
    return res;
  },

  async getStatus(): Promise<MatrimonyStatusResponse> {
    const res = await callMatrimonyFn<MatrimonyStatusResponse>('getMatrimonyStatus', {});
    if (!res.signedProfilePhoto && res.profile?.profilePhoto) {
      res.signedProfilePhoto = await resolvePhotoUrl(res.profile.profilePhoto);
    }
    return res;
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
    return callMatrimonyFn('saveMatrimonyDraft', { section, data });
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
      return { storagePath: res.storagePath, signedUrl: res.signedUrl };
    } catch {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Sign in required to upload photo.');
      const ext = mimeType.includes('png') ? 'png' : 'jpg';
      const path = `photos/${uid}/${isPrimary ? 'primary' : 'gallery'}_${Date.now()}.${ext}`;
      const ref = storageRef(getMatrimonyStorage(), path);
      await uploadBytes(ref, file, { contentType: mimeType });
      const url = await getDownloadURL(ref);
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
    return callMatrimonyFn('submitMatrimonyProfile', {});
  },

  async getHomeSummary(): Promise<{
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
  }> {
    return callMatrimonyFn('getMatrimonyHomeSummary', {});
  },

  async getMatches(params: {
    tab?: MatrimonyMatchTab;
    matchBasis?: 'partner_preferences' | 'all_filters';
    matchTier?: 'regular' | 'prime';
    sortBy?: string;
    filters?: MatrimonyMatchesFilter;
    offset?: number;
    limit?: number;
  } = {}): Promise<GetMatrimonyMatchesResponse> {
    return callMatrimonyFn('getMatrimonyMatches', params);
  },

  async searchById(profileCode: string): Promise<SearchMatrimonyByIdResponse> {
    return callMatrimonyFn('searchMatrimonyById', { profileCode });
  },

  async toggleShortlist(targetUid: string): Promise<{ success: boolean; shortlisted: boolean }> {
    return callMatrimonyFn('toggleMatrimonyShortlist', { targetUid });
  },

  async recordProfileView(targetUid: string): Promise<{ success: boolean; recorded: boolean }> {
    return callMatrimonyFn('recordMatrimonyProfileView', { targetUid });
  },

  async sendInterest(targetUid: string): Promise<{ success: boolean; status: string; isMutual?: boolean }> {
    return callMatrimonyFn('sendMatrimonyInterest', { targetUid });
  },

  async getInterestsHub(): Promise<GetMatrimonyInterestsHubResponse> {
    return callMatrimonyFn('getMatrimonyInterestsHub', {});
  },

  async respondInterest(
    targetUid: string,
    action: 'accept' | 'decline' | 'cancel' | 'withdraw' | 'withdraw_accept'
  ): Promise<{ success: boolean; status: string }> {
    return callMatrimonyFn('respondMatrimonyInterest', { targetUid, action });
  },

  async unlockContact(targetUid: string): Promise<{
    success: boolean;
    alreadyUnlocked: boolean;
    contactPhone: string | null;
    dob: string | null;
    contactNumbersViewedCount: number;
    contactNumbersRemaining: number;
  }> {
    return callMatrimonyFn('unlockMatrimonyContact', { targetUid });
  },

  async dismissMatch(
    targetUid: string,
    type: 'dont_show' | 'blocked'
  ): Promise<{ success: boolean; dismissed: boolean }> {
    return callMatrimonyFn('dismissMatrimonyMatch', { targetUid, type });
  },

  async restoreDismissedMatches(
    type: 'dont_show' | 'blocked' | 'all',
    targetUid?: string
  ): Promise<{ success: boolean; restoredCount: number }> {
    return callMatrimonyFn('restoreMatrimonyMatches', {
      type,
      ...(targetUid ? { targetUid } : {}),
    });
  },

  async getHiddenProfiles(type: 'dont_show' | 'blocked'): Promise<{
    success: boolean;
    profiles: MatrimonyHiddenProfileItem[];
  }> {
    return callMatrimonyFn('getMatrimonyHiddenProfiles', { type });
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
    return callMatrimonyFn('resetMatrimonyProfile', {});
  },

  async requestPhotoAccess(targetUid: string): Promise<{ success: boolean; status: string }> {
    return callMatrimonyFn('requestMatrimonyPhotoAccess', { targetUid });
  },

  async getPhotoRequests(): Promise<{ success: boolean; requests: MatrimonyPhotoRequestItem[] }> {
    return callMatrimonyFn('getMatrimonyPhotoRequests', {});
  },

  async respondPhotoRequest(
    requesterUid: string,
    action: 'approve' | 'decline'
  ): Promise<{ success: boolean; status: string }> {
    return callMatrimonyFn('respondMatrimonyPhotoRequest', { requesterUid, action });
  },

  async getNotificationsFeed(): Promise<{
    success: boolean;
    notifications: MatrimonyNotificationFeedItem[];
    unreadCount: number;
  }> {
    return callMatrimonyFn('getMatrimonyNotificationsFeed', {});
  },

  async manageNotification(
    action: 'mark_read' | 'mark_all_read' | 'delete',
    notificationId?: string
  ): Promise<{ success: boolean }> {
    return callMatrimonyFn('manageMatrimonyNotification', {
      action,
      ...(notificationId ? { notificationId } : {}),
    });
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
    return callMatrimonyFn('reportMatrimonyProfile', {
      targetUid: params.targetUid,
      category: params.category,
      reason: params.reason?.trim() || params.category,
      source: params.source || 'profile',
      alsoHide: Boolean(params.alsoHide),
    });
  },

  async getChatContacts(): Promise<{
    success: boolean;
    contacts: MatrimonyChatContact[];
    canMessage?: boolean;
    viewerTier?: string;
  }> {
    return callMatrimonyFn('getMatrimonyChatContacts', {});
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

      // Mark peer unread messages as read in RTDB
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

  async getPlans(): Promise<{ success: boolean; plans: MatrimonyPlanSpec[] }> {
    return callMatrimonyFn('getMatrimonyPlans', {});
  },

  async getMemberEntitlements(): Promise<{ success: boolean; entitlements: MemberEntitlements }> {
    return callMatrimonyFn('getMemberEntitlements', {});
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
    return callMatrimonyFn('verifyMatrimonyUpgradePayment', payload);
  },

  async deactivateMyAccount(active: boolean): Promise<{ success: boolean; selfDeactivated: boolean; visibility: string }> {
    return callMatrimonyFn('deactivateMyMatrimonyAccount', { active });
  },

  async deleteMyAccount(reason: string, details?: string): Promise<{ success: boolean; deleted: boolean }> {
    return callMatrimonyFn('deleteMyMatrimonyAccount', { reason, ...(details ? { details } : {}) });
  },

  // ================== ADMIN CLOUD FUNCTION ENDPOINTS ==================
  async adminGetDashboard(): Promise<{ success: boolean; counts: AdminMatrimonyCounts }> {
    return callMatrimonyFn('getMatrimonyAdminDashboard', {});
  },

  async adminGetProfiles(
    status: 'pending' | 'approved' | 'rejected' | 'inactive' | 'reported' | 'draft' | 'all' = 'all',
    search?: string
  ): Promise<{
    success: boolean;
    profiles: AdminMatrimonyProfileSummary[];
    counts?: AdminMatrimonyCounts;
  }> {
    const res = await callMatrimonyFn<{
      success: boolean;
      profiles: AdminMatrimonyProfileSummary[];
      counts?: AdminMatrimonyCounts;
    }>('getMatrimonyPendingProfiles', {
      status,
      ...(search?.trim() ? { search: search.trim() } : {}),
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
    return res;
  },

  async adminGetProfileDetail(targetUid: string): Promise<AdminMatrimonyProfileDetail> {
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
    return res;
  },

  async adminApproveProfile(targetUid: string) {
    return callMatrimonyFn<{ success: boolean; profileStatus: string }>('approveMatrimonyProfile', {
      targetUid,
    });
  },

  async adminRejectProfile(targetUid: string, reason?: string) {
    return callMatrimonyFn<{ success: boolean; profileStatus: string }>('rejectMatrimonyProfile', {
      targetUid,
      reason: reason?.trim() || 'Profile requires updates before approval.',
    });
  },

  async adminRequestCorrection(targetUid: string, reason?: string) {
    return callMatrimonyFn<{ success: boolean; profileStatus: string }>('requestMatrimonyCorrection', {
      targetUid,
      reason: reason?.trim() || 'Please update the requested profile details and resubmit.',
    });
  },

  async adminInactivateProfile(targetUid: string, reason?: string) {
    return callMatrimonyFn<{ success: boolean; profileStatus: string }>('inactivateMatrimonyProfile', {
      targetUid,
      reason: reason?.trim() || 'Profile temporarily set inactive by Church Administration.',
    });
  },

  async adminActivateProfile(targetUid: string) {
    return callMatrimonyFn<{ success: boolean; profileStatus: string }>('activateMatrimonyProfile', {
      targetUid,
    });
  },

  async adminRemoveForAbuse(targetUid: string, reason?: string) {
    return callMatrimonyFn<{ success: boolean; removed: boolean }>('removeMatrimonyProfileForAbuse', {
      targetUid,
      reason: reason?.trim() || 'Removed by Church Administration due to policy violation.',
    });
  },

  async adminDeleteProfile(targetUid: string, reason?: string) {
    return callMatrimonyFn<{ success: boolean; deleted: boolean }>('deleteMatrimonyProfile', {
      targetUid,
      ...(reason?.trim() ? { reason: reason.trim() } : {}),
    });
  },

  async adminResolveReport(
    reportId: string,
    resolutionStatus: 'resolved' | 'dismissed',
    resolutionNote?: string
  ) {
    return callMatrimonyFn<{ success: boolean; reportId: string; status: string }>(
      'resolveMatrimonyReport',
      {
        reportId,
        resolutionStatus,
        ...(resolutionNote?.trim() ? { resolutionNote: resolutionNote.trim() } : {}),
      }
    );
  },

  async adminGetPlansAndSubs(): Promise<AdminMatrimonyPlansAndSubsResponse> {
    return callMatrimonyFn('adminGetMatrimonyPlansAndSubs', {});
  },

  async adminUpsertPlan(planData: Record<string, unknown>): Promise<{ success: boolean; plan: MatrimonyPlanSpec }> {
    return callMatrimonyFn('adminUpsertMatrimonyPlan', planData);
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
    return callMatrimonyFn('adminGrantComplimentarySubscription', payload);
  },

  async seedTestUsers(): Promise<{
    success: boolean;
    createdCount: number;
    maleCount: number;
    femaleCount: number;
  }> {
    return callMatrimonyFn('seedMatrimonyTestUsers', {});
  },

  async deleteTestUsers(): Promise<{
    success: boolean;
    deletedCount: number;
  }> {
    return callMatrimonyFn('deleteMatrimonyTestUsers', {});
  },
};
