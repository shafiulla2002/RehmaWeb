'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Home,
  Users,
  Heart,
  MessageCircle,
  Crown,
  Settings,
  Search,
  Filter,
  Star,
  MapPin,
  Briefcase,
  ShieldCheck,
  Send,
  Image as ImageIcon,
  ChevronLeft,
  CheckCircle2,
  Camera,
  Lock,
  Sparkles,
  RefreshCw,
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
import { MatrimonyProfileSettings } from './MatrimonyProfileSettings';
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
  const [matchSort, setMatchSort] = useState('best_match');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [filters, setFilters] = useState<MatrimonyMatchesFilter>({});
  const [browseMatches, setBrowseMatches] = useState<MatrimonyMatchCandidate[]>(
    seedMatches?.matches || seedHome?.allMatches?.matches || []
  );
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [searchIdQuery, setSearchIdQuery] = useState('');
  const [searchingId, setSearchingId] = useState(false);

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
  }, [tab, loadBrowseMatches]);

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

  const handleSearchById = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchIdQuery.trim();
    if (!cleaned) return;
    setSearchingId(true);
    try {
      const res = await webMatrimonyApi.searchById(cleaned);
      if (res.found && res.profile) {
        setSelectedCandidate(res.profile);
      } else {
        flash(res.message || 'No matching profile found for that ID.');
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearchingId(false);
    }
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

  const renderMatchCard = (m: MatrimonyMatchCandidate, compact = false) => (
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
        compact ? 'w-52 shrink-0 snap-start' : ''
      }`}
    >
      <div>
        <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
          {m.isPhotoProtected && !m.signedProfilePhoto ? (
            <div className="text-center p-3 space-y-1">
              <Lock size={20} className="mx-auto text-[#EA580C]" />
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 block">
                Protected Photo
              </span>
            </div>
          ) : m.signedProfilePhoto ? (
            <img src={m.signedProfilePhoto} alt={m.displayName} className="w-full h-full object-cover" />
          ) : (
            <Camera size={24} className="text-slate-300" />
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
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {[m.age ? `${m.age}y` : null, formatHeightCm(m.heightCm).split(' ')[0], m.maritalStatus]
              .filter(Boolean)
              .join(' • ')}
          </p>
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

  const navItems: { key: PortalTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'matches', label: 'Matches', icon: Users },
    { key: 'interests', label: 'Interests', icon: Heart },
    { key: 'messages', label: 'Messages', icon: MessageCircle },
    { key: 'plans', label: 'Plans', icon: Crown },
    { key: 'profile', label: 'Settings', icon: Settings, badge: unreadNotifs },
  ];

  const activeInterestsRaw =
    interestsDir === 'received' ? interestsHub?.received ?? [] : interestsHub?.sent ?? [];
  const filteredInterests =
    interestsFilter === 'all'
      ? activeInterestsRaw
      : activeInterestsRaw.filter((item) => item.status === interestsFilter);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-xl border border-slate-700 animate-in fade-in">
          {toast}
        </div>
      )}

      {/* Matrimony Top Navigation Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#EBE6DC] dark:border-slate-800 p-2 shadow-2xs flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {navItems.map((n) => {
            const Icon = n.icon;
            const active = tab === n.key;
            return (
              <button
                key={n.key}
                type="button"
                onClick={() => setTab(n.key)}
                className={`relative px-3 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#EA580C] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-orange-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon size={15} />
                <span>{n.label}</span>
                {n.badge && n.badge > 0 ? (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black">
                    {n.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSearchById} className="hidden lg:flex items-center gap-1.5 shrink-0">
          <input
            type="text"
            placeholder="Search ID (RM...)"
            value={searchIdQuery}
            onChange={(e) => setSearchIdQuery(e.target.value)}
            className="w-40 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs focus:outline-hidden"
          />
          <button
            type="submit"
            disabled={searchingId}
            className="p-1.5 rounded-full bg-[#EA580C] text-white cursor-pointer"
          >
            <Search size={14} />
          </button>
        </form>
      </div>

      {/* ================= TAB 1: HOME ================= */}
      {tab === 'home' && (
        <div className="space-y-5">
          {/* Warm Coral/Plum Matrimony Hero Card */}
          <div className="rounded-3xl bg-gradient-to-br from-[#FFF1E6] via-[#FFE4D1] to-[#FFD4BA] dark:from-[#2C1410] dark:via-[#1E1014] dark:to-[#120D14] border border-orange-200/70 dark:border-orange-950/60 p-4 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-800 border-2 border-white shadow-sm overflow-hidden flex items-center justify-center shrink-0">
                  {profile?.signedProfilePhoto ? (
                    <img src={profile.signedProfilePhoto} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Camera size={24} className="text-[#EA580C]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/10 text-[#9D174D] dark:text-amber-300">
                      {profile?.profileCode || profile?.matrimonyId || 'VERIFIED'}
                    </span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#EA580C] text-white">
                      {entitlements?.planName || 'Free Tier'}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white truncate mt-1">
                    {profile?.displayName}
                  </h2>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="w-32 h-1.5 rounded-full bg-white/70 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#EA580C] rounded-full"
                        style={{ width: `${profile?.profileCompletion || 70}%` }}
                      />
                    </div>
                    <span className="text-[10.5px] font-bold text-slate-700 dark:text-slate-300">
                      {profile?.profileCompletion || 70}% complete
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {entitlements?.tier === 'free' && (
                  <button
                    type="button"
                    onClick={() => setTab('plans')}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-[#9D174D] to-[#EA580C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Crown size={14} />
                    <span>Upgrade Membership</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="px-4 py-2 rounded-full bg-white/90 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold cursor-pointer"
                >
                  Edit Profile
                </button>
              </div>
            </div>

            {(!regData?.familyDetails?.fatherOccupation || (profile?.profileCompletion || 0) < 90) && (
              <div className="mt-4 pt-3 border-t border-orange-200/70 dark:border-orange-950/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#EA580C]" />
                  <span>Complete Family Details, Photos &amp; Partner Preferences for better matches.</span>
                </span>
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="text-[11px] font-extrabold text-[#9D174D] dark:text-amber-300 underline cursor-pointer"
                >
                  Complete Now →
                </button>
              </div>
            )}
          </div>

          {/* Mobile/Compact ID Search */}
          <form onSubmit={handleSearchById} className="lg:hidden flex items-center gap-2">
            <input
              type="text"
              placeholder="Search Matrimony Profile ID (e.g. RM...)"
              value={searchIdQuery}
              onChange={(e) => setSearchIdQuery(e.target.value)}
              className="flex-1 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 text-xs focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={searchingId}
              className="px-4 py-2 rounded-full bg-[#EA580C] text-white text-xs font-bold cursor-pointer"
            >
              Find
            </button>
          </form>

          {loadingHome ? (
            <div className="py-12 text-center text-xs text-slate-400">
              <RefreshCw size={24} className="animate-spin mx-auto text-[#EA580C] mb-2" />
              Loading personalized Matrimony matches...
            </div>
          ) : (
            <>
              {/* Recommended Matches Carousel */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                    Recommended Matches ({allMatchesRes?.totalCount || 0})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setMatchSubTab('all');
                      setTab('matches');
                    }}
                    className="text-xs font-bold text-[#EA580C] cursor-pointer"
                  >
                    See All →
                  </button>
                </div>

                {(allMatchesRes?.matches || []).length === 0 ? (
                  <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 text-center text-xs text-slate-500">
                    No recommended matches available right now. Try adjusting your partner preferences.
                  </div>
                ) : (
                  <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                    {(allMatchesRes?.matches || []).map((m) => renderMatchCard(m, true))}
                  </div>
                )}
              </div>

              {/* Newly Joined */}
              {(newMatchesRes?.matches || []).length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                      Newly Joined
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setMatchSubTab('newly_joined');
                        setTab('matches');
                      }}
                      className="text-xs font-bold text-[#EA580C] cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                    {(newMatchesRes?.matches || []).map((m) => renderMatchCard(m, true))}
                  </div>
                </div>
              )}

              {/* Viewed Your Profile */}
              {(viewedYouRes?.matches || []).length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                      Recent Visitors
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setMatchSubTab('viewed_you');
                        setTab('matches');
                      }}
                      className="text-xs font-bold text-[#EA580C] cursor-pointer"
                    >
                      See All →
                    </button>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                    {(viewedYouRes?.matches || []).map((m) => renderMatchCard(m, true))}
                  </div>
                </div>
              )}

              {/* Profiles Viewed By You */}
              {(viewedByYouRes?.matches || []).length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                      Profiles Viewed By You
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setMatchSubTab('viewed_by_you');
                        setTab('matches');
                      }}
                      className="text-xs font-bold text-[#EA580C] cursor-pointer"
                    >
                      See All →
                    </button>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                    {(viewedByYouRes?.matches || []).map((m) => renderMatchCard(m, true))}
                  </div>
                </div>
              )}
            </>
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

          {/* Sort & Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-[#EBE6DC] dark:border-slate-800">
            <div className="flex items-center gap-2">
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
                onClick={() => setTab('profile')}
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
                <div className="md:col-span-2 p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-[#EBE6DC] dark:border-slate-800 text-xs text-slate-500">
                  No {interestsDir} interests found.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 4: MESSAGES ================= */}
      {tab === 'messages' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 overflow-hidden shadow-xs min-h-[460px]">
          {/* Contact Sidebar */}
          <div
            className={`md:col-span-4 border-r border-slate-100 dark:border-slate-800 flex flex-col ${
              activePeer ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Matrimony Conversations ({contacts.length})
              </h3>
              {!canMessage && (
                <button
                  type="button"
                  onClick={() => setTab('plans')}
                  className="text-[10.5px] font-bold text-[#EA580C] underline cursor-pointer"
                >
                  Upgrade to Chat
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {contacts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Accept mutual interests with matches to unlock direct conversation.
                </div>
              ) : (
                contacts.map((c) => (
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
                ))
              )}
            </div>
          </div>

          {/* Active Chat Room */}
          <div className={`md:col-span-8 flex flex-col ${activePeer ? 'flex' : 'hidden md:flex'}`}>
            {!activePeer ? (
              <div className="flex-1 flex flex-col items-center justify-center text-xs text-slate-400 p-8">
                <MessageCircle size={32} className="mb-2 opacity-40" />
                <p>Select a mutual match on the left to start chatting.</p>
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
          onRefreshParent={onRefreshParent}
          onReloadSettingsData={loadProfileSettingsTab}
          flash={flash}
        />
      )}

      <MatrimonyMatchModal
        candidate={selectedCandidate}
        entitlements={entitlements}
        onClose={() => setSelectedCandidate(null)}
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
