'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AdminNavigationShell } from '@/components/layout/AdminNavigationShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { db } from '@/lib/firebase';
import {
  collection,
  doc,
  onSnapshot,
  writeBatch,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  INITIAL_ADMIN_SERVICE_PLANS,
  AdminServicePlan,
  ServicePlanStatus,
  ServiceRunSheetCue,
  ServiceMusicianAssignment,
  ServicePlanSetlistItem,
} from '@/lib/adminWave7cData';
import {
  INITIAL_ADMIN_VOLUNTEERS,
  AdminVolunteerApplication,
  VolunteerDepartment,
  SundayServiceSlot,
} from '@/lib/adminWave7bData';
import {
  INITIAL_ADMIN_SONGS,
  AdminSongItem,
} from '@/lib/adminWave7aData';
import {
  ClipboardList,
  Calendar,
  Clock,
  Users,
  Music,
  Plus,
  Edit3,
  Trash2,
  Copy,
  AlertTriangle,
  CheckCircle2,
  X,
  Play,
  RotateCcw,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  ShieldAlert,
  Mic,
  Volume2,
  Radio,
  Tv,
  Layers,
  Search,
  Filter,
  CalendarDays,
  MapPin,
  UserCheck,
  BarChart2,
  ArrowLeft,
  FileText,
  ListOrdered,
  Bookmark,
  BookOpen,
  Printer,
  Send,
} from 'lucide-react';

const STORAGE_KEY_SERVICE_PLANS = '@rhema_admin_m41_service_plans';

// M34 Exactly-Aligned Service Slots
const SERVICE_SLOT_OPTIONS: SundayServiceSlot[] = [
  '08:30 AM (1st Service)',
  '11:00 AM (2nd Service)',
  '05:00 PM (Youth Service)',
  '07:00 PM (Mid-Week Prayer)',
];

// M39 Exactly-Aligned Ministry Departments
const VOLUNTEER_DEPARTMENTS: VolunteerDepartment[] = [
  'Ushering & Hospitality',
  'Worship Choir & Media Audio/Visual',
  "Children's & Teens Ministry",
  'Intercessory Prayer Team',
  'Community Outreach & Food Drive',
  'Welcome Desk & Guest Care',
];

// Chromatic Musical Keys for M31 Transposition
const CHROMATIC_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export interface ServiceVolunteerDutyAssignment {
  id: string; // e.g. "DUTY-01"
  volunteerId: string; // e.g. "VOL-2026-01"
  volunteerName: string;
  department: VolunteerDepartment;
  dutyRole: string; // e.g. "Head Usher - Main Sanctuary", "FOH Audio Engineer", "Toddler Care"
  serviceSlot: SundayServiceSlot;
  status: 'Confirmed' | 'Tentative' | 'Declined' | 'Unassigned';
  skills: string[];
}

export interface ServiceScheduleConflict {
  id: string;
  personName: string;
  personId?: string;
  conflictType: 'Dual Role in Same Service' | 'Overlapping Schedule' | 'Band & Volunteer Clash' | 'Availability Mismatch';
  description: string;
  serviceSlot: SundayServiceSlot;
  conflictingRoleA: string;
  conflictingRoleB: string;
  severity: 'Critical' | 'Warning';
  suggestedResolution: string;
}

export interface MobileCompatRunSheetCue extends ServiceRunSheetCue {
  program?: string;
  category?: string;
  endTime?: string;
  order?: number;
  responsiblePerson?: string;
  supportingTeam?: string;
  instructions?: string;
}

export interface M41ServicePlan {
  id: string; // e.g. "PLAN-2026-W48"
  demoTag: 'Simulated Service Plan (Demo)';
  serviceDate: string; // YYYY-MM-DD
  serviceTitle: string;
  serviceType: SundayServiceSlot;
  mobileServiceType?: string;
  status: ServicePlanStatus;
  rawStatus?: string;
  leadPastor: string;
  worshipLeader: string;
  location?: string;
  theme?: string;
  bibleReference?: string;
  description?: string;
  estimatedDurationMinutes: number;
  startTime: string; // e.g. "08:30 AM"
  endTime: string; // e.g. "10:30 AM"
  rehearsalStartTime: string; // e.g. "07:45 AM"
  runSheet: MobileCompatRunSheetCue[];
  musicians: ServiceMusicianAssignment[];
  setlist: ServicePlanSetlistItem[];
  volunteerDuties: ServiceVolunteerDutyAssignment[];
  assignedTeamsSummary: {
    usheringCount: number;
    mediaAvCount: number;
    hospitalityCount: number;
    childrenMinistryCount: number;
  };
}

const MOBILE_SERVICE_TYPE_OPTIONS: { key: string; label: string }[] = [
  { key: 'sunday_worship', label: 'Sunday Worship' },
  { key: 'midweek_bible_study', label: 'midweek_bible_study' },
  { key: 'prayer_fasting', label: 'prayer_fasting' },
  { key: 'youth_fellowship', label: 'youth_fellowship' },
  { key: 'special_event', label: 'special_event' },
];

function formatDateShortWeekday(dateStr?: string): string {
  if (!dateStr) return 'Select date';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

const CATEGORY_STYLE_MAP: Record<string, { label: string; bg: string; text: string }> = {
  preparation: { label: 'PREPARATION', bg: 'bg-slate-200/80 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-200' },
  starting_prayer: { label: 'STARTING PRAYER', bg: 'bg-amber-100 dark:bg-amber-950/60', text: 'text-amber-800 dark:text-amber-300' },
  announcements: { label: 'ANNOUNCEMENTS', bg: 'bg-orange-100 dark:bg-orange-950/60', text: 'text-orange-800 dark:text-orange-300' },
  worship_songs: { label: 'WORSHIP SONGS', bg: 'bg-rose-100 dark:bg-rose-950/60', text: 'text-rose-800 dark:text-rose-300' },
  bible_reading: { label: 'BIBLE READING', bg: 'bg-sky-100 dark:bg-sky-950/60', text: 'text-sky-800 dark:text-sky-300' },
  offering: { label: 'OFFERING', bg: 'bg-emerald-100 dark:bg-emerald-950/60', text: 'text-emerald-800 dark:text-emerald-300' },
  sermon: { label: 'SERMON', bg: 'bg-purple-100 dark:bg-purple-950/60', text: 'text-purple-800 dark:text-purple-300' },
  communion: { label: 'HOLY COMMUNION', bg: 'bg-red-100 dark:bg-red-950/60', text: 'text-red-800 dark:text-red-300' },
  benediction: { label: 'BENEDICTION', bg: 'bg-indigo-100 dark:bg-indigo-950/60', text: 'text-indigo-800 dark:text-indigo-300' },
};

function getActivityCategoryMeta(rawCategory?: string, fallbackTitle?: string) {
  const clean = (rawCategory || '').toLowerCase().trim();
  if (clean && CATEGORY_STYLE_MAP[clean]) return CATEGORY_STYLE_MAP[clean];
  const titleLower = (fallbackTitle || '').toLowerCase();
  if (titleLower.includes('sound') || titleLower.includes('prep') || titleLower.includes('welcome')) return CATEGORY_STYLE_MAP.preparation;
  if (titleLower.includes('prayer')) return CATEGORY_STYLE_MAP.starting_prayer;
  if (titleLower.includes('greeting') || titleLower.includes('announcement')) return CATEGORY_STYLE_MAP.announcements;
  if (titleLower.includes('worship') || titleLower.includes('praise') || titleLower.includes('song')) return CATEGORY_STYLE_MAP.worship_songs;
  if (titleLower.includes('word') || titleLower.includes('sermon') || titleLower.includes('message')) return CATEGORY_STYLE_MAP.sermon;
  if (titleLower.includes('offering') || titleLower.includes('tithe')) return CATEGORY_STYLE_MAP.offering;
  if (titleLower.includes('benediction') || titleLower.includes('altar')) return CATEGORY_STYLE_MAP.benediction;
  return { label: clean ? clean.replace(/_/g, ' ').toUpperCase() : 'PROGRAM', bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300' };
}

function formatServiceDateDisplay(dateStr?: string): string {
  if (!dateStr) return 'Scheduled Date';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

function formatDisplayTime12h(raw?: string): string {
  if (!raw) return '';
  const s = raw.trim();
  if (/am|pm/i.test(s)) return s;
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return s;
  let h = parseInt(m[1], 10);
  const mins = m[2];
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mins} ${period}`;
}

// Baseline Initial Seed with M34/M39/M31 Extensions
const BASELINE_M41_PLANS: M41ServicePlan[] = [
  {
    id: 'PLAN-2026-W48-S1',
    demoTag: 'Simulated Service Plan (Demo)',
    serviceDate: '2026-11-29',
    serviceTitle: 'Sunday Morning Divine Covenant Service (1st)',
    serviceType: '08:30 AM (1st Service)',
    status: 'Confirmed (Sim)',
    leadPastor: 'Senior Pastor John Mark (Demo)',
    worshipLeader: 'Brother Daniel Sundaram (Demo)',
    estimatedDurationMinutes: 110,
    startTime: '08:30 AM',
    endTime: '10:20 AM',
    rehearsalStartTime: '07:45 AM',
    runSheet: [
      {
        id: 'CUE-01',
        segmentOrder: 1,
        startTime: '08:30 AM',
        durationMinutes: 5,
        segmentTitle: 'Pre-Service Prayer & Sanctuary Welcome',
        ministerOrLeader: 'Elder Stephen (Demo)',
        mediaNotes: 'Ambient pad music; show Welcome Slide with Live Stream countdown',
        bandPreset: 'Acoustic Piano & Soft Strings',
      },
      {
        id: 'CUE-02',
        segmentOrder: 2,
        startTime: '08:35 AM',
        durationMinutes: 30,
        segmentTitle: 'Praise & Worship Extravaganza',
        ministerOrLeader: 'Brother Daniel & Rhema Choir',
        mediaNotes: 'Bilingual Lyrics (English/Telugu); lower-third chords for choir monitors',
        bandPreset: 'Full Band Dynamic',
      },
      {
        id: 'CUE-03',
        segmentOrder: 3,
        startTime: '09:05 AM',
        durationMinutes: 10,
        segmentTitle: 'Holy Communion & Congregational Thanksgiving',
        ministerOrLeader: 'Senior Pastor John Mark',
        mediaNotes: '1 Corinthians 11:24 Scripture graphic on center screen',
        bandPreset: 'Gentle Acoustic Guitar Solo',
      },
      {
        id: 'CUE-04',
        segmentOrder: 4,
        startTime: '09:15 AM',
        durationMinutes: 10,
        segmentTitle: 'Announcements, Tithes & Ministry Updates',
        ministerOrLeader: 'Associate Pastor Timothy',
        mediaNotes: 'Event flyer slides & QR Giving code on screen 2',
        bandPreset: 'Light Piano Chords',
      },
      {
        id: 'CUE-05',
        segmentOrder: 5,
        startTime: '09:25 AM',
        durationMinutes: 45,
        segmentTitle: 'Ministry of the Word: Covenant of Supernatural Peace',
        ministerOrLeader: 'Senior Pastor John Mark',
        mediaNotes: 'Sermon title graphic and primary Scripture points',
        bandPreset: 'Muted',
      },
      {
        id: 'CUE-06',
        segmentOrder: 6,
        startTime: '10:10 AM',
        durationMinutes: 10,
        segmentTitle: 'Altar Call, Benediction & Pastoral Prayer Line',
        ministerOrLeader: 'All Pastors & Elders',
        mediaNotes: 'Prayer request backdrop graphic',
        bandPreset: 'Soft Ambient Choir Reprise',
      },
    ],
    musicians: [
      { instrumentOrRole: 'Lead Vocals', assignedMemberName: 'Brother Daniel Sundaram (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Keys 1 (Acoustic/Grand)', assignedMemberName: 'Sister Grace Thomas (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Drums', assignedMemberName: 'Brother Joshua Rao (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Bass Guitar', assignedMemberName: 'Brother Caleb Paul (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Acoustic Guitar', assignedMemberName: 'Brother Mark David (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Audio/Visual FOH Engineer', assignedMemberName: 'Brother Luke Media (Demo)', status: 'Confirmed' },
    ],
    setlist: [
      { songId: 'song-1', title: 'Way Maker (Bilingual)', originalKey: 'E', transposedKey: 'E', tempoBpm: 68, language: 'English & Telugu', worshipLeader: 'Brother Daniel' },
      { songId: 'song-2', title: '10,000 Reasons (Bless the Lord)', originalKey: 'G', transposedKey: 'G', tempoBpm: 73, language: 'English', worshipLeader: 'Brother Daniel' },
      { songId: 'song-3', title: 'Great Is Thy Faithfulness', originalKey: 'D', transposedKey: 'E', tempoBpm: 88, language: 'English & Telugu', worshipLeader: 'Sister Grace' },
    ],
    volunteerDuties: [
      { id: 'DUTY-01', volunteerId: 'VOL-2026-01', volunteerName: 'Jonathan Samuel (Demo)', department: 'Worship Choir & Media Audio/Visual', dutyRole: 'Live Broadcast Switcher & PTZ Camera 1', serviceSlot: '08:30 AM (1st Service)', status: 'Confirmed', skills: ['Sound Engineering', 'Digital Mixing Console'] },
      { id: 'DUTY-02', volunteerId: 'VOL-2026-02', volunteerName: 'Hannah Grace (Demo)', department: "Children's & Teens Ministry", dutyRole: "Children's Church Sunday School Lead", serviceSlot: '08:30 AM (1st Service)', status: 'Confirmed', skills: ['Child Evangelism', 'Biblical Storytelling'] },
      { id: 'DUTY-03', volunteerId: 'VOL-2026-03', volunteerName: 'David K. Joseph (Demo)', department: 'Ushering & Hospitality', dutyRole: 'Main Sanctuary Lead Usher - Center Aisle', serviceSlot: '08:30 AM (1st Service)', status: 'Confirmed', skills: ['Crowd Management', 'Sanctuary Protocol'] },
      { id: 'DUTY-04', volunteerId: 'VOL-2026-04', volunteerName: 'Priya Sundaram (Demo)', department: 'Welcome Desk & Guest Care', dutyRole: 'First-Time Visitors Welcome & Gift Pack Desk', serviceSlot: '08:30 AM (1st Service)', status: 'Confirmed', skills: ['Member Counseling', 'Hospitality Protocol'] },
      { id: 'DUTY-05', volunteerId: 'VOL-2026-05', volunteerName: 'Sarah Thomas (Demo)', department: 'Intercessory Prayer Team', dutyRole: 'Pre-Service Altar Intercession', serviceSlot: '08:30 AM (1st Service)', status: 'Confirmed', skills: ['Deliverance Ministry', 'Intercessory Prayer'] },
      { id: 'DUTY-06', volunteerId: 'VOL-2026-06', volunteerName: 'Caleb Joshua (Demo)', department: 'Ushering & Hospitality', dutyRole: 'Balcony & Overflow Seating Coordinator', serviceSlot: '08:30 AM (1st Service)', status: 'Tentative', skills: ['Fire Safety', 'First Aid Responder'] },
    ],
    assignedTeamsSummary: {
      usheringCount: 12,
      mediaAvCount: 5,
      hospitalityCount: 6,
      childrenMinistryCount: 8,
    },
  },
  {
    id: 'PLAN-2026-W48-S2',
    demoTag: 'Simulated Service Plan (Demo)',
    serviceDate: '2026-11-29',
    serviceTitle: 'Sunday Morning Miracle Celebration (2nd)',
    serviceType: '11:00 AM (2nd Service)',
    status: 'Confirmed (Sim)',
    leadPastor: 'Pastor Gabriel (Demo)',
    worshipLeader: 'Sister Rachel Paul (Demo)',
    estimatedDurationMinutes: 105,
    startTime: '11:00 AM',
    endTime: '12:45 PM',
    rehearsalStartTime: '10:30 AM',
    runSheet: [
      {
        id: 'CUE-21',
        segmentOrder: 1,
        startTime: '11:00 AM',
        durationMinutes: 5,
        segmentTitle: 'Sanctuary Call to Worship & Invocation',
        ministerOrLeader: 'Pastor Gabriel (Demo)',
        mediaNotes: 'Countdown video; choir entrance music',
        bandPreset: 'Grand Piano Intro',
      },
      {
        id: 'CUE-22',
        segmentOrder: 2,
        startTime: '11:05 AM',
        durationMinutes: 30,
        segmentTitle: 'High Praise & Vibrant Congregational Worship',
        ministerOrLeader: 'Sister Rachel & Youth Band',
        mediaNotes: 'High-energy visuals with lyrics on 3 screens',
        bandPreset: 'Electric Driven Praise',
      },
      {
        id: 'CUE-23',
        segmentOrder: 3,
        startTime: '11:35 AM',
        durationMinutes: 10,
        segmentTitle: 'Giving & Kingdom Advancement Tithes',
        ministerOrLeader: 'Elder Stephen (Demo)',
        mediaNotes: 'Tithes & Offerings Scripture on display',
        bandPreset: 'Gentle Acoustic Guitar',
      },
      {
        id: 'CUE-24',
        segmentOrder: 4,
        startTime: '11:45 AM',
        durationMinutes: 45,
        segmentTitle: 'Word of Faith: Supernatural Expansion in 2026',
        ministerOrLeader: 'Senior Pastor John Mark',
        mediaNotes: 'Sermon slides and keynote bullet points',
        bandPreset: 'Muted',
      },
      {
        id: 'CUE-25',
        segmentOrder: 5,
        startTime: '12:30 PM',
        durationMinutes: 15,
        segmentTitle: 'Healing Ministry, Impartation & Benediction',
        ministerOrLeader: 'All Pastors',
        mediaNotes: 'Healing verses and soft choir backdrop',
        bandPreset: 'Ambient Pad & Solo Cello',
      },
    ],
    musicians: [
      { instrumentOrRole: 'Lead Vocals', assignedMemberName: 'Sister Rachel Paul (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Keys 1 (Acoustic/Grand)', assignedMemberName: 'Sister Grace Thomas (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Drums', assignedMemberName: 'Brother Timothy Roy (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Bass Guitar', assignedMemberName: 'Brother Caleb Paul (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Electric Guitar', assignedMemberName: 'Brother Samuel David (Demo)', status: 'Confirmed' },
      { instrumentOrRole: 'Audio/Visual FOH Engineer', assignedMemberName: 'Brother Luke Media (Demo)', status: 'Tentative' },
    ],
    setlist: [
      { songId: 'song-2', title: '10,000 Reasons (Bless the Lord)', originalKey: 'G', transposedKey: 'A', tempoBpm: 73, language: 'English', worshipLeader: 'Sister Rachel' },
      { songId: 'song-4', title: 'Goodness of God', originalKey: 'A', transposedKey: 'A', tempoBpm: 63, language: 'English & Telugu', worshipLeader: 'Sister Rachel' },
    ],
    volunteerDuties: [
      { id: 'DUTY-11', volunteerId: 'VOL-2026-01', volunteerName: 'Jonathan Samuel (Demo)', department: 'Worship Choir & Media Audio/Visual', dutyRole: 'Live Broadcast Audio Mixer', serviceSlot: '11:00 AM (2nd Service)', status: 'Confirmed', skills: ['Sound Engineering', 'Digital Mixing Console'] },
      { id: 'DUTY-12', volunteerId: 'VOL-2026-03', volunteerName: 'David K. Joseph (Demo)', department: 'Ushering & Hospitality', dutyRole: 'Auditorium Head Count Usher', serviceSlot: '11:00 AM (2nd Service)', status: 'Confirmed', skills: ['Crowd Management', 'Sanctuary Protocol'] },
    ],
    assignedTeamsSummary: {
      usheringCount: 14,
      mediaAvCount: 6,
      hospitalityCount: 6,
      childrenMinistryCount: 10,
    },
  },
];

const getPlanDateParts = (dateStr: string) => {
  if (!dateStr) return { day: '15', month: 'NOV' };
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthIdx = parseInt(parts[1], 10) - 1;
    return {
      day: parts[2],
      month: monthNames[monthIdx] || 'NOV',
    };
  }
  return { day: '15', month: 'NOV' };
};

const getServiceTypeBadge = (typeStr: string) => {
  const norm = String(typeStr || '').toLowerCase();
  if (norm.includes('1st') || norm.includes('worship')) return 'SUNDAY WORSHIP';
  if (norm.includes('2nd') || norm.includes('celebration')) return 'SUNDAY CELEBRATION';
  if (norm.includes('youth')) return 'YOUTH SERVICE';
  if (norm.includes('communion')) return 'HOLY COMMUNION';
  if (norm.includes('study')) return 'BIBLE STUDY';
  if (norm.includes('prayer')) return 'FASTING PRAYER';
  return 'SUNDAY WORSHIP';
};


// ─── Mobile-Aligned Supplementary Datasets for Service Roster ───
export interface MinistryTeamItem {
  id: string;
  name: string;
  description: string;
  leaderName: string;
  totalMembers: number;
  activeRosterCount: number;
  color: string;
}

const MINISTRY_TEAMS_DATA: MinistryTeamItem[] = [
  { id: 'team-1', name: 'Worship Choir & Band', description: 'Vocalists, instrumentalists, choir directors, acoustic/electric band', leaderName: 'Brother Daniel Sundaram', totalMembers: 18, activeRosterCount: 8, color: 'bg-emerald-500' },
  { id: 'team-2', name: 'Media Audio/Visual (A/V)', description: 'Live streaming broadcast, sound engineer, PTZ cameras, lyrics projection', leaderName: 'Brother Luke Media', totalMembers: 12, activeRosterCount: 5, color: 'bg-blue-500' },
  { id: 'team-3', name: 'Ushering & Hospitality', description: 'Sanctuary seating, crowd flow, offering collection, guest greeting', leaderName: 'David K. Joseph', totalMembers: 24, activeRosterCount: 12, color: 'bg-amber-500' },
  { id: 'team-4', name: "Children's & Teens Ministry", description: 'Sunday School teachers, child safety guardians, teen mentors', leaderName: 'Hannah Grace', totalMembers: 15, activeRosterCount: 8, color: 'bg-purple-500' },
  { id: 'team-5', name: 'Intercessory Prayer Team', description: 'Pre-service prayer vigil, altar ministry, urgent hospital intercession', leaderName: 'Sarah Thomas', totalMembers: 20, activeRosterCount: 6, color: 'bg-rose-500' },
  { id: 'team-6', name: 'Welcome Desk & Guest Care', description: 'First-time visitors welcome pack, follow-up hospitality lounge', leaderName: 'Priya Sundaram', totalMembers: 10, activeRosterCount: 4, color: 'bg-teal-500' },
];

export interface MemberSkillRecord {
  id: string;
  memberName: string;
  department: string;
  primarySkill: string;
  proficiency: 'Expert' | 'Intermediate' | 'Certified';
  status: 'Verified' | 'Pending Verification';
}

const MEMBER_SKILLS_DATA: MemberSkillRecord[] = [
  { id: 'SKILL-01', memberName: 'Jonathan Samuel', department: 'Media Audio/Visual', primarySkill: 'Digital Mixing Console (Behringer X32)', proficiency: 'Expert', status: 'Verified' },
  { id: 'SKILL-02', memberName: 'Sister Grace Thomas', department: 'Worship Band', primarySkill: 'Keys 1 (Acoustic Grand / Synth Pad)', proficiency: 'Expert', status: 'Verified' },
  { id: 'SKILL-03', memberName: 'Brother Joshua Rao', department: 'Worship Band', primarySkill: 'Drums & Acoustic Cages', proficiency: 'Expert', status: 'Verified' },
  { id: 'SKILL-04', memberName: 'Brother Caleb Paul', department: 'Worship Band', primarySkill: '5-String Bass Guitar & Rhythm', proficiency: 'Intermediate', status: 'Verified' },
  { id: 'SKILL-05', memberName: 'David K. Joseph', department: 'Ushering & Hospitality', primarySkill: 'Crowd Protocol & Sanctuary Flow', proficiency: 'Certified', status: 'Verified' },
  { id: 'SKILL-06', memberName: 'Hannah Grace', department: "Children's Ministry", primarySkill: 'Child Evangelism & Storytelling', proficiency: 'Expert', status: 'Verified' },
  { id: 'SKILL-07', memberName: 'Caleb Joshua', department: 'Ushering', primarySkill: 'Fire Safety & First Aid Responder', proficiency: 'Certified', status: 'Verified' },
  { id: 'SKILL-08', memberName: 'Priya Sundaram', department: 'Welcome Desk', primarySkill: 'New Member Orientation & Care', proficiency: 'Intermediate', status: 'Verified' },
];

export interface ServiceTemplateItem {
  id: string;
  name: string;
  serviceType: string;
  defaultDurationMinutes: number;
  description: string;
  isBuiltIn: boolean;
  cuesCount: number;
  runSheetTemplate: { program: string; durationMinutes: number }[];
}

const SERVICE_TEMPLATES_DATA: ServiceTemplateItem[] = [
  {
    id: 'standard',
    name: 'Standard Sunday Worship',
    serviceType: '08:30 AM (1st Service)',
    defaultDurationMinutes: 105,
    description: 'Full liturgical flow with pre-service prayer, 30m high praise, sermon, communion, and altar call.',
    isBuiltIn: true,
    cuesCount: 6,
    runSheetTemplate: [
      { program: 'Pre-Service Prayer & Welcome', durationMinutes: 5 },
      { program: 'Praise & Worship Extravaganza', durationMinutes: 30 },
      { program: 'Holy Communion & Offering', durationMinutes: 10 },
      { program: 'Announcements & Welcome', durationMinutes: 10 },
      { program: 'Ministry of the Word', durationMinutes: 45 },
      { program: 'Altar Call & Benediction', durationMinutes: 10 },
    ],
  },
  {
    id: 'communion',
    name: 'Communion Sunday Celebration',
    serviceType: '11:00 AM (2nd Service)',
    defaultDurationMinutes: 120,
    description: 'Special first-Sunday holy communion ordinance with extended worship and covenant dedication.',
    isBuiltIn: true,
    cuesCount: 7,
    runSheetTemplate: [
      { program: 'Opening Hymn & Sanctuary Invocation', durationMinutes: 8 },
      { program: 'Bilingual Praise & Thanksgiving', durationMinutes: 35 },
      { program: 'Testimonies & Thanksgiving Offering', durationMinutes: 12 },
      { program: 'Holy Communion Solemn Ordinance', durationMinutes: 20 },
      { program: 'Ministry of the Word', durationMinutes: 35 },
      { program: 'Prayer of Covenant Blessing', durationMinutes: 10 },
    ],
  },
  {
    id: 'youth',
    name: 'Youth Celebration & Word',
    serviceType: '05:00 PM (Youth Service)',
    defaultDurationMinutes: 90,
    description: 'High energy contemporary worship, youth choir, icebreaker, short message and prayer circle.',
    isBuiltIn: true,
    cuesCount: 5,
    runSheetTemplate: [
      { program: 'Icebreaker & Praise Warmup', durationMinutes: 10 },
      { program: 'Contemporary High Praise Band', durationMinutes: 30 },
      { program: 'Youth Spotlight & Community News', durationMinutes: 10 },
      { program: 'Youth Dynamic Word & Challenge', durationMinutes: 30 },
      { program: 'Altar Worship & Circle Prayer', durationMinutes: 10 },
    ],
  },
];

export default function AdminServicePlannerPage() {
  // Navigation Tabs matching mobile Service Roster
  const [activeTab, setActiveTab] = useState<'overview' | 'runsheet' | 'band-setlist' | 'volunteers' | 'teams' | 'skills' | 'templates' | 'attendance' | 'analytics'>('overview');
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceStatusFilter, setServiceStatusFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED' | 'COMPLETED'>('ALL');

  // Service Plans State
  const [servicePlans, setServicePlans] = useState<M41ServicePlan[]>(BASELINE_M41_PLANS);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('PLAN-2026-W48-S1');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals & Dialogs
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [isEditPlanOpen, setIsEditPlanOpen] = useState(false);
  const [editingPlanTargetId, setEditingPlanTargetId] = useState<string | null>(null);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [isLiveStageHudOpen, setIsLiveStageHudOpen] = useState(false);
  const [activeHudCueIndex, setActiveHudCueIndex] = useState(1); // Cue 2 active by default

  // Extended Mobile Form States (4 Cards: Basic Info, Date & Schedule, Location & Sermon, Recurrence & Template)
  const [createRecurrence, setCreateRecurrence] = useState<'one_time' | 'weekly' | 'biweekly' | 'monthly'>('one_time');
  const [createOccurrencesCount, setCreateOccurrencesCount] = useState<number>(4);
  const [selectedTemplateForNew, setSelectedTemplateForNew] = useState<string>('standard');
  const [serviceLocation, setServiceLocation] = useState<string>('Main Church Sanctuary');
  const [sermonTheme, setSermonTheme] = useState<string>('Covenant of Supernatural Peace');
  const [bibleScripture, setBibleScripture] = useState<string>('Romans 8:1-4, Psalm 23');
  const [serviceStartTime, setServiceStartTime] = useState<string>('10:00 AM');
  const [serviceEndTime, setServiceEndTime] = useState<string>('12:30 PM');

  // Plan Form State (Create & Edit)
  const [planFormData, setPlanFormData] = useState<{
    serviceTitle: string;
    serviceDate: string;
    serviceType: SundayServiceSlot;
    leadPastor: string;
    worshipLeader: string;
    estimatedDurationMinutes: number;
    status: ServicePlanStatus;
  }>({
    serviceTitle: '',
    serviceDate: '2026-12-06',
    serviceType: '08:30 AM (1st Service)',
    leadPastor: 'Senior Pastor John Mark (Demo)',
    worshipLeader: 'Brother Daniel Sundaram (Demo)',
    estimatedDurationMinutes: 105,
    status: 'Draft (Sim)',
  });
  const [planFormErrors, setPlanFormErrors] = useState<Record<string, string>>({});

  // Volunteer Reassignment Modal State
  const [editingDuty, setEditingDuty] = useState<ServiceVolunteerDutyAssignment | null>(null);
  const [selectedReplacementVolId, setSelectedReplacementVolId] = useState('');

  // Add Song Modal State
  const [isAddSongModalOpen, setIsAddSongModalOpen] = useState(false);
  const [selectedSongToAddId, setSelectedSongToAddId] = useState('song-4');
  const [songKeyOverride, setSongKeyOverride] = useState('A');

  // Add / Edit Activity Cue Modal State
  const [isAddCueModalOpen, setIsAddCueModalOpen] = useState(false);
  const [editingCueId, setEditingCueId] = useState<string | null>(null);
  const [newCueData, setNewCueData] = useState({
    segmentTitle: '',
    category: 'preparation',
    startTime: '10:00 AM',
    endTime: '10:15 AM',
    durationMinutes: 15,
    ministerOrLeader: '',
    mediaNotes: '',
    bandPreset: 'Full Dynamic Band',
  });

  // Real-time Firestore sync matching Mobile ServiceRosterService schema
  useEffect(() => {
    const colRef = collection(db, 'Rhema Church', 'rhema', 'servicePlans');
    const unsubscribe = onSnapshot(
      colRef,
      async (snapshot) => {
        if (snapshot.empty) {
          try {
            const batch = writeBatch(db);
            BASELINE_M41_PLANS.forEach((plan) => {
              const docRef = doc(colRef, plan.id);
              batch.set(docRef, {
                ...plan,
                date: plan.serviceDate,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
            await batch.commit();
          } catch (seedErr) {
            console.error('[AdminServicePlannerPage] Seeding error:', seedErr);
            setServicePlans(BASELINE_M41_PLANS);
          }
        } else {
          const loaded: M41ServicePlan[] = snapshot.docs.map((d) => {
            const data = d.data();
            const rawStatusStr = String(data.status || 'draft').toLowerCase();
            const normalizedStatus: ServicePlanStatus =
              rawStatusStr === 'published' || rawStatusStr.includes('confirm') || rawStatusStr === 'live'
                ? 'Confirmed (Sim)'
                : rawStatusStr === 'completed' || rawStatusStr.includes('archiv')
                ? 'Archived (Sim)'
                : 'Draft (Sim)';

            const rawRunSheet: any[] = Array.isArray(data.runSheet) ? data.runSheet : [];
            const mappedRunSheet: MobileCompatRunSheetCue[] = rawRunSheet.map((c, idx) => ({
              id: c.id || `CUE-${idx + 1}`,
              segmentOrder: c.order || c.segmentOrder || idx + 1,
              order: c.order || c.segmentOrder || idx + 1,
              startTime: c.startTime || '10:00 AM',
              endTime: c.endTime || '',
              durationMinutes: Number(c.durationMinutes || 10),
              segmentTitle: c.program || c.segmentTitle || 'Activity',
              program: c.program || c.segmentTitle || 'Activity',
              category: c.category || '',
              ministerOrLeader: c.responsiblePerson || c.ministerOrLeader || 'Assigned Team',
              responsiblePerson: c.responsiblePerson || c.ministerOrLeader || 'Assigned Team',
              supportingTeam: c.supportingTeam || '',
              mediaNotes: c.instructions || c.mediaNotes || '',
              instructions: c.instructions || c.mediaNotes || '',
              bandPreset: c.bandPreset || 'Standard',
            }));

            return {
              id: d.id,
              demoTag: 'Simulated Service Plan (Demo)',
              serviceDate: data.date || data.serviceDate || new Date().toISOString().slice(0, 10),
              serviceTitle: data.serviceTitle || data.title || 'Sunday Worship',
              serviceType: data.serviceType || '08:30 AM (1st Service)',
              mobileServiceType:
                ['sunday_worship', 'midweek_bible_study', 'prayer_fasting', 'youth_fellowship', 'special_event'].includes(
                  String(data.mobileServiceType || data.serviceType || '')
                )
                  ? String(data.mobileServiceType || data.serviceType)
                  : 'sunday_worship',
              status: normalizedStatus,
              rawStatus: data.status || 'published',
              leadPastor: data.preacher || data.leadPastor || '',
              worshipLeader: data.worshipLeader || '',
              location: data.location || data.venue || '',
              theme: data.theme || '',
              bibleReference: data.bibleReference || '',
              description: data.description || data.notes || '',
              estimatedDurationMinutes: Number(data.totalDurationMinutes || data.estimatedDurationMinutes || 120),
              startTime: data.startTime || '09:00 AM',
              endTime: data.endTime || '11:00 AM',
              rehearsalStartTime: data.rehearsalStartTime || '08:15 AM',
              runSheet: mappedRunSheet,
              musicians: Array.isArray(data.musicians) ? data.musicians : [],
              setlist: Array.isArray(data.setlist) ? data.setlist : [],
              volunteerDuties: Array.isArray(data.volunteerDuties) ? data.volunteerDuties : [],
              assignedTeamsSummary: data.assignedTeamsSummary || {
                usheringCount: 0,
                mediaAvCount: 0,
                hospitalityCount: 0,
                childrenMinistryCount: 0,
              },
            };
          });
          loaded.sort((a, b) => (b.serviceDate || '').localeCompare(a.serviceDate || ''));
          setServicePlans(loaded);
          setSelectedPlanId((prevId) =>
            loaded.some((p) => p.id === prevId) ? prevId : loaded[0]?.id || ''
          );
        }
      },
      (err) => {
        console.error('[AdminServicePlannerPage] Firestore error:', err);
        setServicePlans(BASELINE_M41_PLANS);
      }
    );

    return () => unsubscribe();
  }, []);

  const persistPlans = async (updated: M41ServicePlan[]) => {
    setServicePlans(updated);
    try {
      const batch = writeBatch(db);
      const colRef = collection(db, 'Rhema Church', 'rhema', 'servicePlans');
      updated.forEach((plan) => {
        const docRef = doc(colRef, plan.id);
        batch.set(
          docRef,
          {
            ...plan,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });
      await batch.commit();
    } catch (err) {
      console.error('[AdminServicePlannerPage] Firestore persist error:', err);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleResetBaseline = async () => {
    try {
      const batch = writeBatch(db);
      const colRef = collection(db, 'Rhema Church', 'rhema', 'servicePlans');
      BASELINE_M41_PLANS.forEach((plan) => {
        batch.set(doc(colRef, plan.id), {
          ...plan,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      console.error('[AdminServicePlannerPage] Reset baseline error:', err);
    }
    setServicePlans(BASELINE_M41_PLANS);
    setSelectedPlanId(BASELINE_M41_PLANS[0].id);
    showToast('Reset to Baseline Service Plans');
  };

  // Currently Selected Plan
  const activePlan = useMemo(() => {
    return servicePlans.find((p) => p.id === selectedPlanId) || servicePlans[0];
  }, [servicePlans, selectedPlanId]);

  // Filtered Service Plans for Services Tab
  const filteredPlans = useMemo(() => {
    return servicePlans.filter((plan) => {
      if (serviceSearch.trim()) {
        const q = serviceSearch.toLowerCase();
        const match =
          plan.serviceTitle.toLowerCase().includes(q) ||
          plan.serviceType.toLowerCase().includes(q) ||
          plan.leadPastor.toLowerCase().includes(q) ||
          plan.worshipLeader.toLowerCase().includes(q) ||
          plan.serviceDate.includes(q);
        if (!match) return false;
      }
      if (serviceStatusFilter !== 'ALL') {
        const norm = plan.status.toLowerCase();
        if (serviceStatusFilter === 'DRAFT' && !norm.includes('draft')) return false;
        if (serviceStatusFilter === 'PUBLISHED' && !norm.includes('confirm') && !norm.includes('publish')) return false;
        if (serviceStatusFilter === 'COMPLETED' && !norm.includes('complete')) return false;
      }
      return true;
    });
  }, [servicePlans, serviceSearch, serviceStatusFilter]);

  // Total Run Sheet Runtime Calculation
  const totalRunSheetMinutes = useMemo(() => {
    if (!activePlan || !activePlan.runSheet) return 0;
    return activePlan.runSheet.reduce((acc, cue) => acc + (cue.durationMinutes || 0), 0);
  }, [activePlan]);

  const isRunSheetOvertime = totalRunSheetMinutes > (activePlan?.estimatedDurationMinutes || 0);

  // =========================================================================
  // AUTOMATED CONFLICT DETECTION ENGINE
  // =========================================================================
  const detectedConflicts = useMemo<ServiceScheduleConflict[]>(() => {
    const conflicts: ServiceScheduleConflict[] = [];

    // Helper: Parse "HH:MM AM/PM" to minutes
    const parseTimeMinutes = (timeStr: string): number => {
      if (!timeStr) return 0;
      const [time, modifier] = timeStr.trim().split(' ');
      const [hoursStr, minutesStr] = time.split(':');
      let hours = parseInt(hoursStr, 10);
      const minutes = parseInt(minutesStr, 10);
      if (modifier === 'PM' && hours < 12) hours += 12;
      if (modifier === 'AM' && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };

    // Evaluate across all active service plans
    servicePlans.forEach((plan) => {
      // 1. Dual Role in Same Service
      const roleMap: Record<string, string[]> = {};

      plan.musicians.forEach((m) => {
        if (!roleMap[m.assignedMemberName]) roleMap[m.assignedMemberName] = [];
        roleMap[m.assignedMemberName].push(`Musician (${m.instrumentOrRole})`);
      });

      plan.volunteerDuties.forEach((v) => {
        if (v.status !== 'Unassigned') {
          if (!roleMap[v.volunteerName]) roleMap[v.volunteerName] = [];
          roleMap[v.volunteerName].push(`Volunteer (${v.dutyRole})`);
        }
      });

      Object.entries(roleMap).forEach(([person, roles]) => {
        if (roles.length > 1) {
          conflicts.push({
            id: `CONF-DUAL-${plan.id}-${person.replace(/\s+/g, '')}`,
            personName: person,
            conflictType: 'Dual Role in Same Service',
            description: `${person} is assigned to ${roles.length} roles in ${plan.serviceType}: [${roles.join(' AND ')}].`,
            serviceSlot: plan.serviceType,
            conflictingRoleA: roles[0],
            conflictingRoleB: roles[1],
            severity: 'Critical',
            suggestedResolution: `Reassign one of the duties to another team member to prevent dual booking.`,
          });
        }
      });

      // 4. M39 Declared Availability Mismatch
      plan.volunteerDuties.forEach((v) => {
        if (v.status !== 'Unassigned') {
          const profile = INITIAL_ADMIN_VOLUNTEERS.find((vol) => vol.id === v.volunteerId);
          if (profile) {
            let matches = true;
            if (plan.serviceType.includes('1st') && profile.availability !== 'Sunday 1st Service' && profile.availability !== 'Special Events') matches = false;
            if (plan.serviceType.includes('2nd') && profile.availability !== 'Sunday 2nd Service' && profile.availability !== 'Special Events') matches = false;
            if (plan.serviceType.includes('Youth') && profile.availability !== 'Sunday Youth' && profile.availability !== 'Special Events') matches = false;

            if (!matches) {
              conflicts.push({
                id: `CONF-AVAIL-${v.id}`,
                personName: v.volunteerName,
                conflictType: 'Availability Mismatch',
                description: `${v.volunteerName} is assigned to ${plan.serviceType}, but their M39 availability profile is marked strictly for "${profile.availability}".`,
                serviceSlot: plan.serviceType,
                conflictingRoleA: v.dutyRole,
                conflictingRoleB: `Declared Profile: ${profile.availability}`,
                severity: 'Warning',
                suggestedResolution: `Contact volunteer to confirm exceptional coverage or select an available volunteer.`,
              });
            }
          }
        }
      });
    });

    // 2. Overlapping Schedule Conflicts (Cross-Service)
    for (let i = 0; i < servicePlans.length; i++) {
      for (let j = i + 1; j < servicePlans.length; j++) {
        const p1 = servicePlans[i];
        const p2 = servicePlans[j];

        if (p1.serviceDate === p2.serviceDate) {
          const p1Start = parseTimeMinutes(p1.startTime);
          const p1End = parseTimeMinutes(p1.endTime);
          const p2Rehearsal = parseTimeMinutes(p2.rehearsalStartTime);
          const p2Start = parseTimeMinutes(p2.startTime);

          // Check if p1 overlaps with p2 rehearsal or start (with 15min buffer)
          const isOverlap = p1End + 15 > p2Rehearsal && p2Start >= p1Start;

          if (isOverlap) {
            // Find common participants
            const p1People = new Set([
              ...p1.musicians.map((m) => m.assignedMemberName),
              ...p1.volunteerDuties.map((v) => v.volunteerName),
            ]);

            p2.musicians.forEach((m) => {
              if (p1People.has(m.assignedMemberName)) {
                conflicts.push({
                  id: `CONF-OVERLAP-${p1.id}-${p2.id}-${m.assignedMemberName.replace(/\s+/g, '')}`,
                  personName: m.assignedMemberName,
                  conflictType: 'Overlapping Schedule',
                  description: `${m.assignedMemberName} is booked in ${p1.serviceType} (ends ${p1.endTime}) which overlaps with ${p2.serviceType} rehearsal (starts ${p2.rehearsalStartTime}) without required 15min transition buffer.`,
                  serviceSlot: p1.serviceType,
                  conflictingRoleA: `${p1.serviceType} Duty`,
                  conflictingRoleB: `${p2.serviceType} Musician (${m.instrumentOrRole})`,
                  severity: 'Critical',
                  suggestedResolution: 'Adjust rehearsal schedule or assign another musician for Service 2.',
                });
              }
            });
          }
        }
      }
    }

    return conflicts;
  }, [servicePlans]);

  // Overall KPIs
  const kpis = useMemo(() => {
    const totalPlans = servicePlans.length;
    const activeMusicians = activePlan?.musicians || [];
    const confirmedMusicians = activeMusicians.filter((m) => m.status === 'Confirmed').length;
    const musicianCoveragePct = activeMusicians.length > 0 ? Math.round((confirmedMusicians / activeMusicians.length) * 100) : 0;

    const activeDuties = activePlan?.volunteerDuties || [];
    const filledDuties = activeDuties.filter((d) => d.status !== 'Unassigned').length;
    const volunteerCoveragePct = activeDuties.length > 0 ? Math.round((filledDuties / activeDuties.length) * 100) : 0;

    const setlistCount = activePlan?.setlist?.length || 0;
    const conflictCount = detectedConflicts.length;

    return {
      totalPlans,
      musicianCoveragePct,
      volunteerCoveragePct,
      setlistCount,
      conflictCount,
    };
  }, [servicePlans, activePlan, detectedConflicts]);

  // =========================================================================
  // ACTIONS & HANDLERS
  // =========================================================================

  // Helper to compute slot timings from M34 slot definitions
  const getSlotTimings = (slot: SundayServiceSlot, durationMins: number) => {
    switch (slot) {
      case '08:30 AM (1st Service)': {
        const start = '08:30 AM';
        const rehearsal = '07:45 AM';
        const startMins = 8 * 60 + 30;
        const endMins = startMins + durationMins;
        const endHour = Math.floor(endMins / 60);
        const endMin = endMins % 60;
        const endAmPm = endHour >= 12 ? 'PM' : 'AM';
        const formattedHour = endHour > 12 ? endHour - 12 : endHour === 0 ? 12 : endHour;
        const endFormatted = `${String(formattedHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')} ${endAmPm}`;
        return { startTime: start, endTime: endFormatted, rehearsalStartTime: rehearsal };
      }
      case '11:00 AM (2nd Service)': {
        const start = '11:00 AM';
        const rehearsal = '10:15 AM';
        const startMins = 11 * 60;
        const endMins = startMins + durationMins;
        const endHour = Math.floor(endMins / 60);
        const endMin = endMins % 60;
        const endAmPm = endHour >= 12 ? 'PM' : 'AM';
        const formattedHour = endHour > 12 ? endHour - 12 : endHour === 0 ? 12 : endHour;
        const endFormatted = `${String(formattedHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')} ${endAmPm}`;
        return { startTime: start, endTime: endFormatted, rehearsalStartTime: rehearsal };
      }
      case '05:00 PM (Youth Service)': {
        const start = '05:00 PM';
        const rehearsal = '04:15 PM';
        const startMins = 17 * 60;
        const endMins = startMins + durationMins;
        const endHour = Math.floor(endMins / 60);
        const endMin = endMins % 60;
        const endAmPm = endHour >= 12 ? 'PM' : 'AM';
        const formattedHour = endHour > 12 ? endHour - 12 : endHour === 0 ? 12 : endHour;
        const endFormatted = `${String(formattedHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')} ${endAmPm}`;
        return { startTime: start, endTime: endFormatted, rehearsalStartTime: rehearsal };
      }
      case '07:00 PM (Mid-Week Prayer)':
      default: {
        const start = '07:00 PM';
        const rehearsal = '06:30 PM';
        const startMins = 19 * 60;
        const endMins = startMins + durationMins;
        const endHour = Math.floor(endMins / 60);
        const endMin = endMins % 60;
        const endAmPm = endHour >= 12 ? 'PM' : 'AM';
        const formattedHour = endHour > 12 ? endHour - 12 : endHour === 0 ? 12 : endHour;
        const endFormatted = `${String(formattedHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')} ${endAmPm}`;
        return { startTime: start, endTime: endFormatted, rehearsalStartTime: rehearsal };
      }
    }
  };

  // Open Create Plan Modal
  const openCreatePlanModal = () => {
    setPlanFormData({
      serviceTitle: '',
      serviceDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      serviceType: '08:30 AM (1st Service)',
      leadPastor: 'Senior Pastor John Mark (Demo)',
      worshipLeader: 'Brother Daniel Sundaram (Demo)',
      estimatedDurationMinutes: 105,
      status: 'Draft (Sim)',
    });
    setPlanFormErrors({});
    setIsCreatePlanOpen(true);
  };

  // Mobile-exact Edit Service Information state
  const [editDetailsForm, setEditDetailsForm] = useState({
    serviceType: 'sunday_worship',
    serviceTitle: '',
    date: '',
    startTime: '10:00 AM',
    endTime: '11:00 AM',
    location: '',
    preacher: '',
    theme: '',
    bibleReference: '',
    description: '',
  });

  // Open Edit Plan Modal (Mobile-exact Edit Service Information)
  const openEditPlanModal = (planToEdit?: M41ServicePlan) => {
    const target = planToEdit || activePlan;
    if (!target) return;
    setEditingPlanTargetId(target.id);
    setEditDetailsForm({
      serviceType: target.mobileServiceType || 'sunday_worship',
      serviceTitle: target.serviceTitle || '',
      date: target.serviceDate || '',
      startTime: formatDisplayTime12h(target.startTime) || '10:00 AM',
      endTime: formatDisplayTime12h(target.endTime) || '11:00 AM',
      location: target.location || '',
      preacher: target.leadPastor || '',
      theme: target.theme || '',
      bibleReference: target.bibleReference || '',
      description: target.description || '',
    });
    setPlanFormErrors({});
    setIsEditPlanOpen(true);
  };

  // Validate Plan Form
  const validatePlanForm = () => {
    const errors: Record<string, string> = {};
    if (!planFormData.serviceTitle.trim()) {
      errors.serviceTitle = 'Service title is required.';
    }
    if (!planFormData.serviceDate.trim()) {
      errors.serviceDate = 'Service date is required.';
    }
    if (!planFormData.leadPastor.trim()) {
      errors.leadPastor = 'Lead Pastor is required.';
    }
    if (!planFormData.worshipLeader.trim()) {
      errors.worshipLeader = 'Worship Leader is required.';
    }
    if (!planFormData.estimatedDurationMinutes || planFormData.estimatedDurationMinutes < 15) {
      errors.estimatedDurationMinutes = 'Estimated duration must be at least 15 minutes.';
    }
    setPlanFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save New Service Plan
  const savePlanWithStatus = (targetStatus: ServicePlanStatus) => {
    if (!validatePlanForm()) return;

    const newId = `PLAN-2026-${Date.now().toString().slice(-4)}`;
    const timings = getSlotTimings(planFormData.serviceType, Number(planFormData.estimatedDurationMinutes));

    const newPlan: M41ServicePlan = {
      id: newId,
      demoTag: 'Simulated Service Plan (Demo)',
      serviceDate: planFormData.serviceDate,
      serviceTitle: planFormData.serviceTitle.trim(),
      serviceType: planFormData.serviceType,
      status: targetStatus,
      leadPastor: planFormData.leadPastor.trim(),
      worshipLeader: planFormData.worshipLeader.trim(),
      estimatedDurationMinutes: Number(planFormData.estimatedDurationMinutes),
      startTime: timings.startTime,
      endTime: timings.endTime,
      rehearsalStartTime: timings.rehearsalStartTime,
      runSheet: [
        {
          id: `CUE-${Date.now().toString().slice(-4)}-1`,
          segmentOrder: 1,
          startTime: timings.startTime,
          durationMinutes: 10,
          segmentTitle: 'Pre-Service Prayer & Sanctuary Welcome',
          ministerOrLeader: 'Elder Stephen (Demo)',
          mediaNotes: 'Ambient welcome slide & countdown timer',
          bandPreset: 'Acoustic Piano & Soft Strings',
        },
        {
          id: `CUE-${Date.now().toString().slice(-4)}-2`,
          segmentOrder: 2,
          startTime: '08:40 AM',
          durationMinutes: 30,
          segmentTitle: 'Praise & Worship Extravaganza',
          ministerOrLeader: planFormData.worshipLeader.trim(),
          mediaNotes: 'Bilingual lyrics display (English / Telugu)',
          bandPreset: 'Full Dynamic Band',
        },
        {
          id: `CUE-${Date.now().toString().slice(-4)}-3`,
          segmentOrder: 3,
          startTime: '09:10 AM',
          durationMinutes: 45,
          segmentTitle: 'Ministry of the Word',
          ministerOrLeader: planFormData.leadPastor.trim(),
          mediaNotes: 'Sermon title slides and scripture graphics',
          bandPreset: 'Muted',
        },
        {
          id: `CUE-${Date.now().toString().slice(-4)}-4`,
          segmentOrder: 4,
          startTime: '09:55 AM',
          durationMinutes: 10,
          segmentTitle: 'Altar Call & Benediction',
          ministerOrLeader: 'All Pastors & Elders',
          mediaNotes: 'Benediction blessing slide',
          bandPreset: 'Soft Ambient Choir Reprise',
        },
      ],
      musicians: [
        { instrumentOrRole: 'Lead Vocals', assignedMemberName: planFormData.worshipLeader.trim(), status: 'Confirmed' },
        { instrumentOrRole: 'Keys 1 (Acoustic/Grand)', assignedMemberName: 'Sister Grace Thomas (Demo)', status: 'Confirmed' },
        { instrumentOrRole: 'Drums', assignedMemberName: 'Brother Joshua Rao (Demo)', status: 'Confirmed' },
        { instrumentOrRole: 'Bass Guitar', assignedMemberName: 'Brother Caleb Paul (Demo)', status: 'Confirmed' },
        { instrumentOrRole: 'Audio/Visual FOH Engineer', assignedMemberName: 'Brother Luke Media (Demo)', status: 'Confirmed' },
      ],
      setlist: [
        { songId: 'song-1', title: 'Way Maker (Bilingual)', originalKey: 'E', transposedKey: 'E', tempoBpm: 68, language: 'English & Telugu', worshipLeader: planFormData.worshipLeader.trim() },
        { songId: 'song-4', title: 'Goodness of God', originalKey: 'A', transposedKey: 'A', tempoBpm: 63, language: 'English & Telugu', worshipLeader: planFormData.worshipLeader.trim() },
      ],
      volunteerDuties: [
        { id: `DUTY-${Date.now().toString().slice(-4)}-1`, volunteerId: 'VOL-2026-03', volunteerName: 'David K. Joseph (Demo)', department: 'Ushering & Hospitality', dutyRole: 'Main Sanctuary Lead Usher', serviceSlot: planFormData.serviceType, status: 'Confirmed', skills: ['Crowd Management', 'Sanctuary Protocol'] },
        { id: `DUTY-${Date.now().toString().slice(-4)}-2`, volunteerId: 'VOL-2026-01', volunteerName: 'Jonathan Samuel (Demo)', department: 'Worship Choir & Media Audio/Visual', dutyRole: 'Live Broadcast Switcher', serviceSlot: planFormData.serviceType, status: 'Confirmed', skills: ['Sound Engineering', 'Digital Mixing Console'] },
      ],
      assignedTeamsSummary: {
        usheringCount: 12,
        mediaAvCount: 5,
        hospitalityCount: 6,
        childrenMinistryCount: 8,
      },
    };

    const nextPlans = [newPlan, ...servicePlans];
    persistPlans(nextPlans);
    setSelectedPlanId(newId);
    setIsCreatePlanOpen(false);
    showToast(
      targetStatus === 'Draft (Sim)'
        ? `Saved service plan as Draft: "${newPlan.serviceTitle}"`
        : `Published new service plan: "${newPlan.serviceTitle}"`
    );
  };

  const handleSaveCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    savePlanWithStatus('Confirmed (Sim)');
  };

  // Save Edit Service Information (Mobile-exact fields & Firestore persistence)
  const handleSaveEditPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDetailsForm.serviceTitle.trim()) {
      setPlanFormErrors({ serviceTitle: 'Service title is required.' });
      return;
    }

    const targetId = editingPlanTargetId || activePlan?.id;
    if (!targetId) return;

    const nextPlans = servicePlans.map((p) => {
      if (p.id === targetId) {
        return {
          ...p,
          mobileServiceType: editDetailsForm.serviceType,
          serviceTitle: editDetailsForm.serviceTitle.trim(),
          serviceDate: editDetailsForm.date || p.serviceDate,
          startTime: editDetailsForm.startTime.trim() || p.startTime,
          endTime: editDetailsForm.endTime.trim() || p.endTime,
          location: editDetailsForm.location.trim(),
          leadPastor: editDetailsForm.preacher.trim(),
          theme: editDetailsForm.theme.trim(),
          bibleReference: editDetailsForm.bibleReference.trim(),
          description: editDetailsForm.description.trim(),
        };
      }
      return p;
    });

    persistPlans(nextPlans);
    // Also persist exact mobile schema fields on the Firestore doc
    try {
      const batch = writeBatch(db);
      const docRef = doc(db, 'Rhema Church', 'rhema', 'servicePlans', targetId);
      batch.set(
        docRef,
        {
          serviceType: editDetailsForm.serviceType,
          mobileServiceType: editDetailsForm.serviceType,
          serviceTitle: editDetailsForm.serviceTitle.trim(),
          date: editDetailsForm.date,
          serviceDate: editDetailsForm.date,
          startTime: editDetailsForm.startTime.trim(),
          endTime: editDetailsForm.endTime.trim(),
          location: editDetailsForm.location.trim(),
          preacher: editDetailsForm.preacher.trim(),
          leadPastor: editDetailsForm.preacher.trim(),
          theme: editDetailsForm.theme.trim(),
          bibleReference: editDetailsForm.bibleReference.trim(),
          description: editDetailsForm.description.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      batch.commit().catch(() => {});
    } catch {
      // ignore if offline
    }

    setIsEditPlanOpen(false);
    setEditingPlanTargetId(null);
    showToast(`Updated service information for "${editDetailsForm.serviceTitle.trim()}"`);
  };

  // Duplicate Active Service Plan
  const handleDuplicatePlan = () => {
    if (!activePlan) return;
    const newId = `PLAN-2026-${Date.now().toString().slice(-4)}`;
    const duplicated: M41ServicePlan = {
      ...activePlan,
      id: newId,
      serviceTitle: `${activePlan.serviceTitle} (Copy)`,
      status: 'Draft (Sim)',
      runSheet: activePlan.runSheet.map((c) => ({ ...c, id: `CUE-${Date.now().toString().slice(-4)}-${c.segmentOrder}` })),
      volunteerDuties: activePlan.volunteerDuties.map((v) => ({ ...v, id: `DUTY-${Date.now().toString().slice(-4)}-${v.id}` })),
    };

    const nextPlans = [duplicated, ...servicePlans];
    persistPlans(nextPlans);
    setSelectedPlanId(newId);
    showToast(`Duplicated plan as "${duplicated.serviceTitle}" (Simulated)`);
  };

  // Delete Plan
  const handleConfirmDeletePlan = async () => {
    if (!deletingPlanId) return;
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'servicePlans', deletingPlanId));
    } catch (err) {
      console.error('[AdminServicePlannerPage] Delete error:', err);
    }
    const nextPlans = servicePlans.filter((p) => p.id !== deletingPlanId);
    if (nextPlans.length === 0) {
      showToast('Cannot delete all service plans. Maintaining at least one plan.');
      setDeletingPlanId(null);
      return;
    }
    setServicePlans(nextPlans);
    setSelectedPlanId(nextPlans[0].id);
    setDeletingPlanId(null);
    showToast('Service Plan Deleted');
  };

  // Update Musician Confirmation Status
  const handleToggleMusicianStatus = (roleName: string, newStatus: 'Confirmed' | 'Tentative' | 'Declined') => {
    if (!activePlan) return;
    const updatedMusicians = activePlan.musicians.map((m) => {
      if (m.instrumentOrRole === roleName) {
        return { ...m, status: newStatus };
      }
      return m;
    });

    const updatedPlan: M41ServicePlan = { ...activePlan, musicians: updatedMusicians };
    const nextPlans = servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p));
    persistPlans(nextPlans);
    showToast(`Updated ${roleName} to "${newStatus}" (Simulated)`);
  };

  // Setlist Reordering & Removal
  const handleMoveSong = (index: number, direction: 'up' | 'down') => {
    if (!activePlan) return;
    const nextSetlist = [...activePlan.setlist];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= nextSetlist.length) return;

    const temp = nextSetlist[index];
    nextSetlist[index] = nextSetlist[targetIdx];
    nextSetlist[targetIdx] = temp;

    const updatedPlan: M41ServicePlan = { ...activePlan, setlist: nextSetlist };
    const nextPlans = servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p));
    persistPlans(nextPlans);
  };

  const handleRemoveSong = (songId: string) => {
    if (!activePlan) return;
    const nextSetlist = activePlan.setlist.filter((s) => s.songId !== songId);
    const updatedPlan: M41ServicePlan = { ...activePlan, setlist: nextSetlist };
    const nextPlans = servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p));
    persistPlans(nextPlans);
    showToast('Song removed from setlist (Simulated)');
  };

  const handleTransposeSong = (songId: string, newKey: string) => {
    if (!activePlan) return;
    const nextSetlist = activePlan.setlist.map((s) => {
      if (s.songId === songId) {
        return { ...s, transposedKey: newKey };
      }
      return s;
    });
    const updatedPlan: M41ServicePlan = { ...activePlan, setlist: nextSetlist };
    const nextPlans = servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p));
    persistPlans(nextPlans);
    showToast(`Transposed key to "${newKey}" (Simulated)`);
  };

  const handleAddSongToSetlist = () => {
    if (!activePlan) return;
    const songMaster = INITIAL_ADMIN_SONGS.find((s) => s.id === selectedSongToAddId);
    if (!songMaster) return;

    const newItem: ServicePlanSetlistItem = {
      songId: songMaster.id,
      title: songMaster.title,
      originalKey: songMaster.musicalKey,
      transposedKey: songKeyOverride || songMaster.musicalKey,
      tempoBpm: songMaster.tempoBpm,
      language: 'English & Telugu',
      worshipLeader: activePlan.worshipLeader,
    };

    const nextSetlist = [...activePlan.setlist, newItem];
    const updatedPlan: M41ServicePlan = { ...activePlan, setlist: nextSetlist };
    const nextPlans = servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p));
    persistPlans(nextPlans);
    setIsAddSongModalOpen(false);
    showToast(`Added "${songMaster.title}" to setlist (Simulated)`);
  };

  // Volunteer Reassignment
  const handleConfirmVolunteerReassignment = () => {
    if (!activePlan || !editingDuty) return;
    const volRecord = INITIAL_ADMIN_VOLUNTEERS.find((v) => v.id === selectedReplacementVolId);
    if (!volRecord) return;

    const nextDuties = activePlan.volunteerDuties.map((d) => {
      if (d.id === editingDuty.id) {
        return {
          ...d,
          volunteerId: volRecord.id,
          volunteerName: volRecord.volunteerName,
          status: 'Confirmed' as const,
          skills: volRecord.skills,
        };
      }
      return d;
    });

    const updatedPlan: M41ServicePlan = { ...activePlan, volunteerDuties: nextDuties };
    const nextPlans = servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p));
    persistPlans(nextPlans);
    setEditingDuty(null);
    showToast(`Assigned ${volRecord.volunteerName} to ${editingDuty.dutyRole} (Simulated)`);
  };

  // Run Sheet Activity Addition / Edit / Reorder / Delete (Mobile Order Builder Parity)
  const openAddActivityModal = () => {
    setEditingCueId(null);
    setNewCueData({
      segmentTitle: '',
      category: 'preparation',
      startTime: activePlan?.startTime || '10:00 AM',
      endTime: '10:15 AM',
      durationMinutes: 15,
      ministerOrLeader: '',
      mediaNotes: '',
      bandPreset: 'Full Dynamic Band',
    });
    setIsAddCueModalOpen(true);
  };

  const openEditActivityModal = (cue: MobileCompatRunSheetCue) => {
    setEditingCueId(cue.id);
    setNewCueData({
      segmentTitle: cue.program || cue.segmentTitle || '',
      category: cue.category || 'preparation',
      startTime: cue.startTime || '10:00 AM',
      endTime: cue.endTime || '',
      durationMinutes: Number(cue.durationMinutes || 10),
      ministerOrLeader: cue.responsiblePerson || cue.ministerOrLeader || '',
      mediaNotes: cue.instructions || cue.mediaNotes || '',
      bandPreset: cue.bandPreset || 'Standard',
    });
    setIsAddCueModalOpen(true);
  };

  const handleSaveActivityCue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !newCueData.segmentTitle.trim()) return;

    let nextRunSheet: MobileCompatRunSheetCue[];
    if (editingCueId) {
      nextRunSheet = activePlan.runSheet.map((c) =>
        c.id === editingCueId
          ? {
              ...c,
              segmentTitle: newCueData.segmentTitle.trim(),
              program: newCueData.segmentTitle.trim(),
              category: newCueData.category,
              startTime: newCueData.startTime.trim() || c.startTime,
              endTime: newCueData.endTime.trim(),
              durationMinutes: Number(newCueData.durationMinutes) || 10,
              ministerOrLeader: newCueData.ministerOrLeader.trim() || 'Assigned Team',
              responsiblePerson: newCueData.ministerOrLeader.trim() || 'Assigned Team',
              mediaNotes: newCueData.mediaNotes.trim(),
              instructions: newCueData.mediaNotes.trim(),
              bandPreset: newCueData.bandPreset.trim() || 'Standard',
            }
          : c
      );
      showToast(`Updated activity "${newCueData.segmentTitle.trim()}"`);
    } else {
      const nextOrder = activePlan.runSheet.length + 1;
      const newCue: MobileCompatRunSheetCue = {
        id: `CUE-${Date.now().toString().slice(-4)}`,
        segmentOrder: nextOrder,
        order: nextOrder,
        startTime: newCueData.startTime.trim() || '10:00 AM',
        endTime: newCueData.endTime.trim(),
        durationMinutes: Number(newCueData.durationMinutes) || 10,
        segmentTitle: newCueData.segmentTitle.trim(),
        program: newCueData.segmentTitle.trim(),
        category: newCueData.category,
        ministerOrLeader: newCueData.ministerOrLeader.trim() || 'Assigned Team',
        responsiblePerson: newCueData.ministerOrLeader.trim() || 'Assigned Team',
        mediaNotes: newCueData.mediaNotes.trim(),
        instructions: newCueData.mediaNotes.trim(),
        bandPreset: newCueData.bandPreset.trim() || 'Standard',
      };
      nextRunSheet = [...activePlan.runSheet, newCue];
      showToast(`Added activity "${newCue.segmentTitle}" to Order of Service`);
    }

    const updatedPlan: M41ServicePlan = { ...activePlan, runSheet: nextRunSheet };
    persistPlans(servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p)));
    setIsAddCueModalOpen(false);
    setEditingCueId(null);
  };

  const handleMoveActivity = (index: number, direction: 'up' | 'down') => {
    if (!activePlan) return;
    const list = [...activePlan.runSheet];
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    const reindexed = list.map((item, idx) => ({
      ...item,
      segmentOrder: idx + 1,
      order: idx + 1,
    }));
    const updatedPlan: M41ServicePlan = { ...activePlan, runSheet: reindexed };
    persistPlans(servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p)));
  };

  const handleDeleteActivity = (cueId: string, label: string) => {
    if (!activePlan) return;
    const filtered = activePlan.runSheet
      .filter((c) => c.id !== cueId)
      .map((item, idx) => ({ ...item, segmentOrder: idx + 1, order: idx + 1 }));
    const updatedPlan: M41ServicePlan = { ...activePlan, runSheet: filtered };
    persistPlans(servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p)));
    showToast(`Removed "${label}" from Order of Service`);
  };

  const handlePublishActiveService = () => {
    if (!activePlan) return;
    const updatedPlan: M41ServicePlan = {
      ...activePlan,
      status: 'Confirmed (Sim)',
      rawStatus: 'published',
    };
    persistPlans(servicePlans.map((p) => (p.id === activePlan.id ? updatedPlan : p)));
    showToast(`Published "${activePlan.serviceTitle}" & notified teams!`);
  };

  // Mobile-exact Print Run-Sheet Generator (isolated iframe print — never prints web sidebar/UI)
  const handlePrintServiceSheet = () => {
    if (!activePlan || typeof window === 'undefined' || typeof document === 'undefined') return;

    const escapeHtml = (val?: string | number | null): string =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const formattedDate = formatServiceDateDisplay(activePlan.serviceDate) || 'Worship Service';
    const formattedStartTime = formatDisplayTime12h(activePlan.startTime);
    const formattedEndTime = formatDisplayTime12h(activePlan.endTime);
    const runSheetItems = activePlan.runSheet || [];
    const setlistItems = activePlan.setlist || [];
    const volunteerDuties = activePlan.volunteerDuties || [];

    const assignmentsList: Array<{ roleTitle: string; memberName: string }> = [];
    if (activePlan.leadPastor) {
      assignmentsList.push({ roleTitle: 'Preacher / Lead Pastor', memberName: activePlan.leadPastor });
    }
    if (activePlan.worshipLeader) {
      assignmentsList.push({ roleTitle: 'Worship Leader', memberName: activePlan.worshipLeader });
    }
    volunteerDuties.forEach((d) => {
      if (d.volunteerName) {
        assignmentsList.push({ roleTitle: d.dutyRole || d.department, memberName: d.volunteerName });
      }
    });

    const runSheetRows = runSheetItems
      .map((item, idx) => {
        const title = item.program || item.segmentTitle || 'Activity';
        const assigned = item.responsiblePerson || item.ministerOrLeader;
        const notes = item.instructions || item.mediaNotes;
        const cat = (item.category || getActivityCategoryMeta('', title).label).replace(/_/g, ' ');
        const sTime = formatDisplayTime12h(item.startTime);
        const eTime = formatDisplayTime12h(item.endTime);
        return `
      <tr>
        <td style="text-align: center; font-weight: 700; width: 32px; color: #64748B;">${item.order || item.segmentOrder || idx + 1}</td>
        <td style="white-space: nowrap; font-weight: 700; width: 130px; color: #0F172A; font-variant-numeric: tabular-nums;">
          ${escapeHtml(eTime ? `${sTime} - ${eTime}` : sTime)}
        </td>
        <td>
          <div style="font-weight: 700; font-size: 13px; color: #0F172A;">${escapeHtml(title)}</div>
          ${notes ? `<div style="font-size: 10.5px; color: #64748B; margin-top: 2px; font-style: italic;">• ${escapeHtml(notes)}</div>` : ''}
        </td>
        <td style="width: 105px;">
          <span class="cat-badge">${escapeHtml(cat)}</span>
        </td>
        <td style="text-align: center; font-weight: 700; width: 45px; color: #475569;">${item.durationMinutes || 0}m</td>
        <td style="font-weight: 700; color: #1E392A; width: 160px;">
          ${assigned ? escapeHtml(assigned) : '<span style="color:#94A3B8; font-weight: normal;">Unassigned</span>'}
        </td>
        <td style="font-size: 11px; color: #475569; width: 110px;">${escapeHtml(item.supportingTeam || '-')}</td>
      </tr>`;
      })
      .join('');

    const setlistRows = setlistItems
      .map(
        (s, idx) => `
      <tr>
        <td style="text-align: center; font-weight: 700; width: 32px; color: #64748B;">${idx + 1}</td>
        <td>
          <div style="font-weight: 700; font-size: 13px; color: #0F172A;">${escapeHtml(s.title)}</div>
        </td>
        <td style="text-align: center; width: 65px;">
          <span class="key-badge">Key ${escapeHtml(s.transposedKey || s.originalKey || 'G')}</span>
        </td>
        <td style="text-align: center; font-weight: 700; width: 65px; color: #475569;">${s.tempoBpm ? `${s.tempoBpm} BPM` : '120'}</td>
        <td style="text-align: center; width: 65px; color: #475569;">${escapeHtml(s.language || 'Bilingual')}</td>
        <td style="font-weight: 700; color: #1E392A; width: 140px;">${escapeHtml(s.worshipLeader || activePlan.worshipLeader || 'Worship Leader')}</td>
      </tr>`
      )
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(activePlan.serviceTitle)} - Service Run-Sheet</title>
        <style>
          @page { size: A4 portrait; margin: 12mm 10mm; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #0F172A;
            margin: 0;
            padding: 0;
            font-size: 11.5px;
            line-height: 1.4;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #1E293B;
            padding-bottom: 8px;
            margin-bottom: 12px;
          }
          .church-name {
            font-size: 18px;
            font-weight: 900;
            letter-spacing: 0.8px;
            color: #1E293B;
            text-transform: uppercase;
            margin-bottom: 3px;
          }
          .doc-title {
            font-size: 11.5px;
            font-weight: 800;
            color: #2E6B4F;
            letter-spacing: 0.8px;
            text-transform: uppercase;
          }
          .service-meta-grid {
            display: flex;
            justify-content: space-between;
            background: #F8FAFC;
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 10px 14px;
            margin-bottom: 14px;
            font-size: 11px;
            gap: 16px;
          }
          .meta-col { flex: 1; min-width: 0; }
          .meta-item { margin: 3px 0; }
          .meta-label {
            font-weight: 700;
            color: #64748B;
            font-size: 9.5px;
            text-transform: uppercase;
            letter-spacing: 0.4px;
          }
          .meta-val { font-weight: 800; color: #0F172A; }
          .section-heading {
            font-size: 11px;
            font-weight: 800;
            color: #1E293B;
            text-transform: uppercase;
            letter-spacing: 0.6px;
            border-left: 3.5px solid #2E6B4F;
            padding-left: 8px;
            margin: 14px 0 8px 0;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
            font-size: 11px;
            page-break-inside: auto;
          }
          thead { display: table-header-group; }
          tr { page-break-inside: avoid; }
          th {
            background: #1E293B;
            color: #FFFFFF;
            font-weight: 800;
            text-align: left;
            padding: 7px 8px;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.4px;
          }
          td {
            padding: 6px 8px;
            border-bottom: 1px solid #E2E8F0;
            vertical-align: middle;
          }
          tr:nth-child(even) td { background-color: #F8FAFC; }
          .cat-badge {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 9.5px;
            font-weight: 700;
            text-transform: uppercase;
            background: #F1F5F9;
            color: #475569;
            border: 1px solid #E2E8F0;
            white-space: nowrap;
          }
          .key-badge {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 10px;
            font-weight: 800;
            background: #EFF6FF;
            color: #1D4ED8;
            border: 1px solid #BFDBFE;
          }
          .assignments-grid {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-bottom: 14px;
          }
          .assignment-item {
            background: #F8FAFC;
            border: 1px solid #E2E8F0;
            border-radius: 6px;
            padding: 6px 10px;
            min-width: 130px;
            flex: 1;
          }
          .assignment-role {
            font-size: 9.5px;
            font-weight: 700;
            color: #64748B;
            text-transform: uppercase;
            letter-spacing: 0.3px;
          }
          .assignment-name {
            font-size: 11.5px;
            font-weight: 800;
            color: #0F172A;
            margin-top: 1px;
          }
          .notes-box {
            background: #FFFBEB;
            border: 1px solid #FDE68A;
            border-radius: 6px;
            padding: 9px 12px;
            margin-top: 10px;
            font-size: 11px;
          }
          .footer {
            text-align: center;
            font-size: 9px;
            color: #94A3B8;
            margin-top: 16px;
            border-top: 1px solid #E2E8F0;
            padding-top: 6px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="church-name">Rhema Christian Ministry</div>
          <div class="doc-title">ORDER OF WORSHIP &amp; SERVICE RUN-SHEET</div>
        </div>

        <div class="service-meta-grid">
          <div class="meta-col">
            <div class="meta-item"><span class="meta-label">SERVICE:</span> <span class="meta-val">${escapeHtml(activePlan.serviceTitle)}</span></div>
            <div class="meta-item"><span class="meta-label">DATE &amp; TIME:</span> <span class="meta-val">${escapeHtml(formattedDate)} · ${escapeHtml(formattedStartTime)}${formattedEndTime ? ` - ${escapeHtml(formattedEndTime)}` : ''} (${totalRunSheetMinutes || activePlan.estimatedDurationMinutes || 120}m)</span></div>
            <div class="meta-item"><span class="meta-label">LOCATION:</span> <span class="meta-val">${escapeHtml(activePlan.location || 'Church Sanctuary')}</span></div>
          </div>
          <div class="meta-col">
            <div class="meta-item"><span class="meta-label">PREACHER:</span> <span class="meta-val">${escapeHtml(activePlan.leadPastor || 'Pastor')}</span></div>
            ${activePlan.theme ? `<div class="meta-item"><span class="meta-label">THEME:</span> <span class="meta-val">&ldquo;${escapeHtml(activePlan.theme)}&rdquo;</span></div>` : ''}
            ${activePlan.bibleReference ? `<div class="meta-item"><span class="meta-label">SCRIPTURE:</span> <span class="meta-val">${escapeHtml(activePlan.bibleReference)}</span></div>` : ''}
          </div>
        </div>

        ${
          assignmentsList.length > 0
            ? `
          <div class="section-heading">MINISTRY RESPONSIBILITIES</div>
          <div class="assignments-grid">
            ${assignmentsList
              .map(
                (a) => `
              <div class="assignment-item">
                <div class="assignment-role">${escapeHtml(a.roleTitle)}</div>
                <div class="assignment-name">${escapeHtml(a.memberName)}</div>
              </div>
            `
              )
              .join('')}
          </div>`
            : ''
        }

        <div class="section-heading">CHRONOLOGICAL RUN-SHEET TIMELINE (${runSheetItems.length} SEGMENTS)</div>
        <table>
          <thead>
            <tr>
              <th style="width: 32px; text-align: center;">#</th>
              <th style="width: 130px;">Time</th>
              <th>Program / Segment</th>
              <th style="width: 105px;">Category</th>
              <th style="width: 45px; text-align: center;">Dur</th>
              <th style="width: 160px;">Assigned Minister</th>
              <th style="width: 110px;">Ministry Team</th>
            </tr>
          </thead>
          <tbody>
            ${runSheetRows || '<tr><td colspan="7" style="text-align: center; color: #94A3B8; padding: 14px;">No activities scheduled</td></tr>'}
          </tbody>
        </table>

        ${
          setlistItems.length > 0
            ? `
          <div class="section-heading">WORSHIP SETLIST (${setlistItems.length} SONGS)</div>
          <table>
            <thead>
              <tr>
                <th style="width: 32px; text-align: center;">#</th>
                <th>Song Title</th>
                <th style="text-align: center; width: 65px;">Key</th>
                <th style="text-align: center; width: 65px;">BPM</th>
                <th style="text-align: center; width: 65px;">Language</th>
                <th style="width: 140px;">Song Leader</th>
              </tr>
            </thead>
            <tbody>
              ${setlistRows}
            </tbody>
          </table>`
            : ''
        }

        ${
          activePlan.description
            ? `
          <div class="notes-box">
            <strong style="color: #92400E; text-transform: uppercase; font-size: 10.5px;">Director &amp; Sound Booth Notes:</strong><br/>
            <span style="color: #451A03; margin-top: 2px; display: inline-block;">${escapeHtml(activePlan.description)}</span>
          </div>`
            : ''
        }

        <div class="footer">
          Generated automatically by Rhema Service Roster &amp; Worship Operations Management System · ${escapeHtml(new Date().toLocaleString())}
        </div>
      </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    const cleanup = () => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    iframe.contentWindow.onafterprint = cleanup;
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(cleanup, 60000);
    }, 120);
  };

  return (
    <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
      <AdminNavigationShell>
        <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-5 min-h-screen bg-[#F8F9FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
          {/* Top Header Bar matching mobile Service Roster */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Link
                href="/admin"
                className="w-10 h-10 rounded-full border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Back to Admin Dashboard"
              >
                <ArrowLeft size={18} />
              </Link>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-serif">
                  Service Roster
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openCreatePlanModal}
                className="px-4 py-2 rounded-full bg-slate-950 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Plus size={15} />
                <span>New Service</span>
              </button>
            </div>
          </div>

          {/* Toast Notification */}
          {toastMessage && (
            <div className="fixed bottom-6 right-6 z-50 bg-[#1E6F43] text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 text-xs font-semibold border border-emerald-400/40 animate-fade-in">
              <CheckCircle2 size={16} />
              <span>{toastMessage}</span>
            </div>
          )}

          {/* ─── Navigation Tabs (Exact Mobile Structure: Services, Order Builder, Setlist, Assignments, Ministry Teams, Verified Skills, Templates, Attendance, Analytics) ─── */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'overview'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarDays size={14} />
              <span>Services ({servicePlans.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('runsheet')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'runsheet'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers size={14} />
              <span>Order Builder ({activePlan?.runSheet?.length || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('band-setlist')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'band-setlist'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Music size={14} />
              <span>Worship Setlist ({activePlan?.setlist?.length || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('volunteers')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'volunteers'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ListOrdered size={14} />
              <span>Assignments ({activePlan?.volunteerDuties?.length || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('teams')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'teams'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users size={14} />
              <span>Ministry Teams ({MINISTRY_TEAMS_DATA.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('skills')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'skills'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles size={14} />
              <span>Verified Skills ({MEMBER_SKILLS_DATA.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'templates'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText size={14} />
              <span>Templates ({SERVICE_TEMPLATES_DATA.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'attendance'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserCheck size={14} />
              <span>Volunteer Attendance</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shrink-0 transition-all ${
                activeTab === 'analytics'
                  ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart2 size={14} />
              <span>Roster Analytics ({detectedConflicts.length})</span>
            </button>
          </div>

          {/* Search Service Operations Bar (Matches Mobile Service Roster) */}
          {activeTab !== 'overview' && (
            <div className="relative">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search service operations..."
                className="w-full pl-11 pr-9 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/15 dark:focus:ring-white/20 shadow-2xs"
              />
              {serviceSearch && (
                <button
                  type="button"
                  onClick={() => setServiceSearch('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          )}

          {/* SELECTED SERVICE Card (Exact Mobile Order Builder Parity with Web Alignment) */}
          {activeTab !== 'overview' && activeTab !== 'analytics' && activePlan && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3.5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                      SELECTED SERVICE
                    </span>
                    {servicePlans.length > 1 && (
                      <select
                        value={selectedPlanId}
                        onChange={(e) => setSelectedPlanId(e.target.value)}
                        aria-label="Switch selected service"
                        className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 rounded-lg px-2 py-0.5 focus:outline-none"
                      >
                        {servicePlans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.serviceDate} · {p.serviceTitle}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {activePlan.serviceTitle}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-0.5">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Calendar size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{formatServiceDateDisplay(activePlan.serviceDate)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <Clock size={14} className="text-amber-500 shrink-0" />
                      <span>
                        {formatDisplayTime12h(activePlan.startTime)}
                        {activePlan.endTime ? ` - ${formatDisplayTime12h(activePlan.endTime)}` : ''}
                      </span>
                    </span>
                    {activePlan.location && (
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <MapPin size={14} className="text-rose-500 shrink-0" />
                        <span>{activePlan.location}</span>
                      </span>
                    )}
                  </div>

                  {activePlan.theme && (
                    <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 pt-0.5">
                      <BookOpen size={13} />
                      <span>
                        Theme: &ldquo;{activePlan.theme}&rdquo;
                        {activePlan.bibleReference ? ` (${activePlan.bibleReference})` : ''}
                      </span>
                    </div>
                  )}
                </div>

                {/* Top Right 4 Icon Actions matching Mobile */}
                <div className="flex items-center gap-2 shrink-0 self-start">
                  <button
                    type="button"
                    onClick={() => openEditPlanModal(activePlan)}
                    title="Edit Service Details"
                    className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => showToast(`Saved "${activePlan.serviceTitle}" layout as reusable template.`)}
                    title="Save as Template"
                    className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Bookmark size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={handleDuplicatePlan}
                    title="Duplicate Service Plan"
                    className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Copy size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingPlanId(activePlan.id)}
                    title="Delete Service"
                    className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {/* Status Bar + Print Sheet / Publish */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
                    STATUS:
                  </span>
                  {(() => {
                    const st = String(activePlan.rawStatus || activePlan.status || '').toLowerCase();
                    const isPub = st === 'published' || st.includes('confirm');
                    const isDraft = st.includes('draft');
                    return (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider border ${
                          isPub
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                            : isDraft
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60'
                        }`}
                      >
                        {isPub ? 'PUBLISHED' : isDraft ? 'DRAFT' : activePlan.status}
                      </span>
                    );
                  })()}
                </div>

                <div className="flex items-center gap-2">
                  {String(activePlan.rawStatus || activePlan.status || '').toLowerCase().includes('draft') && (
                    <button
                      type="button"
                      onClick={handlePublishActiveService}
                      className="px-3.5 py-1.5 rounded-xl bg-[#1E6F43] hover:bg-[#175835] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Send size={13} />
                      <span>Publish Service</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePrintServiceSheet}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Printer size={13} />
                    <span>Print Sheet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLiveStageHudOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Radio size={13} className="text-emerald-400" />
                    <span className="hidden sm:inline">Stage HUD</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 1: SERVICES LIST (Matching Image 1 mobile screen)                      */}
          {/* ========================================================================= */}
          
          {/* ========================================================================= */}
          {/* TAB: MINISTRY TEAMS (Exact Mobile Matching)                               */}
          {/* ========================================================================= */}
          {activeTab === 'teams' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-serif">Ministry Teams Directory</h3>
                  <p className="text-xs text-slate-500">Connected to Volunteer Management and Job Circle</p>
                </div>
                <span className="text-xs font-bold px-3 py-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 rounded-full">
                  {MINISTRY_TEAMS_DATA.length} Active Teams
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {MINISTRY_TEAMS_DATA.map((team) => (
                  <div key={team.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 hover:border-slate-300 dark:hover:border-slate-700 transition-all">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-3.5 h-3.5 rounded-full ${team.color}`} />
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">{team.name}</h4>
                      </div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {team.activeRosterCount} on duty
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">{team.description}</p>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span>Lead: <strong className="text-slate-900 dark:text-white">{team.leaderName}</strong></span>
                      <span>{team.totalMembers} Volunteers</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: VERIFIED SKILLS (Exact Mobile Matching)                              */}
          {/* ========================================================================= */}
          {activeTab === 'skills' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-serif">Verified Skills Registry</h3>
                  <p className="text-xs text-slate-500">Qualifications &amp; competencies verified for Sunday worship service slots</p>
                </div>
                <span className="text-xs font-bold px-3 py-1 bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 rounded-full">
                  {MEMBER_SKILLS_DATA.length} Verified
                </span>
              </div>

              <div className="md:bg-white md:dark:bg-slate-900 md:border md:border-slate-200 md:dark:border-slate-800 md:rounded-2xl overflow-hidden md:shadow-sm">
                {/* Mobile Skills Cards (< md) */}
                <div className="md:hidden space-y-2.5">
                  {MEMBER_SKILLS_DATA.map((row) => (
                    <div
                      key={`mob-skill-${row.id}`}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-2xs flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                          {row.memberName.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {row.memberName}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {row.primarySkill} · {row.department}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <span className="px-2 py-0.5 rounded text-[9.5px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 block">
                          {row.proficiency}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 block">
                          {row.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Member Name</th>
                        <th className="py-3 px-4">Ministry Team</th>
                        <th className="py-3 px-4">Verified Competency</th>
                        <th className="py-3 px-4">Proficiency</th>
                        <th className="py-3 px-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 font-medium">
                      {MEMBER_SKILLS_DATA.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-300">
                              {row.memberName.charAt(0)}
                            </div>
                            <span>{row.memberName}</span>
                          </td>
                          <td className="py-3 px-4">{row.department}</td>
                          <td className="py-3 px-4 text-slate-900 dark:text-white font-semibold">{row.primarySkill}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              {row.proficiency}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 flex items-center gap-1 inline-flex">
                              <CheckCircle2 size={12} />
                              <span>{row.status}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: TEMPLATES (Exact Mobile Matching)                                    */}
          {/* ========================================================================= */}
          {activeTab === 'templates' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-serif">Order of Service Templates</h3>
                  <p className="text-xs text-slate-500">Pre-built worship orders for fast weekly liturgy drafting</p>
                </div>
                <span className="text-xs font-bold px-3 py-1 bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 rounded-full">
                  {SERVICE_TEMPLATES_DATA.length} Ready Templates
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {SERVICE_TEMPLATES_DATA.map((tpl) => (
                  <div key={tpl.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {tpl.serviceType}
                        </span>
                        {tpl.isBuiltIn && (
                          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">BUILT-IN</span>
                        )}
                      </div>
                      <h4 className="font-bold text-base text-slate-900 dark:text-white">{tpl.name}</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">{tpl.description}</p>
                      <div className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 pt-1">
                        <Clock size={13} />
                        <span>Duration: ~{tpl.defaultDurationMinutes} mins · {tpl.cuesCount} Segments</span>
                      </div>

                      <div className="pt-2 space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Program Flow</span>
                        {tpl.runSheetTemplate.map((item, idx) => (
                          <div key={idx} className="text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between">
                            <span>{idx + 1}. {item.program}</span>
                            <span className="text-slate-400 text-[11px] font-mono">{item.durationMinutes}m</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        showToast(`Applied "${tpl.name}" template to active service!`);
                      }}
                      className="w-full py-2 rounded-xl bg-slate-950 text-white dark:bg-white dark:text-slate-950 font-bold text-xs hover:bg-slate-800 dark:hover:bg-slate-100 transition-all flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Copy size={13} />
                      <span>Apply to Current Service</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Search Bar */}
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  placeholder="Search services by title, preacher, date..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950 dark:focus:ring-white shadow-sm"
                />
                {serviceSearch && (
                  <button
                    type="button"
                    onClick={() => setServiceSearch('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(['ALL', 'DRAFT', 'PUBLISHED', 'COMPLETED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setServiceStatusFilter(f)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                      serviceStatusFilter === f
                        ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {/* Service Cards List */}
              {filteredPlans.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mx-auto">
                    <CalendarDays size={24} />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">No Services Found</h3>
                  <p className="text-xs text-slate-500">
                    {serviceSearch ? 'Try clearing your search query.' : 'Click "+ New Service" to schedule a service.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredPlans.map((plan) => {
                    const { day, month } = getPlanDateParts(plan.serviceDate);
                    const isDraft = plan.status.toLowerCase().includes('draft');
                    const isCompleted = plan.status.toLowerCase().includes('complete');

                    return (
                      <div
                        key={plan.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start gap-4">
                          {/* Date Badge: Rounded square box */}
                          <div className="w-14 h-14 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col items-center justify-center shrink-0">
                            <span className="text-lg font-black text-slate-900 dark:text-white leading-none">
                              {day}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                              {month}
                            </span>
                          </div>

                          {/* Right Content */}
                          <div className="flex-1 min-w-0">
                            {/* Badges */}
                            <div className="flex items-center gap-2 flex-wrap mb-1.5">
                              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide bg-amber-100/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                {getServiceTypeBadge(plan.serviceType)}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide ${
                                  isDraft
                                    ? 'bg-amber-100/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                    : isCompleted
                                    ? 'bg-blue-100/90 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                                    : 'bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                }`}
                              >
                                {isDraft ? 'DRAFT' : isCompleted ? 'COMPLETED' : 'PUBLISHED'}
                              </span>
                            </div>

                            {/* Title & Chevron */}
                            <div
                              onClick={() => {
                                setSelectedPlanId(plan.id);
                                setActiveTab('runsheet');
                              }}
                              className="flex items-center justify-between gap-2 cursor-pointer group"
                            >
                              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                {plan.serviceTitle}
                              </h3>
                              <ChevronRight size={18} className="text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-colors shrink-0" />
                            </div>

                            {/* Time & Location */}
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                              <span className="inline-flex items-center gap-1 font-medium">
                                ⏰ {plan.startTime} - {plan.endTime} ({plan.estimatedDurationMinutes}m)
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                📍 Central Sanctuary
                              </span>
                            </div>

                            {/* Horizontal Line Divider */}
                            <div className="my-3 border-t border-slate-100 dark:border-slate-800" />

                            {/* Summary info: Activities & Songs */}
                            <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1.5">
                                📋 {plan.runSheet?.length || 0} Activities
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                🎵 {plan.setlist?.length || 0} Songs
                              </span>
                            </div>

                            {/* Action Buttons Row */}
                            <div className="flex items-center gap-2 mt-3 pt-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditPlanModal(plan);
                                }}
                                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                              >
                                <Edit3 size={13} />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPlanId(plan.id);
                                  setActiveTab('runsheet');
                                }}
                                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                              >
                                <Layers size={13} />
                                <span>Order Builder</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingPlanId(plan.id);
                                }}
                                className="px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: ORDER BUILDER (Exact Mobile Order of Service Card Layout)          */}
          {/* ========================================================================= */}
          {activeTab === 'runsheet' && (
            <div className="space-y-4">
              {/* Overrun Warning Banner */}
              {isRunSheetOvertime && (
                <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-500/50 rounded-2xl p-4 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200 shadow-xs">
                  <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <span className="font-bold">Timeline Overrun Alert: </span>
                    Total Order of Service runtime ({totalRunSheetMinutes} mins) exceeds planned duration ({activePlan?.estimatedDurationMinutes} mins).
                  </div>
                </div>
              )}

              {/* Order of Service Section Header (Matches Mobile Screenshot) */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Order of Service
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {activePlan?.runSheet?.length || 0} items &middot; Total {totalRunSheetMinutes} minutes
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openAddActivityModal}
                  className="px-4 py-2 rounded-full bg-slate-950 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Add Activity</span>
                </button>
              </div>

              {/* Order of Service Cards (Responsive Clean Cards matching Mobile 1:1) */}
              {(() => {
                const q = serviceSearch.trim().toLowerCase();
                const items = (activePlan?.runSheet || []).filter((cue) => {
                  if (!q) return true;
                  const title = (cue.program || cue.segmentTitle || '').toLowerCase();
                  const person = (cue.responsiblePerson || cue.ministerOrLeader || '').toLowerCase();
                  const cat = (cue.category || '').toLowerCase();
                  return title.includes(q) || person.includes(q) || cat.includes(q);
                });

                if (items.length === 0) {
                  return (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center space-y-3 shadow-xs">
                      <Layers size={32} className="mx-auto text-slate-400" />
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                        No Activities Added Yet
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                        Build your Order of Service by adding worship, prayer, sermon, and announcement items.
                      </p>
                      <button
                        type="button"
                        onClick={openAddActivityModal}
                        className="px-4 py-2 rounded-full bg-slate-950 text-white dark:bg-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Add Activity</span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3">
                    {items.map((cue, idx) => {
                      const title = cue.program || cue.segmentTitle || 'Activity';
                      const assigned = cue.responsiblePerson || cue.ministerOrLeader || 'Assigned Team';
                      const notes = cue.instructions || cue.mediaNotes || '';
                      const catMeta = getActivityCategoryMeta(cue.category, title);

                      return (
                        <div
                          key={`${cue.id}-${idx}`}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all flex items-center gap-3 sm:gap-4"
                        >
                          {/* Reorder Controls Column */}
                          <div className="flex flex-col items-center justify-center gap-0.5 w-7 shrink-0 select-none">
                            <button
                              type="button"
                              disabled={idx === 0 || Boolean(q)}
                              onClick={() => handleMoveActivity(idx, 'up')}
                              className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-default"
                              title="Move Up"
                            >
                              <ChevronUp size={16} />
                            </button>
                            <span className="text-xs font-extrabold text-slate-400 dark:text-slate-500">
                              {cue.order || cue.segmentOrder || idx + 1}
                            </span>
                            <button
                              type="button"
                              disabled={idx === items.length - 1 || Boolean(q)}
                              onClick={() => handleMoveActivity(idx, 'down')}
                              className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-20 cursor-pointer disabled:cursor-default"
                              title="Move Down"
                            >
                              <ChevronDown size={16} />
                            </button>
                          </div>

                          {/* Center Details Column */}
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider uppercase ${catMeta.bg} ${catMeta.text}`}
                              >
                                {catMeta.label}
                              </span>

                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                                <Clock size={11} className="text-slate-400 shrink-0" />
                                <span>
                                  {formatDisplayTime12h(cue.startTime)}
                                  {cue.endTime ? ` - ${formatDisplayTime12h(cue.endTime)}` : ''} ({cue.durationMinutes}m)
                                </span>
                              </span>
                            </div>

                            <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                              {title}
                            </h4>

                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <Users size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                              <span>
                                Assigned:{' '}
                                <strong className="text-slate-900 dark:text-slate-100">
                                  {assigned}
                                </strong>
                                {cue.supportingTeam ? ` (${cue.supportingTeam})` : ''}
                              </span>
                            </div>

                            {notes && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                                {notes}
                              </p>
                            )}
                          </div>

                          {/* Right Edit & Delete Icon Buttons */}
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditActivityModal(cue)}
                              title="Edit activity"
                              className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteActivity(cue.id, title)}
                              title="Delete activity"
                              className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: WORSHIP BAND & M31 SETLIST                                         */}
          {/* ========================================================================= */}
          {activeTab === 'band-setlist' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Worship Musician Lineup */}
              <div className="space-y-4">
                <div className="bg-[#0B192C] border border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-2">
                    <Music size={16} className="text-emerald-400" />
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      Worship Musician Lineup ({activePlan?.musicians?.length || 0})
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400">8 Standard Band Instruments</span>
                </div>

                <div className="bg-[#0B192C] border border-slate-800/80 rounded-2xl overflow-hidden divide-y divide-slate-800/60 shadow-sm">
                  {activePlan?.musicians?.map((m) => (
                    <div key={m.instrumentOrRole} className="p-3.5 flex items-center justify-between text-xs hover:bg-slate-800/30 transition-colors">
                      <div>
                        <span className="font-bold text-white block">{m.instrumentOrRole}</span>
                        <span className="text-slate-400 text-[11px]">{m.assignedMemberName}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={m.status}
                          onChange={(e) =>
                            handleToggleMusicianStatus(
                              m.instrumentOrRole,
                              e.target.value as 'Confirmed' | 'Tentative' | 'Declined'
                            )
                          }
                          className={`text-[10px] font-bold rounded-lg px-2.5 py-1 border focus:outline-none ${
                            m.status === 'Confirmed'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                              : m.status === 'Tentative'
                              ? 'bg-amber-950/80 text-amber-300 border-amber-500/40'
                              : 'bg-red-950/80 text-red-300 border-red-500/40'
                          }`}
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Tentative">Tentative</option>
                          <option value="Declined">Declined</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Worship Setlist Manager (Linked to M31) */}
              <div className="space-y-4">
                <div className="bg-[#0B192C] border border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-2">
                    <Volume2 size={16} className="text-purple-400" />
                    <div>
                      <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                        Worship Setlist
                      </h3>
                      <p className="text-[11px] text-slate-400">Chromatic Key Transposition Active</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddSongModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1E6F43] hover:bg-[#185835] text-white text-xs font-semibold transition-colors"
                  >
                    <Plus size={14} />
                    <span>Add Song</span>
                  </button>
                </div>

                <div className="bg-[#0B192C] border border-slate-800/80 rounded-2xl divide-y divide-slate-800/60 overflow-hidden shadow-sm">
                  {activePlan?.setlist?.map((s, idx) => (
                    <div key={s.songId} className="p-3.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-800/30 transition-colors">
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 text-center font-bold text-slate-500">{idx + 1}</span>
                        <div>
                          <div className="font-semibold text-white">{s.title}</div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>{s.tempoBpm} BPM</span>
                            <span>·</span>
                            <span>{s.language}</span>
                            <span>·</span>
                            <span className="text-slate-500">Orig: {s.originalKey}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Key Transposer Selector */}
                        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1">
                          <span className="text-[10px] text-slate-400">Key:</span>
                          <select
                            value={s.transposedKey}
                            onChange={(e) => handleTransposeSong(s.songId, e.target.value)}
                            className="bg-transparent text-emerald-400 font-bold text-xs focus:outline-none"
                          >
                            {CHROMATIC_KEYS.map((k) => (
                              <option key={k} value={k} className="bg-slate-900 text-white">
                                {k}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Reorder Buttons */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSong(idx, 'up')}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                            title="Move Up"
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activePlan.setlist.length - 1}
                            onClick={() => handleMoveSong(idx, 'down')}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                            title="Move Down"
                          >
                            <ArrowDown size={14} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveSong(s.songId)}
                          className="p-1 text-red-400 hover:text-red-300"
                          title="Remove Song"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: M39 VOLUNTEER DUTIES & DEPARTMENTS                                 */}
          {/* ========================================================================= */}
          {activeTab === 'volunteers' && (
            <div className="space-y-4">
              <div className="bg-[#0B192C] border border-slate-800/80 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-blue-400" />
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      Volunteer Department Roster ({activePlan?.volunteerDuties?.length || 0} assigned duties)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Coordinated across 6 canonical ministry departments
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">Stable Synthetic IDs (VOL-2026-XX)</span>
              </div>

              {/* Department Duty Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activePlan?.volunteerDuties?.map((duty) => (
                  <div
                    key={duty.id}
                    className="bg-[#0B192C] border border-slate-800/80 rounded-2xl p-4 space-y-3 shadow-sm hover:border-slate-700 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-300 truncate max-w-[180px]">
                          {duty.department}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${
                            duty.status === 'Confirmed'
                              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                              : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          {duty.status}
                        </span>
                      </div>

                      <h4 className="font-bold text-white text-xs">{duty.dutyRole}</h4>
                      <div className="text-[11px] text-emerald-400 font-semibold">{duty.volunteerName}</div>
                      <div className="text-[10px] text-slate-500">ID: {duty.volunteerId}</div>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                      <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
                        Skills: {duty.skills.slice(0, 2).join(', ')}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDuty(duty);
                          setSelectedReplacementVolId(duty.volunteerId);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-medium transition-colors"
                      >
                        Reassign
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 5: VOLUNTEER ATTENDANCE (Matching Mobile Check-In)                    */}
          {/* ========================================================================= */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Volunteer Attendance Check-In ({activePlan?.volunteerDuties?.length || 0} rostered)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Service: {activePlan?.serviceTitle} · {activePlan?.serviceDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allChecked = activePlan.volunteerDuties.map(d => ({ ...d, status: 'Confirmed' as const }));
                    const updated = servicePlans.map(p => p.id === activePlan.id ? { ...p, volunteerDuties: allChecked } : p);
                    persistPlans(updated);
                    showToast('Checked in all rostered volunteers');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-bold shadow-sm"
                >
                  Check In All
                </button>
              </div>

              {activePlan?.volunteerDuties?.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-slate-400">
                  <UserCheck size={28} className="mx-auto mb-2 opacity-50" />
                  <p className="text-xs">No volunteer duties rostered for this service.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activePlan?.volunteerDuties?.map((duty) => (
                    <div
                      key={duty.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-sm"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{duty.volunteerName}</div>
                        <div className="text-[11px] text-slate-500">{duty.dutyRole}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{duty.department}</div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                        duty.status === 'Confirmed'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {duty.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 6: ROSTER ANALYTICS & CONFLICT ENGINE                                 */}
          {/* ========================================================================= */}
          {activeTab === 'analytics' && (
            <div className="space-y-4">
              {/* KPI Cards Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Scheduled Plans</div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white">{kpis.totalPlans}</div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Active Service Sessions</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Band Coverage</div>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{kpis.musicianCoveragePct}%</div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Confirmed Musicians</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Volunteer Fill</div>
                  <div className="text-2xl font-black text-blue-600 dark:text-blue-400">{kpis.volunteerCoveragePct}%</div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Department Quota</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Schedule Conflicts</div>
                  <div className={`text-2xl font-black ${kpis.conflictCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>{kpis.conflictCount}</div>
                  <p className="text-[10px] text-slate-400 mt-0.5">{kpis.conflictCount > 0 ? 'Review conflicts below' : 'Zero collisions'}</p>
                </div>
              </div>

              {/* Conflict Engine Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={18} className="text-amber-500" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      Automated Conflict Detection Engine
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Evaluates dual roles in same service, overlapping service times (15m buffer), and volunteer availability profiles.
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  {detectedConflicts.length} Issues Detected
                </span>
              </div>

              {detectedConflicts.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl p-10 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={24} />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">All Schedules Harmonized</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    No dual-role assignments, schedule overlaps, or availability collisions were detected across active service plans.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {detectedConflicts.map((conf) => (
                    <div
                      key={conf.id}
                      className={`rounded-2xl p-4 border flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-sm ${
                        conf.severity === 'Critical'
                          ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40'
                          : 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              conf.severity === 'Critical'
                                ? 'bg-rose-600 text-white'
                                : 'bg-amber-600 text-white'
                            }`}
                          >
                            {conf.severity} ({conf.conflictType})
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white text-xs">{conf.personName}</span>
                          <span className="text-[11px] text-slate-500">· {conf.serviceSlot}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{conf.description}</p>
                        <p className="text-[11px] text-slate-500 italic">💡 Suggested: {conf.suggestedResolution}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('volunteers');
                          showToast('Navigate to Volunteers Tab to reassign conflict');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shrink-0 hover:opacity-90"
                      >
                        Resolve Conflict
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODALS & SIMULATORS                                                       */}
          {/* ========================================================================= */}

          {/* Create Service Plan Modal (Exact Mobile 4-Card Structure) */}
          {isCreatePlanOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5 text-slate-900 dark:text-white">
                {/* Modal Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-900 dark:text-white font-bold">
                      <CalendarDays size={20} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white font-serif">
                        Create Worship Service
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        All-in-one service schedule, run sheet &amp; volunteer roster
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCreatePlanOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveCreatePlan} className="space-y-4 text-xs">
                  {/* CARD 1: BASIC INFORMATION */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider text-[11px] pb-2 border-b border-slate-200 dark:border-slate-700/60">
                      <Sparkles size={14} />
                      <span>CARD 1: BASIC INFORMATION</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Service Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={planFormData.serviceTitle}
                        onChange={(e) => setPlanFormData({ ...planFormData, serviceTitle: e.target.value })}
                        placeholder="e.g. Sunday Morning Worship"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none focus:border-slate-950 dark:focus:border-white"
                      />
                      {planFormErrors.serviceTitle && (
                        <p className="text-red-500 text-[10px] mt-1">{planFormErrors.serviceTitle}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                        Service Type
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { val: '08:30 AM (1st Service)', label: 'SUNDAY WORSHIP' },
                          { val: '11:00 AM (2nd Service)', label: 'SUNDAY CELEBRATION' },
                          { val: '05:00 PM (Youth Service)', label: 'YOUTH SERVICE' },
                          { val: '07:00 PM (Mid-Week Prayer)', label: 'HOLY COMMUNION' },
                        ].map((st) => {
                          const isSel = planFormData.serviceType === st.val;
                          return (
                            <button
                              key={st.val}
                              type="button"
                              onClick={() => setPlanFormData({ ...planFormData, serviceType: st.val as SundayServiceSlot })}
                              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                                isSel
                                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* CARD 2: DATE & SCHEDULE */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider text-[11px] pb-2 border-b border-slate-200 dark:border-slate-700/60">
                      <Calendar size={14} />
                      <span>CARD 2: DATE &amp; SCHEDULE</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Service Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={planFormData.serviceDate}
                        onChange={(e) => setPlanFormData({ ...planFormData, serviceDate: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Start Time * (12-hour format)
                        </label>
                        <input
                          type="text"
                          required
                          value={serviceStartTime}
                          onChange={(e) => setServiceStartTime(e.target.value)}
                          placeholder="10:00 AM"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                          End Time * (12-hour format)
                        </label>
                        <input
                          type="text"
                          required
                          value={serviceEndTime}
                          onChange={(e) => setServiceEndTime(e.target.value)}
                          placeholder="12:30 PM"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* CARD 3: LOCATION & SERMON DETAILS */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider text-[11px] pb-2 border-b border-slate-200 dark:border-slate-700/60">
                      <MapPin size={14} />
                      <span>CARD 3: LOCATION &amp; SERMON DETAILS</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Service Location
                        </label>
                        <input
                          type="text"
                          value={serviceLocation}
                          onChange={(e) => setServiceLocation(e.target.value)}
                          placeholder="e.g. Main Church Sanctuary / Hall"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Preacher / Speaker *
                        </label>
                        <input
                          type="text"
                          required
                          value={planFormData.leadPastor}
                          onChange={(e) => setPlanFormData({ ...planFormData, leadPastor: e.target.value })}
                          placeholder="e.g. Senior Pastor John Mark"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Sermon Theme
                        </label>
                        <input
                          type="text"
                          value={sermonTheme}
                          onChange={(e) => setSermonTheme(e.target.value)}
                          placeholder="e.g. Covenant of Supernatural Peace"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Bible Scripture
                        </label>
                        <input
                          type="text"
                          value={bibleScripture}
                          onChange={(e) => setBibleScripture(e.target.value)}
                          placeholder="e.g. Romans 8:1-4, Psalm 23"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Worship Leader *
                      </label>
                      <input
                        type="text"
                        required
                        value={planFormData.worshipLeader}
                        onChange={(e) => setPlanFormData({ ...planFormData, worshipLeader: e.target.value })}
                        placeholder="e.g. Brother Daniel Sundaram"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* CARD 4: RECURRENCE & ORDER TEMPLATE */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider text-[11px] pb-2 border-b border-slate-200 dark:border-slate-700/60">
                      <RotateCcw size={14} />
                      <span>CARD 4: RECURRENCE &amp; ORDER TEMPLATE</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                        Service Recurrence
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          { id: 'one_time', label: 'One-Time', sub: 'Single service' },
                          { id: 'weekly', label: 'Weekly', sub: 'Every Sunday' },
                          { id: 'biweekly', label: 'Bi-Weekly', sub: 'Every 2 wks' },
                          { id: 'monthly', label: 'Monthly', sub: 'Monthly' },
                        ].map((r) => {
                          const isSel = createRecurrence === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setCreateRecurrence(r.id as any)}
                              className={`p-2.5 rounded-xl text-left border transition-all ${
                                isSel
                                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 border-slate-950 dark:border-white shadow-sm'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <div className="font-bold text-xs">{r.label}</div>
                              <div className={`text-[10px] ${isSel ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'}`}>
                                {r.sub}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {createRecurrence !== 'one_time' && (
                      <div className="space-y-2 pt-1">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Occurrences Count
                        </label>
                        <div className="flex items-center gap-2">
                          {[2, 4, 8, 12].map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setCreateOccurrencesCount(cnt)}
                              className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all ${
                                createOccurrencesCount === cnt
                                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 border-slate-950 dark:border-white'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {cnt} Services
                            </button>
                          ))}
                        </div>

                        {/* Live Preview Card of Recurring Dates */}
                        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs">
                          <span className="font-bold text-emerald-800 dark:text-emerald-300 block mb-1">
                            {createOccurrencesCount} Service Dates will be scheduled ({createRecurrence.toUpperCase()})
                          </span>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            Auto-generating recurring roster dates starting from {planFormData.serviceDate}.
                          </p>
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                        Order of Service Template
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: 'standard', name: 'Standard Sunday (6 Segments)' },
                          { id: 'communion', name: 'Communion Sunday (6 Segments)' },
                          { id: 'youth', name: 'Youth Celebration (5 Segments)' },
                          { id: 'blank', name: 'Blank Template (Custom Flow)' },
                        ].map((tpl) => {
                          const isSel = selectedTemplateForNew === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => setSelectedTemplateForNew(tpl.id)}
                              className={`px-3 py-2 rounded-xl text-left border font-semibold text-xs flex items-center justify-between transition-all ${
                                isSel
                                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 border-slate-950 dark:border-white shadow-sm'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span>{tpl.name}</span>
                              {isSel && <CheckCircle2 size={14} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setIsCreatePlanOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => savePlanWithStatus('Draft (Sim)')}
                      className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
                    >
                      Save as Draft
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-slate-950 text-white dark:bg-white dark:text-slate-950 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-200 transition-all shadow-sm"
                    >
                      Publish Worship Service
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Service Information Modal (Exact Mobile Fields, Labels & Layout) */}
          {isEditPlanOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden text-slate-900 dark:text-white">
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white truncate">
                      Edit Service Information
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Update service schedule, title, preacher &amp; sanctuary details
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('templates')}
                      title="Service Templates"
                      className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Layers size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditPlanOpen(false);
                        setEditingPlanTargetId(null);
                      }}
                      className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <form
                  id="editServiceInfoForm"
                  onSubmit={handleSaveEditPlan}
                  className="flex-1 overflow-y-auto overscroll-contain px-6 py-5 space-y-4 text-xs"
                >
                  {/* SERVICE TYPE */}
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                      SERVICE TYPE
                    </label>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {MOBILE_SERVICE_TYPE_OPTIONS.map((opt) => {
                        const isSel = editDetailsForm.serviceType === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setEditDetailsForm({ ...editDetailsForm, serviceType: opt.key })}
                            className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
                              isSel
                                ? 'bg-slate-950 text-white border-slate-950 dark:bg-white dark:text-slate-950 dark:border-white shadow-xs'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* SERVICE TITLE * */}
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      SERVICE TITLE *
                    </label>
                    <input
                      type="text"
                      required
                      value={editDetailsForm.serviceTitle}
                      onChange={(e) => setEditDetailsForm({ ...editDetailsForm, serviceTitle: e.target.value })}
                      placeholder="e.g. Sunday Morning Worship"
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white font-medium focus:outline-none focus:border-slate-900 dark:focus:border-white"
                    />
                    {planFormErrors.serviceTitle && (
                      <p className="text-rose-500 text-[10.5px] mt-1 font-medium">{planFormErrors.serviceTitle}</p>
                    )}
                  </div>

                  {/* DATE */}
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      DATE
                    </label>
                    <label className="relative flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 transition-colors">
                      <div className="w-10 h-10 rounded-xl bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-slate-200 shrink-0">
                        <Calendar size={17} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-sm text-slate-900 dark:text-white block truncate">
                          {formatDateShortWeekday(editDetailsForm.date)}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                          {editDetailsForm.date
                            ? `${formatServiceDateDisplay(editDetailsForm.date)} (Date Month Year)`
                            : 'Select date'}
                        </span>
                      </div>
                      <input
                        type="date"
                        value={editDetailsForm.date}
                        onChange={(e) => setEditDetailsForm({ ...editDetailsForm, date: e.target.value })}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </label>
                  </div>

                  {/* START TIME & END TIME */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        START TIME
                      </label>
                      <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700">
                        <div className="w-10 h-10 rounded-xl bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-slate-200 shrink-0">
                          <Clock size={17} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <input
                            type="text"
                            value={editDetailsForm.startTime}
                            onChange={(e) => setEditDetailsForm({ ...editDetailsForm, startTime: e.target.value })}
                            placeholder="10:00 AM"
                            className="w-full bg-transparent font-bold text-sm text-slate-900 dark:text-white focus:outline-none"
                          />
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                            {editDetailsForm.startTime || 'Start time'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        END TIME
                      </label>
                      <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700">
                        <div className="w-10 h-10 rounded-xl bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-slate-200 shrink-0">
                          <Clock size={17} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <input
                            type="text"
                            value={editDetailsForm.endTime}
                            onChange={(e) => setEditDetailsForm({ ...editDetailsForm, endTime: e.target.value })}
                            placeholder="11:00 AM"
                            className="w-full bg-transparent font-bold text-sm text-slate-900 dark:text-white focus:outline-none"
                          />
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                            {editDetailsForm.endTime || 'End time'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* LOCATION / SANCTUARY */}
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      LOCATION / SANCTUARY
                    </label>
                    <input
                      type="text"
                      value={editDetailsForm.location}
                      onChange={(e) => setEditDetailsForm({ ...editDetailsForm, location: e.target.value })}
                      placeholder="e.g. Main Church Sanctuary / Hall"
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white font-medium placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-white"
                    />
                  </div>

                  {/* PREACHER / SPEAKER */}
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      PREACHER / SPEAKER
                    </label>
                    <input
                      type="text"
                      value={editDetailsForm.preacher}
                      onChange={(e) => setEditDetailsForm({ ...editDetailsForm, preacher: e.target.value })}
                      placeholder="e.g. Pastor / Speaker Name"
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white font-medium placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-white"
                    />
                  </div>

                  {/* THEME & BIBLE SCRIPTURE */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        THEME
                      </label>
                      <input
                        type="text"
                        value={editDetailsForm.theme}
                        onChange={(e) => setEditDetailsForm({ ...editDetailsForm, theme: e.target.value })}
                        placeholder="e.g. God's Grace / Living by Faith"
                        className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        BIBLE SCRIPTURE
                      </label>
                      <input
                        type="text"
                        value={editDetailsForm.bibleReference}
                        onChange={(e) => setEditDetailsForm({ ...editDetailsForm, bibleReference: e.target.value })}
                        placeholder="e.g. Romans 8:1, Psalm 23"
                        className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-white"
                      />
                    </div>
                  </div>

                  {/* DESCRIPTION / NOTES */}
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      DESCRIPTION / NOTES
                    </label>
                    <textarea
                      rows={2}
                      value={editDetailsForm.description}
                      onChange={(e) => setEditDetailsForm({ ...editDetailsForm, description: e.target.value })}
                      placeholder="Additional service details or notes for volunteers..."
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-white resize-none"
                    />
                  </div>
                </form>

                {/* Fixed Footer Actions */}
                <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0 bg-white dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditPlanOpen(false);
                      setEditingPlanTargetId(null);
                    }}
                    className="px-5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="editServiceInfoForm"
                    className="px-6 py-2.5 rounded-2xl bg-slate-950 text-white dark:bg-white dark:text-slate-950 text-xs font-extrabold hover:bg-slate-800 dark:hover:bg-slate-200 shadow-sm cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 1. Live Stage HUD Simulator (M17 Embedded) */}
          {isLiveStageHudOpen && (
            <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-[#070E17] border border-emerald-500/40 rounded-3xl max-w-2xl w-full p-6 space-y-6 shadow-2xl relative">
                <button
                  type="button"
                  onClick={() => setIsLiveStageHudOpen(false)}
                  className="absolute top-4 right-4 p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                >
                  <X size={18} />
                </button>

                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Radio size={18} className="text-red-500 animate-pulse" />
                    <span className="text-xs font-bold text-white uppercase tracking-widest">
                      Live Stage HUD Simulator · {activePlan?.serviceType}
                    </span>
                  </div>
                  <span className="text-xs text-emerald-400 font-mono">ON AIR (SIM)</span>
                </div>

                {/* Stage Monitor Display Box */}
                <div className="bg-black/80 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
                  <span className="text-[11px] uppercase tracking-widest text-slate-400 font-bold">
                    Active Program Segment
                  </span>
                  <div className="text-2xl md:text-3xl font-extrabold text-white tracking-wide">
                    {activePlan?.runSheet[activeHudCueIndex]?.segmentTitle || 'Opening Worship'}
                  </div>

                  <div className="text-5xl font-mono font-black text-amber-400 tracking-wider">
                    18:42
                  </div>
                  <p className="text-xs text-slate-400">
                    Leader: <strong className="text-emerald-300">{activePlan?.runSheet[activeHudCueIndex]?.ministerOrLeader}</strong> · Preset: <strong className="text-purple-300">{activePlan?.runSheet[activeHudCueIndex]?.bandPreset}</strong>
                  </p>
                </div>

                {/* Next Up Cue Bar */}
                <div className="bg-[#0B192C] border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-medium">NEXT UP:</span>
                  <span className="font-bold text-white">
                    {activePlan?.runSheet[activeHudCueIndex + 1]?.segmentTitle || 'Altar Call & Benediction'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveHudCueIndex((prev) =>
                        prev < (activePlan?.runSheet?.length || 1) - 1 ? prev + 1 : 0
                      )
                    }
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-300"
                  >
                    Advance Cue ⏭️
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. Add Song Modal (M31 Linked) */}
          {isAddSongModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Music size={18} className="text-emerald-400" />
                    <h3 className="font-bold text-white text-sm">Add Song from Songbook</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddSongModalOpen(false)}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Select Song</label>
                    <select
                      value={selectedSongToAddId}
                      onChange={(e) => setSelectedSongToAddId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    >
                      {INITIAL_ADMIN_SONGS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} (Orig: {s.musicalKey}, {s.tempoBpm} BPM)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Target Transposed Key</label>
                    <select
                      value={songKeyOverride}
                      onChange={(e) => setSongKeyOverride(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    >
                      {CHROMATIC_KEYS.map((k) => (
                        <option key={k} value={k}>
                          Key: {k}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddSongModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddSongToSetlist}
                    className="px-4 py-2 rounded-xl bg-[#1E6F43] text-white text-xs font-semibold"
                  >
                    Add to Setlist
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. Volunteer Reassignment Modal */}
          {editingDuty && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Users size={18} className="text-blue-400" />
                    <h3 className="font-bold text-white text-sm">Reassign Volunteer Duty</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingDuty(null)}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Duty Position</span>
                    <p className="font-semibold text-white">{editingDuty.dutyRole}</p>
                    <p className="text-slate-400 text-[11px]">{editingDuty.department} · {editingDuty.serviceSlot}</p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Select Eligible Volunteer
                    </label>
                    <select
                      value={selectedReplacementVolId}
                      onChange={(e) => setSelectedReplacementVolId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    >
                      {INITIAL_ADMIN_VOLUNTEERS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.volunteerName} ({v.department}) · {v.availability}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDuty(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmVolunteerReassignment}
                    className="px-4 py-2 rounded-xl bg-[#1E6F43] text-white text-xs font-semibold"
                  >
                    Confirm Reassignment
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. Add / Edit Activity Modal (Matches Mobile Order of Service Item Editor) */}
          {isAddCueModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Clock size={18} className="text-[#1E6F43]" />
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                      {editingCueId ? 'Edit Order of Service Activity' : 'Add Order of Service Activity'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddCueModalOpen(false);
                      setEditingCueId(null);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSaveActivityCue} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Activity Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={newCueData.segmentTitle}
                      onChange={(e) => setNewCueData({ ...newCueData, segmentTitle: e.target.value })}
                      placeholder="e.g. Preparation & Sound Check"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Category
                      </label>
                      <select
                        value={newCueData.category}
                        onChange={(e) => setNewCueData({ ...newCueData, category: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value="preparation">Preparation</option>
                        <option value="starting_prayer">Starting Prayer</option>
                        <option value="announcements">Announcements</option>
                        <option value="worship_songs">Worship Songs</option>
                        <option value="bible_reading">Bible Reading</option>
                        <option value="offering">Offering</option>
                        <option value="sermon">Sermon</option>
                        <option value="communion">Holy Communion</option>
                        <option value="benediction">Benediction</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Duration (Mins)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="180"
                        value={newCueData.durationMinutes}
                        onChange={(e) => setNewCueData({ ...newCueData, durationMinutes: Number(e.target.value) })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Start Time
                      </label>
                      <input
                        type="text"
                        value={newCueData.startTime}
                        onChange={(e) => setNewCueData({ ...newCueData, startTime: e.target.value })}
                        placeholder="10:00 AM"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        End Time
                      </label>
                      <input
                        type="text"
                        value={newCueData.endTime}
                        onChange={(e) => setNewCueData({ ...newCueData, endTime: e.target.value })}
                        placeholder="10:15 AM"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Assigned Person / Team
                    </label>
                    <input
                      type="text"
                      value={newCueData.ministerOrLeader}
                      onChange={(e) => setNewCueData({ ...newCueData, ministerOrLeader: e.target.value })}
                      placeholder="e.g. Sound & Media Team"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Instructions / Notes (Optional)
                    </label>
                    <input
                      type="text"
                      value={newCueData.mediaNotes}
                      onChange={(e) => setNewCueData({ ...newCueData, mediaNotes: e.target.value })}
                      placeholder="e.g. Check mic batteries and lyric slides"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddCueModalOpen(false);
                        setEditingCueId(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950 text-xs font-bold"
                    >
                      {editingCueId ? 'Save Changes' : 'Add Activity'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 5. Delete Plan Dialog */}
          {deletingPlanId && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-red-500/40 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-400 flex items-center justify-center mx-auto">
                  <AlertTriangle size={24} />
                </div>
                <div className="text-center space-y-1">
                  <h3 className="text-base font-bold text-white">Delete Demonstration Service Plan?</h3>
                  <p className="text-xs text-slate-400">
                    Are you sure you want to remove this service plan from your local simulation state? This will remove its associated run sheet, musician assignments, and volunteer duties.
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeletingPlanId(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeletePlan}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                  >
                    Confirm Delete (Simulated)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </AdminNavigationShell>
    </ProtectedRoute>
  );
}
