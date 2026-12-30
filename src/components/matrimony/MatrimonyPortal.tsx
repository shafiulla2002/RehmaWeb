'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Filter,
  Heart,
  Home,
  Image as ImageIcon,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  Music,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Search,
  User,
  Users,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import {
  formatHeightCm,
  getMatrimonyRoomId,
  webMatrimonyApi,
  type HomeSummaryPayload,
} from '@/lib/matrimonyApi';
import {
  COUNTRY_OPTIONS,
  DENOMINATION_OPTIONS,
  DIVISION_OPTIONS,
  EATING_HABITS_OPTIONS,
  EDUCATION_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  FAMILY_STATUS_OPTIONS,
  FAMILY_TYPE_OPTIONS,
  FAMILY_VALUES_OPTIONS,
  GLOBAL_STATES,
  HEIGHT_OPTIONS,
  INDIA_STATES,
  MARITAL_STATUS_OPTIONS,
  MOTHER_TONGUE_OPTIONS,
  OCCUPATION_OPTIONS,
  PHYSICAL_STATUS_OPTIONS,
  SMOKING_DRINKING_OPTIONS,
} from '@/constants/matrimonyOptions';
import { MatrimonyMatchModal } from './MatrimonyMatchModal';
import { MatrimonyMenuDrawer } from './MatrimonyMenuDrawer';
import { MatrimonyProfileSettings, type SettingsSubTab } from './MatrimonyProfileSettings';
import { MatrimonySearchModal } from './MatrimonySearchModal';
import type {
  GetMatrimonyInterestsHubResponse,
  GetMatrimonyMatchesResponse,
  MatrimonyChatContact,
  MatrimonyChatMessage,
  MatrimonyHiddenProfileItem,
  MatrimonyMatchCandidate,
  MatrimonyMatchTab,
  MatrimonyMatchesFilter,
  MatrimonyNotificationFeedItem,
  MatrimonyPhotoRequestItem,
  MatrimonyPlanSpec,
  MemberEntitlements,
  StartRegistrationResponse,
} from '@/types/matrimony';

export type PortalTab = 'home' | 'matches' | 'interests' | 'messages' | 'plans' | 'profile';

interface Props {
  regData: StartRegistrationResponse | null;
  initialHomeData?: HomeSummaryPayload | null;
  onRefreshParent: () => Promise<void>;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const MATCH_TABS: { key: MatrimonyMatchTab; label: string }[] = [
  { key: 'all', label: 'All Matches' },
  { key: 'newly_joined', label: 'Newly Joined' },
  { key: 'mutual_matches', label: 'Mutual Matches' },
  { key: 'looking_for_you', label: 'Looking for You' },
  { key: 'nearby', label: 'Nearby' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'shortlisted_you', label: 'Shortlisted You' },
  { key: 'viewed_you', label: 'Viewed You' },
  { key: 'viewed_by_you', label: 'Viewed By You' },
  { key: 'photo_matches', label: 'With Photos' },
  { key: 'shared_interests', label: 'Shared Interests' },
  { key: 'education_pref', label: 'By Education' },
  { key: 'professional_pref', label: 'By Profession' },
  { key: 'location_pref', label: 'By Location' },
  { key: 'nri_matches', label: 'NRI Matches' },
];

export function MatrimonyPortal({ regData, initialHomeData, onRefreshParent }: Props) {
  const myUid = auth.currentUser?.uid || '';
  const profile = regData?.profile;

  const seedHome = initialHomeData || webMatrimonyApi.getCachedHomeSummary();
  const seedMatches = webMatrimonyApi.getCachedMatches({
    tab: 'all',
    matchBasis: 'partner_preferences',
    sortBy: 'best_match',
    filters: {},
  });
  const seedInterests = webMatrimonyApi.getCachedInterestsHub();
  const seedContacts = webMatrimonyApi.getCachedChatContacts();
  const seedPlans = webMatrimonyApi.getCachedPlans();
  const seedNotifs = webMatrimonyApi.getCachedNotificationsFeed();
  const seedPhotoReqs = webMatrimonyApi.getCachedPhotoRequests();

  const [tab, setTab] = useState<PortalTab>('home');
  const [toast, setToast] = useState<string | null>(null);
  const [loadingHome, setLoadingHome] = useState(!seedHome?.allMatches);

  const [entitlements, setEntitlements] = useState<MemberEntitlements | null>(
    seedHome?.viewerEntitlements || webMatrimonyApi.getCachedEntitlements()
  );
  const [allMatchesRes, setAllMatchesRes] = useState<GetMatrimonyMatchesResponse | null>(
    seedHome?.allMatches || null
  );
  const [newMatchesRes, setNewMatchesRes] = useState<GetMatrimonyMatchesResponse | null>(
    seedHome?.newMatches || null
  );
  const [viewedYouRes, setViewedYouRes] = useState<GetMatrimonyMatchesResponse | null>(
    seedHome?.viewedYou || null
  );
  const [viewedByYouRes, setViewedByYouRes] = useState<GetMatrimonyMatchesResponse | null>(
    seedHome?.viewedByYou || null
  );
  const [unreadNotifs, setUnreadNotifs] = useState(
    seedHome?.unreadNotificationsCount ?? seedNotifs?.unreadCount ?? 0
  );

  // Matches Browser
  const [matchSubTab, setMatchSubTab] = useState<MatrimonyMatchTab>('all');
  const [matchTier, setMatchTier] = useState<'regular' | 'prime'>('regular');
  const [matchSort, setMatchSort] = useState('best_match');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [filters, setFilters] = useState<MatrimonyMatchesFilter>({});
  const [browseMatches, setBrowseMatches] = useState<MatrimonyMatchCandidate[]>(
    seedMatches?.matches || seedHome?.allMatches?.matches || []
  );
  const [loadingMatches, setLoadingMatches] = useState(false);

  // Mobile-exact Search & Menu Drawer states
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchModalTab, setSearchModalTab] = useState<'criteria' | 'profile_id'>('profile_id');
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('edit');

  // Candidate Modal
  const [selectedCandidate, setSelectedCandidate] = useState<MatrimonyMatchCandidate | null>(null);

  // Interests Hub
  const [interestsHub, setInterestsHub] = useState<GetMatrimonyInterestsHubResponse | null>(seedInterests);
  const [interestsDir, setInterestsDir] = useState<'received' | 'sent'>('received');
  const [interestsFilter, setInterestsFilter] = useState<'all' | 'pending' | 'accepted' | 'declined'>('all');
  const [loadingInterests, setLoadingInterests] = useState(false);

  // Chat
  const [contacts, setContacts] = useState<MatrimonyChatContact[]>(seedContacts?.contacts || []);
  const [canMessage, setCanMessage] = useState(Boolean(seedContacts?.canMessage));
  const [activePeer, setActivePeer] = useState<MatrimonyChatContact | null>(null);
  const [messages, setMessages] = useState<MatrimonyChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgSearchQuery, setMsgSearchQuery] = useState('');
  const [msgActiveFilters, setMsgActiveFilters] = useState<Array<'unread' | 'pending' | 'replied'>>([]);
  const [msgDraftFilters, setMsgDraftFilters] = useState<Array<'unread' | 'pending' | 'replied'>>([]);
  const [msgFilterModalOpen, setMsgFilterModalOpen] = useState(false);
  const [msgE2eeModalOpen, setMsgE2eeModalOpen] = useState(false);

  // Plans & Upgrade
  const [plans, setPlans] = useState<MatrimonyPlanSpec[]>(seedPlans || []);
  const [buyingPlanId, setBuyingPlanId] = useState<string | null>(null);

  // Profile, Photos, Notifications & Privacy
  const [notificationsFeed, setNotificationsFeed] = useState<MatrimonyNotificationFeedItem[]>(
    seedNotifs?.notifications || []
  );
  const [photoRequests, setPhotoRequests] = useState<MatrimonyPhotoRequestItem[]>(
    seedPhotoReqs?.requests || []
  );
  const [hiddenProfiles, setHiddenProfiles] = useState<MatrimonyHiddenProfileItem[]>([]);
  const [blockedProfiles, setBlockedProfiles] = useState<MatrimonyHiddenProfileItem[]>([]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const openSettingsSection = (sub: SettingsSubTab) => {
    setSettingsSubTab(sub);
    setTab('profile');
  };

  // Helper to optimistically patch a candidate across all visible lists in 0ms
  const updateCandidateInView = useCallback(
    (targetUid: string, updater: (c: MatrimonyMatchCandidate) => MatrimonyMatchCandidate) => {
      const mapList = (list?: MatrimonyMatchCandidate[]) =>
        (list || []).map((m) => (m.uid === targetUid ? updater(m) : m));

      setBrowseMatches((prev) => prev.map((m) => (m.uid === targetUid ? updater(m) : m)));
      setAllMatchesRes((prev) => (prev ? { ...prev, matches: mapList(prev.matches) } : prev));
      setNewMatchesRes((prev) => (prev ? { ...prev, matches: mapList(prev.matches) } : prev));
      setViewedYouRes((prev) => (prev ? { ...prev, matches: mapList(prev.matches) } : prev));
      setViewedByYouRes((prev) => (prev ? { ...prev, matches: mapList(prev.matches) } : prev));
      setSelectedCandidate((prev) => (prev && prev.uid === targetUid ? updater(prev) : prev));
    },
    []
  );

  // Apply fresh initialHomeData whenever parent updates it
  useEffect(() => {
    if (!initialHomeData?.success) return;
    if (initialHomeData.viewerEntitlements) setEntitlements(initialHomeData.viewerEntitlements);
    if (initialHomeData.allMatches) setAllMatchesRes(initialHomeData.allMatches);
    if (initialHomeData.newMatches) setNewMatchesRes(initialHomeData.newMatches);
    if (initialHomeData.viewedYou) setViewedYouRes(initialHomeData.viewedYou);
    if (initialHomeData.viewedByYou) setViewedByYouRes(initialHomeData.viewedByYou);
    if (typeof initialHomeData.unreadNotificationsCount === 'number') {
      setUnreadNotifs(initialHomeData.unreadNotificationsCount);
    }
    setLoadingHome(false);
  }, [initialHomeData]);

  const activeFilterCount = Object.values(filters).filter((v) =>
    Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== false
  ).length;

  const loadHome = useCallback(async (force = false) => {
    const cached = webMatrimonyApi.getCachedHomeSummary();
    if (cached && !force) {
      if (cached.viewerEntitlements) setEntitlements(cached.viewerEntitlements);
      if (cached.allMatches) setAllMatchesRes(cached.allMatches);
      if (cached.newMatches) setNewMatchesRes(cached.newMatches);
      if (cached.viewedYou) setViewedYouRes(cached.viewedYou);
      if (cached.viewedByYou) setViewedByYouRes(cached.viewedByYou);
      setLoadingHome(false);
    } else if (!allMatchesRes) {
      setLoadingHome(true);
    }
    try {
      const res = await webMatrimonyApi.getHomeSummary({ force });
      if (res.viewerEntitlements) setEntitlements(res.viewerEntitlements);
      if (res.allMatches) setAllMatchesRes(res.allMatches);
      if (res.newMatches) setNewMatchesRes(res.newMatches);
      if (res.viewedYou) setViewedYouRes(res.viewedYou);
      if (res.viewedByYou) setViewedByYouRes(res.viewedByYou);
      if (typeof res.unreadNotificationsCount === 'number') setUnreadNotifs(res.unreadNotificationsCount);
    } catch (err) {
      if (!allMatchesRes) flash(err instanceof Error ? err.message : 'Unable to load Matrimony home.');
    } finally {
      setLoadingHome(false);
    }
  }, [allMatchesRes]);

  useEffect(() => {
    if (!initialHomeData?.allMatches) {
      loadHome(false);
    }
    // Prefetch other tabs quietly so Matches / Interests / Messages / Plans open in 0ms
    const timer = setTimeout(() => {
      webMatrimonyApi.prefetchMemberWorkspace().catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadBrowseMatches = useCallback(async () => {
    const hasCustomFilter = Object.values(filters).some((v) =>
      Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== false
    );
    const queryParams = {
      tab: matchSubTab,
      matchBasis: (hasCustomFilter ? 'all_filters' : 'partner_preferences') as 'partner_preferences' | 'all_filters',
      matchTier,
      sortBy: matchSort,
      filters,
      limit: 40,
    };
    const cached = webMatrimonyApi.getCachedMatches(queryParams);
    if (cached?.matches) {
      setBrowseMatches(cached.matches);
      if (cached.viewerEntitlements) setEntitlements(cached.viewerEntitlements);
      setLoadingMatches(false);
    } else {
      setLoadingMatches(true);
    }

    try {
      const res = await webMatrimonyApi.getMatches(queryParams);
      setBrowseMatches(res.matches || []);
      if (res.viewerEntitlements) setEntitlements(res.viewerEntitlements);
    } catch (err) {
      if (!cached) flash(err instanceof Error ? err.message : 'Failed to load matches.');
    } finally {
      setLoadingMatches(false);
    }
  }, [matchSubTab, matchSort, filters]);

  useEffect(() => {
    if (tab === 'matches') {
      loadBrowseMatches();
    }
  }, [tab, matchTier, loadBrowseMatches]);

  const loadInterests = useCallback(async () => {
    const cached = webMatrimonyApi.getCachedInterestsHub();
    const cachedPr = webMatrimonyApi.getCachedPhotoRequests();
    if (cached) {
      setInterestsHub(cached);
      if (cachedPr?.requests) setPhotoRequests(cachedPr.requests);
      setLoadingInterests(false);
    } else {
      setLoadingInterests(true);
    }
    try {
      const [res, prRes] = await Promise.all([
        webMatrimonyApi.getInterestsHub(),
        webMatrimonyApi.getPhotoRequests().catch(() => ({ success: true, requests: [] })),
      ]);
      setInterestsHub(res);
      setPhotoRequests(prRes.requests || []);
      if (res.viewerEntitlements) setEntitlements(res.viewerEntitlements);
    } catch (err) {
      if (!cached) flash(err instanceof Error ? err.message : 'Failed to load interests.');
    } finally {
      setLoadingInterests(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'interests') loadInterests();
  }, [tab, loadInterests]);

  const loadMessagesContacts = useCallback(async () => {
    const cached = webMatrimonyApi.getCachedChatContacts();
    if (cached) {
      setContacts(cached.contacts || []);
      setCanMessage(Boolean(cached.canMessage));
    }
    try {
      const res = await webMatrimonyApi.getChatContacts();
      setContacts(res.contacts || []);
      setCanMessage(Boolean(res.canMessage));
    } catch (err) {
      if (!cached) flash(err instanceof Error ? err.message : 'Unable to load chat contacts.');
    }
  }, []);

  useEffect(() => {
    if (tab === 'messages') loadMessagesContacts();
  }, [tab, loadMessagesContacts]);

  // Active RTDB room messages subscription
  useEffect(() => {
    if (!activePeer || !myUid) return;
    const roomId = activePeer.roomId || getMatrimonyRoomId(myUid, activePeer.uid);
    webMatrimonyApi.ensureChatRoom(activePeer.uid).catch(() => {});
    const unsub = webMatrimonyApi.subscribeRoomMessages(roomId, myUid, setMessages);
    return () => unsub();
  }, [activePeer, myUid]);

  const loadPlans = useCallback(async () => {
    const cachedPlans = webMatrimonyApi.getCachedPlans();
    const cachedEnt = webMatrimonyApi.getCachedEntitlements();
    if (cachedPlans) setPlans(cachedPlans);
    if (cachedEnt) setEntitlements(cachedEnt);
    try {
      const [pRes, eRes] = await Promise.all([
        webMatrimonyApi.getPlans(),
        webMatrimonyApi.getMemberEntitlements(),
      ]);
      setPlans(pRes.plans || []);
      if (eRes.entitlements) setEntitlements(eRes.entitlements);
    } catch (err) {
      if (!cachedPlans) flash(err instanceof Error ? err.message : 'Unable to load plans.');
    }
  }, []);

  useEffect(() => {
    if (tab === 'plans') loadPlans();
  }, [tab, loadPlans]);

  const loadProfileSettingsTab = useCallback(async () => {
    const cachedNotifs = webMatrimonyApi.getCachedNotificationsFeed();
    const cachedPr = webMatrimonyApi.getCachedPhotoRequests();
    if (cachedNotifs) {
      setNotificationsFeed(cachedNotifs.notifications || []);
      setUnreadNotifs(cachedNotifs.unreadCount || 0);
    }
    if (cachedPr?.requests) {
      setPhotoRequests(cachedPr.requests);
    }
    try {
      const [notifRes, photoReqRes, hidRes, blkRes] = await Promise.allSettled([
        webMatrimonyApi.getNotificationsFeed(),
        webMatrimonyApi.getPhotoRequests(),
        webMatrimonyApi.getHiddenProfiles('dont_show'),
        webMatrimonyApi.getHiddenProfiles('blocked'),
      ]);
      if (notifRes.status === 'fulfilled') {
        setNotificationsFeed(notifRes.value.notifications || []);
        setUnreadNotifs(notifRes.value.unreadCount || 0);
      }
      if (photoReqRes.status === 'fulfilled') {
        setPhotoRequests(photoReqRes.value.requests || []);
      }
      if (hidRes.status === 'fulfilled') {
        setHiddenProfiles(hidRes.value.profiles || []);
      }
      if (blkRes.status === 'fulfilled') {
        setBlockedProfiles(blkRes.value.profiles || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (tab === 'profile') loadProfileSettingsTab();
  }, [tab, loadProfileSettingsTab]);

  // Shared Optimistic Instant Actions (0ms UI feedback, no blocking refetch!)
  const handleShortlistToggle = async (targetUid: string) => {
    const existing =
      browseMatches.find((m) => m.uid === targetUid) ||
      allMatchesRes?.matches?.find((m) => m.uid === targetUid) ||
      newMatchesRes?.matches?.find((m) => m.uid === targetUid);
    const nextShortlisted = !existing?.isShortlisted;
    updateCandidateInView(targetUid, (c) => ({ ...c, isShortlisted: nextShortlisted }));
    flash(nextShortlisted ? 'Added to Shortlisted profiles.' : 'Removed from Shortlisted.');
    try {
      const res = await webMatrimonyApi.toggleShortlist(targetUid);
      updateCandidateInView(targetUid, (c) => ({ ...c, isShortlisted: res.shortlisted }));
    } catch (err) {
      updateCandidateInView(targetUid, (c) => ({ ...c, isShortlisted: !nextShortlisted }));
      flash(err instanceof Error ? err.message : 'Unable to shortlist.');
    }
  };

  const handleSendInterest = async (targetUid: string) => {
    updateCandidateInView(targetUid, (c) => ({ ...c, interestStatus: 'sent_pending' }));
    try {
      const res = await webMatrimonyApi.sendInterest(targetUid);
      updateCandidateInView(targetUid, (c) => ({
        ...c,
        interestStatus: res.isMutual ? 'accepted' : 'sent_pending',
      }));
      flash(res.isMutual ? 'Mutual match! You can now connect.' : 'Interest sent.');
    } catch (err) {
      updateCandidateInView(targetUid, (c) => ({ ...c, interestStatus: null }));
      const msg = err instanceof Error ? err.message : 'Unable to send interest.';
      flash(msg);
      if (msg.toLowerCase().includes('upgrade') || msg.toLowerCase().includes('limit')) {
        setTab('plans');
      }
    }
  };

  const handleRespondInterest = async (
    targetUid: string,
    action: 'accept' | 'decline' | 'cancel' | 'withdraw'
  ) => {
    const mappedStatus =
      action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : null;
    updateCandidateInView(targetUid, (c) => ({ ...c, interestStatus: mappedStatus }));
    setSelectedCandidate(null);
    flash(`Interest ${action}ed.`);
    try {
      await webMatrimonyApi.respondInterest(targetUid, action);
      if (tab === 'interests') {
        const refreshed = await webMatrimonyApi.getInterestsHub({ force: true });
        setInterestsHub(refreshed);
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleOpenSearch = (initialTab: 'criteria' | 'profile_id' = 'profile_id') => {
    setSearchModalTab(initialTab);
    setSearchModalOpen(true);
  };

  const handleOpenChatFromCandidate = async (candidate: MatrimonyMatchCandidate) => {
    setSelectedCandidate(null);
    setTab('messages');
    try {
      const roomRes = await webMatrimonyApi.ensureChatRoom(candidate.uid);
      const contact: MatrimonyChatContact = {
        uid: candidate.uid,
        displayName: candidate.displayName,
        profileCode: candidate.profileCode,
        signedProfilePhoto: candidate.signedProfilePhoto || null,
        age: candidate.age,
        heightCm: candidate.heightCm,
        occupation: candidate.career?.profession || null,
        gender: candidate.gender,
        city: candidate.location?.city || '',
        contactPhone: candidate.contactPhone || null,
        roomId: roomRes.roomId || getMatrimonyRoomId(myUid, candidate.uid),
      };
      setActivePeer(contact);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Chat requires Mutual Interest Acceptance or Paid Plan.');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || !chatText.trim()) return;
    const text = chatText.trim();
    setChatText('');
    setSendingMsg(true);
    try {
      await webMatrimonyApi.sendChatMessage({
        targetUid: activePeer.uid,
        text,
        type: 'text',
      });
    } catch (err) {
      setChatText(text);
      flash(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSendChatImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activePeer) return;
    setSendingMsg(true);
    try {
      const imageUrl = await webMatrimonyApi.uploadChatImageFile(file);
      await webMatrimonyApi.sendChatMessage({
        targetUid: activePeer.uid,
        text: '📷 Photo',
        type: 'image',
        imageUrl,
      });
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setSendingMsg(false);
      e.target.value = '';
    }
  };

  const handleUpgradePurchase = async (planSpec: MatrimonyPlanSpec) => {
    setBuyingPlanId(planSpec.planId);
    try {
      const order = await webMatrimonyApi.createUpgradeOrder(planSpec.tier || planSpec.planId);
      if (typeof window === 'undefined') return;
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Failed to load Razorpay Checkout.'));
          document.body.appendChild(script);
        });
      }
      if (!window.Razorpay) throw new Error('Payment SDK unavailable.');

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'Rhema Matrimony',
        description: `${planSpec.planName} Plan`,
        order_id: order.orderId,
        prefill: {
          name: regData?.contactInfo?.fullName || profile?.displayName || '',
          email: regData?.contactInfo?.email || '',
          contact: regData?.contactInfo?.phone || '',
        },
        theme: { color: '#EA580C' },
        handler: async (response: Record<string, string>) => {
          try {
            const verify = await webMatrimonyApi.verifyUpgradePayment({
              plan: planSpec.tier || planSpec.planId,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (verify.entitlements) setEntitlements(verify.entitlements);
            flash(`Upgraded to ${planSpec.planName} successfully!`);
            loadPlans();
            onRefreshParent();
          } catch (vErr) {
            flash(vErr instanceof Error ? vErr.message : 'Payment verification failed.');
          }
        },
      });
      rzp.open();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to start upgrade checkout.');
    } finally {
      setBuyingPlanId(null);
    }
  };

  const isViewerFemale = (() => {
    const g = String(profile?.gender || allMatchesRes?.viewerGender || '').toLowerCase();
    const tg = String(allMatchesRes?.targetGender || '').toLowerCase();
    return g === 'female' || g === 'f' || g === 'woman' || g === 'bride' || tg === 'male';
  })();
  const viewAllBlurImg = isViewerFemale
    ? '/images/matrimony_viewall_men.jpg'
    : '/images/matrimony_viewall_women.jpg';
  const paidBannerImg = isViewerFemale
    ? '/images/matrimony_paid_member_men.jpg'
    : '/images/matrimony_paid_member_banner.jpg';

  const platinumDiscountPercent = Math.max(
    0,
    ...(plans || [])
      .filter((p) => p.tier === 'platinum' || p.planId === 'platinum')
      .map((p) => Number(p.discountPercentage || 0))
  );

  const renderMatchCard = (m: MatrimonyMatchCandidate, compact = false) => {
    const candFemale = ['female', 'f', 'woman', 'bride', 'girl'].includes(
      String(m.gender || '').toLowerCase()
    );
    const blurFallbackImg = candFemale
      ? '/images/matrimony_viewall_women.jpg'
      : '/images/matrimony_viewall_men.jpg';

    return (
      <div
        key={m.uid}
        onClick={() => setSelectedCandidate(m)}
        className={`bg-white dark:bg-slate-900 rounded-2xl border ${
          m.isHighlighted === 'platinum'
            ? 'border-purple-300 dark:border-purple-700 ring-1 ring-purple-200'
            : m.isHighlighted === 'gold'
            ? 'border-amber-300 dark:border-amber-700 ring-1 ring-amber-200'
            : 'border-[#EBE6DC] dark:border-slate-800'
        } overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between ${
          compact
            ? 'w-44 sm:w-48 lg:w-[calc((100%-60px)/6)] lg:min-w-[168px] shrink-0 snap-start'
            : ''
        }`}
      >
        <div>
          <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
            {m.isPhotoProtected && !m.signedProfilePhoto ? (
              <>
                <img
                  src={blurFallbackImg}
                  alt=""
                  className="w-full h-full object-cover blur-md scale-110 opacity-75"
                />
                <div className="absolute inset-0 bg-slate-950/35 flex flex-col items-center justify-center p-3 text-center">
                  <Lock size={18} className="text-white mb-1" />
                  <span className="text-[10px] font-bold text-white block">
                    {m.photoRequestStatus === 'pending' ? 'Photo Requested' : 'Protected Photo'}
                  </span>
                </div>
              </>
            ) : m.signedProfilePhoto ? (
              <img src={m.signedProfilePhoto} alt={m.displayName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600">
                <User size={36} />
              </div>
            )}

            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-extrabold backdrop-blur-xs">
              {m.matchScore}% Match
            </span>
            {m.candidateTier && m.candidateTier !== 'free' && (
              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                {m.candidateTier}
              </span>
            )}
          </div>

          <div className="p-3 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                {m.displayName}
              </h4>
              {m.verificationSummary?.adminApproved && (
                <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
              )}
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {[m.age ? `${m.age} Yrs` : null, formatHeightCm(m.heightCm).split(' ')[0], m.maritalStatus]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {m.profileCode && (
                <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-orange-50 dark:bg-orange-950/40 text-[#EA580C] shrink-0">
                  {m.profileCode}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate flex items-center gap-1">
              <Briefcase size={11} className="text-slate-400 shrink-0" />
              <span className="truncate">{m.career?.profession || m.education?.qualification || 'Member'}</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
              <MapPin size={11} className="text-[#EA580C] shrink-0" />
              <span className="truncate">{[m.location?.city, m.location?.state].filter(Boolean).join(', ') || 'India'}</span>
            </p>
          </div>
        </div>

        <div
          className="px-3 pb-3 pt-1 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleShortlistToggle(m.uid)}
            className={`p-1.5 rounded-full border cursor-pointer ${
              m.isShortlisted
                ? 'bg-amber-50 border-amber-300 text-amber-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-600'
            }`}
            title="Shortlist"
          >
            <Star size={14} className={m.isShortlisted ? 'fill-amber-500' : ''} />
          </button>

          {m.interestStatus === 'accepted' ? (
            <button
              type="button"
              onClick={() => handleOpenChatFromCandidate(m)}
              className="flex-1 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <MessageCircle size={12} />
              <span>Chat</span>
            </button>
          ) : m.interestStatus === 'sent_pending' ? (
            <span className="flex-1 py-1.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold text-center">
              Interest Sent
            </span>
          ) : (
            <button
              type="button"
              onClick={() => handleSendInterest(m.uid)}
              className="flex-1 py-1.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Heart size={12} />
              <span>Interest</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const navItems: { key: PortalTab; label: string; icon: React.ElementType; promoBadge?: string }[] = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'matches', label: 'Matches', icon: Users },
    { key: 'interests', label: 'Interests', icon: Heart },
    { key: 'messages', label: 'Messages', icon: MessageCircle },
    {
      key: 'plans',
      label: 'Upgrade',
      icon: Crown,
      promoBadge: platinumDiscountPercent > 0 ? `${platinumDiscountPercent}% OFF` : undefined,
    },
  ];

  const activeInterestsRaw =
    interestsDir === 'received' ? interestsHub?.received ?? [] : interestsHub?.sent ?? [];
  const filteredInterests =
    interestsFilter === 'all'
      ? activeInterestsRaw
      : activeInterestsRaw.filter((item) => item.status === interestsFilter);

  const displayName = profile?.displayName || regData?.contactInfo?.fullName || 'Member';
  const profileCode = profile?.profileCode || profile?.matrimonyId || 'VERIFIED';
  const membershipLabel =
    entitlements?.tier && entitlements.tier !== 'free'
      ? `${entitlements.planName || entitlements.tier} Member`
      : 'Free Member';
  const hasActiveMembership = Boolean(entitlements?.tier && entitlements.tier !== 'free');
  const completeness = Math.min(100, Math.max(20, Number(profile?.profileCompletion || 70)));
  const hasFamilyDetails = Boolean(
    regData?.familyDetails?.fatherOccupation?.trim() || regData?.familyDetails?.motherOccupation?.trim()
  );
  const hasInterestsData = Boolean(
    profile?.interests &&
      Object.values(profile.interests).some((arr) => Array.isArray(arr) && arr.length > 0)
  );
  const hasPhotosData = Boolean(
    profile?.signedProfilePhoto || (profile?.gallery?.length || 0) > 0 || (profile?.signedGallery?.length || 0) > 0
  );
  const showCompleteProfileSection = !hasFamilyDetails || !hasInterestsData || !hasPhotosData || completeness < 95;

  // Deduplicate Home Carousels exactly like Mobile App MatrimonyHomeScreen
  const homeCarousels = (() => {
    const usedUids = new Set<string>();
    const allPool = allMatchesRes?.matches || [];
    const newPool = newMatchesRes?.matches || [];
    const viewedYouPool = viewedYouRes?.matches || [];
    const viewedByYouPool = viewedByYouRes?.matches || [];

    const pickUnique = (pool: MatrimonyMatchCandidate[], maxItems = 10, minItems = 6) => {
      const picked: MatrimonyMatchCandidate[] = [];
      for (const c of pool) {
        if (picked.length >= maxItems) break;
        if (!usedUids.has(c.uid)) {
          picked.push(c);
          usedUids.add(c.uid);
        }
      }
      const targetMin = Math.min(minItems, pool.length);
      if (picked.length < targetMin) {
        for (const c of pool) {
          if (picked.length >= targetMin) break;
          if (!picked.some((p) => p.uid === c.uid)) picked.push(c);
        }
      }
      return picked;
    };

    const allPreview = pickUnique(allPool, 10, 6);
    const newPreview = pickUnique(newPool, 6, 6);
    const viewedYouPreview = pickUnique(viewedYouPool, 6, 6);
    const viewedByYouPreview = pickUnique(viewedByYouPool, 6, 6);

    return [
      {
        key: 'all' as MatrimonyMatchTab,
        title: `All Matches (${(allMatchesRes?.totalCount ?? allPool.length).toLocaleString()})`,
        subtitle: 'Members who match your partner preferences',
        preview: allPreview,
        totalCount: allMatchesRes?.totalCount ?? allPool.length,
        showPaidBannerAfter: true,
      },
      {
        key: 'newly_joined' as MatrimonyMatchTab,
        title: `New Matches (${(newMatchesRes?.totalCount ?? newPool.length).toLocaleString()})`,
        subtitle: 'Members who match your preferences and have joined in the last 30 days',
        preview: newPreview,
        totalCount: newMatchesRes?.totalCount ?? newPool.length,
      },
      {
        key: 'viewed_you' as MatrimonyMatchTab,
        title: `Who Viewed You (${(viewedYouRes?.totalCount ?? viewedYouPool.length).toLocaleString()})`,
        subtitle: 'Members who have viewed your profile',
        preview: viewedYouPreview,
        totalCount: viewedYouRes?.totalCount ?? viewedYouPool.length,
      },
      {
        key: 'viewed_by_you' as MatrimonyMatchTab,
        title: `Profiles You Viewed (${(viewedByYouRes?.totalCount ?? viewedByYouPool.length).toLocaleString()})`,
        subtitle: 'Members that you have viewed',
        preview: viewedByYouPreview,
        totalCount: viewedByYouRes?.totalCount ?? viewedByYouPool.length,
      },
    ];
  })();

  return (
    <div className="space-y-4 pb-20 md:pb-0">
      {toast && (
        <div className="fixed bottom-24 md:bottom-6 right-4 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-xl border border-slate-700 animate-in fade-in">
          {toast}
        </div>
      )}

      {/* Mobile-Aligned Top Header Bar + Primary 5 Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#EBE6DC] dark:border-slate-800 px-3 py-2.5 shadow-2xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="px-3 py-1.5 rounded-full border border-[#EA580C] text-[#EA580C] bg-white dark:bg-slate-950 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-orange-50 dark:hover:bg-orange-950/20 shrink-0 transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Rhema App</span>
          </Link>

          {/* Desktop 5-Tab Bar matching Mobile App Bottom Tabs */}
          <div className="hidden md:flex items-center gap-1 shrink-0">
            {navItems.map((n) => {
              const Icon = n.icon;
              const active = tab === n.key;
              return (
                <button
                  key={n.key}
                  type="button"
                  onClick={() => setTab(n.key)}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#EA580C] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-orange-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon size={15} />
                  <span>{n.label}</span>
                  {n.promoBadge && (
                    <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#221F8A] to-[#6D0F49] text-white text-[9px] font-black">
                      {n.promoBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile-Exact Top Right Icons: Search | Bell (unread badge) | Menu Drawer */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenSearch('profile_id')}
            className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Search by ID, Name or Criteria"
          >
            <Search size={15} className="text-[#EA580C]" />
            <span className="hidden sm:inline">Search ID / Filters</span>
          </button>

          <button
            type="button"
            onClick={() => openSettingsSection('notifications')}
            className="relative p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
            title="Notifications"
          >
            <Bell size={19} />
            {unreadNotifs > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white text-[9.5px] font-black flex items-center justify-center border-2 border-white dark:border-slate-900">
                {unreadNotifs > 99 ? '99+' : unreadNotifs}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuDrawerOpen(true)}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
            title="Profile & Settings Menu"
          >
            <Menu size={20} />
          </button>
        </div>
      </div>

      {/* ================= TAB 1: HOME (1:1 MOBILE PARITY) ================= */}
      {tab === 'home' && (
        <div className="space-y-5">
          {/* Warm Blush/Coral Gradient Hero + Celebrating Rhema */}
          <div className="rounded-3xl bg-gradient-to-b from-[#FFE8E8] via-[#FDE2D8] to-white dark:from-[#2C1418] dark:via-[#221216] dark:to-slate-900 border border-orange-200/70 dark:border-orange-950/60 p-4 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <button
                  type="button"
                  onClick={() => openSettingsSection('photos')}
                  className="relative w-16 h-16 rounded-full bg-[#EA580C] text-white border-2 border-white shadow-sm overflow-hidden flex items-center justify-center shrink-0 cursor-pointer"
                  title="Manage Photos"
                >
                  {profile?.signedProfilePhoto ? (
                    <img src={profile.signedProfilePhoto} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xl font-extrabold">{displayName.charAt(0).toUpperCase()}</span>
                  )}
                  <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-white dark:bg-slate-800 text-slate-800 dark:text-white flex items-center justify-center border border-slate-200 dark:border-slate-700">
                    <Camera size={11} />
                  </span>
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white truncate">
                      {displayName}
                    </h2>
                    <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-white/85 dark:bg-white/10 text-[#9D174D] dark:text-amber-300">
                      {profileCode}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {membershipLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('plans')}
                      className="px-2.5 py-0.5 rounded-full border border-[#C28E3A] bg-amber-50 dark:bg-amber-950/40 text-[#92621A] dark:text-amber-300 text-[10.5px] font-extrabold cursor-pointer"
                    >
                      {hasActiveMembership ? 'Plans' : 'Upgrade'}
                    </button>
                  </div>

                  {entitlements && (
                    <button
                      type="button"
                      onClick={() => setTab('plans')}
                      className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-1 hover:text-[#EA580C] cursor-pointer text-left"
                    >
                      {`Interests: ${
                        entitlements.interestsRemaining < 0
                          ? 'Unlimited'
                          : `${entitlements.interestsRemaining}/${entitlements.monthlyInterestLimit}`
                      } · Contacts: ${
                        entitlements.contactNumberLimit === 0
                          ? 'Locked'
                          : entitlements.contactNumberLimit < 0
                          ? 'Unlimited'
                          : `${entitlements.contactNumbersRemaining}/${entitlements.contactNumberLimit}`
                      }`}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!hasActiveMembership && (
                  <button
                    type="button"
                    onClick={() => setTab('plans')}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-[#8A1F52] to-[#EA580C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Crown size={14} />
                    <span>Upgrade Membership</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openSettingsSection('edit')}
                  className="px-4 py-2 rounded-full bg-white/95 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold border border-slate-200/70 dark:border-slate-700 cursor-pointer"
                >
                  Edit Profile
                </button>
              </div>
            </div>

            {/* Subtle divider + Celebrating Rhema section matching Mobile App */}
            <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 text-center space-y-2">
              <div className="flex items-center justify-center gap-3">
                <span className="h-[1px] w-10 bg-slate-400/60" />
                <span className="text-[11px] font-bold tracking-widest uppercase text-slate-600 dark:text-slate-300">
                  Celebrating
                </span>
                <span className="h-[1px] w-10 bg-slate-400/60" />
              </div>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-black tracking-tight text-[#2E1A47] dark:text-purple-300">
                  Rhema
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 text-left leading-tight">
                  Blessed Unions in Christ
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('matches')}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-extrabold shadow-sm cursor-pointer transition-colors"
              >
                <span>Explore Matches</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          {/* Complete Your Profile Section matching Mobile App */}
          {showCompleteProfileSection && (
            <div className="rounded-3xl bg-[#F4F6FA] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                  Complete Your Profile
                </h3>
                <div className="space-y-1.5">
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#EA580C] rounded-full transition-all"
                      style={{ width: `${completeness}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Profile completeness score{' '}
                    <strong className="text-slate-900 dark:text-white">{completeness}%</strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => openSettingsSection('edit')}
                  className="bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 flex flex-col items-center justify-center gap-2 hover:border-[#EA580C] transition-colors cursor-pointer"
                >
                  <div className="relative w-11 h-11 rounded-full bg-[#FFF3D6] dark:bg-amber-950/40 flex items-center justify-center">
                    <Home size={18} className="text-[#EA580C]" />
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EA580C] text-white flex items-center justify-center">
                      <Plus size={10} />
                    </span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-200 text-center leading-tight">
                    Family Details
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSettingsSection('edit')}
                  className="bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 flex flex-col items-center justify-center gap-2 hover:border-[#EA580C] transition-colors cursor-pointer"
                >
                  <div className="relative w-11 h-11 rounded-full bg-pink-100 dark:bg-pink-950/40 flex items-center justify-center">
                    <Music size={18} className="text-rose-600" />
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EA580C] text-white flex items-center justify-center">
                      <Plus size={10} />
                    </span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-200 text-center leading-tight">
                    Hobbies &amp; Interests
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSettingsSection('photos')}
                  className="bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 flex flex-col items-center justify-center gap-2 hover:border-[#EA580C] transition-colors cursor-pointer"
                >
                  <div className="relative w-11 h-11 rounded-full bg-violet-100 dark:bg-violet-950/40 flex items-center justify-center">
                    <Camera size={18} className="text-violet-600" />
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EA580C] text-white flex items-center justify-center">
                      <Plus size={10} />
                    </span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-200 text-center leading-tight">
                    Upload Photos
                  </span>
                </button>
              </div>
            </div>
          )}

          {loadingHome ? (
            <div className="py-12 text-center text-xs text-slate-400">
              <RefreshCw size={24} className="animate-spin mx-auto text-[#EA580C] mb-2" />
              Loading personalized Matrimony matches...
            </div>
          ) : (
            <div className="space-y-6">
              {homeCarousels.map((sec) => {
                if (sec.preview.length === 0 && sec.key !== 'all') return null;
                const showViewAllBlurCard = sec.totalCount > 3 && sec.totalCount > sec.preview.length;
                return (
                  <React.Fragment key={sec.key}>
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                            {sec.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{sec.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setMatchSubTab(sec.key);
                            setTab('matches');
                          }}
                          className="text-xs font-bold text-[#EA580C] inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                        >
                          <span>View all</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>

                      {sec.preview.length === 0 ? (
                        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 text-center text-xs text-slate-500">
                          No recommended matches available right now. Try adjusting your partner preferences.
                        </div>
                      ) : (
                        <>
                          <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                            {sec.preview.map((m) => renderMatchCard(m, true))}

                            {showViewAllBlurCard && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMatchSubTab(sec.key);
                                  setTab('matches');
                                }}
                                className="w-44 sm:w-48 lg:w-[calc((100%-60px)/6)] lg:min-w-[168px] shrink-0 snap-start rounded-2xl overflow-hidden border border-[#EBE6DC] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between cursor-pointer hover:shadow-md transition-all text-left"
                              >
                                <div className="relative flex-1 min-h-[160px] bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                  <img
                                    src={viewAllBlurImg}
                                    alt="View all"
                                    className="w-full h-full object-cover blur-md scale-110 opacity-85"
                                  />
                                  <div className="absolute inset-0 bg-slate-950/25 flex items-center justify-center">
                                    <span className="px-3.5 py-1.5 rounded-full bg-white/90 text-[#EA580C] text-xs font-extrabold inline-flex items-center gap-1 shadow-sm">
                                      <span>View all</span>
                                      <ChevronRight size={14} />
                                    </span>
                                  </div>
                                </div>
                                <div className="p-3 text-center">
                                  <span className="text-xs font-extrabold text-[#EA580C] inline-flex items-center gap-1">
                                    <span>Explore {sec.totalCount.toLocaleString()} Profiles</span>
                                    <ChevronRight size={13} />
                                  </span>
                                </div>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setMatchSubTab(sec.key);
                              setTab('matches');
                            }}
                            className="w-full py-2.5 rounded-xl border border-orange-200 dark:border-orange-900/50 bg-white dark:bg-slate-900 hover:bg-orange-50/60 dark:hover:bg-orange-950/20 text-[#EA580C] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                          >
                            <span>View all</span>
                            <ChevronRight size={15} />
                          </button>
                        </>
                      )}
                    </div>

                    {/* Paid Membership Offer Banner matching Mobile MatrimonyHomeScreen */}
                    {sec.showPaidBannerAfter && (
                      <div className="relative rounded-3xl overflow-hidden border border-orange-200/70 dark:border-orange-900/40 bg-gradient-to-r from-[#FFF0DF] via-[#FFE5CC] to-[#FFD8BA] dark:from-[#2C1810] dark:via-[#241315] dark:to-[#1C1014] p-5 sm:p-6">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                          <div className="sm:col-span-7 space-y-3">
                            <div>
                              <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                                {platinumDiscountPercent > 0 ? (
                                  <>
                                    Get up to{' '}
                                    <span className="text-lg sm:text-xl font-black text-[#C0392B] dark:text-amber-300">
                                      {platinumDiscountPercent}% OFF
                                    </span>{' '}
                                    on paid membership!
                                  </>
                                ) : (
                                  <>Unlock exclusive benefits with paid membership!</>
                                )}
                              </p>
                            </div>
                            <ul className="space-y-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {[
                                'Chat & call matches',
                                'Unlimited messages',
                                'Higher chances of response',
                                'Priority profile visibility',
                              ].map((pt) => (
                                <li key={pt} className="flex items-center gap-2">
                                  <Check size={14} className="text-slate-800 dark:text-amber-300 shrink-0" />
                                  <span>{pt}</span>
                                </li>
                              ))}
                            </ul>
                            <button
                              type="button"
                              onClick={() => setTab('plans')}
                              className="px-5 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-extrabold shadow-xs cursor-pointer"
                            >
                              See membership plans
                            </button>
                          </div>
                          <div className="hidden sm:block sm:col-span-5">
                            <img
                              src={paidBannerImg}
                              alt="Membership Benefits"
                              className="w-full h-52 object-cover object-top rounded-2xl shadow-sm"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {/* Need Help Card matching Mobile MatrimonyHomeScreen */}
              <div className="rounded-3xl bg-[#FFF6F2] dark:bg-slate-900 border border-orange-200/70 dark:border-slate-800 p-5 text-center space-y-2.5">
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                  Need help in using Rhema Matrimony?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reach out to us on this number or chat with us
                </p>
                <div className="flex items-center justify-center gap-3 pt-1">
                  <a
                    href="tel:+919876543210"
                    className="px-4 py-2 rounded-full bg-white dark:bg-slate-800 border border-rose-200 dark:border-slate-700 text-[#C0392B] dark:text-rose-400 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <Phone size={14} />
                    <span>Call now</span>
                  </a>
                  <a
                    href="https://wa.me/919876543210"
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full bg-white dark:bg-slate-800 border border-rose-200 dark:border-slate-700 text-[#C0392B] dark:text-rose-400 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <MessageCircle size={14} />
                    <span>Chat with us</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: MATCHES & FILTERS ================= */}
      {tab === 'matches' && (
        <div className="space-y-4">
          {/* Subtabs Scroll */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {MATCH_TABS.map((mt) => (
              <button
                key={mt.key}
                type="button"
                onClick={() => setMatchSubTab(mt.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                  matchSubTab === mt.key
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                    : 'bg-white dark:bg-slate-900 border-[#EBE6DC] dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {mt.label}
              </button>
            ))}
          </div>

          {/* Tier Toggle (Regular / Prime) + Sort & Filter Controls matching Mobile App */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-[#EBE6DC] dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setMatchTier('regular')}
                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                    matchTier === 'regular'
                      ? 'bg-[#EA580C] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Regular
                </button>
                <button
                  type="button"
                  onClick={() => setMatchTier('prime')}
                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                    matchTier === 'prime'
                      ? 'bg-gradient-to-r from-[#221F8A] to-[#6D0F49] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ShieldCheck size={11} />
                  <span>Prime</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFilterDrawerOpen((p) => !p)}
                className="px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#EA580C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Filter size={13} />
                <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilters({})}
                  className="text-[11px] font-bold text-slate-500 underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
              <button
                type="button"
                onClick={() => openSettingsSection('account')}
                className="text-[11px] font-semibold text-slate-500 hover:text-[#EA580C] cursor-pointer hidden sm:inline"
              >
                Hidden Profiles
              </button>
            </div>

            <select
              value={matchSort}
              onChange={(e) => setMatchSort(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="best_match">Best Match Score</option>
              <option value="last_active">Last Active</option>
              <option value="date_created">Date Created</option>
              <option value="latest_photos">Latest Photos</option>
              <option value="newest">Newly Joined</option>
              <option value="distance">Closest Location</option>
              <option value="most_shared_interests">Shared Interests</option>
            </select>
          </div>

          {filterDrawerOpen && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-[#EBE6DC] dark:border-slate-800 space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold mb-1">Min Age</label>
                  <input
                    type="number"
                    min={18}
                    max={70}
                    value={filters.minAge || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, minAge: e.target.value ? Number(e.target.value) : undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Max Age</label>
                  <input
                    type="number"
                    min={18}
                    max={70}
                    value={filters.maxAge || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, maxAge: e.target.value ? Number(e.target.value) : undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Min Height</label>
                  <select
                    value={filters.minHeightCm || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, minHeightCm: e.target.value ? Number(e.target.value) : undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {HEIGHT_OPTIONS.map((h) => (
                      <option key={h.cm} value={h.cm}>{h.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Max Height</label>
                  <select
                    value={filters.maxHeightCm || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, maxHeightCm: e.target.value ? Number(e.target.value) : undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {HEIGHT_OPTIONS.map((h) => (
                      <option key={h.cm} value={h.cm}>{h.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Marital Status</label>
                  <select
                    value={filters.maritalStatus || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, maritalStatus: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {MARITAL_STATUS_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Mother Tongue</label>
                  <select
                    value={filters.motherTongue || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, motherTongue: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {MOTHER_TONGUE_OPTIONS.map((mt) => (
                      <option key={mt} value={mt}>{mt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Denomination</label>
                  <select
                    value={filters.denomination || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, denomination: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {DENOMINATION_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Division</label>
                  <select
                    value={filters.division || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, division: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {DIVISION_OPTIONS.map((dv) => (
                      <option key={dv} value={dv}>{dv}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Education</label>
                  <select
                    value={filters.education?.[0] || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, education: e.target.value ? [e.target.value] : undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {EDUCATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                      <option key={o.label} value={o.label}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Occupation</label>
                  <select
                    value={filters.occupation || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, occupation: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {OCCUPATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                      <option key={o.label} value={o.label}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Employed In</label>
                  <select
                    value={filters.employmentType || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, employmentType: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {EMPLOYMENT_TYPE_OPTIONS.map((o) => (
                      <option key={o.label} value={o.label}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Country</label>
                  <select
                    value={filters.country || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, country: e.target.value || undefined, state: undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">State</label>
                  <select
                    value={filters.state || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, state: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {(filters.country && filters.country !== 'India' ? GLOBAL_STATES : INDIA_STATES).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Eating Habits</label>
                  <select
                    value={filters.eatingHabits || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, eatingHabits: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {EATING_HABITS_OPTIONS.filter((o) => o !== 'Not Specified').map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Family Status</label>
                  <select
                    value={filters.familyStatus || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, familyStatus: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {FAMILY_STATUS_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Family Type</label>
                  <select
                    value={filters.familyType || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, familyType: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {FAMILY_TYPE_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Physical Status</label>
                  <select
                    value={filters.physicalStatus || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, physicalStatus: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {PHYSICAL_STATUS_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Drinking / Smoking</label>
                  <select
                    value={filters.drinkingHabits || ''}
                    onChange={(e) =>
                      setFilters((p) => ({
                        ...p,
                        drinkingHabits: e.target.value || undefined,
                        smokingHabits: e.target.value || undefined,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {SMOKING_DRINKING_OPTIONS.filter((o) => o !== 'Not Specified').map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Family Values</label>
                  <select
                    value={filters.familyValues || ''}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, familyValues: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Any</option>
                    {FAMILY_VALUES_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col justify-end gap-1.5">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={Boolean(filters.baptizedOnly)}
                      onChange={(e) => setFilters((p) => ({ ...p, baptizedOnly: e.target.checked || undefined }))}
                    />
                    <span>Baptized Only</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={Boolean(filters.withPhotoOnly)}
                      onChange={(e) => setFilters((p) => ({ ...p, withPhotoOnly: e.target.checked || undefined }))}
                    />
                    <span>With Photo Only</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={Boolean(filters.mutualMatchesOnly)}
                      onChange={(e) => setFilters((p) => ({ ...p, mutualMatchesOnly: e.target.checked || undefined }))}
                    />
                    <span>Mutual Matches Only</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {loadingMatches ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading matches...</div>
          ) : browseMatches.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 text-center text-xs text-slate-500">
              No matches found in this category.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {browseMatches.map((m) => renderMatchCard(m, false))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: INTERESTS HUB ================= */}
      {tab === 'interests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInterestsDir('received')}
                className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                  interestsDir === 'received'
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                }`}
              >
                Received ({interestsHub?.received?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setInterestsDir('sent')}
                className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                  interestsDir === 'sent'
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                }`}
              >
                Sent ({interestsHub?.sent?.length || 0})
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {(['all', 'pending', 'accepted', 'declined'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setInterestsFilter(st)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold capitalize cursor-pointer ${
                    interestsFilter === st
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {photoRequests.length > 0 && (
            <div className="bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900/50 rounded-2xl p-3.5 space-y-2 text-xs">
              <strong className="text-[#EA580C] block">
                Pending Protected Photo Requests ({photoRequests.length})
              </strong>
              <div className="flex flex-wrap gap-2">
                {photoRequests.map((req) => (
                  <div
                    key={req.uid}
                    className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-orange-100 dark:border-slate-800"
                  >
                    <span className="font-semibold">
                      {req.displayName} ({req.profileCode})
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await webMatrimonyApi.respondPhotoRequest(req.uid, 'approve');
                        loadInterests();
                      }}
                      className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await webMatrimonyApi.respondPhotoRequest(req.uid, 'decline');
                        loadInterests();
                      }}
                      className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold"
                    >
                      Decline
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loadingInterests ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading interests...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredInterests.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-[#EBE6DC] dark:border-slate-800 p-4 flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div
                    onClick={() => setSelectedCandidate(entry.candidate)}
                    className="flex items-center gap-3 min-w-0 cursor-pointer flex-1"
                  >
                    <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {entry.candidate.signedProfilePhoto ? (
                        <img
                          src={entry.candidate.signedProfilePhoto}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Users size={18} className="text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                        {entry.candidate.displayName}
                      </h4>
                      <p className="text-[11px] text-slate-500 truncate">
                        {entry.candidate.profileCode} · {entry.candidate.location?.city || 'India'}
                      </p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase">
                        {entry.status}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {interestsDir === 'received' && entry.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRespondInterest(entry.candidate.uid, 'accept')}
                          className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondInterest(entry.candidate.uid, 'decline')}
                          className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {interestsDir === 'sent' && entry.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleRespondInterest(entry.candidate.uid, 'cancel')}
                        className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold cursor-pointer"
                      >
                        Withdraw
                      </button>
                    )}
                    {entry.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => handleOpenChatFromCandidate(entry.candidate)}
                        className="px-3 py-1.5 rounded-full bg-[#EA580C] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircle size={12} />
                        <span>Chat</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {filteredInterests.length === 0 && (
                <div className="md:col-span-2 p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 space-y-3">
                  <img
                    src="/images/matrimony_interests_empty.png"
                    alt="No interests yet"
                    className="w-36 h-36 object-contain mx-auto opacity-90"
                  />
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    No {interestsDir} interests found.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('matches')}
                    className="px-5 py-2 rounded-full bg-[#EA580C] text-white text-xs font-bold cursor-pointer"
                  >
                    Browse Matches
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 4: MESSAGES ================= */}
      {tab === 'messages' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 overflow-hidden shadow-xs min-h-[480px]">
          {/* Contact Sidebar */}
          <div
            className={`md:col-span-4 border-r border-slate-100 dark:border-slate-800 flex flex-col ${
              activePeer ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Messages ({contacts.length})
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMsgE2eeModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                    title="End-to-End Encrypted Matrimony Messaging"
                  >
                    <Lock size={11} />
                    <span>Encrypted</span>
                  </button>
                  {!canMessage && (
                    <button
                      type="button"
                      onClick={() => setTab('plans')}
                      className="text-[10.5px] font-bold text-[#EA580C] underline cursor-pointer"
                    >
                      Upgrade
                    </button>
                  )}
                </div>
              </div>

              {/* Search & Filter Row (Matches Mobile MatrimonyMessagesScreen) */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={msgSearchQuery}
                    onChange={(e) => setMsgSearchQuery(e.target.value)}
                    placeholder="Search matches or messages..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMsgDraftFilters(msgActiveFilters);
                    setMsgFilterModalOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                    msgActiveFilters.length > 0
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-[#E04B5A]'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Filter size={13} />
                  <span>{msgActiveFilters.length > 0 ? `Filters (${msgActiveFilters.length})` : 'Filters'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {(() => {
                const q = msgSearchQuery.trim().toLowerCase();
                const filteredContacts = contacts.filter((c) => {
                  const lastMsgStr = String((c as any).lastMessageText || (c as any).lastMessage || '');
                  const matchesText =
                    !q ||
                    c.displayName.toLowerCase().includes(q) ||
                    (c.profileCode || '').toLowerCase().includes(q) ||
                    (c.city || '').toLowerCase().includes(q) ||
                    (c.occupation || '').toLowerCase().includes(q) ||
                    lastMsgStr.toLowerCase().includes(q);
                  if (!matchesText) return false;
                  if (msgActiveFilters.length === 0) return true;
                  const unread = Number((c as any).unreadCount || 0) > 0;
                  const hasLastMsg = Boolean(lastMsgStr);
                  return msgActiveFilters.some((f) => {
                    if (f === 'unread') return unread;
                    if (f === 'pending') return hasLastMsg && unread;
                    if (f === 'replied') return hasLastMsg && !unread;
                    return true;
                  });
                });

                if (filteredContacts.length === 0) {
                  return (
                    <div className="p-6 text-center space-y-2.5">
                      <img
                        src="/images/matrimony_messages_empty.png"
                        alt="No messages yet"
                        className="w-32 h-32 object-contain mx-auto opacity-90"
                      />
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {contacts.length === 0
                          ? 'Accept mutual interests with matches to unlock direct conversation.'
                          : 'No conversations match your active search or filters.'}
                      </p>
                      {(msgSearchQuery || msgActiveFilters.length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setMsgSearchQuery('');
                            setMsgActiveFilters([]);
                          }}
                          className="px-4 py-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  );
                }

                return filteredContacts.map((c) => (
                  <button
                    key={c.uid}
                    type="button"
                    onClick={() => setActivePeer(c)}
                    className={`w-full p-3.5 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer ${
                      activePeer?.uid === c.uid ? 'bg-orange-50/70 dark:bg-orange-950/20' : ''
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {c.signedProfilePhoto ? (
                        <img src={c.signedProfilePhoto} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Users size={16} className="text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                        {c.displayName}
                      </h4>
                      <p className="text-[10.5px] text-slate-500 truncate">
                        {c.profileCode} · {[c.age ? `${c.age}y` : null, c.city].filter(Boolean).join(' · ')}
                      </p>
                      {c.occupation && (
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">{c.occupation}</p>
                      )}
                    </div>
                  </button>
                ));
              })()}
            </div>
          </div>

          {/* Active Chat Room */}
          <div className={`md:col-span-8 flex flex-col ${activePeer ? 'flex' : 'hidden md:flex'}`}>
            {!activePeer ? (
              <div className="flex-1 flex flex-col items-center justify-center text-xs text-slate-500 dark:text-slate-400 p-8 text-center space-y-2.5">
                <img
                  src={isViewerFemale ? '/images/matrimony_chat_empty_men.png' : '/images/matrimony_chat_empty_women.png'}
                  alt="Start chatting"
                  className="w-36 h-36 object-contain opacity-90"
                />
                <p className="font-semibold">Select a mutual match on the left to start chatting.</p>
              </div>
            ) : (
              <>
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActivePeer(null)}
                    className="md:hidden p-1.5 rounded-full bg-slate-100 dark:bg-slate-800"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-slate-100 shrink-0">
                    {activePeer.signedProfilePhoto && (
                      <img src={activePeer.signedProfilePhoto} alt="" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                      {activePeer.displayName}
                    </h4>
                    <p className="text-[10.5px] text-slate-500">
                      {activePeer.profileCode} {activePeer.occupation ? `· ${activePeer.occupation}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[360px] bg-[#FAF7F2] dark:bg-slate-950/50">
                  {messages.map((msg) => {
                    const isMe = msg.senderUid === myUid;
                    return (
                      <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs shadow-2xs ${
                            isMe
                              ? 'bg-[#EA580C] text-white rounded-br-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-xs'
                          }`}
                        >
                          {msg.type === 'image' && msg.imageUrl && (
                            <img
                              src={msg.imageUrl}
                              alt="Attachment"
                              className="max-w-full rounded-xl mb-1.5 max-h-48 object-cover"
                            />
                          )}
                          <p>{msg.text}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
                >
                  <label className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
                    <ImageIcon size={16} />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleSendChatImage}
                    />
                  </label>
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Type a respectful message..."
                    className="flex-1 px-4 py-2 rounded-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || !chatText.trim()}
                    className="p-2.5 rounded-full bg-[#EA580C] text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Send size={15} />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* MESSAGE FILTER MODAL (Mobile MatrimonyMessagesScreen Parity) */}
      {msgFilterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Filter Messages</h3>
              <button
                type="button"
                onClick={() => setMsgFilterModalOpen(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'unread' as const, title: 'Unread', subtitle: "Messages you haven't read yet" },
                { key: 'pending' as const, title: 'Pending', subtitle: "Matches whose messages you haven't responded to" },
                { key: 'replied' as const, title: 'Replied', subtitle: 'Matches whose messages you replied to / who replied to your message' },
              ].map((opt) => {
                const checked = msgDraftFilters.includes(opt.key);
                return (
                  <label
                    key={opt.key}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setMsgDraftFilters((prev) =>
                          prev.includes(opt.key) ? prev.filter((k) => k !== opt.key) : [...prev, opt.key]
                        )
                      }
                      className="mt-0.5 h-4 w-4 accent-[#E04B5A]"
                    />
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">{opt.title}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{opt.subtitle}</span>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMsgDraftFilters([]);
                  setMsgActiveFilters([]);
                  setMsgFilterModalOpen(false);
                }}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setMsgActiveFilters(msgDraftFilters);
                  setMsgFilterModalOpen(false);
                }}
                className="px-5 py-2 rounded-full bg-[#E04B5A] text-white text-xs font-bold cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* E2EE STATUS MODAL */}
      {msgE2eeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-sm w-full p-6 space-y-3 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto">
              <Lock size={22} />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">End-to-End Protected</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Your Rhema Matrimony conversations are private to mutual matches and protected by verified session encryption.
            </p>
            <button
              type="button"
              onClick={() => setMsgE2eeModalOpen(false)}
              className="w-full py-2.5 rounded-full bg-[#1E6F43] text-white text-xs font-bold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* ================= TAB 5: MEMBERSHIP PLANS & UPGRADE ================= */}
      {tab === 'plans' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-gradient-to-r from-[#8A1F52] to-[#EA580C] text-white p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
                  <Crown size={20} className="text-amber-300" />
                  <span>Rhema Matrimony Membership Plans</span>
                </h2>
                <p className="text-xs text-rose-100 mt-0.5">
                  Current Plan: <strong>{entitlements?.planName || 'Free Tier'}</strong>
                  {entitlements?.expiryDateMs
                    ? ` · Valid until ${new Date(entitlements.expiryDateMs).toLocaleDateString()}`
                    : ''}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/15 text-[11px]">
              <div className="bg-white/10 rounded-xl px-3 py-2">
                <span className="text-rose-100 block">Contact Unlocks</span>
                <strong>
                  {entitlements?.contactNumbersRemaining === -1
                    ? 'Unlimited'
                    : entitlements?.contactNumbersRemaining ?? 0}
                </strong>
              </div>
              <div className="bg-white/10 rounded-xl px-3 py-2">
                <span className="text-rose-100 block">Interests Left</span>
                <strong>
                  {entitlements?.interestsRemaining === -1
                    ? 'Unlimited'
                    : entitlements?.interestsRemaining ?? '—'}
                </strong>
              </div>
              <div className="bg-white/10 rounded-xl px-3 py-2">
                <span className="text-rose-100 block">Shortlist Limit</span>
                <strong>
                  {entitlements?.shortlistLimit === -1
                    ? 'Unlimited'
                    : entitlements?.shortlistLimit ?? '—'}
                </strong>
              </div>
              <div className="bg-white/10 rounded-xl px-3 py-2">
                <span className="text-rose-100 block">Direct Messaging</span>
                <strong>{entitlements?.messageAccess ? 'Enabled' : 'Upgrade Required'}</strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((p) => (
              <div
                key={p.planId}
                className={`bg-white dark:bg-slate-900 rounded-3xl border p-5 flex flex-col justify-between space-y-4 shadow-xs ${
                  p.tier === 'gold'
                    ? 'border-amber-400 ring-2 ring-amber-200 dark:ring-amber-900/40'
                    : p.tier === 'platinum'
                    ? 'border-purple-400 ring-2 ring-purple-200 dark:ring-purple-900/40'
                    : 'border-[#EBE6DC] dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-50 dark:bg-orange-950/50 text-[#EA580C]">
                      {p.badgeText || p.tier}
                    </span>
                    <span className="text-xs font-bold text-slate-500">{p.durationMonths} Months</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{p.planName}</h3>
                    <p className="text-[11px] text-slate-500">{p.tagline}</p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900 dark:text-white">
                      ₹{p.priceInr}
                    </span>
                    {p.originalPriceInr > p.priceInr && (
                      <span className="text-xs line-through text-slate-400">₹{p.originalPriceInr}</span>
                    )}
                    {(p.discountPercentage || 0) > 0 && (
                      <span className="text-[10px] font-extrabold text-emerald-600">
                        {p.discountPercentage}% OFF
                      </span>
                    )}
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {(p.benefits || []).map((b, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={buyingPlanId === p.planId}
                  onClick={() => handleUpgradePurchase(p)}
                  className="w-full py-2.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {buyingPlanId === p.planId ? 'Opening Checkout...' : `Choose ${p.planName}`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= TAB 6: SETTINGS, PROFILE, PHOTOS & NOTIFICATIONS ================= */}
      {tab === 'profile' && (
        <MatrimonyProfileSettings
          regData={regData}
          notificationsFeed={notificationsFeed}
          photoRequests={photoRequests}
          hiddenProfiles={hiddenProfiles}
          blockedProfiles={blockedProfiles}
          initialSubTab={settingsSubTab}
          onRefreshParent={onRefreshParent}
          onReloadSettingsData={loadProfileSettingsTab}
          onSelectCandidate={(cand) => setSelectedCandidate(cand)}
          onNavigateTab={(nextTab) => setTab(nextTab)}
          flash={flash}
        />
      )}

      {/* Mobile Bottom Tab Bar matching Mobile MatrimonyBottomTabBar */}
      <nav
        aria-label="Matrimony Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1 py-1.5 flex items-center justify-around shadow-lg"
      >
        {navItems.map((n) => {
          const Icon = n.icon;
          const active = tab === n.key;
          return (
            <button
              key={n.key}
              type="button"
              onClick={() => setTab(n.key)}
              className={`relative flex flex-col items-center justify-center py-1 px-2 rounded-xl min-w-[58px] cursor-pointer transition-colors ${
                active ? 'text-[#EA580C]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {n.promoBadge && (
                <span className="absolute -top-1.5 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#221F8A] to-[#6D0F49] text-white text-[8px] font-black whitespace-nowrap">
                  {n.promoBadge}
                </span>
              )}
              <Icon size={18} strokeWidth={active ? 2.4 : 1.9} />
              <span className={`text-[10px] mt-0.5 ${active ? 'font-extrabold' : 'font-semibold'}`}>
                {n.label}
              </span>
            </button>
          );
        })}
      </nav>

      <MatrimonySearchModal
        open={searchModalOpen}
        initialTab={searchModalTab}
        initialFilters={filters}
        entitlements={entitlements}
        onClose={() => setSearchModalOpen(false)}
        onApplyCriteria={(nextFilters) => {
          setFilters(nextFilters);
          setMatchSubTab('all');
          setTab('matches');
        }}
        onSelectCandidate={(cand) => setSelectedCandidate(cand)}
        onOpenAccountSettings={() => openSettingsSection('account')}
        onOpenUpgrade={() => setTab('plans')}
      />

      <MatrimonyMenuDrawer
        open={menuDrawerOpen}
        onClose={() => setMenuDrawerOpen(false)}
        displayName={displayName}
        profileCode={profileCode}
        membershipLabel={membershipLabel}
        avatarUrl={profile?.signedProfilePhoto}
        unreadNotifications={unreadNotifs}
        hasActiveMembership={hasActiveMembership}
        onNavigateSettings={(target) => openSettingsSection(target)}
        onNavigatePlans={() => setTab('plans')}
      />

      <MatrimonyMatchModal
        candidate={selectedCandidate}
        allCandidates={(() => {
          const map = new Map<string, MatrimonyMatchCandidate>();
          [
            ...(browseMatches || []),
            ...(allMatchesRes?.matches || []),
            ...(newMatchesRes?.matches || []),
            ...(viewedYouRes?.matches || []),
            ...(viewedByYouRes?.matches || []),
          ].forEach((m) => {
            if (m?.uid && !map.has(m.uid)) map.set(m.uid, m);
          });
          return Array.from(map.values());
        })()}
        entitlements={entitlements}
        onClose={() => setSelectedCandidate(null)}
        onSelectCandidate={(rec) => setSelectedCandidate(rec)}
        onSeeAllMatches={() => {
          setSelectedCandidate(null);
          setTab('matches');
        }}
        onShortlistToggle={handleShortlistToggle}
        onSendInterest={handleSendInterest}
        onRespondInterest={handleRespondInterest}
        onOpenChat={handleOpenChatFromCandidate}
        onOpenUpgrade={() => {
          setSelectedCandidate(null);
          setTab('plans');
        }}
        onDismissed={(uid) => {
          setBrowseMatches((prev) => prev.filter((m) => m.uid !== uid));
          loadHome();
        }}
      />
    </div>
  );
}
