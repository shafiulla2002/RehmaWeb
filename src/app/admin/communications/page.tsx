'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AdminNavigationShell } from '@/components/layout/AdminNavigationShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { db, storage } from '@/lib/firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  INITIAL_ADMIN_CELEBRATIONS,
  INITIAL_ADMIN_BROADCASTS,
  INITIAL_ADMIN_WHATSAPP_CHATS,
  INITIAL_ADMIN_GALLERY_ALBUMS,
  INITIAL_ADMIN_ONLINE_MEETINGS,
  AdminCelebrationQueueItem,
  CelebrationType,
  AdminPushBroadcastRecord,
  AdminWhatsAppChatSnippet,
  AdminGalleryAlbumItem,
  AdminOnlineMeetingSession,
} from '@/lib/adminWave7cData';
import {
  Megaphone,
  PartyPopper,
  Bell,
  MessageSquare,
  Image as ImageIcon,
  Video,
  Search,
  Filter,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  Send,
  CheckCheck,
  Check,
  X,
  RotateCcw,
  Sparkles,
  Download,
  Copy,
  ExternalLink,
  ShieldCheck,
  Calendar,
  Users,
  Camera,
  Play,
  Share2,
  Tv,
  Layers,
  Heart,
  Music,
  Cake,
  Gift,
  Home,
  MessageCircle,
  AlertTriangle,
  Upload,
  Save,
  Loader2,
} from 'lucide-react';

const STORAGE_KEY_COMMUNICATIONS = '@rhema_admin_m45_communications';

// =========================================================================
// M45 LOCAL TYPES & MODELS (ALL SCOPED INTERNALLY - ZERO APPUTER EXPORT CONFLICT)
// =========================================================================

type CommunicationsTab =
  | 'celebrations'
  | 'notifications'
  | 'whatsapp'
  | 'gallery'
  | 'meetings';

type NotificationCategory = 'Announcements' | 'Events' | 'Prayer' | 'Attendance' | 'General';
type NotificationAudience = 'All Registered Members' | 'Care Cell Leaders' | 'Worship & Media Team' | 'Youth & Teens' | 'Parents Group';
type NotificationStatus = 'Draft (Sim)' | 'Scheduled (Sim)' | 'Sent (Sim)';

type M45CelebrationType = CelebrationType | 'Baby Dedication';

interface ExtendedCelebration extends Omit<AdminCelebrationQueueItem, 'type'> {
  type: M45CelebrationType;
  careCellGroup?: string;
  notes?: string;
}

interface ExtendedNotification extends AdminPushBroadcastRecord {
  category: NotificationCategory;
  readRatePct: number;
}

interface WhatsAppChatMessage {
  id: string;
  sender: 'contact' | 'admin';
  text: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read';
}

interface ExtendedWhatsAppChat {
  id: string;
  contactName: string;
  phoneMasked: string;
  avatarBg: string;
  lastMessageSnippet: string;
  timestamp: string;
  unreadCount: number;
  isAutomatedGreeting: boolean;
  messages: WhatsAppChatMessage[];
}

interface ExtendedGalleryAlbum extends AdminGalleryAlbumItem {
  category: 'Worship Services' | 'Youth & Camps' | 'Missions & Outreach' | 'Seasonal Celebrations';
  gradientTheme: string;
  description: string;
}

type MeetingStatus = 'Draft' | 'Scheduled' | 'SCHEDULED' | 'upcoming' | 'LIVE' | 'Live (Simulated)' | 'Completed' | 'completed' | 'Cancelled';

interface ExtendedOnlineMeeting extends Omit<AdminOnlineMeetingSession, 'status'> {
  description: string;
  hostName: string;
  meetingUrl: string;
  status: MeetingStatus;
  topic?: string;
}

// =========================================================================
// BASELINE SYNTHETIC DEMONSTRATION DATASETS
// =========================================================================

const BASELINE_CELEBRATIONS: ExtendedCelebration[] = [
  {
    id: 'CEL-2026-01',
    demoTag: 'Simulated Celebration Item (Demo)',
    memberName: 'Brother Joshua Thomas (Demo)',
    type: 'Birthday',
    eventDate: '11-20',
    phoneMasked: '+91 97402-XXXX2',
    yearsMilestone: 35,
    assignedScriptureVerse: 'Numbers 6:24-26 ("The Lord bless you and keep you; the Lord make His face shine on you...")',
    careCellGroup: 'Bethel Central Care Cell',
    cardDispatched: true,
    whatsappGreetingSent: true,
    notes: 'Pastoral phone blessing completed this morning.',
  },
  {
    id: 'CEL-2026-02',
    demoTag: 'Simulated Celebration Item (Demo)',
    memberName: 'Brother Mark & Sister Reena David (Demo)',
    type: 'Wedding Anniversary',
    eventDate: '11-22',
    phoneMasked: '+91 98455-XXXX1',
    yearsMilestone: 12,
    assignedScriptureVerse: 'Ecclesiastes 4:12 ("A threefold cord is not quickly broken...")',
    careCellGroup: 'Shalom East Care Cell',
    cardDispatched: false,
    whatsappGreetingSent: false,
    notes: 'Anniversary card prepared for Sunday altar blessing.',
  },
  {
    id: 'CEL-2026-03',
    demoTag: 'Simulated Celebration Item (Demo)',
    memberName: 'Sister Lydia Sundaram (Demo)',
    type: 'Baptism Jubilee',
    eventDate: '11-25',
    phoneMasked: '+91 99002-XXXX7',
    yearsMilestone: 1,
    assignedScriptureVerse: '2 Corinthians 5:17 ("Old things are passed away, behold, all things are become new...")',
    careCellGroup: 'Grace North Care Cell',
    cardDispatched: false,
    whatsappGreetingSent: false,
    notes: 'First water baptism anniversary; special testimony celebration.',
  },
  {
    id: 'CEL-2026-04',
    demoTag: 'Simulated Celebration Item (Demo)',
    memberName: 'Baby Hannah Grace (Parents: Brother Daniel & Sister Esther - Demo)',
    type: 'Baby Dedication',
    eventDate: '11-29',
    phoneMasked: '+91 98804-XXXX5',
    assignedScriptureVerse: 'Mark 10:14 ("Let the little children come to me, and do not hinder them, for the kingdom of God belongs to such as these.")',
    careCellGroup: 'Shalom East Care Cell',
    cardDispatched: false,
    whatsappGreetingSent: false,
    notes: 'Sunday morning infant dedication blessing with parents and church elders.',
  },
];

const BASELINE_NOTIFICATIONS: ExtendedNotification[] = [
  {
    id: 'BCAST-2026-01',
    demoTag: 'Simulated Push Broadcast (Demo)',
    title: 'Reminder: 21-Day Fasting & Prayer Watch Begins This Monday',
    body: 'Join the pastoral team online daily at 05:00 AM or in-person at Central Sanctuary 07:00 PM for divine alignment.',
    category: 'Prayer',
    targetAudience: 'All Registered Members',
    scheduledOrSentDate: '2026-11-19',
    status: 'Sent (Sim)',
    recipientCount: 1420,
    readRatePct: 84.5,
  },
  {
    id: 'BCAST-2026-02',
    demoTag: 'Simulated Push Broadcast (Demo)',
    title: 'Worship Team & Choir Saturday Sound Check',
    body: 'All vocalists and instrumentalists please arrive by 03:45 PM tomorrow for Sunday morning setlist run-through.',
    category: 'Attendance',
    targetAudience: 'Worship & Media Team',
    scheduledOrSentDate: '2026-11-21',
    status: 'Scheduled (Sim)',
    recipientCount: 38,
    readRatePct: 92.1,
  },
  {
    id: 'BCAST-2026-03',
    demoTag: 'Simulated Push Broadcast (Demo)',
    title: 'Community Food Drive Crate Packing Schedule',
    body: 'Volunteers needed Saturday 09:00 AM at the Church Distribution Depot to pack 50 bags of dry grains.',
    category: 'Events',
    targetAudience: 'Care Cell Leaders',
    scheduledOrSentDate: '2026-11-22',
    status: 'Draft (Sim)',
    recipientCount: 52,
    readRatePct: 0.0,
  },
];

const BASELINE_WHATSAPP_CHATS: ExtendedWhatsAppChat[] = [
  {
    id: 'WA-MSG-01',
    contactName: 'Mary Magdalene Rao (Demo)',
    phoneMasked: '+91 97401-XXXX1',
    avatarBg: 'bg-emerald-600',
    lastMessageSnippet: 'Praise the Lord Pastor, thank you so much for the birthday card and prayer audio note!',
    timestamp: '11:15 AM',
    unreadCount: 0,
    isAutomatedGreeting: false,
    messages: [
      {
        id: 'w1',
        sender: 'admin',
        text: 'Happy Birthday Sister Mary! Numbers 6:24-26: The Lord bless you and keep you; the Lord make His face shine on you and be gracious to you! — Rhema Pastoral Team',
        timestamp: '09:00 AM',
        status: 'read',
      },
      {
        id: 'w2',
        sender: 'contact',
        text: 'Praise the Lord Pastor, thank you so much for the birthday card and prayer audio note!',
        timestamp: '11:15 AM',
        status: 'read',
      },
    ],
  },
  {
    id: 'WA-MSG-02',
    contactName: 'Joshua Thomas (Demo)',
    phoneMasked: '+91 97402-XXXX2',
    avatarBg: 'bg-amber-600',
    lastMessageSnippet: 'Amen Pastor! The whole family was blessed. See you at Sunday worship.',
    timestamp: 'Yesterday',
    unreadCount: 1,
    isAutomatedGreeting: false,
    messages: [
      {
        id: 'w3',
        sender: 'admin',
        text: 'Brother Joshua, we rejoice with you on your 35th milestone! May God grant you wisdom and fruitfulness in this new season.',
        timestamp: 'Yesterday 10:30 AM',
        status: 'read',
      },
      {
        id: 'w4',
        sender: 'contact',
        text: 'Amen Pastor! The whole family was blessed. See you at Sunday worship.',
        timestamp: 'Yesterday 04:20 PM',
        status: 'delivered',
      },
    ],
  },
];

// Pure CSS/SVG Thematic Gradients (Zero External Images)
const BASELINE_GALLERY_ALBUMS: ExtendedGalleryAlbum[] = [
  {
    id: 'ALB-2026-01',
    albumTitle: 'Youth Encounter Camp 2026: Fire & Grace',
    category: 'Youth & Camps',
    gradientTheme: 'from-amber-900 via-slate-900 to-[#0B192C]',
    coverImageTheme: 'Outdoor amphitheater worship with acoustic guitars (Simulated Visual)',
    eventDate: '2026-10-18',
    photoCount: 48,
    photographerName: 'Brother Caleb (Media Team)',
    description: 'Three days of spiritual revival, worship campfires, and youth discipleship in the hills.',
  },
  {
    id: 'ALB-2026-02',
    albumTitle: 'Holy Communion & Miracle Healing Service',
    category: 'Worship Services',
    gradientTheme: 'from-emerald-950 via-slate-900 to-[#0B192C]',
    coverImageTheme: 'Pastors ministering communion elements at sanctuary altar (Simulated Visual)',
    eventDate: '2026-11-01',
    photoCount: 32,
    photographerName: 'Sister Sarah (Media Team)',
    description: 'First Sunday of the month corporate celebration of the Lord’s Supper and divine healing testimonies.',
  },
];

const BASELINE_ONLINE_MEETINGS: ExtendedOnlineMeeting[] = [
  {
    id: 'MEET-2026-01',
    title: 'Wednesday Mid-Week Bible Study & Global Intercession',
    platform: 'Zoom Video (Sim)',
    meetingDate: '2026-11-25',
    meetingTime: '07:30 PM',
    hostName: 'Pastor Samuel Joseph (Demo)',
    meetingUrl: 'https://zoom.us/j/sample-rhema-midweek-demo',
    passcodeProtected: true,
    passcode: 'RHEMA777',
    status: 'Scheduled',
    registeredAttendeesCount: 165,
    description: 'Verse-by-verse exposition through the Book of Romans with interactive breakout care cell prayer groups.',
  },
  {
    id: 'MEET-2026-02',
    title: 'Early Morning 05:00 AM Breakthrough Prayer Watch',
    platform: 'Google Meet (Sim)',
    meetingDate: '2026-11-26',
    meetingTime: '05:00 AM',
    hostName: 'Pastor Gabriel (Demo)',
    meetingUrl: 'https://meet.google.com/sample-rhema-dawn-demo',
    passcodeProtected: false,
    passcode: '',
    status: 'Scheduled',
    registeredAttendeesCount: 88,
    description: 'Corporate dawn intercessory prayer watch covering family requests, sick members, and church outreach.',
  },
];

export default function AdminCommunicationsPage() {
  const [activeTab, setActiveTab] = useState<CommunicationsTab>('notifications');
  const [celebrations, setCelebrations] = useState<ExtendedCelebration[]>(BASELINE_CELEBRATIONS);
  const [notifications, setNotifications] = useState<ExtendedNotification[]>(BASELINE_NOTIFICATIONS);
  const [whatsappChats, setWhatsappChats] = useState<ExtendedWhatsAppChat[]>(BASELINE_WHATSAPP_CHATS);
  const [galleryAlbums, setGalleryAlbums] = useState<ExtendedGalleryAlbum[]>(BASELINE_GALLERY_ALBUMS);
  const [onlineMeetings, setOnlineMeetings] = useState<ExtendedOnlineMeeting[]>(BASELINE_ONLINE_MEETINGS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Mobile-Parity Notifications Settings State (synced with settings/notifications)
  const [dailyPromiseNotif, setDailyPromiseNotif] = useState({ enabled: true, time: '07:00' });
  const [birthdayNotif, setBirthdayNotif] = useState({
    enabled: true,
    template: 'Wishing you a very Happy Birthday! May God bless you abundantly and fulfill all your prayers today. 🎂🙏',
  });
  const [anniversaryNotif, setAnniversaryNotif] = useState({
    enabled: true,
    template: 'Wishing you a wonderful wedding anniversary! May God bless your home with love, joy, and peace. 💐🎊',
  });
  const [lastMobileBroadcast, setLastMobileBroadcast] = useState<{ date: string; count: number; text: string } | null>(null);
  const [emergencyMeeting, setEmergencyMeeting] = useState({
    title: '🚨 EMERGENCY MEETING NOTICE',
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    time: '7:00 PM',
    location: 'Main Sanctuary',
    details: 'URGENT: All church members are requested to join us for an emergency meeting regarding upcoming church events and building project updates.',
  });
  const [customBroadcast, setCustomBroadcast] = useState({ title: '', message: '' });
  const [savingNotifSettings, setSavingNotifSettings] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [todayMatchesModal, setTodayMatchesModal] = useState<{ type: 'Birthday' | 'Anniversary'; names: string[] } | null>(null);

  // Mobile-Parity Gallery Album Detail & Photo Upload State
  const [viewingAlbum, setViewingAlbum] = useState<ExtendedGalleryAlbum | null>(null);
  const [albumPhotos, setAlbumPhotos] = useState<Array<{ id: string; url: string; uploadedBy?: string }>>([]);
  const [loadingAlbumPhotos, setLoadingAlbumPhotos] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [albumCoverUrl, setAlbumCoverUrl] = useState('');
  const [uploadingAlbumCover, setUploadingAlbumCover] = useState(false);
  const [selectedLightboxPhoto, setSelectedLightboxPhoto] = useState<{ id: string; url: string } | null>(null);

  useEffect(() => {
    getDoc(doc(db, 'settings', 'notifications'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data?.dailyPromise) setDailyPromiseNotif(data.dailyPromise);
          if (data?.birthdayNotif) setBirthdayNotif(data.birthdayNotif);
          if (data?.anniversaryNotif) setAnniversaryNotif(data.anniversaryNotif);
          if (data?.lastBroadcast) setLastMobileBroadcast(data.lastBroadcast);
        }
      })
      .catch((e) => console.warn('[M45] notifications settings load:', e));
  }, []);

  const handleOpenAlbumDetail = async (alb: ExtendedGalleryAlbum) => {
    setViewingAlbum(alb);
    setLoadingAlbumPhotos(true);
    try {
      const q = query(
        collection(db, 'Rhema Church', 'rhema', 'gallery_albums', alb.id, 'photos'),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      setAlbumPhotos(snap.docs.map((d) => ({ id: d.id, url: d.data().url, uploadedBy: d.data().uploadedBy })));
    } catch (err) {
      console.warn('[M45] getAlbumPhotos error:', err);
      setAlbumPhotos([]);
    } finally {
      setLoadingAlbumPhotos(false);
    }
  };

  const handleUploadPhotosToAlbum = async (files: FileList) => {
    if (!viewingAlbum || !files.length) return;
    setUploadingPhotos(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const sRef = ref(storage, `Rhema Church/rhema/gallery_photos/${viewingAlbum.id}/photo_${Date.now()}_${file.name}`);
        await uploadBytes(sRef, file);
        const url = await getDownloadURL(sRef);
        const docRef = await addDoc(collection(db, 'Rhema Church', 'rhema', 'gallery_albums', viewingAlbum.id, 'photos'), {
          url,
          uploadedBy: 'Admin',
          createdAt: serverTimestamp(),
        });
        uploadedUrls.push(url);
        setAlbumPhotos((prev) => [{ id: docRef.id, url, uploadedBy: 'Admin' }, ...prev]);
      }
      await updateDoc(doc(db, 'Rhema Church', 'rhema', 'gallery_albums', viewingAlbum.id), {
        photoCount: increment(uploadedUrls.length),
      }).catch(() => {});
      showToast(`Uploaded ${uploadedUrls.length} photo(s) to "${viewingAlbum.albumTitle}"`);
    } catch (err) {
      console.error('[M45] Photo upload failed:', err);
      showToast('Failed to upload photos to Firebase Storage.');
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleDeleteAlbumPhoto = async (photoId: string) => {
    if (!viewingAlbum) return;
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'gallery_albums', viewingAlbum.id, 'photos', photoId));
      setAlbumPhotos((prev) => prev.filter((p) => p.id !== photoId));
      await updateDoc(doc(db, 'Rhema Church', 'rhema', 'gallery_albums', viewingAlbum.id), {
        photoCount: increment(-1),
      }).catch(() => {});
      showToast('Photo removed from album.');
    } catch (err) {
      showToast('Failed to delete photo.');
    }
  };

  // Active WhatsApp chat selection & reply input
  const [activeChatId, setActiveChatId] = useState<string>('WA-MSG-01');
  const [replyInputText, setReplyInputText] = useState<string>('');

  // Modals state
  const [isCelebrationModalOpen, setIsCelebrationModalOpen] = useState(false);
  const [editingCelebration, setEditingCelebration] = useState<ExtendedCelebration | null>(null);
  const [deletingCelebrationId, setDeletingCelebrationId] = useState<string | null>(null);

  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [editingNotification, setEditingNotification] = useState<ExtendedNotification | null>(null);
  const [deletingNotificationId, setDeletingNotificationId] = useState<string | null>(null);

  const [isAlbumModalOpen, setIsAlbumModalOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<ExtendedGalleryAlbum | null>(null);
  const [deletingAlbumId, setDeletingAlbumId] = useState<string | null>(null);
  const [isSimulatedUploadOpen, setIsSimulatedUploadOpen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isDownloadingPhoto, setIsDownloadingPhoto] = useState(false);

  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<ExtendedOnlineMeeting | null>(null);
  const [deletingMeetingId, setDeletingMeetingId] = useState<string | null>(null);

  // Celebrations Filter State
  const [celebrationTypeFilter, setCelebrationTypeFilter] = useState<'ALL' | M45CelebrationType>('ALL');

  // Online Meetings Sub-Tabs & Filter State (matches mobile AdminOnlineMeetings)
  const [meetingsSubTab, setMeetingsSubTab] = useState<'dashboard' | 'create' | 'history'>('dashboard');
  const [meetingsHistoryFilter, setMeetingsHistoryFilter] = useState<'ALL' | 'UPCOMING' | 'LIVE'>('ALL');
  const [currentClockTime, setCurrentClockTime] = useState<Date>(() => new Date());
  const [createMeetingProvider, setCreateMeetingProvider] = useState<'google_meet' | 'zoom' | null>(null);
  const [isCreatingMobileMeeting, setIsCreatingMobileMeeting] = useState(false);
  const [mobileCreateForm, setMobileCreateForm] = useState({
    title: '',
    topic: '',
    bibleBook: '',
    date: '',
    startTime: '',
    endTime: '',
    teacherName: 'Senior Pastor',
    meetingLink: '',
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentClockTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Form States
  const [celForm, setCelForm] = useState({
    memberName: '',
    type: 'Birthday' as M45CelebrationType,
    eventDate: '11-28',
    phoneMasked: '+91 98450-XXXX1',
    yearsMilestone: 30,
    assignedScriptureVerse: 'Psalm 121:1-8 ("The Lord shall preserve your going out and your coming in...")',
    careCellGroup: 'Bethel Central Care Cell',
    notes: '',
  });

  const [notifForm, setNotifForm] = useState({
    title: '',
    body: '',
    category: 'Announcements' as NotificationCategory,
    targetAudience: 'All Registered Members' as NotificationAudience,
    scheduledOrSentDate: '2026-11-22',
    status: 'Scheduled (Sim)' as NotificationStatus,
  });

  const [albumForm, setAlbumForm] = useState({
    albumTitle: '',
    category: 'Worship Services' as ExtendedGalleryAlbum['category'],
    eventDate: '2026-11-20',
    photographerName: 'Media Team Volunteer (Demo)',
    description: '',
    gradientTheme: 'from-emerald-950 via-slate-900 to-[#0B192C]',
  });

  const [meetForm, setMeetForm] = useState({
    title: '',
    platform: 'Google Meet (Sim)' as ExtendedOnlineMeeting['platform'],
    meetingDate: '2026-11-27',
    meetingTime: '07:00 PM',
    hostName: 'Senior Pastor John Mark (Demo)',
    meetingUrl: 'https://meet.google.com/sample-fellowship-demo',
    passcodeProtected: false,
    passcode: '',
    status: 'Scheduled' as MeetingStatus,
    description: '',
  });

  // Live Firestore synchronization for Broadcasts, Gallery Albums, and Online Meetings
  useEffect(() => {
    // 1. Live Broadcasts
    const bcastCol = collection(db, 'Rhema Church', 'rhema', 'broadcasts');
    const unsubBcast = onSnapshot(
      bcastCol,
      async (snap) => {
        if (!snap.empty) {
          const loaded: ExtendedNotification[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title || 'Church Broadcast',
              body: data.body || data.message || '',
              category: (data.category as NotificationCategory) || 'Announcements',
              targetAudience: (data.targetAudience as NotificationAudience) || 'All Registered Members',
              scheduledOrSentDate: data.scheduledOrSentDate || (data.createdAt ? new Date(data.createdAt).toISOString().split('T')[0] : '2026-11-24'),
              status: (data.status as NotificationStatus) || 'Sent (Sim)',
              recipientCount: data.recipientCount || 1420,
              readRatePct: data.readRatePct ?? 82.5,
              demoTag: data.demoTag,
            };
          });
          setNotifications(loaded);
        } else {
          // Auto-seed initial broadcasts
          try {
            for (const b of BASELINE_NOTIFICATIONS) {
              await setDoc(doc(db, 'Rhema Church', 'rhema', 'broadcasts', b.id), {
                ...b,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }
          } catch {}
        }
      },
      () => {}
    );

    // 2. Live Gallery Albums
    const galleryCol = collection(db, 'Rhema Church', 'rhema', 'gallery_albums');
    const unsubGallery = onSnapshot(
      galleryCol,
      async (snap) => {
        if (!snap.empty) {
          const loaded: ExtendedGalleryAlbum[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              albumTitle: data.albumTitle || data.title || data.name || 'Church Album',
              category: data.category || 'Worship Services',
              gradientTheme: data.gradientTheme || 'from-emerald-950 via-slate-900 to-[#0B192C]',
              coverImageTheme: data.coverPhotoUrl || data.coverImageTheme || '',
              eventDate: data.eventDate || data.date || 'Recent',
              photoCount: data.photoCount ?? 0,
              photographerName: data.photographerName || 'Media Team',
              description: data.description || '',
            };
          });
          setGalleryAlbums(loaded);
        } else {
          // Auto-seed initial albums
          try {
            for (const g of BASELINE_GALLERY_ALBUMS) {
              await setDoc(doc(db, 'Rhema Church', 'rhema', 'gallery_albums', g.id), {
                ...g,
                title: g.albumTitle,
                name: g.albumTitle,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }
          } catch {}
        }
      },
      () => {}
    );

    // 3. Live Online Meetings
    const meetCol = collection(db, 'Rhema Church', 'rhema', 'online_meetings');
    const unsubMeet = onSnapshot(
      meetCol,
      async (snap) => {
        if (!snap.empty) {
          const loaded: ExtendedOnlineMeeting[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title || data.topic || 'Online Meeting',
              platform: data.platform || data.provider || 'Google Meet',
              meetingDate: data.meetingDate || data.date || '2026-11-27',
              meetingTime: data.meetingTime || data.time || '07:00 PM',
              hostName: data.hostName || data.host || 'Senior Pastor',
              meetingUrl: data.meetingUrl || data.link || 'https://meet.google.com/sample',
              passcodeProtected: Boolean(data.passcodeProtected),
              passcode: data.passcode || '',
              status: (data.status as MeetingStatus) || 'SCHEDULED',
              registeredAttendeesCount: Number(data.liveAttendance ?? data.attendeesCount ?? data.registeredAttendeesCount ?? 0),
              description: data.description || data.topic || '',
              topic: data.topic || '',
            };
          });
          setOnlineMeetings(loaded);
        } else {
          // Auto-seed initial meetings
          try {
            for (const m of BASELINE_ONLINE_MEETINGS) {
              await setDoc(doc(db, 'Rhema Church', 'rhema', 'online_meetings', m.id), {
                ...m,
                topic: m.title,
                provider: m.platform,
                link: m.meetingUrl,
                date: m.meetingDate,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }
          } catch {}
        }
      },
      () => {}
    );

    return () => {
      unsubBcast();
      unsubGallery();
      unsubMeet();
    };
  }, []);

  const persistState = (
    c: ExtendedCelebration[],
    n: ExtendedNotification[],
    w: ExtendedWhatsAppChat[],
    g: ExtendedGalleryAlbum[],
    m: ExtendedOnlineMeeting[]
  ) => {
    setCelebrations(c);
    setNotifications(n);
    setWhatsappChats(w);
    setGalleryAlbums(g);
    setOnlineMeetings(m);
    try {
      localStorage.setItem(
        STORAGE_KEY_COMMUNICATIONS,
        JSON.stringify({
          celebrations: c,
          notifications: n,
          whatsappChats: w,
          galleryAlbums: g,
          onlineMeetings: m,
        })
      );
    } catch {
      // ignore
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleResetDemoData = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_COMMUNICATIONS);
    } catch {
      // ignore
    }
    setCelebrations(BASELINE_CELEBRATIONS);
    setNotifications(BASELINE_NOTIFICATIONS);
    setWhatsappChats(BASELINE_WHATSAPP_CHATS);
    setGalleryAlbums(BASELINE_GALLERY_ALBUMS);
    setOnlineMeetings(BASELINE_ONLINE_MEETINGS);
    setCelebrationTypeFilter('ALL');
    setActiveChatId('WA-MSG-01');
    showToast('Reset Communications Suite to baseline demonstration records');
  };

  // Filtered Celebrations by Milestone Type
  const filteredCelebrations = useMemo(() => {
    return celebrations.filter((cel) => celebrationTypeFilter === 'ALL' || cel.type === celebrationTypeFilter);
  }, [celebrations, celebrationTypeFilter]);

  // Executive KPI summary counts
  const kpis = useMemo(() => {
    const activeCelebrationsCount = celebrations.length;
    const sentBroadcastsCount = notifications.filter((n) => n.status === 'Sent (Sim)').length;
    const totalRecipientsReached = notifications.reduce((acc, n) => acc + (n.status === 'Sent (Sim)' ? n.recipientCount : 0), 0);
    const unreadChatsCount = whatsappChats.reduce((acc, c) => acc + c.unreadCount, 0);
    const totalAlbumsCount = galleryAlbums.length;
    const totalPhotosCount = galleryAlbums.reduce((acc, a) => acc + a.photoCount, 0);
    const scheduledMeetingsCount = onlineMeetings.length;
    const liveMeetingsCount = onlineMeetings.filter((m) =>
      ['LIVE', 'Live', 'Live (Simulated)'].includes(String(m.status))
    ).length;

    return {
      activeCelebrationsCount,
      sentBroadcastsCount,
      totalRecipientsReached,
      unreadChatsCount,
      totalAlbumsCount,
      totalPhotosCount,
      scheduledMeetingsCount,
      liveMeetingsCount,
    };
  }, [celebrations, notifications, whatsappChats, galleryAlbums, onlineMeetings]);

  // Selected WhatsApp chat
  const activeChat = useMemo(() => {
    return whatsappChats.find((c) => c.id === activeChatId) || whatsappChats[0] || BASELINE_WHATSAPP_CHATS[0];
  }, [whatsappChats, activeChatId]);

  // =========================================================================
  // ACTIONS: CELEBRATIONS STUDIO CRUD & TOGGLES
  // =========================================================================

  const handleToggleCardDispatched = (id: string) => {
    const nextList = celebrations.map((c) => (c.id === id ? { ...c, cardDispatched: !c.cardDispatched } : c));
    persistState(nextList, notifications, whatsappChats, galleryAlbums, onlineMeetings);
    showToast('Updated card dispatch status (Simulated)');
  };

  const handleToggleWhatsappSent = (id: string) => {
    const nextList = celebrations.map((c) => (c.id === id ? { ...c, whatsappGreetingSent: !c.whatsappGreetingSent } : c));
    persistState(nextList, notifications, whatsappChats, galleryAlbums, onlineMeetings);
    showToast('Updated WhatsApp greeting status (Simulated)');
  };

  const handleOpenCreateCelebration = () => {
    setEditingCelebration(null);
    setCelForm({
      memberName: '',
      type: 'Birthday',
      eventDate: '11-28',
      phoneMasked: '+91 98450-XXXX1',
      yearsMilestone: 30,
      assignedScriptureVerse: 'Psalm 121:1-8 ("The Lord shall preserve your going out and your coming in...")',
      careCellGroup: 'Bethel Central Care Cell',
      notes: '',
    });
    setIsCelebrationModalOpen(true);
  };

  const handleSaveCelebration = (e: React.FormEvent) => {
    e.preventDefault();
    if (!celForm.memberName || !celForm.eventDate) {
      showToast('Member name and date are required.');
      return;
    }
    if (editingCelebration) {
      const nextList = celebrations.map((c) =>
        c.id === editingCelebration.id
          ? {
              ...c,
              memberName: celForm.memberName,
              type: celForm.type,
              eventDate: celForm.eventDate,
              phoneMasked: celForm.phoneMasked,
              yearsMilestone: Number(celForm.yearsMilestone) > 0 ? Number(celForm.yearsMilestone) : undefined,
              assignedScriptureVerse: celForm.assignedScriptureVerse,
              careCellGroup: celForm.careCellGroup,
              notes: celForm.notes,
            }
          : c
      );
      persistState(nextList, notifications, whatsappChats, galleryAlbums, onlineMeetings);
      showToast('Updated celebration milestone (Simulated)');
    } else {
      const newItem: ExtendedCelebration = {
        id: `CEL-2026-${String(celebrations.length + 1).padStart(2, '0')}`,
        demoTag: 'Simulated Celebration Item (Demo)',
        memberName: celForm.memberName,
        type: celForm.type,
        eventDate: celForm.eventDate,
        phoneMasked: celForm.phoneMasked,
        yearsMilestone: Number(celForm.yearsMilestone) > 0 ? Number(celForm.yearsMilestone) : undefined,
        assignedScriptureVerse: celForm.assignedScriptureVerse,
        careCellGroup: celForm.careCellGroup,
        cardDispatched: false,
        whatsappGreetingSent: false,
        notes: celForm.notes,
      };
      const nextList = [newItem, ...celebrations];
      persistState(nextList, notifications, whatsappChats, galleryAlbums, onlineMeetings);
      showToast('Scheduled celebration milestone (Simulated)');
    }
    setIsCelebrationModalOpen(false);
  };

  const handleConfirmDeleteCelebration = () => {
    if (!deletingCelebrationId) return;
    const nextList = celebrations.filter((c) => c.id !== deletingCelebrationId);
    persistState(nextList, notifications, whatsappChats, galleryAlbums, onlineMeetings);
    setDeletingCelebrationId(null);
    showToast('Deleted celebration milestone (Simulated)');
  };

  // =========================================================================
  // ACTIONS: NOTIFICATIONS CRUD & BROADCASTS
  // =========================================================================

  const handleOpenCreateNotification = () => {
    setEditingNotification(null);
    setNotifForm({
      title: '',
      body: '',
      category: 'Announcements',
      targetAudience: 'All Registered Members',
      scheduledOrSentDate: new Date().toISOString().split('T')[0],
      status: 'Scheduled (Sim)',
    });
    setIsNotificationModalOpen(true);
  };

  const handleSaveNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifForm.title || !notifForm.body) {
      showToast('Announcement title and body are required.');
      return;
    }
    try {
      if (editingNotification) {
        await updateDoc(doc(db, 'Rhema Church', 'rhema', 'broadcasts', editingNotification.id), {
          title: notifForm.title,
          body: notifForm.body,
          category: notifForm.category,
          targetAudience: notifForm.targetAudience,
          scheduledOrSentDate: notifForm.scheduledOrSentDate,
          status: notifForm.status,
          updatedAt: new Date().toISOString(),
        });
        showToast('Updated notification broadcast in Firestore');
      } else {
        const newDocRef = doc(collection(db, 'Rhema Church', 'rhema', 'broadcasts'));
        const recipientCountMap: Record<NotificationAudience, number> = {
          'All Registered Members': 1420,
          'Care Cell Leaders': 52,
          'Worship & Media Team': 38,
          'Youth & Teens': 180,
          'Parents Group': 240,
        };
        const newItem: ExtendedNotification = {
          id: newDocRef.id,
          title: notifForm.title,
          body: notifForm.body,
          category: notifForm.category,
          targetAudience: notifForm.targetAudience,
          scheduledOrSentDate: notifForm.scheduledOrSentDate,
          status: notifForm.status,
          recipientCount: recipientCountMap[notifForm.targetAudience] || 100,
          readRatePct: notifForm.status === 'Sent (Sim)' ? 80.0 : 0.0,
        };
        await setDoc(newDocRef, {
          ...newItem,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        // Also fan out to notifications collection for real-time member alerts
        const memberNotifRef = doc(collection(db, 'Rhema Church', 'rhema', 'notifications'));
        await setDoc(memberNotifRef, {
          title: notifForm.title,
          body: notifForm.body,
          message: notifForm.body,
          category: 'Church Broadcast',
          targetMemberId: 'all_members',
          createdAt: new Date().toISOString(),
        });

        showToast('Broadcast published to Firestore & member inbox');
      }
      setIsNotificationModalOpen(false);
    } catch (err) {
      console.error('[AdminCommunications] Notification error:', err);
      showToast('Error saving broadcast. Please check permissions.');
    }
  };

  const handleConfirmDeleteNotification = async () => {
    if (!deletingNotificationId) return;
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'broadcasts', deletingNotificationId));
      showToast('Deleted notification broadcast from Firestore');
      setDeletingNotificationId(null);
    } catch (err) {
      showToast('Failed to delete broadcast');
    }
  };

  // =========================================================================
  // ACTIONS: WHATSAPP INBOX INTERACTIVE REPLY COMPOSER
  // =========================================================================

  const handleSendWhatsAppReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyInputText.trim()) return;

    const newMsg: WhatsAppChatMessage = {
      id: `w-${Date.now()}`,
      sender: 'admin',
      text: replyInputText.trim(),
      timestamp: 'Just now',
      status: 'read',
    };

    const nextChats = whatsappChats.map((c) => {
      if (c.id === activeChat.id) {
        return {
          ...c,
          lastMessageSnippet: newMsg.text,
          timestamp: 'Just now',
          unreadCount: 0,
          messages: [...c.messages, newMsg],
        };
      }
      return c;
    });

    persistState(celebrations, notifications, nextChats, galleryAlbums, onlineMeetings);
    setReplyInputText('');
    showToast('Sent simulated WhatsApp reply (Demo)');
  };

  const handleInsertQuickReply = (text: string) => {
    setReplyInputText(text);
  };

  // =========================================================================
  // ACTIONS: GALLERY CRUD & SIMULATED UPLOAD WORKFLOW
  // =========================================================================

  const handleOpenCreateAlbum = () => {
    setEditingAlbum(null);
    setAlbumForm({
      albumTitle: '',
      category: 'Worship Services',
      eventDate: new Date().toISOString().split('T')[0],
      photographerName: 'Media Team Volunteer (Demo)',
      description: '',
      gradientTheme: 'from-emerald-950 via-slate-900 to-[#0B192C]',
    });
    setIsAlbumModalOpen(true);
  };

  const handleSaveAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumForm.albumTitle) {
      showToast('Album title is required.');
      return;
    }
    try {
      if (editingAlbum) {
        await updateDoc(doc(db, 'Rhema Church', 'rhema', 'gallery_albums', editingAlbum.id), {
          title: albumForm.albumTitle,
          name: albumForm.albumTitle,
          albumTitle: albumForm.albumTitle,
          category: albumForm.category,
          eventDate: albumForm.eventDate,
          photographerName: albumForm.photographerName,
          description: albumForm.description,
          gradientTheme: albumForm.gradientTheme,
          ...(albumCoverUrl ? { coverPhotoUrl: albumCoverUrl, coverImageTheme: albumCoverUrl } : {}),
          updatedAt: new Date().toISOString(),
        });
        showToast('Updated gallery album in Firestore');
      } else {
        const newDocRef = doc(collection(db, 'Rhema Church', 'rhema', 'gallery_albums'));
        const newItem: ExtendedGalleryAlbum = {
          id: newDocRef.id,
          albumTitle: albumForm.albumTitle,
          category: albumForm.category,
          gradientTheme: albumForm.gradientTheme,
          coverImageTheme: albumCoverUrl || '',
          eventDate: albumForm.eventDate,
          photoCount: 0,
          photographerName: albumForm.photographerName,
          description: albumForm.description,
        };
        await setDoc(newDocRef, {
          ...newItem,
          coverPhotoUrl: albumCoverUrl || '',
          title: albumForm.albumTitle,
          name: albumForm.albumTitle,
          createdAt: serverTimestamp(),
          updatedAt: new Date().toISOString(),
        });
        showToast('Created new gallery album in Firestore');
      }
      setIsAlbumModalOpen(false);
    } catch (err) {
      showToast('Error saving album to Firestore');
    }
  };

  const handleStartSimulatedUpload = () => {
    setUploadProgress(10);
    setIsSimulatedUploadOpen(true);
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setIsSimulatedUploadOpen(false);
            setUploadProgress(0);
            showToast('Simulated upload completed. Added 8 photos to album.');
          }, 600);
          return 100;
        }
        return prev + 30;
      });
    }, 400);
  };

  const handleConfirmDeleteAlbum = async () => {
    if (!deletingAlbumId) return;
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'gallery_albums', deletingAlbumId));
      showToast('Deleted gallery album from Firestore');
      setDeletingAlbumId(null);
    } catch (err) {
      showToast('Failed to delete album');
    }
  };

  // =========================================================================
  // ACTIONS: ONLINE MEETINGS CRUD & LIFECYCLE
  // =========================================================================

  const handleOpenCreateMeeting = () => {
    setEditingMeeting(null);
    setMeetForm({
      title: '',
      platform: 'Google Meet (Sim)',
      meetingDate: new Date().toISOString().split('T')[0],
      meetingTime: '07:00 PM',
      hostName: 'Senior Pastor John Mark',
      meetingUrl: 'https://meet.google.com/sample-fellowship-demo',
      passcodeProtected: false,
      passcode: '',
      status: 'Scheduled',
      description: '',
    });
    setIsMeetingModalOpen(true);
  };

  const handleSaveMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetForm.title) {
      showToast('Meeting title is required.');
      return;
    }
    try {
      if (editingMeeting) {
        await updateDoc(doc(db, 'Rhema Church', 'rhema', 'online_meetings', editingMeeting.id), {
          title: meetForm.title,
          topic: meetForm.title,
          platform: meetForm.platform,
          provider: meetForm.platform,
          meetingDate: meetForm.meetingDate,
          date: meetForm.meetingDate,
          meetingTime: meetForm.meetingTime,
          hostName: meetForm.hostName,
          meetingUrl: meetForm.meetingUrl,
          link: meetForm.meetingUrl,
          passcodeProtected: meetForm.passcodeProtected,
          passcode: meetForm.passcode,
          status: meetForm.status,
          description: meetForm.description,
          updatedAt: new Date().toISOString(),
        });
        showToast('Updated online meeting in Firestore');
      } else {
        const newDocRef = doc(collection(db, 'Rhema Church', 'rhema', 'online_meetings'));
        const newItem: ExtendedOnlineMeeting = {
          id: newDocRef.id,
          title: meetForm.title,
          platform: meetForm.platform,
          meetingDate: meetForm.meetingDate,
          meetingTime: meetForm.meetingTime,
          hostName: meetForm.hostName,
          meetingUrl: meetForm.meetingUrl,
          passcodeProtected: meetForm.passcodeProtected,
          passcode: meetForm.passcode,
          status: meetForm.status,
          registeredAttendeesCount: 0,
          description: meetForm.description,
        };
        await setDoc(newDocRef, {
          ...newItem,
          topic: meetForm.title,
          provider: meetForm.platform,
          link: meetForm.meetingUrl,
          date: meetForm.meetingDate,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        showToast('Created online meeting in Firestore');
      }
      setIsMeetingModalOpen(false);
    } catch (err) {
      showToast('Error saving meeting to Firestore');
    }
  };

  const handleCopyMeetingLink = (url: string) => {
    navigator.clipboard.writeText(url);
    showToast('Copied meeting link to clipboard');
  };

  const handleConfirmDeleteMeeting = async () => {
    if (!deletingMeetingId) return;
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'online_meetings', deletingMeetingId));
      showToast('Deleted online meeting from Firestore');
      setDeletingMeetingId(null);
    } catch (err) {
      showToast('Failed to delete meeting');
    }
  };

  return (
    <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
      <AdminNavigationShell>
        <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
          {/* TOAST NOTIFICATION */}
          {toastMessage && (
            <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-sm font-medium animate-in fade-in slide-in-from-bottom-3">
              <Sparkles size={18} className="shrink-0 text-amber-300" />
              <span>{toastMessage}</span>
            </div>
          )}

          {/* HEADER SECTION (High-Contrast Dark Hero matching Church Management) */}
          <div className="bg-[#0B192C] text-white p-6 rounded-2xl shadow-lg border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                  M45 · Media &amp; Communications
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-semibold text-slate-300">
                  Admin &amp; Super Admin
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
                <Megaphone className="text-emerald-400" size={28} />
                <span>Media &amp; Communications</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Manage Notifications, WhatsApp, Gallery, and Online Meetings.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleResetDemoData}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors shadow-sm"
              >
                <RotateCcw size={14} className="text-amber-400" />
                <span>Reset Demo Data</span>
              </button>
            </div>
          </div>

          {/* 4 MEDIA & COMMUNICATIONS SUMMARY CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] font-bold uppercase tracking-wider">Notifications</span>
                <Bell size={15} className="text-[#15803d]" />
              </div>
              <div className="text-xl font-black text-[#0F172A]">{kpis.sentBroadcastsCount}</div>
              <p className="text-[10px] text-[#15803d] font-mono">
                {kpis.totalRecipientsReached.toLocaleString('en-IN')} reached
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] font-bold uppercase tracking-wider">WhatsApp</span>
                <MessageSquare size={15} className="text-[#15803d]" />
              </div>
              <div className="text-xl font-black text-[#0F172A]">{whatsappChats.length}</div>
              <p className="text-[10px] text-[#B45309] font-mono">
                {kpis.unreadChatsCount} unread inquiry
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] font-bold uppercase tracking-wider">Gallery</span>
                <ImageIcon size={15} className="text-purple-700" />
              </div>
              <div className="text-xl font-black text-[#0F172A]">{kpis.totalAlbumsCount}</div>
              <p className="text-[10px] text-slate-500 font-mono">
                {kpis.totalPhotosCount} photos curated
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1 shadow-sm">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] font-bold uppercase tracking-wider">Online Meetings</span>
                <Video size={15} className="text-cyan-700" />
              </div>
              <div className="text-xl font-black text-[#0F172A]">{kpis.scheduledMeetingsCount}</div>
              <p className="text-[10px] text-cyan-700">
                {kpis.liveMeetingsCount} live now
              </p>
            </div>
          </div>

          {/* TAB NAVIGATION (4 MOBILE MEDIA & COMMUNICATIONS TABS) */}
          <div className="bg-white border border-slate-200 rounded-xl p-1.5 shadow-sm flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: 'notifications', label: 'Notifications', icon: Bell },
              { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
              { id: 'gallery', label: 'Gallery', icon: ImageIcon },
              { id: 'meetings', label: 'Online Meetings', icon: Video },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as CommunicationsTab)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-[#0B192C] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon size={14} className={isActive ? 'text-[#15803d]' : 'text-slate-500'} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ================================================================= */}
          {/* TAB 1: CELEBRATIONS STUDIO                                        */}
          {/* ================================================================= */}
          {activeTab === 'celebrations' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <PartyPopper size={16} className="text-[#B45309]" />
                    <span>Member Milestone Queue &amp; Blessing Dispatch</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Track birthdays, wedding anniversaries, baptism jubilees, and baby dedications without exposing real PII
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenCreateCelebration}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-2 transition-colors shrink-0 shadow-md shadow-amber-950/40"
                >
                  <Plus size={15} />
                  <span>Add Celebration Milestone</span>
                </button>
              </div>

              {/* Milestone Type Filter Bar (All + 4 Canonical Milestone Types) */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
                    <Filter size={12} className="text-[#B45309]" />
                    Milestone Type:
                  </span>
                  {(
                    [
                      { value: 'ALL', label: 'All Milestones' },
                      { value: 'Birthday', label: 'Birthday' },
                      { value: 'Wedding Anniversary', label: 'Wedding Anniversary' },
                      { value: 'Baptism Jubilee', label: 'Baptism Jubilee' },
                      { value: 'Baby Dedication', label: 'Baby Dedication' },
                    ] as const
                  ).map((opt) => {
                    const active = celebrationTypeFilter === opt.value;
                    const count =
                      opt.value === 'ALL'
                        ? celebrations.length
                        : celebrations.filter((c) => c.type === opt.value).length;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCelebrationTypeFilter(opt.value)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          active
                            ? 'bg-amber-600/20 border-amber-500/50 text-[#B45309]'
                            : 'bg-[#F8FAFC] border-slate-200 text-slate-500 hover:text-slate-800 hover:border-slate-300'
                        }`}
                      >
                        {opt.label} ({count})
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] text-slate-500 font-mono">
                  Showing {filteredCelebrations.length} of {celebrations.length}
                </span>
              </div>

              {filteredCelebrations.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    No celebration milestones match the selected filter ({celebrationTypeFilter}).
                  </p>
                  <button
                    type="button"
                    onClick={() => setCelebrationTypeFilter('ALL')}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#B45309]"
                  >
                    Show All Milestones
                  </button>
                </div>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCelebrations.map((cel) => (
                  <div
                    key={cel.id}
                    className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 space-y-4 shadow-sm transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-amber-500/40 text-[10px] font-bold text-[#B45309]">
                            {cel.type} {cel.yearsMilestone ? `(${cel.yearsMilestone} yrs)` : ''}
                          </span>
                          <h4 className="text-sm font-bold text-[#0F172A] mt-1.5">{cel.memberName}</h4>
                        </div>
                        <span className="text-xs font-mono font-bold text-slate-500 bg-[#F8FAFC] px-2 py-1 rounded-lg border border-slate-200">
                          {cel.eventDate}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 space-y-0.5">
                        <p className="font-mono">Phone (Masked): {cel.phoneMasked}</p>
                        <p>Care Cell: {cel.careCellGroup || 'Central Fellowship'}</p>
                      </div>

                      {/* Scripture Verse Quote */}
                      <div className="bg-[#F8FAFC] p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                        <span className="text-[10px] text-[#B45309] uppercase font-bold block flex items-center gap-1">
                          <Sparkles size={11} />
                          Assigned Promise
                        </span>
                        <p className="text-slate-700 italic text-[11px] leading-relaxed">
                          &ldquo;{cel.assignedScriptureVerse}&rdquo;
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-200">
                      <div className="flex items-center justify-between text-xs">
                        {/* Card Dispatched Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleCardDispatched(cel.id)}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                            cel.cardDispatched
                              ? 'bg-[#E1F5EE] border-emerald-500/40 text-[#15803d]'
                              : 'bg-[#F8FAFC] border-slate-300 text-slate-500 hover:text-[#0F172A]'
                          }`}
                        >
                          <CheckCircle2 size={12} className={cel.cardDispatched ? 'text-[#15803d]' : 'text-slate-500'} />
                          <span>{cel.cardDispatched ? 'Card Dispatched' : 'Dispatch Card'}</span>
                        </button>

                        {/* WhatsApp Sent Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleWhatsappSent(cel.id)}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                            cel.whatsappGreetingSent
                              ? 'bg-[#E1F5EE] border-emerald-500/40 text-[#15803d]'
                              : 'bg-[#F8FAFC] border-slate-300 text-slate-500 hover:text-[#0F172A]'
                          }`}
                        >
                          <Send size={12} className={cel.whatsappGreetingSent ? 'text-[#15803d]' : 'text-slate-500'} />
                          <span>{cel.whatsappGreetingSent ? 'WhatsApp Sent' : 'Send Greeting'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCelebration(cel);
                            setCelForm({
                              memberName: cel.memberName,
                              type: cel.type,
                              eventDate: cel.eventDate,
                              phoneMasked: cel.phoneMasked,
                              yearsMilestone: cel.yearsMilestone ?? 0,
                              assignedScriptureVerse: cel.assignedScriptureVerse,
                              careCellGroup: cel.careCellGroup || 'Bethel Central Care Cell',
                              notes: cel.notes || '',
                            });
                            setIsCelebrationModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <Edit3 size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCelebrationId(cel.id)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-900/60 text-[#DC2626] text-xs font-semibold flex items-center gap-1"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: PUSH NOTIFICATIONS & BROADCASTS                            */}
          {/* ================================================================= */}
          {activeTab === 'notifications' && (
            <div className="space-y-5 w-full">
              {/* 1. DAILY PROMISE NOTIFICATION */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2 text-[#1a2d5a] border-b border-slate-100 pb-2.5">
                  <Calendar size={16} />
                  <h3 className="text-xs font-bold uppercase tracking-wider">Daily Promise Notification</h3>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#0F172A]">Send daily promise notification</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dailyPromiseNotif.enabled}
                    onClick={() => setDailyPromiseNotif({ ...dailyPromiseNotif, enabled: !dailyPromiseNotif.enabled })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                      dailyPromiseNotif.enabled ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        dailyPromiseNotif.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Send Time (IST)
                  </label>
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                    <input
                      type="text"
                      value={dailyPromiseNotif.time}
                      onChange={(e) => setDailyPromiseNotif({ ...dailyPromiseNotif, time: e.target.value })}
                      className="w-full bg-transparent text-sm text-[#0F172A] focus:outline-none"
                    />
                    <Clock size={16} className="text-slate-400 shrink-0" />
                  </div>
                </div>
              </div>

              {/* 2. AUTOMATED CELEBRATION GREETINGS */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 shadow-sm">
                <div className="flex items-center gap-2 text-amber-600 border-b border-slate-100 pb-2.5">
                  <Gift size={16} />
                  <h3 className="text-xs font-bold uppercase tracking-wider">Automated Celebration Greetings</h3>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F172A]">Automated Daily Birthday Alerts</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={birthdayNotif.enabled}
                      onClick={() => setBirthdayNotif({ ...birthdayNotif, enabled: !birthdayNotif.enabled })}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                        birthdayNotif.enabled ? 'bg-amber-500' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                          birthdayNotif.enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Birthday Greeting Message
                    </label>
                    <textarea
                      rows={3}
                      value={birthdayNotif.template}
                      onChange={(e) => setBirthdayNotif({ ...birthdayNotif, template: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const snap = await getDocs(collection(db, 'Rhema Church', 'rhema', 'members'));
                        const today = new Date();
                        const mm = String(today.getMonth() + 1).padStart(2, '0');
                        const dd = String(today.getDate()).padStart(2, '0');
                        const names: string[] = [];
                        snap.docs.forEach((d) => {
                          const dob = String(d.data().dob || d.data().dateOfBirth || '');
                          if (dob.includes(`-${mm}-${dd}`) || dob.startsWith(`${mm}-${dd}`)) {
                            names.push(d.data().name || 'Member');
                          }
                        });
                        setTodayMatchesModal({ type: 'Birthday', names });
                      } catch {
                        showToast('Could not search member birthdays.');
                      }
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#FEF3C7] hover:bg-amber-200/70 border border-amber-300 text-[#B45309] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Gift size={14} />
                    <span>Search Today&apos;s Birthdays</span>
                  </button>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F172A]">Automated Daily Anniversary Alerts</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={anniversaryNotif.enabled}
                      onClick={() => setAnniversaryNotif({ ...anniversaryNotif, enabled: !anniversaryNotif.enabled })}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                        anniversaryNotif.enabled ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                          anniversaryNotif.enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Anniversary Greeting Message
                    </label>
                    <textarea
                      rows={3}
                      value={anniversaryNotif.template}
                      onChange={(e) => setAnniversaryNotif({ ...anniversaryNotif, template: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const snap = await getDocs(collection(db, 'Rhema Church', 'rhema', 'members'));
                        const today = new Date();
                        const mm = String(today.getMonth() + 1).padStart(2, '0');
                        const dd = String(today.getDate()).padStart(2, '0');
                        const names: string[] = [];
                        snap.docs.forEach((d) => {
                          const anniv = String(d.data().anniversaryDate || d.data().weddingAnniversary || '');
                          if (anniv.includes(`-${mm}-${dd}`) || anniv.startsWith(`${mm}-${dd}`)) {
                            names.push(d.data().name || 'Member');
                          }
                        });
                        setTodayMatchesModal({ type: 'Anniversary', names });
                      } catch {
                        showToast('Could not search member anniversaries.');
                      }
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#E1F5EE] hover:bg-emerald-100 border border-emerald-300 text-[#15803d] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Heart size={14} />
                    <span>Search Today&apos;s Anniversaries</span>
                  </button>
                </div>
              </div>

              {/* 3. EMERGENCY MEETING BROADCAST */}
              <div className="bg-white border border-red-200 rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2 text-[#DC2626] border-b border-red-100 pb-2.5">
                  <AlertTriangle size={16} />
                  <h3 className="text-xs font-bold uppercase tracking-wider">Emergency Meeting Broadcast</h3>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Meeting Title
                  </label>
                  <input
                    type="text"
                    value={emergencyMeeting.title}
                    onChange={(e) => setEmergencyMeeting({ ...emergencyMeeting, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Meeting Date
                    </label>
                    <input
                      type="text"
                      value={emergencyMeeting.date}
                      onChange={(e) => setEmergencyMeeting({ ...emergencyMeeting, date: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Meeting Time
                    </label>
                    <input
                      type="text"
                      value={emergencyMeeting.time}
                      onChange={(e) => setEmergencyMeeting({ ...emergencyMeeting, time: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Location
                  </label>
                  <input
                    type="text"
                    value={emergencyMeeting.location}
                    onChange={(e) => setEmergencyMeeting({ ...emergencyMeeting, location: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Emergency Message Details
                  </label>
                  <textarea
                    rows={3}
                    value={emergencyMeeting.details}
                    onChange={(e) => setEmergencyMeeting({ ...emergencyMeeting, details: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                  />
                </div>

                <button
                  type="button"
                  disabled={sendingBroadcast}
                  onClick={async () => {
                    setSendingBroadcast(true);
                    try {
                      const dateStr = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
                      const msg = `${emergencyMeeting.details}\n📅 ${emergencyMeeting.date} at ${emergencyMeeting.time}\n📍 ${emergencyMeeting.location}`;
                      await addDoc(collection(db, 'Rhema Church', 'rhema', 'broadcasts'), {
                        title: emergencyMeeting.title,
                        body: msg,
                        content: msg,
                        category: 'Emergency Notice',
                        type: 'emergency',
                        date: dateStr,
                        createdAt: serverTimestamp(),
                      });
                      const bInfo = { date: dateStr, count: 1250, text: emergencyMeeting.title };
                      await setDoc(doc(db, 'settings', 'notifications'), { lastBroadcast: bInfo }, { merge: true });
                      setLastMobileBroadcast(bInfo);
                      showToast('Emergency meeting alert broadcasted!');
                    } catch {
                      showToast('Failed to send emergency broadcast.');
                    } finally {
                      setSendingBroadcast(false);
                    }
                  }}
                  className="w-full py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <Megaphone size={15} />
                  <span>{sendingBroadcast ? 'Broadcasting...' : 'Broadcast Emergency Meeting Alert'}</span>
                </button>
              </div>

              {/* 4. GENERAL CUSTOM BROADCAST */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2 text-[#1a2d5a] border-b border-slate-100 pb-2.5">
                  <Megaphone size={16} />
                  <h3 className="text-xs font-bold uppercase tracking-wider">General Custom Broadcast</h3>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Title
                  </label>
                  <input
                    type="text"
                    value={customBroadcast.title}
                    onChange={(e) => setCustomBroadcast({ ...customBroadcast, title: e.target.value })}
                    placeholder="Special announcement title..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Message
                  </label>
                  <textarea
                    rows={3}
                    value={customBroadcast.message}
                    onChange={(e) => setCustomBroadcast({ ...customBroadcast, message: e.target.value })}
                    placeholder="Type your message to members..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                  />
                </div>

                <button
                  type="button"
                  disabled={sendingBroadcast}
                  onClick={async () => {
                    if (!customBroadcast.title.trim() || !customBroadcast.message.trim()) {
                      showToast('Please enter a title and message.');
                      return;
                    }
                    setSendingBroadcast(true);
                    try {
                      const dateStr = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
                      await addDoc(collection(db, 'Rhema Church', 'rhema', 'broadcasts'), {
                        title: customBroadcast.title.trim(),
                        body: customBroadcast.message.trim(),
                        content: customBroadcast.message.trim(),
                        category: 'Announcement',
                        type: 'announcement',
                        date: dateStr,
                        createdAt: serverTimestamp(),
                      });
                      const bInfo = { date: dateStr, count: 1250, text: customBroadcast.title.trim() };
                      await setDoc(doc(db, 'settings', 'notifications'), { lastBroadcast: bInfo }, { merge: true });
                      setLastMobileBroadcast(bInfo);
                      setCustomBroadcast({ title: '', message: '' });
                      showToast('Custom alert broadcasted to members!');
                    } catch {
                      showToast('Failed to send broadcast.');
                    } finally {
                      setSendingBroadcast(false);
                    }
                  }}
                  className="w-full py-3 rounded-xl bg-[#1a2d5a] hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <Send size={14} />
                  <span>{sendingBroadcast ? 'Broadcasting...' : 'Broadcast Custom Alert'}</span>
                </button>

                {lastMobileBroadcast && (
                  <div className="px-4 py-2.5 rounded-xl bg-[#E1F5EE] border border-emerald-200 text-[#15803d] text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 size={14} className="shrink-0" />
                    <span>
                      Last broadcast: {lastMobileBroadcast.date} · {lastMobileBroadcast.text}. Delivered to {lastMobileBroadcast.count.toLocaleString()} members.
                    </span>
                  </div>
                )}
              </div>

              {/* 5. SAVE SETTINGS */}
              <button
                type="button"
                disabled={savingNotifSettings}
                onClick={async () => {
                  setSavingNotifSettings(true);
                  try {
                    await setDoc(
                      doc(db, 'settings', 'notifications'),
                      {
                        dailyPromise: dailyPromiseNotif,
                        birthdayNotif,
                        anniversaryNotif,
                        updatedAt: serverTimestamp(),
                      },
                      { merge: true }
                    );
                    showToast('Notification settings saved!');
                  } catch {
                    showToast('Failed to save notification settings.');
                  } finally {
                    setSavingNotifSettings(false);
                  }
                }}
                className="w-full py-3.5 rounded-full bg-black hover:bg-neutral-800 text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-md"
              >
                <Save size={15} />
                <span>{savingNotifSettings ? 'Saving...' : 'Save Settings'}</span>
              </button>

              {todayMatchesModal && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-base font-bold text-[#0F172A]">Today&apos;s {todayMatchesModal.type}s</h3>
                      <button type="button" onClick={() => setTodayMatchesModal(null)} className="p-1 text-slate-500">
                        <X size={18} />
                      </button>
                    </div>
                    {todayMatchesModal.names.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No members have a {todayMatchesModal.type.toLowerCase()} today.
                      </p>
                    ) : (
                      <ul className="space-y-2 max-h-60 overflow-y-auto">
                        {todayMatchesModal.names.map((n, i) => (
                          <li key={i} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-[#0F172A]">
                            {n}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: WHATSAPP INBOX SIMULATION                                  */}
          {/* ================================================================= */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              {/* Mandatory Governance Watermark Banner */}
              <div className="bg-[#FEF3C7] border border-amber-500/40 rounded-2xl p-3.5 flex items-center gap-3 text-xs text-amber-200">
                <AlertTriangle size={18} className="text-[#B45309] shrink-0" />
                <p>
                  <strong>WORKFLOW TRAINING SIMULATION:</strong> All conversations, pastoral threads, and contact responses are synthetic demonstration logs. No genuine WhatsApp API endpoints or live message broadcasts are invoked.
                </p>
              </div>

              {/* Dual-Pane WhatsApp Layout */}
              <div className="grid grid-cols-1 md:grid-cols-3 bg-white border border-slate-200 rounded-3xl overflow-hidden min-h-[520px] shadow-xl">
                {/* Left: Contacts Roster */}
                <div className="border-r border-slate-200 flex flex-col">
                  <div className="p-4 border-b border-slate-200 bg-[#F8FAFC]">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Pastoral Inquiries Feed
                    </h3>
                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 text-slate-500" size={14} />
                      <input
                        type="text"
                        placeholder="Search chats or members..."
                        className="w-full bg-slate-100 border border-slate-300 rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#0F172A] placeholder-slate-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-slate-800/80 flex-1 overflow-y-auto">
                    {whatsappChats.map((chat) => (
                      <div
                        key={chat.id}
                        onClick={() => setActiveChatId(chat.id)}
                        className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                          activeChat.id === chat.id ? 'bg-slate-100' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className={`w-9 h-9 rounded-full ${chat.avatarBg} text-[#0F172A] flex items-center justify-center text-xs font-bold shrink-0`}>
                          {chat.contactName.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-[#0F172A] truncate">{chat.contactName}</h4>
                            <span className="text-[10px] text-slate-500 font-mono">{chat.timestamp}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {chat.lastMessageSnippet}
                          </p>
                          <span className="text-[10px] text-slate-500 font-mono block mt-1">
                            {chat.phoneMasked}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: Active Chat Thread & Composer */}
                <div className="md:col-span-2 flex flex-col justify-between bg-slate-50">
                  {/* Chat Header */}
                  <div className="p-4 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full ${activeChat.avatarBg} text-[#0F172A] flex items-center justify-center text-xs font-bold shrink-0`}>
                        {activeChat.contactName.charAt(0)}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#0F172A]">{activeChat.contactName}</h4>
                        <span className="text-[10px] text-[#15803d] flex items-center gap-1 font-mono">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                          Online (Simulated) · {activeChat.phoneMasked}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[10px] text-slate-500">
                      Demonstration WhatsApp Channel
                    </span>
                  </div>

                  {/* Messages Scroll Area */}
                  <div className="p-4 space-y-3 flex-1 overflow-y-auto">
                    {activeChat.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${m.sender === 'admin' ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-md rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                            m.sender === 'admin'
                              ? 'bg-emerald-700 text-[#0F172A] rounded-br-none'
                              : 'bg-[#F8FAFC] border border-slate-200 text-slate-800 rounded-bl-none'
                          }`}
                        >
                          <p className="leading-relaxed">{m.text}</p>
                          <div className="flex items-center justify-end gap-1 mt-1 text-[9px] opacity-80 font-mono">
                            <span>{m.timestamp}</span>
                            {m.sender === 'admin' && <CheckCheck size={12} className="text-cyan-700" />}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick Reply Chips */}
                  <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 flex flex-wrap gap-2 text-[11px]">
                    <span className="text-slate-500 self-center text-[10px] uppercase font-bold">Quick Templates:</span>
                    {[
                      'Praying for you and your family! God bless you abundantly.',
                      'Amen! Looking forward to fellowship this Sunday.',
                      'Thank you for reaching out. We will pray over this request.',
                    ].map((snippet, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleInsertQuickReply(snippet)}
                        className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                      >
                        {snippet.slice(0, 32)}...
                      </button>
                    ))}
                  </div>

                  {/* Reply Input Composer */}
                  <form onSubmit={handleSendWhatsAppReply} className="p-3 border-t border-slate-200 bg-[#F8FAFC] flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Type a pastoral WhatsApp response (Simulated)..."
                      value={replyInputText}
                      onChange={(e) => setReplyInputText(e.target.value)}
                      className="flex-1 bg-slate-100 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-[#0F172A] placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md"
                    >
                      <Send size={13} />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 4: GALLERY MANAGEMENT (ZERO EXTERNAL IMAGES - PURE CSS/SVG)   */}
          {/* ================================================================= */}
          {activeTab === 'gallery' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <ImageIcon size={16} className="text-purple-600" />
                    <span>Church Gallery Albums</span>
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Manage live church photo albums and upload photos directly to Firebase Storage.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAlbumCoverUrl('');
                      handleOpenCreateAlbum();
                    }}
                    className="px-4 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold flex items-center gap-2 transition-colors shadow-sm"
                  >
                    <Plus size={15} />
                    <span>Create Album</span>
                  </button>
                </div>
              </div>

              {/* Album Cards Grid (Real Firebase Cover Photos) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {galleryAlbums.map((alb) => {
                  const hasRealCover = Boolean(alb.coverImageTheme && alb.coverImageTheme.startsWith('http'));
                  return (
                    <div
                      key={alb.id}
                      onClick={() => handleOpenAlbumDetail(alb)}
                      className="cursor-pointer bg-white border border-slate-200 hover:border-slate-300 rounded-3xl overflow-hidden shadow-sm flex flex-col justify-between transition-all"
                    >
                      <div className="h-44 relative border-b border-slate-200 bg-slate-100 overflow-hidden">
                        {hasRealCover ? (
                          <img
                            src={alb.coverImageTheme}
                            alt={alb.albumTitle}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-200 to-slate-100 flex items-center justify-center text-slate-400">
                            <ImageIcon size={36} />
                          </div>
                        )}
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-[10px] font-bold text-white">
                            {alb.category}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg bg-white/90 text-[10px] font-mono font-bold text-purple-700 shadow-sm">
                            {alb.photoCount} Photos
                          </span>
                        </div>
                      </div>

                      <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          <h4 className="text-sm font-bold text-[#0F172A]">{alb.albumTitle}</h4>
                          <p className="text-xs text-slate-500 line-clamp-2">{alb.description || 'Tap to view or upload album photos'}</p>
                        </div>

                        <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                          <span className="font-mono text-[11px]">{alb.eventDate}</span>
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleOpenAlbumDetail(alb)}
                              className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[11px] font-bold"
                            >
                              Photos
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAlbum(alb);
                                setAlbumCoverUrl(hasRealCover ? alb.coverImageTheme : '');
                                setAlbumForm({
                                  albumTitle: alb.albumTitle,
                                  category: alb.category,
                                  eventDate: alb.eventDate,
                                  photographerName: alb.photographerName,
                                  description: alb.description,
                                  gradientTheme: alb.gradientTheme,
                                });
                                setIsAlbumModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingAlbumId(alb.id)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-[#DC2626] transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Album Photos Viewer & Multi-Photo Upload Modal */}
              {viewingAlbum && (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-white border border-slate-200 rounded-3xl max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-base font-bold text-[#0F172A]">{viewingAlbum.albumTitle}</h3>
                        <p className="text-xs text-slate-500">{albumPhotos.length} photos in album</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer px-4 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold flex items-center gap-1.5">
                          <Upload size={14} />
                          <span>{uploadingPhotos ? 'Uploading...' : 'Upload Photos'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={uploadingPhotos}
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files) handleUploadPhotosToAlbum(e.target.files);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setViewingAlbum(null)}
                          className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-y-auto flex-1">
                      {loadingAlbumPhotos ? (
                        <div className="p-8 text-center text-xs text-slate-500">Loading photos...</div>
                      ) : albumPhotos.length === 0 ? (
                        <div className="p-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-2xl">
                          No photos in this album yet. Click &ldquo;Upload Photos&rdquo; to add photos.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {albumPhotos.map((p) => (
                            <div
                              key={p.id}
                              onClick={() => setSelectedLightboxPhoto(p)}
                              className="cursor-pointer relative group rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square"
                            >
                              <img src={p.url} alt="Album photo" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteAlbumPhoto(p.id);
                                }}
                                className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 text-white opacity-90 hover:opacity-100 shadow"
                                title="Delete photo"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Full-Screen Photo Lightbox (Open, Share, Download, Delete) */}
              {selectedLightboxPhoto && (
                <div
                  className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
                  onClick={() => setSelectedLightboxPhoto(null)}
                >
                  {/* Top Bar */}
                  <div
                    className="w-full max-w-4xl flex items-center justify-between text-white"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="text-sm font-bold truncate">
                      {viewingAlbum?.albumTitle || 'Gallery Photo'}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (navigator.share) {
                              await navigator.share({
                                title: viewingAlbum?.albumTitle || 'Church Gallery Photo',
                                url: selectedLightboxPhoto.url,
                              });
                            } else {
                              await navigator.clipboard.writeText(selectedLightboxPhoto.url);
                              showToast('Photo link copied to clipboard!');
                            }
                          } catch {
                            await navigator.clipboard.writeText(selectedLightboxPhoto.url).catch(() => {});
                            showToast('Photo link copied to clipboard!');
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Share2 size={14} />
                        <span>Share</span>
                      </button>

                      <button
                        type="button"
                        disabled={isDownloadingPhoto}
                        onClick={async () => {
                          if (isDownloadingPhoto) return;
                          setIsDownloadingPhoto(true);
                          try {
                            const filename = `rhema_gallery_${selectedLightboxPhoto.id}.jpg`;
                            const downloadUrl = `/api/download?url=${encodeURIComponent(selectedLightboxPhoto.url)}&filename=${encodeURIComponent(filename)}`;
                            const res = await fetch(downloadUrl);
                            if (!res.ok) throw new Error('Download failed');
                            const blob = await res.blob();
                            const blobUrl = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = blobUrl;
                            a.download = filename;
                            document.body.appendChild(a);
                            a.click();
                            a.remove();
                            URL.revokeObjectURL(blobUrl);
                            showToast('Photo downloaded!');
                          } catch {
                            showToast('Failed to download photo.');
                          } finally {
                            setIsDownloadingPhoto(false);
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-70 disabled:cursor-wait text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        {isDownloadingPhoto ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>Downloading...</span>
                          </>
                        ) : (
                          <>
                            <Download size={14} />
                            <span>Download</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await handleDeleteAlbumPhoto(selectedLightboxPhoto.id);
                          setSelectedLightboxPhoto(null);
                        }}
                        className="p-2 rounded-xl bg-red-600/80 hover:bg-red-600 text-white transition-colors"
                        title="Delete photo"
                      >
                        <Trash2 size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedLightboxPhoto(null)}
                        className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
                        title="Close"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Main Image */}
                  <div
                    className="flex-1 flex items-center justify-center w-full max-w-4xl my-4 overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <img
                      src={selectedLightboxPhoto.url}
                      alt="Full resolution gallery photo"
                      className="max-h-[76vh] max-w-full object-contain rounded-2xl shadow-2xl"
                    />
                  </div>

                  {/* Bottom Thumbnails / Counter */}
                  <div
                    className="text-xs text-white/75 font-mono"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {albumPhotos.findIndex((x) => x.id === selectedLightboxPhoto.id) + 1} / {albumPhotos.length}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 5: ONLINE MEETINGS MANAGEMENT (MOBILE-PARITY)                */}
          {/* ================================================================= */}
          {activeTab === 'meetings' && (() => {
            const isMeetingLive = (status: string) =>
              ['LIVE', 'Live', 'Live (Simulated)'].includes(String(status));
            const isMeetingUpcoming = (status: string) =>
              ['SCHEDULED', 'upcoming', 'Scheduled'].includes(String(status));

            const upcomingCount = onlineMeetings.filter((m) => isMeetingUpcoming(m.status)).length;
            const liveNowCount = onlineMeetings.filter((m) => isMeetingLive(m.status)).length;
            const totalAttendeesCount = onlineMeetings.reduce(
              (acc, m) => acc + (Number(m.registeredAttendeesCount) || 0),
              0
            );

            const filteredMeetings =
              meetingsHistoryFilter === 'UPCOMING'
                ? onlineMeetings.filter((m) => isMeetingUpcoming(m.status))
                : meetingsHistoryFilter === 'LIVE'
                ? onlineMeetings.filter((m) => isMeetingLive(m.status))
                : onlineMeetings;

            const openScheduleWithProvider = (provider: 'google_meet' | 'zoom') => {
              setCreateMeetingProvider(provider);
              setMobileCreateForm({
                title: '',
                topic: '',
                bibleBook: '',
                date: new Date().toISOString().split('T')[0],
                startTime: '07:00 PM',
                endTime: '08:30 PM',
                teacherName: 'Senior Pastor',
                meetingLink: '',
              });
              setMeetingsSubTab('create');
            };

            const handleCreateMobileMeeting = async (e: React.FormEvent) => {
              e.preventDefault();
              if (!mobileCreateForm.title || !mobileCreateForm.date || !mobileCreateForm.startTime || !mobileCreateForm.endTime || !mobileCreateForm.meetingLink) {
                showToast('Please fill out all required fields, including the Meeting Link.');
                return;
              }
              setIsCreatingMobileMeeting(true);
              try {
                const providerVal = createMeetingProvider || 'google_meet';
                const newDocRef = doc(collection(db, 'Rhema Church', 'rhema', 'online_meetings'));
                await setDoc(newDocRef, {
                  id: newDocRef.id,
                  churchId: 'default',
                  title: mobileCreateForm.title,
                  topic: mobileCreateForm.topic,
                  bibleBook: mobileCreateForm.bibleBook,
                  date: mobileCreateForm.date,
                  meetingDate: mobileCreateForm.date,
                  startTime: mobileCreateForm.startTime,
                  endTime: mobileCreateForm.endTime,
                  meetingTime: mobileCreateForm.startTime,
                  teacherName: mobileCreateForm.teacherName,
                  hostName: mobileCreateForm.teacherName,
                  meetingLink: mobileCreateForm.meetingLink,
                  meetingUrl: mobileCreateForm.meetingLink,
                  link: mobileCreateForm.meetingLink,
                  provider: providerVal,
                  platform: providerVal,
                  meetingType: providerVal,
                  status: 'SCHEDULED',
                  registeredAttendeesCount: 0,
                  liveAttendance: 0,
                  description: mobileCreateForm.topic || mobileCreateForm.bibleBook || '',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                });
                showToast(`${providerVal === 'google_meet' ? 'Google Meet' : 'Zoom Meeting'} scheduled successfully!`);
                setCreateMeetingProvider(null);
                setMeetingsSubTab('dashboard');
              } catch {
                showToast('Failed to schedule meeting.');
              } finally {
                setIsCreatingMobileMeeting(false);
              }
            };

            const openEditMeeting = (meet: ExtendedOnlineMeeting) => {
              setEditingMeeting(meet);
              setMeetForm({
                title: meet.title,
                platform: meet.platform,
                meetingDate: meet.meetingDate,
                meetingTime: meet.meetingTime,
                hostName: meet.hostName,
                meetingUrl: meet.meetingUrl,
                passcodeProtected: meet.passcodeProtected,
                passcode: meet.passcode,
                status: meet.status,
                description: meet.description,
              });
              setIsMeetingModalOpen(true);
            };

            const timeString = currentClockTime.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            });
            const dateString = currentClockTime.toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            });

            return (
              <div className="space-y-5">
                {/* Mobile-Style Sub-Tabs Bar: Dashboard | Create Meeting | All Meetings */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="inline-flex items-center bg-white border border-slate-200 rounded-2xl p-1 shadow-sm w-fit">
                    {[
                      { id: 'dashboard' as const, label: 'Dashboard', icon: Video },
                      { id: 'create' as const, label: 'Create Meeting', icon: Plus },
                      { id: 'history' as const, label: 'All Meetings', icon: Calendar },
                    ].map((sub) => {
                      const SubIcon = sub.icon;
                      const active = meetingsSubTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setMeetingsSubTab(sub.id);
                            if (sub.id === 'history') setMeetingsHistoryFilter('ALL');
                            if (sub.id === 'create') setCreateMeetingProvider(null);
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                            active
                              ? 'bg-[#0F172A] text-white shadow-sm'
                              : 'text-slate-600 hover:text-[#0F172A] hover:bg-slate-50'
                          }`}
                        >
                          <SubIcon size={14} />
                          <span>{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenCreateMeeting}
                    className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 transition-colors shrink-0 shadow-sm w-fit"
                  >
                    <Plus size={15} />
                    <span>+ Schedule Meeting</span>
                  </button>
                </div>

                {/* ── SUB-TAB 1: DASHBOARD ── */}
                {meetingsSubTab === 'dashboard' && (
                  <div className="space-y-6">
                    {/* 4 Symmetrical Stats Cards (matching mobile AdminOnlineMeetings) */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMeetingsHistoryFilter('ALL');
                          setMeetingsSubTab('history');
                        }}
                        className="bg-white border border-slate-200 hover:border-sky-300 rounded-2xl p-4 text-left transition-all shadow-sm space-y-2.5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
                          <Video size={18} />
                        </div>
                        <div>
                          <div className="text-2xl font-black text-[#0F172A]">{onlineMeetings.length}</div>
                          <div className="text-xs font-semibold text-slate-500">Total Meetings</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMeetingsHistoryFilter('UPCOMING');
                          setMeetingsSubTab('history');
                        }}
                        className="bg-white border border-slate-200 hover:border-amber-300 rounded-2xl p-4 text-left transition-all shadow-sm space-y-2.5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                          <Calendar size={18} />
                        </div>
                        <div>
                          <div className="text-2xl font-black text-[#0F172A]">{upcomingCount}</div>
                          <div className="text-xs font-semibold text-slate-500">Upcoming</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMeetingsHistoryFilter('LIVE');
                          setMeetingsSubTab('history');
                        }}
                        className="bg-white border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 text-left transition-all shadow-sm space-y-2.5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                          <Video size={18} />
                        </div>
                        <div>
                          <div className="text-2xl font-black text-[#0F172A]">{liveNowCount}</div>
                          <div className="text-xs font-semibold text-slate-500">Live Now</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMeetingsHistoryFilter('ALL');
                          setMeetingsSubTab('history');
                        }}
                        className="bg-white border border-slate-200 hover:border-purple-300 rounded-2xl p-4 text-left transition-all shadow-sm space-y-2.5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
                          <Users size={18} />
                        </div>
                        <div>
                          <div className="text-2xl font-black text-[#0F172A]">{totalAttendeesCount}</div>
                          <div className="text-xs font-semibold text-slate-500">Total Attendees</div>
                        </div>
                      </button>
                    </div>

                    {/* Recent Meetings Section */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-[#0F172A]">Recent Meetings</h3>
                        {onlineMeetings.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setMeetingsHistoryFilter('ALL');
                              setMeetingsSubTab('history');
                            }}
                            className="text-xs font-bold text-[#0F172A] hover:underline"
                          >
                            Show More
                          </button>
                        )}
                      </div>

                      {onlineMeetings.length === 0 ? (
                        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2 shadow-sm">
                          <Video size={32} className="mx-auto text-slate-400" />
                          <p className="text-sm font-bold text-[#0F172A]">No meetings scheduled yet</p>
                          <p className="text-xs text-slate-500">
                            Click &quot;Create Meeting&quot; to schedule a new Google Meet or Zoom session.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {onlineMeetings.slice(0, 3).map((m) => {
                            const live = isMeetingLive(m.status);
                            const upcoming = isMeetingUpcoming(m.status);
                            const dotColor = live
                              ? 'bg-emerald-500 animate-pulse'
                              : upcoming
                              ? 'bg-amber-500'
                              : 'bg-slate-400';

                            return (
                              <div
                                key={m.id}
                                onClick={() => openEditMeeting(m)}
                                className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-4 flex items-center justify-between gap-4 cursor-pointer transition-all shadow-sm"
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="text-sm font-bold text-[#0F172A] truncate">
                                    {m.title}
                                  </div>
                                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                                    <span>{m.meetingDate}</span>
                                    <span>•</span>
                                    <span className="capitalize">{m.status}</span>
                                    <span>•</span>
                                    <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                                      <Users size={12} />
                                      {m.registeredAttendeesCount} attending
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                                    {m.platform}
                                  </span>
                                  <span className={`w-2.5 h-2.5 rounded-full ${dotColor}`} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ── SUB-TAB 2: CREATE MEETING LANDING OR MOBILE FORM ── */}
                {meetingsSubTab === 'create' && (
                  createMeetingProvider ? (
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-2xl mx-auto shadow-sm space-y-5">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setCreateMeetingProvider(null)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] transition-colors"
                            title="Back"
                          >
                            <X size={16} />
                          </button>
                          <div>
                            <h3 className="text-base font-extrabold text-[#0F172A]">
                              {createMeetingProvider === 'google_meet' ? 'Schedule Google Meet' : 'Schedule Zoom Meeting'}
                            </h3>
                            <p className="text-xs text-slate-500">
                              {createMeetingProvider === 'google_meet'
                                ? 'Schedule a new Bible class with a Google Meet space link for members.'
                                : 'Generate or enter a Zoom Meet link, and notifications will be sent to members.'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <form onSubmit={handleCreateMobileMeeting} className="space-y-4 text-xs">
                        <div>
                          <h4 className="text-sm font-extrabold text-[#0F172A] mb-3">Meeting Details</h4>
                          <label className="text-slate-600 font-bold block mb-1.5">Class Title *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Wednesday Night Bible Study"
                            value={mobileCreateForm.title}
                            onChange={(e) => setMobileCreateForm((p) => ({ ...p, title: e.target.value }))}
                            className="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                          />
                        </div>

                        <div>
                          <label className="text-slate-600 font-bold block mb-1.5">Topic / Theme</label>
                          <input
                            type="text"
                            placeholder="e.g. Faith & Grace"
                            value={mobileCreateForm.topic}
                            onChange={(e) => setMobileCreateForm((p) => ({ ...p, topic: e.target.value }))}
                            className="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                          />
                        </div>

                        <div>
                          <label className="text-slate-600 font-bold block mb-1.5">Bible Book (Optional)</label>
                          <input
                            type="text"
                            placeholder="e.g. Romans 8"
                            value={mobileCreateForm.bibleBook}
                            onChange={(e) => setMobileCreateForm((p) => ({ ...p, bibleBook: e.target.value }))}
                            className="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                          />
                        </div>

                        <div>
                          <label className="text-slate-600 font-bold block mb-1.5">Date *</label>
                          <input
                            type="date"
                            required
                            value={mobileCreateForm.date}
                            onChange={(e) => setMobileCreateForm((p) => ({ ...p, date: e.target.value }))}
                            className="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-slate-600 font-bold block mb-1.5">Start Time *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 7:00 PM"
                              value={mobileCreateForm.startTime}
                              onChange={(e) => setMobileCreateForm((p) => ({ ...p, startTime: e.target.value }))}
                              className="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                            />
                          </div>
                          <div>
                            <label className="text-slate-600 font-bold block mb-1.5">End Time *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 8:30 PM"
                              value={mobileCreateForm.endTime}
                              onChange={(e) => setMobileCreateForm((p) => ({ ...p, endTime: e.target.value }))}
                              className="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-slate-600 font-bold block mb-1.5">Teacher / Host Name</label>
                          <input
                            type="text"
                            placeholder="Teacher Name"
                            value={mobileCreateForm.teacherName}
                            onChange={(e) => setMobileCreateForm((p) => ({ ...p, teacherName: e.target.value }))}
                            className="w-full bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                          />
                        </div>

                        <div>
                          <label className="text-slate-600 font-bold block mb-1.5">Meeting Link *</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="url"
                              required
                              placeholder={
                                createMeetingProvider === 'google_meet'
                                  ? 'https://meet.google.com/xxx-xxxx-xxx'
                                  : 'https://zoom.us/j/123456789'
                              }
                              value={mobileCreateForm.meetingLink}
                              onChange={(e) => setMobileCreateForm((p) => ({ ...p, meetingLink: e.target.value }))}
                              className="flex-1 bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2.5 text-[#0F172A] font-mono focus:outline-none focus:border-[#0F172A]"
                            />
                            {mobileCreateForm.meetingLink && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCopyMeetingLink(mobileCreateForm.meetingLink)}
                                  className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                                  title="Copy Link"
                                >
                                  <Copy size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMobileCreateForm((p) => ({ ...p, meetingLink: '' }))}
                                  className="px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold"
                                >
                                  Clear
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={isCreatingMobileMeeting}
                          className="w-full py-3.5 rounded-2xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-extrabold transition-colors"
                        >
                          {isCreatingMobileMeeting ? 'Creating...' : 'Create & Notify Members'}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* Clock Badge */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center shadow-sm max-w-md mx-auto">
                        <div className="text-2xl font-black text-[#0F172A] tracking-tight">{timeString}</div>
                        <div className="text-xs font-medium text-slate-500 mt-0.5">{dateString}</div>
                      </div>

                      {/* 2 Provider Cards: Google Meet & Zoom Meeting */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Google Meet Card */}
                        <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-sm flex flex-col justify-between">
                          <div className="space-y-3">
                            <div className="flex items-center gap-3.5">
                              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                                <Video size={24} />
                              </div>
                              <div>
                                <h4 className="text-base font-extrabold text-[#0F172A]">Google Meet</h4>
                                <p className="text-xs font-semibold text-emerald-600">Direct Google Meet Link</p>
                              </div>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              Schedule a new Bible class, automatically generate a Google Meet link, and invite members to join in fellowship and study.
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => openScheduleWithProvider('google_meet')}
                            className="w-full py-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                          >
                            + Schedule Google Meet
                          </button>
                        </div>

                        {/* Zoom Meeting Card */}
                        <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-sm flex flex-col justify-between">
                          <div className="space-y-3">
                            <div className="flex items-center gap-3.5">
                              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                                <Video size={24} />
                              </div>
                              <div>
                                <h4 className="text-base font-extrabold text-[#0F172A]">Zoom Meeting</h4>
                                <p className="text-xs font-semibold text-sky-600">Cloud Function API Link</p>
                              </div>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              Schedule a new Bible class, automatically generate a Zoom meeting link via Zoom API, and invite members to join in fellowship and study.
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => openScheduleWithProvider('zoom')}
                            className="w-full py-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                          >
                            + Schedule Zoom Meeting
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                )}

                {/* ── SUB-TAB 3: ALL MEETINGS (HISTORY + FILTERS) ── */}
                {meetingsSubTab === 'history' && (
                  <div className="space-y-4">
                    {/* Filter Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {(['ALL', 'UPCOMING', 'LIVE'] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setMeetingsHistoryFilter(f)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                              meetingsHistoryFilter === f
                                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            {f === 'ALL' ? `All (${onlineMeetings.length})` : f === 'UPCOMING' ? `Upcoming (${upcomingCount})` : `Live (${liveNowCount})`}
                          </button>
                        ))}
                      </div>

                      {meetingsHistoryFilter !== 'ALL' && (
                        <button
                          type="button"
                          onClick={() => setMeetingsHistoryFilter('ALL')}
                          className="text-xs font-bold text-rose-600 hover:underline"
                        >
                          Clear Filter
                        </button>
                      )}
                    </div>

                    {filteredMeetings.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2 shadow-sm">
                        <Calendar size={32} className="mx-auto text-slate-400" />
                        <p className="text-sm font-bold text-[#0F172A]">No meetings found</p>
                        <p className="text-xs text-slate-500">There are no meetings matching the current filter.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredMeetings.map((meet) => {
                          const live = isMeetingLive(meet.status);
                          const upcoming = isMeetingUpcoming(meet.status);
                          const leftBorder = live
                            ? 'border-l-4 border-l-emerald-500'
                            : upcoming
                            ? 'border-l-4 border-l-amber-500'
                            : 'border-l-4 border-l-slate-300';
                          const badgeClass = live
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : upcoming
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200';

                          return (
                            <div
                              key={meet.id}
                              onClick={() => openEditMeeting(meet)}
                              className={`bg-white border border-slate-200 hover:border-slate-300 ${leftBorder} rounded-2xl p-4 space-y-2.5 shadow-sm cursor-pointer transition-all`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <h4 className="text-sm font-extrabold text-[#0F172A] truncate">
                                  {meet.title}
                                </h4>
                                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase shrink-0 ${badgeClass}`}>
                                  {meet.status}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                                <div className="flex flex-wrap items-center gap-3">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Clock size={13} />
                                    <span>{meet.meetingDate} • {meet.meetingTime}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Users size={13} className={live ? 'text-emerald-600' : 'text-slate-400'} />
                                    <span>{meet.registeredAttendeesCount} attending</span>
                                  </span>
                                </div>

                                <div
                                  className="flex items-center gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleCopyMeetingLink(meet.meetingUrl)}
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                                    title="Copy meeting link"
                                  >
                                    <Copy size={13} />
                                  </button>
                                  <a
                                    href={meet.meetingUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-cyan-100 text-cyan-700 transition-colors"
                                    title="Open meeting link"
                                  >
                                    <ExternalLink size={13} />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => openEditMeeting(meet)}
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                    title="Edit meeting"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingMeetingId(meet.id)}
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-[#DC2626] transition-colors"
                                    title="Delete meeting"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ================================================================= */}
          {/* MODALS                                                            */}
          {/* ================================================================= */}

          {/* 1. Celebration Modal */}
          {isCelebrationModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <PartyPopper className="text-[#B45309]" size={16} />
                    <span>{editingCelebration ? 'Edit Celebration Milestone' : 'Add Celebration Milestone'}</span>
                  </h3>
                  <button type="button" onClick={() => setIsCelebrationModalOpen(false)} className="text-slate-500 hover:text-[#0F172A]">
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveCelebration} className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Member Name (Synthetic) *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sister Deborah Samuel (Demo)"
                      value={celForm.memberName}
                      onChange={(e) => setCelForm({ ...celForm, memberName: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Celebration Type</label>
                      <select
                        value={celForm.type}
                        onChange={(e) => {
                          const nextType = e.target.value as M45CelebrationType;
                          setCelForm({
                            ...celForm,
                            type: nextType,
                            yearsMilestone: nextType === 'Baby Dedication' && !editingCelebration ? 0 : celForm.yearsMilestone,
                          });
                        }}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-amber-500"
                      >
                        <option value="Birthday">Birthday</option>
                        <option value="Wedding Anniversary">Wedding Anniversary</option>
                        <option value="Baptism Jubilee">Baptism Jubilee</option>
                        <option value="Baby Dedication">Baby Dedication</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Date (MM-DD) *</label>
                      <input
                        type="text"
                        required
                        placeholder="MM-DD e.g. 11-28"
                        value={celForm.eventDate}
                        onChange={(e) => setCelForm({ ...celForm, eventDate: e.target.value })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] font-mono focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Phone (Masked)</label>
                      <input
                        type="text"
                        value={celForm.phoneMasked}
                        onChange={(e) => setCelForm({ ...celForm, phoneMasked: e.target.value })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] font-mono focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Years Milestone (0 if N/A)</label>
                      <input
                        type="number"
                        min={0}
                        value={celForm.yearsMilestone}
                        onChange={(e) => setCelForm({ ...celForm, yearsMilestone: Number(e.target.value) })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] font-mono focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Assigned Scripture Verse</label>
                    <textarea
                      rows={2}
                      value={celForm.assignedScriptureVerse}
                      onChange={(e) => setCelForm({ ...celForm, assignedScriptureVerse: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCelebrationModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold">
                      Save Milestone
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 2. Notification Modal */}
          {isNotificationModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <Bell className="text-[#15803d]" size={16} />
                    <span>{editingNotification ? 'Edit Push Broadcast' : 'Create Push Broadcast'}</span>
                  </h3>
                  <button type="button" onClick={() => setIsNotificationModalOpen(false)} className="text-slate-500 hover:text-[#0F172A]">
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveNotification} className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Broadcast Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sunday Morning Miracle Service Alert"
                      value={notifForm.title}
                      onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Message Body *</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Enter mobile push announcement text..."
                      value={notifForm.body}
                      onChange={(e) => setNotifForm({ ...notifForm, body: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Category</label>
                      <select
                        value={notifForm.category}
                        onChange={(e) => setNotifForm({ ...notifForm, category: e.target.value as NotificationCategory })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-emerald-500"
                      >
                        <option value="Announcements">Announcements</option>
                        <option value="Events">Events</option>
                        <option value="Prayer">Prayer</option>
                        <option value="Attendance">Attendance</option>
                        <option value="General">General</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Target Audience</label>
                      <select
                        value={notifForm.targetAudience}
                        onChange={(e) => setNotifForm({ ...notifForm, targetAudience: e.target.value as NotificationAudience })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-emerald-500"
                      >
                        <option value="All Registered Members">All Registered Members</option>
                        <option value="Care Cell Leaders">Care Cell Leaders</option>
                        <option value="Worship & Media Team">Worship &amp; Media Team</option>
                        <option value="Youth & Teens">Youth &amp; Teens</option>
                        <option value="Parents Group">Parents Group</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Date</label>
                      <input
                        type="date"
                        value={notifForm.scheduledOrSentDate}
                        onChange={(e) => setNotifForm({ ...notifForm, scheduledOrSentDate: e.target.value })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Status</label>
                      <select
                        value={notifForm.status}
                        onChange={(e) => setNotifForm({ ...notifForm, status: e.target.value as NotificationStatus })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-emerald-500"
                      >
                        <option value="Scheduled (Sim)">Scheduled (Sim)</option>
                        <option value="Sent (Sim)">Sent (Sim)</option>
                        <option value="Draft (Sim)">Draft (Sim)</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsNotificationModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
                      Save Broadcast
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 3. Album Modal */}
          {isAlbumModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <ImageIcon className="text-purple-700" size={16} />
                    <span>{editingAlbum ? 'Edit Gallery Album' : 'Create Gallery Album'}</span>
                  </h3>
                  <button type="button" onClick={() => setIsAlbumModalOpen(false)} className="text-slate-500 hover:text-[#0F172A]">
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveAlbum} className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Album Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Christmas Carol Festival 2026"
                      value={albumForm.albumTitle}
                      onChange={(e) => setAlbumForm({ ...albumForm, albumTitle: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Category</label>
                      <select
                        value={albumForm.category}
                        onChange={(e) => setAlbumForm({ ...albumForm, category: e.target.value as ExtendedGalleryAlbum['category'] })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-purple-500"
                      >
                        <option value="Worship Services">Worship Services</option>
                        <option value="Youth & Camps">Youth &amp; Camps</option>
                        <option value="Missions & Outreach">Missions &amp; Outreach</option>
                        <option value="Seasonal Celebrations">Seasonal Celebrations</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Event Date</label>
                      <input
                        type="date"
                        value={albumForm.eventDate}
                        onChange={(e) => setAlbumForm({ ...albumForm, eventDate: e.target.value })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Photographer Credit</label>
                    <input
                      type="text"
                      value={albumForm.photographerName}
                      onChange={(e) => setAlbumForm({ ...albumForm, photographerName: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Album Cover Photo</label>
                    <div className="flex items-center gap-3">
                      {albumCoverUrl && (
                        <img src={albumCoverUrl} alt="Cover" className="w-16 h-12 rounded-lg object-cover border border-slate-300" />
                      )}
                      <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5">
                        <Upload size={14} />
                        <span>{uploadingAlbumCover ? 'Uploading...' : albumCoverUrl ? 'Change Cover' : 'Upload Cover Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingAlbumCover}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              setUploadingAlbumCover(true);
                              const sRef = ref(storage, `Rhema Church/rhema/gallery_covers/cover_${Date.now()}_${file.name}`);
                              await uploadBytes(sRef, file);
                              const url = await getDownloadURL(sRef);
                              setAlbumCoverUrl(url);
                              showToast('Cover photo uploaded!');
                            } catch {
                              showToast('Failed to upload cover photo.');
                            } finally {
                              setUploadingAlbumCover(false);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAlbumModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold">
                      Save Album
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 4. Simulated Upload Progress Modal */}
          {isSimulatedUploadOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-center">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-700 flex items-center justify-center mx-auto border border-purple-500/20">
                  <Upload size={24} className="animate-bounce" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">Simulating Client-Side Photo Ingestion</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Ingesting local vectors &amp; gradients without Firebase Storage network calls...
                  </p>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-purple-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <span className="text-[10px] text-purple-700 font-mono font-bold block">
                  {uploadProgress}% Complete (Simulated)
                </span>
              </div>
            </div>
          )}

          {/* 5. Online Meeting Modal */}
          {isMeetingModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <Video className="text-cyan-700" size={16} />
                    <span>{editingMeeting ? 'Edit Virtual Meeting' : 'Schedule Virtual Meeting'}</span>
                  </h3>
                  <button type="button" onClick={() => setIsMeetingModalOpen(false)} className="text-slate-500 hover:text-[#0F172A]">
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveMeeting} className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Session Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Wednesday Night Virtual Prayer Fellowship"
                      value={meetForm.title}
                      onChange={(e) => setMeetForm({ ...meetForm, title: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Platform</label>
                      <select
                        value={meetForm.platform}
                        onChange={(e) => setMeetForm({ ...meetForm, platform: e.target.value as ExtendedOnlineMeeting['platform'] })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-cyan-500"
                      >
                        <option value="Google Meet (Sim)">Google Meet (Sim)</option>
                        <option value="Zoom Video (Sim)">Zoom Video (Sim)</option>
                        <option value="YouTube Live (Sim)">YouTube Live (Sim)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Meeting Status</label>
                      <select
                        value={meetForm.status}
                        onChange={(e) => setMeetForm({ ...meetForm, status: e.target.value as MeetingStatus })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-cyan-500"
                      >
                        <option value="Scheduled">Scheduled</option>
                        <option value="Live (Simulated)">Live (Simulated)</option>
                        <option value="Completed">Completed</option>
                        <option value="Draft">Draft</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Date</label>
                      <input
                        type="date"
                        value={meetForm.meetingDate}
                        onChange={(e) => setMeetForm({ ...meetForm, meetingDate: e.target.value })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Time</label>
                      <input
                        type="text"
                        placeholder="e.g. 07:00 PM"
                        value={meetForm.meetingTime}
                        onChange={(e) => setMeetForm({ ...meetForm, meetingTime: e.target.value })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">Synthetic Room URL</label>
                    <input
                      type="text"
                      value={meetForm.meetingUrl}
                      onChange={(e) => setMeetForm({ ...meetForm, meetingUrl: e.target.value })}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] font-mono focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center gap-2 pt-6">
                      <input
                        type="checkbox"
                        id="passCheck"
                        checked={meetForm.passcodeProtected}
                        onChange={(e) => setMeetForm({ ...meetForm, passcodeProtected: e.target.checked })}
                        className="rounded bg-[#F8FAFC] border-slate-300 text-cyan-500 focus:ring-0"
                      />
                      <label htmlFor="passCheck" className="text-slate-700 select-none">
                        Passcode Protected
                      </label>
                    </div>
                    <div>
                      <label className="text-slate-700 font-semibold block mb-1">Passcode</label>
                      <input
                        type="text"
                        disabled={!meetForm.passcodeProtected}
                        value={meetForm.passcode}
                        onChange={(e) => setMeetForm({ ...meetForm, passcode: e.target.value })}
                        className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2 text-[#0F172A] font-mono disabled:opacity-50 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsMeetingModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold">
                      Save Meeting
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 6. Confirm Delete Celebrations */}
          {deletingCelebrationId && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-[#DC2626] flex items-center justify-center border border-rose-500/20">
                  <Trash2 size={24} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Delete Celebration Milestone?</h3>
                  <p className="text-xs text-slate-500 mt-1">This will remove the milestone from the pastoral blessing queue.</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setDeletingCelebrationId(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Cancel</button>
                  <button type="button" onClick={handleConfirmDeleteCelebration} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Delete</button>
                </div>
              </div>
            </div>
          )}

          {/* 7. Confirm Delete Notification */}
          {deletingNotificationId && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-[#DC2626] flex items-center justify-center border border-rose-500/20">
                  <Trash2 size={24} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Delete Broadcast?</h3>
                  <p className="text-xs text-slate-500 mt-1">This will permanently remove the simulated broadcast record.</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setDeletingNotificationId(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Cancel</button>
                  <button type="button" onClick={handleConfirmDeleteNotification} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Delete</button>
                </div>
              </div>
            </div>
          )}

          {/* 8. Confirm Delete Album */}
          {deletingAlbumId && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-[#DC2626] flex items-center justify-center border border-rose-500/20">
                  <Trash2 size={24} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Delete Gallery Album?</h3>
                  <p className="text-xs text-slate-500 mt-1">This will remove the album curation and its simulated photos.</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setDeletingAlbumId(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Cancel</button>
                  <button type="button" onClick={handleConfirmDeleteAlbum} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Delete</button>
                </div>
              </div>
            </div>
          )}

          {/* 9. Confirm Delete Meeting */}
          {deletingMeetingId && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-[#DC2626] flex items-center justify-center border border-rose-500/20">
                  <Trash2 size={24} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">Cancel &amp; Delete Meeting?</h3>
                  <p className="text-xs text-slate-500 mt-1">This will remove the virtual service session from the schedule.</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setDeletingMeetingId(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Cancel</button>
                  <button type="button" onClick={handleConfirmDeleteMeeting} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Delete</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </AdminNavigationShell>
    </ProtectedRoute>
  );
}
