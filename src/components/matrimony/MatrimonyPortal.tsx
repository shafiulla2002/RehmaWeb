'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Home,
  Users,
  Heart,
  MessageCircle,
  Crown,
  Settings,
  Bell,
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
  Upload,
  EyeOff,
  Trash2,
  Lock,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import {
  formatHeightCm,
  getMatrimonyRoomId,
  webMatrimonyApi,
} from '@/lib/matrimonyApi';
import { MatrimonyMatchModal } from './MatrimonyMatchModal';
import type {
  GetMatrimonyInterestsHubResponse,
  GetMatrimonyMatchesResponse,
  MatrimonyChatContact,
  MatrimonyChatMessage,
  MatrimonyHiddenProfileItem,
  MatrimonyMatchCandidate,
  MatrimonyMatchTab,
  MatrimonyMatchesFilter,
  MatrimonyMobilePrivacy,
  MatrimonyNotificationFeedItem,
  MatrimonyPhotoRequestItem,
  MatrimonyPhotoVisibility,
  MatrimonyPlanSpec,
  MemberEntitlements,
  StartRegistrationResponse,
} from '@/types/matrimony';

export type PortalTab = 'home' | 'matches' | 'interests' | 'messages' | 'plans' | 'profile';

interface Props {
  regData: StartRegistrationResponse | null;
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
  { key: 'nearby', label: 'Nearby' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'shortlisted_you', label: 'Shortlisted You' },
  { key: 'viewed_you', label: 'Viewed You' },
  { key: 'viewed_by_you', label: 'Viewed By You' },
  { key: 'photo_matches', label: 'With Photos' },
  { key: 'shared_interests', label: 'Shared Interests' },
  { key: 'nri_matches', label: 'NRI Matches' },
];

export function MatrimonyPortal({ regData, onRefreshParent }: Props) {
  const myUid = auth.currentUser?.uid || '';
  const profile = regData?.profile;

  const [tab, setTab] = useState<PortalTab>('home');
  const [toast, setToast] = useState<string | null>(null);
  const [loadingHome, setLoadingHome] = useState(true);

  const [entitlements, setEntitlements] = useState<MemberEntitlements | null>(null);
  const [allMatchesRes, setAllMatchesRes] = useState<GetMatrimonyMatchesResponse | null>(null);
  const [newMatchesRes, setNewMatchesRes] = useState<GetMatrimonyMatchesResponse | null>(null);
  const [viewedYouRes, setViewedYouRes] = useState<GetMatrimonyMatchesResponse | null>(null);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  // Matches Browser
  const [matchSubTab, setMatchSubTab] = useState<MatrimonyMatchTab>('all');
  const [matchSort, setMatchSort] = useState('best_match');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [filters, setFilters] = useState<MatrimonyMatchesFilter>({});
  const [browseMatches, setBrowseMatches] = useState<MatrimonyMatchCandidate[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [searchIdQuery, setSearchIdQuery] = useState('');
  const [searchingId, setSearchingId] = useState(false);

  // Candidate Modal
  const [selectedCandidate, setSelectedCandidate] = useState<MatrimonyMatchCandidate | null>(null);

  // Interests Hub
  const [interestsHub, setInterestsHub] = useState<GetMatrimonyInterestsHubResponse | null>(null);
  const [interestsDir, setInterestsDir] = useState<'received' | 'sent'>('received');
  const [loadingInterests, setLoadingInterests] = useState(false);

  // Chat
  const [contacts, setContacts] = useState<MatrimonyChatContact[]>([]);
  const [canMessage, setCanMessage] = useState(false);
  const [activePeer, setActivePeer] = useState<MatrimonyChatContact | null>(null);
  const [messages, setMessages] = useState<MatrimonyChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Plans & Upgrade
  const [plans, setPlans] = useState<MatrimonyPlanSpec[]>([]);
  const [buyingPlanId, setBuyingPlanId] = useState<string | null>(null);

  // Profile, Photos, Notifications & Privacy
  const [notificationsFeed, setNotificationsFeed] = useState<MatrimonyNotificationFeedItem[]>([]);
  const [photoRequests, setPhotoRequests] = useState<MatrimonyPhotoRequestItem[]>([]);
  const [hiddenProfiles, setHiddenProfiles] = useState<MatrimonyHiddenProfileItem[]>([]);
  const [blockedProfiles, setBlockedProfiles] = useState<MatrimonyHiddenProfileItem[]>([]);
  const [photoVis, setPhotoVis] = useState<MatrimonyPhotoVisibility>(
    profile?.photoVisibility || 'approved_members'
  );
  const [mobilePrivacy, setMobilePrivacy] = useState<MatrimonyMobilePrivacy>(
    profile?.mobilePrivacy || 'show_all'
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editProfession, setEditProfession] = useState(profile?.career?.profession || '');
  const [editQualification, setEditQualification] = useState(profile?.education?.qualification || '');
  const [editAboutMe, setEditAboutMe] = useState(profile?.aboutMe || '');
  const [prefMinAge, setPrefMinAge] = useState(String(regData?.preferences?.age?.min || 21));
  const [prefMaxAge, setPrefMaxAge] = useState(String(regData?.preferences?.age?.max || 35));
  const [prefExpectations, setPrefExpectations] = useState(
    regData?.preferences?.partnerExpectations || ''
  );

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadHome = useCallback(async () => {
    setLoadingHome(true);
    try {
      const res = await webMatrimonyApi.getHomeSummary();
      if (res.viewerEntitlements) setEntitlements(res.viewerEntitlements);
      if (res.allMatches) setAllMatchesRes(res.allMatches);
      if (res.newMatches) setNewMatchesRes(res.newMatches);
      if (res.viewedYou) setViewedYouRes(res.viewedYou);
      if (typeof res.unreadNotificationsCount === 'number') setUnreadNotifs(res.unreadNotificationsCount);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to load Matrimony home.');
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  const loadBrowseMatches = useCallback(async () => {
    setLoadingMatches(true);
    try {
      const res = await webMatrimonyApi.getMatches({
        tab: matchSubTab,
        matchBasis: Object.keys(filters).length > 0 ? 'all_filters' : 'partner_preferences',
        sortBy: matchSort,
        filters,
        limit: 40,
      });
      setBrowseMatches(res.matches || []);
      if (res.viewerEntitlements) setEntitlements(res.viewerEntitlements);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to load matches.');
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
    setLoadingInterests(true);
    try {
      const res = await webMatrimonyApi.getInterestsHub();
      setInterestsHub(res);
      if (res.viewerEntitlements) setEntitlements(res.viewerEntitlements);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to load interests.');
    } finally {
      setLoadingInterests(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'interests') loadInterests();
  }, [tab, loadInterests]);

  const loadMessagesContacts = useCallback(async () => {
    try {
      const res = await webMatrimonyApi.getChatContacts();
      setContacts(res.contacts || []);
      setCanMessage(Boolean(res.canMessage));
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to load chat contacts.');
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
    try {
      const [pRes, eRes] = await Promise.all([
        webMatrimonyApi.getPlans(),
        webMatrimonyApi.getMemberEntitlements(),
      ]);
      setPlans(pRes.plans || []);
      if (eRes.entitlements) setEntitlements(eRes.entitlements);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to load plans.');
    }
  }, []);

  useEffect(() => {
    if (tab === 'plans') loadPlans();
  }, [tab, loadPlans]);

  const loadProfileSettingsTab = useCallback(async () => {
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

  // Shared Actions
  const handleShortlistToggle = async (targetUid: string) => {
    try {
      const res = await webMatrimonyApi.toggleShortlist(targetUid);
      flash(res.shortlisted ? 'Added to Shortlisted profiles.' : 'Removed from Shortlisted.');
      if (tab === 'matches') loadBrowseMatches();
      else loadHome();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to shortlist.');
    }
  };

  const handleSendInterest = async (targetUid: string) => {
    try {
      const res = await webMatrimonyApi.sendInterest(targetUid);
      flash(res.isMutual ? 'Mutual match! You can now connect.' : 'Interest sent.');
      if (tab === 'matches') loadBrowseMatches();
      else loadHome();
    } catch (err) {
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
    try {
      await webMatrimonyApi.respondInterest(targetUid, action);
      flash(`Interest ${action}ed.`);
      if (tab === 'interests') loadInterests();
      if (tab === 'matches') loadBrowseMatches();
      setSelectedCandidate(null);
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
                <span>Filters</span>
              </button>
              {Object.keys(filters).length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilters({})}
                  className="text-[11px] font-bold text-slate-500 underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            <select
              value={matchSort}
              onChange={(e) => setMatchSort(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="best_match">Best Match Score</option>
              <option value="last_active">Recently Active</option>
              <option value="newest">Newly Joined</option>
              <option value="distance">Closest Location</option>
              <option value="most_shared_interests">Shared Interests</option>
            </select>
          </div>

          {filterDrawerOpen && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-[#EBE6DC] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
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
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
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
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Mother Tongue</label>
                <input
                  type="text"
                  placeholder="e.g. Telugu"
                  value={filters.motherTongue || ''}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, motherTongue: e.target.value || undefined }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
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

          {loadingInterests ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading interests...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(interestsDir === 'received' ? interestsHub?.received ?? [] : interestsHub?.sent ?? []).map(
                (entry) => (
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
                          {entry.candidate.profileCode} · {entry.candidate.age}y ·{' '}
                          {entry.candidate.location?.city || 'India'}
                        </p>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${
                            entry.status === 'accepted'
                              ? 'bg-emerald-100 text-emerald-700'
                              : entry.status === 'declined'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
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
                          className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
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
                )
              )}
              {(interestsDir === 'received' ? interestsHub?.received ?? [] : interestsHub?.sent ?? []).length ===
                0 && (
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
                        {c.profileCode} · {c.city || 'India'}
                      </p>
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
                    <p className="text-[10.5px] text-slate-500">{activePeer.profileCode}</p>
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
          <div className="rounded-3xl bg-gradient-to-r from-[#8A1F52] to-[#EA580C] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
                <Crown size={20} className="text-amber-300" />
                <span>Rhema Matrimony Membership Plans</span>
              </h2>
              <p className="text-xs text-rose-100 mt-0.5">
                Current Tier: <strong>{entitlements?.planName || 'Free Tier'}</strong> · Contact Unlocks Remaining:{' '}
                <strong>
                  {entitlements?.contactNumbersRemaining === -1
                    ? 'Unlimited'
                    : entitlements?.contactNumbersRemaining ?? 0}
                </strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((p) => (
              <div
                key={p.planId}
                className={`bg-white dark:bg-slate-900 rounded-3xl border p-5 flex flex-col justify-between space-y-4 shadow-xs ${
                  p.tier === 'gold'
                    ? 'border-amber-400 ring-2 ring-amber-200 dark:ring-amber-900/40'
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Edit Profile & Preferences */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-4">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles size={16} className="text-[#EA580C]" />
                <span>Update Career, Bio &amp; Partner Preferences</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Highest Education</label>
                  <input
                    type="text"
                    value={editQualification}
                    onChange={(e) => setEditQualification(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Profession</label>
                  <input
                    type="text"
                    value={editProfession}
                    onChange={(e) => setEditProfession(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Partner Min Age</label>
                  <input
                    type="number"
                    value={prefMinAge}
                    onChange={(e) => setPrefMinAge(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Partner Max Age</label>
                  <input
                    type="number"
                    value={prefMaxAge}
                    onChange={(e) => setPrefMaxAge(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">About Me</label>
                  <textarea
                    rows={2}
                    value={editAboutMe}
                    onChange={(e) => setEditAboutMe(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">Partner Expectations</label>
                  <textarea
                    rows={2}
                    value={prefExpectations}
                    onChange={(e) => setPrefExpectations(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await webMatrimonyApi.saveDraft('professional', {
                      qualification: editQualification,
                      profession: editProfession,
                    });
                    await webMatrimonyApi.saveDraft('additional', { aboutMe: editAboutMe });
                    await webMatrimonyApi.saveDraft('preferences', {
                      age: { min: Number(prefMinAge) || 21, max: Number(prefMaxAge) || 35, importance: 'preferred' },
                      partnerExpectations: prefExpectations,
                    });
                    flash('Profile & partner preferences saved.');
                    onRefreshParent();
                  } catch (err) {
                    flash(err instanceof Error ? err.message : 'Unable to save.');
                  }
                }}
                className="px-5 py-2 rounded-full bg-[#EA580C] text-white text-xs font-bold cursor-pointer"
              >
                Save Changes
              </button>
            </div>

            {/* Photo Management & Privacy */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Camera size={16} className="text-[#EA580C]" />
                  <span>Photos &amp; Visibility Privacy</span>
                </h3>
                <label className="px-3 py-1.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#EA580C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Upload size={12} />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingPhoto(true);
                      try {
                        await webMatrimonyApi.uploadPhotoFile(f, false);
                        flash('Gallery photo uploaded.');
                        onRefreshParent();
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Upload failed.');
                      } finally {
                        setUploadingPhoto(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Photo Visibility</label>
                  <select
                    value={photoVis}
                    onChange={(e) => setPhotoVis(e.target.value as MatrimonyPhotoVisibility)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="approved_members">Visible to Approved Members</option>
                    <option value="contacted_and_paid">Contacted &amp; Paid Members Only</option>
                    <option value="matches_only">Matched Interests Only</option>
                    <option value="protect_photo">Protect Photo (Request Required)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Mobile Number Privacy</label>
                  <select
                    value={mobilePrivacy}
                    onChange={(e) => setMobilePrivacy(e.target.value as MatrimonyMobilePrivacy)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="show_all">Show to Paid Unlocks</option>
                    <option value="messages_only">Hide Phone (Messages Only)</option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await webMatrimonyApi.saveDraft('privacy', {
                      photoVisibility: photoVis,
                      mobilePrivacy,
                    });
                    flash('Privacy settings updated.');
                  } catch (err) {
                    flash(err instanceof Error ? err.message : 'Failed to save privacy settings.');
                  }
                }}
                className="px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
              >
                Save Privacy Settings
              </button>

              {photoRequests.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <h4 className="text-xs font-bold">Incoming Photo Requests ({photoRequests.length})</h4>
                  {photoRequests.map((req) => (
                    <div key={req.uid} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950">
                      <span className="font-semibold">{req.displayName} ({req.profileCode})</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await webMatrimonyApi.respondPhotoRequest(req.uid, 'approve');
                            loadProfileSettingsTab();
                          }}
                          className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await webMatrimonyApi.respondPhotoRequest(req.uid, 'decline');
                            loadProfileSettingsTab();
                          }}
                          className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Notifications Feed + Hidden/Blocked + Account Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Bell size={16} className="text-[#EA580C]" />
                  <span>Matrimony Alerts</span>
                </h3>
                {notificationsFeed.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await webMatrimonyApi.manageNotification('mark_all_read');
                      loadProfileSettingsTab();
                    }}
                    className="text-[11px] font-bold text-[#EA580C] cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {notificationsFeed.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No notifications yet.</p>
                ) : (
                  notificationsFeed.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-2xl border text-xs ${
                        !n.read
                          ? 'bg-orange-50/60 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900/50'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-100 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-slate-900 dark:text-white truncate">{n.title}</strong>
                        <button
                          type="button"
                          onClick={async () => {
                            await webMatrimonyApi.manageNotification('delete', n.id);
                            loadProfileSettingsTab();
                          }}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {(hiddenProfiles.length > 0 || blockedProfiles.length > 0) && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-3 text-xs">
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  <EyeOff size={15} className="text-slate-500" />
                  <span>Hidden &amp; Blocked Profiles</span>
                </h3>
                {[...hiddenProfiles.map((p) => ({ ...p, kind: 'dont_show' as const })), ...blockedProfiles.map((p) => ({ ...p, kind: 'blocked' as const }))].map((p) => (
                  <div key={`${p.kind}-${p.uid}`} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-950">
                    <span className="truncate font-semibold">
                      {p.displayName} ({p.kind === 'blocked' ? 'Blocked' : 'Hidden'})
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await webMatrimonyApi.restoreDismissedMatches(p.kind, p.uid);
                        loadProfileSettingsTab();
                        flash('Profile restored.');
                      }}
                      className="text-[11px] font-bold text-emerald-600 underline shrink-0"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-900/50 p-5 space-y-3 text-xs">
              <h3 className="font-extrabold text-sm text-rose-700 dark:text-rose-400">Account Controls</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const currentlySelfDeactivated = Boolean(profile?.selfDeactivated);
                    await webMatrimonyApi.deactivateMyAccount(!currentlySelfDeactivated);
                    flash(currentlySelfDeactivated ? 'Profile reactivated.' : 'Profile hidden temporarily.');
                    onRefreshParent();
                  }}
                  className="px-4 py-2 rounded-full border border-amber-300 text-amber-700 font-bold cursor-pointer"
                >
                  {profile?.selfDeactivated ? 'Reactivate Profile' : 'Deactivate Temporarily'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Are you sure you want to delete your Matrimony profile?')) return;
                    await webMatrimonyApi.deleteMyAccount('Member requested deletion');
                    onRefreshParent();
                  }}
                  className="px-4 py-2 rounded-full bg-rose-600 text-white font-bold cursor-pointer"
                >
                  Delete Matrimony Profile
                </button>
              </div>
            </div>
          </div>
        </div>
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
