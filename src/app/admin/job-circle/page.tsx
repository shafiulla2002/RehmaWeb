'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AdminNavigationShell } from '@/components/layout/AdminNavigationShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { db, storage } from '@/lib/firebase';
import {
  collection,
  doc,
  onSnapshot,
  writeBatch,
  deleteDoc,
  setDoc,
  updateDoc,
  increment,
  arrayUnion,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  JobCompensationType,
} from '@/lib/adminWave7cData';
import {
  INITIAL_ADMIN_VOLUNTEERS,
  AdminVolunteerApplication,
  VolunteerDepartment,
} from '@/lib/adminWave7bData';
import {
  Briefcase,
  Users,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Plus,
  Edit3,
  Trash2,
  X,
  FileText,
  User,
  Shield,
  AlertTriangle,
  RotateCcw,
  Calendar,
  Building,
  Check,
  Layers,
  MapPin,
  Phone,
  Award,
  UserCheck,
  XCircle,
  Eye,
  Send,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';

// =========================================================================
// M43 TYPES & MODELS (UNIFIED WITH MOBILE APP FIRESTORE SCHEMA)
// =========================================================================

const MOBILE_MINISTRY_CATEGORIES = [
  { id: 'pastoral', name: 'Pastoral Ministry' },
  { id: 'worship', name: 'Worship & Music Ministry' },
  { id: 'youth', name: 'Youth Ministry' },
  { id: 'sunday_school', name: "Children's & Sunday School" },
  { id: 'media_tech', name: 'Media & Technical Ministry' },
  { id: 'admin', name: 'Church Administration' },
  { id: 'missions', name: 'Missions & Outreach Ministry' },
  { id: 'prayer', name: 'Prayer & Intercessory Ministry' },
  { id: 'hospitality', name: 'Events & Hospitality Ministry' },
  { id: 'facilities', name: 'Facilities & Operations' },
  { id: 'bible_teaching', name: 'Bible Teaching & Discipleship' },
  { id: 'care_support', name: 'Care & Support Ministry' },
];

const MOBILE_ROLE_TYPES = [
  { label: 'Full-Time Paid Ministry', value: 'full_time_paid' },
  { label: 'Part-Time Paid Ministry', value: 'part_time_paid' },
  { label: 'Volunteer Service (Unpaid)', value: 'volunteer' },
  { label: 'Ministry Service', value: 'ministry_service' },
  { label: 'Internship', value: 'internship' },
];

const WEEKDAYS = [
  { label: 'Mon', full: 'Monday' },
  { label: 'Tue', full: 'Tuesday' },
  { label: 'Wed', full: 'Wednesday' },
  { label: 'Thu', full: 'Thursday' },
  { label: 'Fri', full: 'Friday' },
  { label: 'Sat', full: 'Saturday' },
  { label: 'Sun', full: 'Sunday' },
];

interface ScheduleSlot {
  days: string[];
  startTime: string;
  endTime: string;
}

const MOBILE_COMPENSATION_TYPES = [
  { label: 'Unpaid / Voluntary', value: 'unpaid' },
  { label: 'Monthly Salary', value: 'salary' },
  { label: 'Honorarium / Stipend', value: 'stipend' },
];

export type MobileOpportunityStatus = 'approved' | 'pending' | 'draft' | 'closed' | 'rejected';

export type MobileApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'shortlisted'
  | 'meeting_scheduled'
  | 'selected'
  | 'rejected'
  | 'withdrawn'
  | 'joined';

export interface MobileJobApplication {
  id: string;
  churchId?: string;
  opportunityId: string;
  opportunityTitle: string;
  categoryId?: string;
  categoryName?: string;
  opportunityType?: string;
  compensationType?: string;
  memberId?: string;
  memberName: string;
  memberPhone: string;
  memberEmail?: string;
  applicationMessage?: string;
  resumeAttachment?: {
    url: string;
    fileName: string;
    mimeType?: string;
  };
  status: MobileApplicationStatus;
  meetingDate?: string;
  meetingTime?: string;
  meetingLocation?: string;
  meetingNotes?: string;
  adminNotes?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  createdAt?: any;
  updatedAt?: any;
}

export type AdminJobOpportunityStatus =
  | 'approved'
  | 'pending'
  | 'draft'
  | 'closed'
  | 'rejected'
  | 'Draft'
  | 'Under Review'
  | 'Published'
  | 'Closed'
  | 'Archived';

export type AdminJobApplicantStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Approved'
  | 'Rejected';

export interface AdminJobApplicant {
  id: string;
  opportunityId: string;
  applicantName: string;
  memberId?: string;
  phoneMasked: string;
  email: string;
  currentStage: AdminJobApplicantStatus;
  appliedDate: string;
  yearsExperience: number;
  skillsSummary: string[];
  resumeDocName: string;
  backgroundCheckSimulated: boolean;
  interviewDate?: string;
  notes?: string;
}

export interface AdminJobOpportunity {
  id: string;
  demoTag?: 'Simulated Job Listing (Demo)';
  publicJobRefId?: string;
  title: string;
  categoryId?: string;
  categoryName?: string;
  department: string;
  opportunityType?: string;
  compensationType: string;
  compensationDetails?: string;
  timeCommitment?: string;
  location: string;
  status: AdminJobOpportunityStatus;
  description: string;
  responsibilities?: string[];
  requiredSkills?: string[];
  requirements: string[];
  postedDate: string;
  closingDate: string;
  totalApplicants: number;
  applicationsCount?: number;
  applicants: AdminJobApplicant[];
  createdAt?: any;
  updatedAt?: any;
}

// M43-Local Assigned Volunteer Model with Time-Intervals (Strict User Requirement 1)
export interface M43AssignedVolunteer {
  volunteerId: string; // Links to M39 AdminVolunteerApplication.id
  volunteerName: string;
  subteam: string;
  roleName: string;
  assignedDate: string; // YYYY-MM-DD
  serviceSlot: string; // e.g. "08:30 AM (1st Service)"
  startTime: string; // e.g. "08:00 AM"
  endTime: string; // e.g. "10:30 AM"
  assignmentStatus: 'Active' | 'Inactive' | 'Removed';
}

export interface AdminMinistryTeamDetail {
  teamId: string; // e.g. "TEAM-01"
  teamName: string;
  departmentKey: VolunteerDepartment; // Exact M39 Canonical Department
  subteams: string[];
  teamLead: string;
  leadPhoneMasked: string;
  targetQuota: number; // Exactly from 32, 40, 20, 28, 24, 16 breakdown (sum = 160)
  meetingSchedule: string;
  meetingLocation: string;
  assignedVolunteers: M43AssignedVolunteer[];
}

// Convert "HH:MM AM/PM" to minutes from midnight
function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(' ');
  if (parts.length < 2) return 0;
  const [hourMin, modifier] = parts;
  const [hours, mins] = hourMin.split(':').map(Number);
  let totalHours = hours;
  if (modifier.toUpperCase() === 'PM' && totalHours < 12) totalHours += 12;
  if (modifier.toUpperCase() === 'AM' && totalHours === 12) totalHours = 0;
  return totalHours * 60 + (mins || 0);
}

// =========================================================================
// INITIAL SYNTHETIC DEMONSTRATION DATASETS
// =========================================================================

// Six Canonical M39 Teams with 12 Operational Subteams and EXACT 160 Quota Target
const BASELINE_M43_TEAMS: AdminMinistryTeamDetail[] = [
  {
    teamId: 'TEAM-01',
    teamName: 'Ushering & Sanctuary Hospitality',
    departmentKey: 'Ushering & Hospitality',
    subteams: ['Sanctuary Seating & Protocol', 'Offering & Communion Logistics'],
    teamLead: 'Brother Stephen (Head Usher)',
    leadPhoneMasked: '+91 98450-XXXX1',
    targetQuota: 32,
    meetingSchedule: 'Sunday 07:30 AM & Thursday 07:00 PM',
    meetingLocation: 'Sanctuary Narthex & Hall A',
    assignedVolunteers: [
      {
        volunteerId: 'VOL-2026-03',
        volunteerName: 'David K. Joseph (Demo)',
        subteam: 'Sanctuary Seating & Protocol',
        roleName: 'Main Sanctuary Center Aisle Lead Usher',
        assignedDate: '2026-09-01',
        serviceSlot: '08:30 AM (1st Service)',
        startTime: '08:00 AM',
        endTime: '10:30 AM',
        assignmentStatus: 'Active',
      },
      {
        volunteerId: 'VOL-2026-07',
        volunteerName: 'Brother Marcus (Demo)',
        subteam: 'Offering & Communion Logistics',
        roleName: 'Tithe & Offering Bucket Steward',
        assignedDate: '2026-09-15',
        serviceSlot: '08:30 AM (1st Service)',
        startTime: '08:00 AM',
        endTime: '10:30 AM',
        assignmentStatus: 'Active',
      },
    ],
  },
  {
    teamId: 'TEAM-02',
    teamName: 'Worship Choir & Media Production',
    departmentKey: 'Worship Choir & Media Audio/Visual',
    subteams: ['Worship Band & Choral Ensemble', 'FOH Audio, PTZ Cameras & Broadcast'],
    teamLead: 'Brother Daniel Sundaram & Brother Luke Media',
    leadPhoneMasked: '+91 98450-XXXX2',
    targetQuota: 40,
    meetingSchedule: 'Thursday 06:30 PM & Saturday 04:00 PM',
    meetingLocation: 'Choir Loft & Master Broadcast Control Suite',
    assignedVolunteers: [
      {
        volunteerId: 'VOL-2026-01',
        volunteerName: 'Jonathan Samuel (Demo)',
        subteam: 'FOH Audio, PTZ Cameras & Broadcast',
        roleName: 'Live Broadcast Video Switcher Operator',
        assignedDate: '2026-08-15',
        serviceSlot: '08:30 AM (1st Service)',
        startTime: '07:45 AM',
        endTime: '10:30 AM',
        assignmentStatus: 'Active',
      },
      {
        volunteerId: 'VOL-2026-08',
        volunteerName: 'Sister Grace Thomas (Demo)',
        subteam: 'Worship Band & Choral Ensemble',
        roleName: 'Main Keyboard & Piano Accompanist',
        assignedDate: '2026-08-10',
        serviceSlot: '08:30 AM (1st Service)',
        startTime: '07:45 AM',
        endTime: '10:30 AM',
        assignmentStatus: 'Active',
      },
    ],
  },
  {
    teamId: 'TEAM-03',
    teamName: "Children's Church & Youth Faculty",
    departmentKey: "Children's & Teens Ministry",
    subteams: ['Early Childhood & Sunday School', 'Teens Discipleship & Youth Mentoring'],
    teamLead: 'Sister Ruth (Director)',
    leadPhoneMasked: '+91 98450-XXXX3',
    targetQuota: 20,
    meetingSchedule: '1st Saturday Monthly & Sunday 08:00 AM',
    meetingLocation: 'Children Sanctuary Hall B & Youth Lounge',
    assignedVolunteers: [
      {
        volunteerId: 'VOL-2026-02',
        volunteerName: 'Hannah Deborah (Demo)',
        subteam: 'Early Childhood & Sunday School',
        roleName: 'Primary Sunday School Lead Teacher (Ages 6-8)',
        assignedDate: '2026-09-01',
        serviceSlot: '08:30 AM (1st Service)',
        startTime: '08:15 AM',
        endTime: '10:30 AM',
        assignmentStatus: 'Active',
      },
    ],
  },
  {
    teamId: 'TEAM-04',
    teamName: 'Intercessory Prayer Watch',
    departmentKey: 'Intercessory Prayer Team',
    subteams: ['Daily Dawn Prayer Watch', 'Altar & Post-Service Prayer Line'],
    teamLead: 'Mother Deborah (Prayer Lead)',
    leadPhoneMasked: '+91 98450-XXXX4',
    targetQuota: 28,
    meetingSchedule: 'Wednesday 05:00 AM & Sunday 10:30 AM',
    meetingLocation: 'Upper Room Prayer Chapel',
    assignedVolunteers: [
      {
        volunteerId: 'VOL-2026-05',
        volunteerName: 'Elder Joseph Kurian (Demo)',
        subteam: 'Altar & Post-Service Prayer Line',
        roleName: 'Altar Care & Intercessor Minister',
        assignedDate: '2026-08-01',
        serviceSlot: '08:30 AM (1st Service)',
        startTime: '08:30 AM',
        endTime: '11:00 AM',
        assignmentStatus: 'Active',
      },
    ],
  },
  {
    teamId: 'TEAM-05',
    teamName: 'Community Compassion & Food Bank',
    departmentKey: 'Community Outreach & Food Drive',
    subteams: ['Food Pantry Operations & Distribution', 'Hospital & Community Visitation Squad'],
    teamLead: 'Deacon Samuel Joseph',
    leadPhoneMasked: '+91 98450-XXXX5',
    targetQuota: 24,
    meetingSchedule: '2nd & 4th Saturday 09:00 AM',
    meetingLocation: 'Church Outreach Distribution Depot',
    assignedVolunteers: [
      {
        volunteerId: 'VOL-2026-06',
        volunteerName: 'Brother Timothy Roy (Demo)',
        subteam: 'Food Pantry Operations & Distribution',
        roleName: 'Outreach Vehicle Driver & Food Crate Logistics',
        assignedDate: '2026-09-20',
        serviceSlot: 'Special Events',
        startTime: '09:00 AM',
        endTime: '01:00 PM',
        assignmentStatus: 'Active',
      },
    ],
  },
  {
    teamId: 'TEAM-06',
    teamName: 'Welcome Desk & Guest Integration',
    departmentKey: 'Welcome Desk & Guest Care',
    subteams: ['First-Time Visitor Welcome Pack Desk', 'New Believers Assimilation & Follow-up'],
    teamLead: 'Sister Priya Sundaram',
    leadPhoneMasked: '+91 98450-XXXX6',
    targetQuota: 16,
    meetingSchedule: 'Sunday 08:00 AM & 10:30 AM',
    meetingLocation: 'Main Foyer Welcome Lounge',
    assignedVolunteers: [
      {
        volunteerId: 'VOL-2026-04',
        volunteerName: 'Priya Sundaram (Demo)',
        subteam: 'First-Time Visitor Welcome Pack Desk',
        roleName: 'Foyer Hospitality & Guest Welcome Coordinator',
        assignedDate: '2026-08-15',
        serviceSlot: '08:30 AM (1st Service)',
        startTime: '08:00 AM',
        endTime: '10:30 AM',
        assignmentStatus: 'Active',
      },
    ],
  },
];

// Baseline Initial Job Opportunities with 5 Statuses & 5-Stage Applicants
const BASELINE_M43_OPPORTUNITIES: AdminJobOpportunity[] = [
  {
    id: 'JOB-2026-01',
    demoTag: 'Simulated Job Listing (Demo)',
    publicJobRefId: 'job-1',
    title: 'Full-Time Associate Media & Broadcast Director',
    department: 'Media & Communications',
    compensationType: 'Full-Time Church Staff',
    location: 'Rhema Central Sanctuary, Bangalore',
    status: 'Published',
    description: 'Lead video production, live streaming broadcasts, digital audio consoles, and multi-camera switcher operations in ministry excellence.',
    requirements: [
      'Minimum 2 years experience in multi-camera live video production',
      'Proficiency in Blackmagic ATEM, OBS, and digital mixing consoles',
      'Committed servant heart for church worship excellence',
    ],
    postedDate: '2026-11-01',
    closingDate: '2026-12-15',
    totalApplicants: 4,
    applicants: [
      {
        id: 'APP-JOB-01',
        opportunityId: 'JOB-2026-01',
        applicantName: 'Brother Mark Philip (Demo)',
        memberId: 'RHEMA-2026-M001',
        phoneMasked: '+91 98801-XXXX1',
        email: 'mark.philip.demo@rhema-demo.org',
        currentStage: 'Shortlisted',
        appliedDate: '2026-11-08',
        yearsExperience: 4,
        skillsSummary: ['ATEM Switching', 'DaVinci Resolve', 'Live Sound Mixing'],
        resumeDocName: 'Resume_Mark_Philip_Media_Lead.pdf [Demonstration Attachment]',
        backgroundCheckSimulated: true,
        interviewDate: '2026-11-26',
        notes: 'Strong portfolio in live broadcast mixing. Cleared pastoral screening.',
      },
      {
        id: 'APP-JOB-02',
        opportunityId: 'JOB-2026-01',
        applicantName: 'Sister Sarah Paul (Demo)',
        memberId: 'RHEMA-2026-M002',
        phoneMasked: '+91 98801-XXXX2',
        email: 'sarah.paul.demo@rhema-demo.org',
        currentStage: 'Under Review',
        appliedDate: '2026-11-12',
        yearsExperience: 2,
        skillsSummary: ['Graphic Design', 'Premiere Pro', 'PTZ Camera Control'],
        resumeDocName: 'Resume_Sarah_Paul_Graphics.pdf [Demonstration Attachment]',
        backgroundCheckSimulated: true,
        notes: 'Great creative portfolio. Under review by media department head.',
      },
      {
        id: 'APP-JOB-03',
        opportunityId: 'JOB-2026-01',
        applicantName: 'Brother Kevin David (Demo)',
        memberId: 'RHEMA-2026-M003',
        phoneMasked: '+91 98801-XXXX3',
        email: 'kevin.david.demo@rhema-demo.org',
        currentStage: 'Submitted',
        appliedDate: '2026-11-15',
        yearsExperience: 1,
        skillsSummary: ['Audio Cabling', 'Stage Prep'],
        resumeDocName: 'Resume_Kevin_David.pdf [Demonstration Attachment]',
        backgroundCheckSimulated: true,
      },
      {
        id: 'APP-JOB-04',
        opportunityId: 'JOB-2026-01',
        applicantName: 'Brother Johnathan Lee (Demo)',
        phoneMasked: '+91 98801-XXXX4',
        email: 'johnathan.lee.demo@rhema-demo.org',
        currentStage: 'Rejected',
        appliedDate: '2026-11-02',
        yearsExperience: 0,
        skillsSummary: ['Basic Sound'],
        resumeDocName: 'Resume_Johnathan.pdf [Demonstration Attachment]',
        backgroundCheckSimulated: true,
        notes: 'Candidate withdrew due to relocation.',
      },
    ],
  },
  {
    id: 'JOB-2026-02',
    demoTag: 'Simulated Job Listing (Demo)',
    publicJobRefId: 'job-2',
    title: 'Church Administrator & Facility Coordinator',
    department: 'Church Administration',
    compensationType: 'Full-Time Church Staff',
    location: 'Central Sanctuary Administration Suite',
    status: 'Published',
    description: 'Oversee facilities scheduling, vendor logistics, administrative documentation, and general church office workflows.',
    requirements: [
      'Degree in business administration, commerce, or equivalent experience',
      'Proficiency in spreadsheets, inventory control, and office logistics',
      'High integrity and collaborative organizational skills',
    ],
    postedDate: '2026-11-05',
    closingDate: '2026-12-20',
    totalApplicants: 2,
    applicants: [
      {
        id: 'APP-JOB-05',
        opportunityId: 'JOB-2026-02',
        applicantName: 'Sister Rachel Mathew (Demo)',
        memberId: 'RHEMA-2026-M001',
        phoneMasked: '+91 98802-XXXX1',
        email: 'rachel.mathew.demo@rhema-demo.org',
        currentStage: 'Approved',
        appliedDate: '2026-11-07',
        yearsExperience: 5,
        skillsSummary: ['Office Admin', 'Budget Tracking', 'Event Logistics'],
        resumeDocName: 'Resume_Rachel_Mathew_Admin.pdf [Demonstration Attachment]',
        backgroundCheckSimulated: true,
        interviewDate: '2026-11-18',
        notes: 'Approved by board. Formal offer letter extended in simulation.',
      },
    ],
  },
  {
    id: 'JOB-2026-03',
    demoTag: 'Simulated Job Listing (Demo)',
    title: 'Part-Time Children Ministry Worship Song Leader',
    department: "Children's & Teens Ministry",
    compensationType: 'Part-Time Ministry Stipend',
    location: 'Children Sanctuary Hall B',
    status: 'Under Review',
    description: 'Lead praise and action worship songs for Sunday School primary classes (ages 4-10) during Sunday morning services.',
    requirements: [
      'Acoustic guitar or keyboard proficiency with vocal leadership',
      'Heart for mentoring children in joyful Christian praise',
    ],
    postedDate: '2026-11-10',
    closingDate: '2026-12-30',
    totalApplicants: 1,
    applicants: [],
  },
  {
    id: 'JOB-2026-04',
    demoTag: 'Simulated Job Listing (Demo)',
    title: 'Kingdom Marketplace Graphic & Motion Designer',
    department: 'Media & Communications',
    compensationType: 'Kingdom Business Marketplace',
    location: 'Remote / Flexible Hybrid',
    status: 'Draft',
    description: 'Design promotional flyers, event title slides, and short-form video sermon reels for church digital outreach.',
    requirements: ['After Effects, Figma, and Canva expertise', 'Active portfolio of church/ministry media'],
    postedDate: '2026-11-18',
    closingDate: '2027-01-10',
    totalApplicants: 0,
    applicants: [],
  },
  {
    id: 'JOB-2026-05',
    demoTag: 'Simulated Job Listing (Demo)',
    title: 'Weekend Facility Maintenance & Sanctuary Caretaker',
    department: 'Ushering & Hospitality',
    compensationType: 'Honorarium Basis',
    location: 'Rhema Central Sanctuary',
    status: 'Closed',
    description: 'Support sanctuary cleaning, stage chair layouts, and sanitization between Sunday service shifts.',
    requirements: ['Punctual, dependable, and physically capable of stage equipment arrangement'],
    postedDate: '2026-10-15',
    closingDate: '2026-11-15',
    totalApplicants: 3,
    applicants: [],
  },
];

export default function AdminJobCirclePage() {
  const { user, profile } = useAuth();

  // Navigation Tabs: 'job-circle' (Mobile Parity) | 'teams' | 'validator'
  const [activeTab, setActiveTab] = useState<'job-circle' | 'teams' | 'validator'>('job-circle');

  // Mobile-Parity Interactive Stat Filter
  type StatFilter = 'all' | 'active_opps' | 'pending_opps' | 'total_apps' | 'under_review' | 'selected';
  const [selectedStat, setSelectedStat] = useState<StatFilter>('all');

  // Core State
  const [opportunities, setOpportunities] = useState<AdminJobOpportunity[]>(BASELINE_M43_OPPORTUNITIES);
  const [applications, setApplications] = useState<MobileJobApplication[]>([]);
  const [ministryTeams, setMinistryTeams] = useState<AdminMinistryTeamDetail[]>(BASELINE_M43_TEAMS);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string>('JOB-2026-01');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [compFilter, setCompFilter] = useState<string>('ALL');

  // Modals
  const [isCreateOppModalOpen, setIsCreateOppModalOpen] = useState(false);
  const [isEditOppModalOpen, setIsEditOppModalOpen] = useState(false);
  const [editingOppTarget, setEditingOppTarget] = useState<AdminJobOpportunity | null>(null);
  const [deletingOppId, setDeletingOppId] = useState<string | null>(null);

  // Mobile-Parity Application Review & Interview Scheduling Modals
  const [selectedMobileApp, setSelectedMobileApp] = useState<MobileJobApplication | null>(null);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deletingAppTarget, setDeletingAppTarget] = useState<MobileJobApplication | null>(null);

  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [interviewDate, setInterviewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [interviewTime, setInterviewTime] = useState('10:00 AM');
  const [interviewLocation, setInterviewLocation] = useState('Rhema Church / Online Meet');
  const [interviewNotes, setInterviewNotes] = useState('');

  // Legacy Applicant Review Modal (kept for compatibility)
  const [reviewingApplicant, setReviewingApplicant] = useState<AdminJobApplicant | null>(null);

  // Volunteer Assignment Modal & 5-Gate Engine State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignTargetTeamId, setAssignTargetTeamId] = useState<string>('TEAM-01');
  const [assignForm, setAssignForm] = useState({
    volunteerId: 'VOL-2026-03',
    subteam: 'Sanctuary Seating & Protocol',
    roleName: 'Aisle Protocol Usher',
    serviceSlot: '08:30 AM (1st Service)',
    startTime: '08:00 AM',
    endTime: '10:30 AM',
  });
  const [validationResult, setValidationResult] = useState<{ valid: boolean; error?: string } | null>(null);

  // Form State for Create & Edit Job Opportunity (Mobile + Web unified)
  const [categories, setCategories] = useState(MOBILE_MINISTRY_CATEGORIES);
  const [roleTypes, setRoleTypes] = useState(MOBILE_ROLE_TYPES);
  const [compensationTypes, setCompensationTypes] = useState(MOBILE_COMPENSATION_TYPES);
  const [schedules, setSchedules] = useState<ScheduleSlot[]>([
    { days: ['Sunday'], startTime: '9:00 AM', endTime: '12:00 PM' },
  ]);
  const [responsibilitiesList, setResponsibilitiesList] = useState<string[]>(['']);
  const [skillsList, setSkillsList] = useState<string[]>(['']);
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [uploadingThumbnail, setUploadingThumbnail] = useState<boolean>(false);
  const [savingOpp, setSavingOpp] = useState<boolean>(false);

  // Inline "+ New" custom option inputs
  const [newCategoryOpen, setNewCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newRoleTypeOpen, setNewRoleTypeOpen] = useState(false);
  const [newRoleTypeName, setNewRoleTypeName] = useState('');
  const [newCompTypeOpen, setNewCompTypeOpen] = useState(false);
  const [newCompTypeName, setNewCompTypeName] = useState('');

  const [oppFormData, setOppFormData] = useState({
    title: '',
    categoryId: 'pastoral',
    categoryName: 'Pastoral Ministry',
    department: 'Pastoral Ministry',
    opportunityType: 'volunteer',
    compensationType: 'unpaid',
    compensationDetails: '',
    timeCommitment: 'Sunday · 9:00 AM – 12:00 PM',
    location: '',
    status: 'approved' as AdminJobOpportunityStatus,
    description: '',
    requirementsStr: '',
    responsibilitiesStr: '',
    requiredSkillsStr: '',
    closingDate: '2026-12-31',
  });
  const [oppFormErrors, setOppFormErrors] = useState<Record<string, string>>({});

  // Real-time Firestore sync for opportunities, applications, and teams
  useEffect(() => {
    const oppCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_opportunities');
    const unsubOpp = onSnapshot(
      oppCol,
      async (snapshot) => {
        if (snapshot.empty) {
          try {
            const batch = writeBatch(db);
            BASELINE_M43_OPPORTUNITIES.forEach((opp) => {
              batch.set(doc(oppCol, opp.id), {
                ...opp,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
            await batch.commit();
          } catch (seedErr) {
            console.error('[AdminJobCirclePage] Seeding opps error:', seedErr);
            setOpportunities(BASELINE_M43_OPPORTUNITIES);
          }
        } else {
          const loaded: AdminJobOpportunity[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              demoTag: data.demoTag,
              title: data.title || 'Opportunity',
              categoryId: data.categoryId || '',
              categoryName: data.categoryName || data.department || 'Ministry',
              department: data.categoryName || data.department || 'Ministry',
              opportunityType: data.opportunityType || 'volunteer',
              compensationType: data.compensationType || 'unpaid',
              compensationDetails: data.compensationDetails || '',
              timeCommitment: data.timeCommitment || '',
              location: data.location || 'Church Campus',
              status: data.status || 'approved',
              description: data.description || '',
              responsibilities: Array.isArray(data.responsibilities) ? data.responsibilities : [],
              requiredSkills: Array.isArray(data.requiredSkills) ? data.requiredSkills : [],
              requirements: Array.isArray(data.requirements)
                ? data.requirements
                : Array.isArray(data.requiredSkills)
                ? data.requiredSkills
                : [],
              postedDate: data.postedDate || '2026-11-24',
              closingDate: data.closingDate || '2026-12-31',
              totalApplicants: data.applicationsCount ?? data.totalApplicants ?? (Array.isArray(data.applicants) ? data.applicants.length : 0),
              applicationsCount: data.applicationsCount ?? 0,
              applicants: Array.isArray(data.applicants) ? data.applicants : [],
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          });
          loaded.sort((a, b) => {
            const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
            const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
            return timeB - timeA;
          });
          setOpportunities(loaded);
        }
      },
      (err) => {
        console.error('[AdminJobCirclePage] Opps error:', err);
        setOpportunities(BASELINE_M43_OPPORTUNITIES);
      }
    );

    const appCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_applications');
    const unsubApps = onSnapshot(
      appCol,
      (snapshot) => {
        const loadedApps: MobileJobApplication[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            churchId: data.churchId || 'rhema',
            opportunityId: data.opportunityId || '',
            opportunityTitle: data.opportunityTitle || 'Ministry Role',
            categoryId: data.categoryId || '',
            categoryName: data.categoryName || '',
            opportunityType: data.opportunityType || 'volunteer',
            compensationType: data.compensationType || 'unpaid',
            memberId: data.memberId || '',
            memberName: data.memberName || 'Applicant',
            memberPhone: data.memberPhone || '',
            memberEmail: data.memberEmail || '',
            applicationMessage: data.applicationMessage || '',
            resumeAttachment: data.resumeAttachment || undefined,
            status: (data.status || 'submitted') as MobileApplicationStatus,
            meetingDate: data.meetingDate || '',
            meetingTime: data.meetingTime || '',
            meetingLocation: data.meetingLocation || '',
            meetingNotes: data.meetingNotes || '',
            adminNotes: data.adminNotes || '',
            reviewedBy: data.reviewedBy || '',
            reviewedByName: data.reviewedByName || '',
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        loadedApps.sort((a, b) => {
          const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
          const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
          return timeB - timeA;
        });
        setApplications(loadedApps);
      },
      (err) => {
        console.error('[AdminJobCirclePage] Apps error:', err);
      }
    );

    const teamCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_teams');
    const unsubTeam = onSnapshot(
      teamCol,
      async (snapshot) => {
        if (snapshot.empty) {
          try {
            const batch = writeBatch(db);
            BASELINE_M43_TEAMS.forEach((t) => {
              batch.set(doc(teamCol, t.teamId), {
                ...t,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
            await batch.commit();
          } catch (seedErr) {
            console.error('[AdminJobCirclePage] Seeding teams error:', seedErr);
            setMinistryTeams(BASELINE_M43_TEAMS);
          }
        } else {
          const loaded: AdminMinistryTeamDetail[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              teamId: d.id,
              teamName: data.teamName || 'Ministry Team',
              departmentKey: data.departmentKey || 'Ushering & Hospitality',
              subteams: Array.isArray(data.subteams) ? data.subteams : [],
              teamLead: data.teamLead || 'Team Lead',
              leadPhoneMasked: data.leadPhoneMasked || '+91 98450-XXXXX',
              targetQuota: data.targetQuota || 20,
              meetingSchedule: data.meetingSchedule || 'Weekly',
              meetingLocation: data.meetingLocation || 'Church Sanctuary',
              assignedVolunteers: Array.isArray(data.assignedVolunteers) ? data.assignedVolunteers : [],
            };
          });
          setMinistryTeams(loaded);
        }
      },
      (err) => {
        console.error('[AdminJobCirclePage] Teams error:', err);
        setMinistryTeams(BASELINE_M43_TEAMS);
      }
    );

    return () => {
      unsubOpp();
      unsubApps();
      unsubTeam();
    };
  }, []);

  const persistState = async (newOpps: AdminJobOpportunity[], newTeams: AdminMinistryTeamDetail[]) => {
    setOpportunities(newOpps);
    setMinistryTeams(newTeams);
    try {
      const batch = writeBatch(db);
      const oppCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_opportunities');
      newOpps.forEach((opp) => {
        batch.set(
          doc(oppCol, opp.id),
          {
            ...opp,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });

      const teamCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_teams');
      newTeams.forEach((t) => {
        batch.set(
          doc(teamCol, t.teamId),
          {
            ...t,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });
      await batch.commit();
    } catch (err) {
      console.error('[AdminJobCirclePage] Firestore persist error:', err);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleResetDemoData = async () => {
    try {
      const batch = writeBatch(db);
      const oppCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_opportunities');
      BASELINE_M43_OPPORTUNITIES.forEach((opp) => {
        batch.set(doc(oppCol, opp.id), {
          ...opp,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const teamCol = collection(db, 'Rhema Church', 'rhema', 'job_circle_teams');
      BASELINE_M43_TEAMS.forEach((t) => {
        batch.set(doc(teamCol, t.teamId), {
          ...t,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      console.error('[AdminJobCirclePage] Reset error:', err);
    }
    setOpportunities(BASELINE_M43_OPPORTUNITIES);
    setMinistryTeams(BASELINE_M43_TEAMS);
    setSelectedOpportunityId('JOB-2026-01');
    showToast('Reset to baseline Job Circle opportunities and canonical Ministry Teams');
  };

  // =========================================================================
  // DYNAMIC KPI CALCULATIONS (EXACT 160 VOLUNTEER QUOTA TARGET)
  // =========================================================================

  const kpis = useMemo(() => {
    const activeOppsCount = opportunities.filter(
      (o) => o.status === 'approved' || o.status === 'Published'
    ).length;
    const pendingOppsCount = opportunities.filter(
      (o) =>
        o.status === 'pending' ||
        o.status === 'draft' ||
        o.status === 'Draft' ||
        o.status === 'Under Review'
    ).length;
    const totalOpps = opportunities.length;

    const totalAppsCount = applications.length;
    const underReviewCount = applications.filter((a) => a.status === 'under_review').length;
    const selectedCount = applications.filter(
      (a) => a.status === 'selected' || a.status === 'joined'
    ).length;

    // Exact 160 Canonical Quota Target (preserved for Teams & Validator tabs)
    const TOTAL_CANONICAL_TARGET_QUOTA = 160;
    const totalActiveAssignedVolunteers = ministryTeams.reduce(
      (acc, team) =>
        acc + team.assignedVolunteers.filter((v) => v.assignmentStatus === 'Active').length,
      0
    );

    const overallQuotaFillRatePct = Number(
      ((totalActiveAssignedVolunteers / TOTAL_CANONICAL_TARGET_QUOTA) * 100).toFixed(1)
    );

    return {
      activeOppsCount,
      pendingOppsCount,
      publishedOpps: activeOppsCount,
      totalOpps,
      totalAppsCount,
      underReviewCount,
      selectedCount,
      totalApplicantsCount: totalAppsCount,
      totalActiveAssignedVolunteers,
      targetQuotaBaseline: TOTAL_CANONICAL_TARGET_QUOTA,
      overallQuotaFillRatePct,
    };
  }, [opportunities, applications, ministryTeams]);

  const showOpportunities =
    selectedStat === 'all' || selectedStat === 'active_opps' || selectedStat === 'pending_opps';
  const showApplications =
    selectedStat === 'all' ||
    selectedStat === 'total_apps' ||
    selectedStat === 'under_review' ||
    selectedStat === 'selected';

  // Filtered Opportunities (matching mobile stat cards + optional search)
  const filteredOpportunities = useMemo(() => {
    return opportunities.filter((o) => {
      if (selectedStat === 'active_opps' && o.status !== 'approved' && o.status !== 'Published') {
        return false;
      }
      if (
        selectedStat === 'pending_opps' &&
        o.status !== 'pending' &&
        o.status !== 'draft' &&
        o.status !== 'Draft' &&
        o.status !== 'Under Review'
      ) {
        return false;
      }
      const matchesSearch =
        !searchQuery ||
        o.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (o.categoryName || o.department).toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
      const matchesComp = compFilter === 'ALL' || o.compensationType === compFilter;
      return matchesSearch && matchesStatus && matchesComp;
    });
  }, [opportunities, selectedStat, searchQuery, statusFilter, compFilter]);

  const filteredMobileApplications = useMemo(() => {
    return applications.filter((app) => {
      if (selectedStat === 'under_review' && app.status !== 'under_review') return false;
      if (selectedStat === 'selected' && app.status !== 'selected' && app.status !== 'joined') return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          app.memberName.toLowerCase().includes(q) ||
          app.opportunityTitle.toLowerCase().includes(q) ||
          app.memberPhone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [applications, selectedStat, searchQuery]);

  // All Applicants Flattened for Legacy Pipeline View
  const allPipelineApplicants = useMemo(() => {
    return opportunities.flatMap((o) =>
      (o.applicants || []).map((app) => ({
        ...app,
        opportunityTitle: o.title,
        opportunityDepartment: o.department,
      }))
    );
  }, [opportunities]);

  // Selected Opportunity
  const activeOpportunity = useMemo(() => {
    return (
      opportunities.find((o) => o.id === selectedOpportunityId) ||
      opportunities[0] ||
      BASELINE_M43_OPPORTUNITIES[0]
    );
  }, [opportunities, selectedOpportunityId]);

  // =========================================================================
  // THE FIVE VOLUNTEER VALIDATION GATES (STRICT ENFORCEMENT - NO OVERRIDES)
  // =========================================================================

  const executeFiveValidationGates = (
    vol: AdminVolunteerApplication,
    targetTeam: AdminMinistryTeamDetail,
    subteam: string,
    roleName: string,
    serviceSlot: string,
    startTime: string,
    endTime: string
  ): { valid: boolean; error?: string } => {
    // GATE 1: Canonical Department Compatibility
    if (vol.department !== targetTeam.departmentKey) {
      return {
        valid: false,
        error: `Gate 1 Violation: Incompatible Department. Volunteer belongs to "${vol.department}", which cannot be assigned to "${targetTeam.departmentKey}".`,
      };
    }

    // GATE 2: Availability and Service-Slot Compatibility
    const volAvail = vol.availability;
    const isSlotCompatible =
      volAvail === 'Special Events' ||
      (volAvail === 'Sunday 1st Service' && serviceSlot.includes('1st Service')) ||
      (volAvail === 'Sunday 2nd Service' && serviceSlot.includes('2nd Service')) ||
      (volAvail === 'Sunday Youth' && serviceSlot.includes('Youth')) ||
      (volAvail === 'Mid-Week' && serviceSlot.includes('Mid-Week'));

    if (!isSlotCompatible) {
      return {
        valid: false,
        error: `Gate 2 Violation: Availability Incompatible. Volunteer's declared M39 availability is "${volAvail}", which does not cover slot "${serviceSlot}".`,
      };
    }

    // GATE 3: Duplicate Assignment Prevention
    const alreadyInTeam = targetTeam.assignedVolunteers.some(
      (a) => a.volunteerId === vol.id && a.assignmentStatus === 'Active' && a.roleName === roleName
    );
    if (alreadyInTeam) {
      return {
        valid: false,
        error: `Gate 3 Violation: Duplicate Assignment. Volunteer "${vol.volunteerName}" is already actively serving as "${roleName}" in this team.`,
      };
    }

    // GATE 4: Existing Assignment & Schedule Conflict Detection (Time-Interval Overlap)
    const newStartMin = parseTimeToMinutes(startTime);
    const newEndMin = parseTimeToMinutes(endTime);

    for (const team of ministryTeams) {
      for (const a of team.assignedVolunteers) {
        if (a.volunteerId === vol.id && a.assignmentStatus === 'Active' && a.serviceSlot === serviceSlot) {
          const aStartMin = parseTimeToMinutes(a.startTime);
          const aEndMin = parseTimeToMinutes(a.endTime);
          // Overlap: newStart < aEnd && newEnd > aStart
          if (newStartMin < aEndMin && newEndMin > aStartMin) {
            return {
              valid: false,
              error: `Gate 4 Violation: Schedule Collision. Volunteer is already scheduled in "${team.teamName}" (${a.roleName}) from ${a.startTime} to ${a.endTime} on ${a.serviceSlot}.`,
            };
          }
        }
      }
    }

    // GATE 5: Team Capacity and Quota Enforcement
    const activeCount = targetTeam.assignedVolunteers.filter((a) => a.assignmentStatus === 'Active').length;
    if (activeCount >= targetTeam.targetQuota) {
      return {
        valid: false,
        error: `Gate 5 Violation: Team Capacity Reached. "${targetTeam.teamName}" has reached its maximum canonical quota of ${targetTeam.targetQuota} volunteers.`,
      };
    }

    return { valid: true };
  };

  // Re-run validation whenever assignment form changes
  useEffect(() => {
    if (!isAssignModalOpen) {
      setValidationResult(null);
      return;
    }
    const vol = INITIAL_ADMIN_VOLUNTEERS.find((v) => v.id === assignForm.volunteerId);
    const team = ministryTeams.find((t) => t.teamId === assignTargetTeamId);
    if (!vol || !team) {
      setValidationResult(null);
      return;
    }
    const res = executeFiveValidationGates(
      vol,
      team,
      assignForm.subteam,
      assignForm.roleName,
      assignForm.serviceSlot,
      assignForm.startTime,
      assignForm.endTime
    );
    setValidationResult(res);
  }, [assignForm, assignTargetTeamId, isAssignModalOpen, ministryTeams]);

  // =========================================================================
  // ACTIONS: OPPORTUNITY CRUD
  // =========================================================================

  const openCreateOppModal = () => {
    setEditingOppTarget(null);
    setOppFormData({
      title: '',
      categoryId: categories[0]?.id || 'pastoral',
      categoryName: categories[0]?.name || 'Pastoral Ministry',
      department: categories[0]?.name || 'Pastoral Ministry',
      opportunityType: 'volunteer',
      compensationType: 'unpaid',
      compensationDetails: '',
      timeCommitment: 'Sunday · 9:00 AM – 12:00 PM',
      location: '',
      status: 'approved',
      description: '',
      requirementsStr: '',
      responsibilitiesStr: '',
      requiredSkillsStr: '',
      closingDate: '2026-12-31',
    });
    setSchedules([{ days: ['Sunday'], startTime: '9:00 AM', endTime: '12:00 PM' }]);
    setResponsibilitiesList(['']);
    setSkillsList(['']);
    setThumbnailUrl('');
    setNewCategoryOpen(false);
    setNewRoleTypeOpen(false);
    setNewCompTypeOpen(false);
    setOppFormErrors({});
    setIsCreateOppModalOpen(true);
  };

  const openEditOppModal = (opp: AdminJobOpportunity) => {
    setEditingOppTarget(opp);
    const matchedCat =
      categories.find(
        (c) => c.id === opp.categoryId || c.name === (opp.categoryName || opp.department)
      ) || categories[0];
    setOppFormData({
      title: opp.title,
      categoryId: opp.categoryId || matchedCat.id,
      categoryName: opp.categoryName || opp.department || matchedCat.name,
      department: opp.categoryName || opp.department || matchedCat.name,
      opportunityType: opp.opportunityType || 'volunteer',
      compensationType: opp.compensationType || 'unpaid',
      compensationDetails: opp.compensationDetails || '',
      timeCommitment: opp.timeCommitment || 'Sunday · 9:00 AM – 12:00 PM',
      location: opp.location || '',
      status: opp.status,
      description: opp.description || '',
      requirementsStr: (opp.requirements || []).join('\n'),
      responsibilitiesStr: (opp.responsibilities || []).join('\n'),
      requiredSkillsStr: (opp.requiredSkills || []).join(', '),
      closingDate: opp.closingDate || '2026-12-31',
    });
    setSchedules([{ days: ['Sunday'], startTime: '9:00 AM', endTime: '12:00 PM' }]);
    setResponsibilitiesList(
      opp.responsibilities && opp.responsibilities.length > 0 ? opp.responsibilities : ['']
    );
    setSkillsList(
      opp.requiredSkills && opp.requiredSkills.length > 0 ? opp.requiredSkills : ['']
    );
    setThumbnailUrl((opp as any).thumbnailUrl || '');
    setNewCategoryOpen(false);
    setNewRoleTypeOpen(false);
    setNewCompTypeOpen(false);
    setOppFormErrors({});
    setIsEditOppModalOpen(true);
  };

  const handleThumbnailUpload = async (file: File) => {
    try {
      setUploadingThumbnail(true);
      const ext = file.name.split('.').pop() || 'jpg';
      const storageRef = ref(storage, `job_circle/thumbnails/job_${Date.now()}.${ext}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setThumbnailUrl(url);
      showToast('Banner image uploaded.');
    } catch (err) {
      console.error('[AdminJobCirclePage] Thumbnail upload failed:', err);
      showToast('Could not upload banner image.');
    } finally {
      setUploadingThumbnail(false);
    }
  };

  const handleAddCustomCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const id = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now().toString().slice(-3);
    try {
      await setDoc(doc(db, 'Rhema Church', 'rhema', 'job_circle_categories', id), {
        id,
        name: trimmed,
        nameTelugu: '',
        icon: 'Briefcase',
        order: Date.now(),
        isEnabled: true,
      });
    } catch (e) {
      console.warn('Custom category Firestore save:', e);
    }
    setCategories((prev) => [...prev, { id, name: trimmed }]);
    setOppFormData((prev) => ({
      ...prev,
      categoryId: id,
      categoryName: trimmed,
      department: trimmed,
    }));
    setNewCategoryName('');
    setNewCategoryOpen(false);
    showToast(`Added category "${trimmed}".`);
  };

  const handleAddCustomRoleType = async () => {
    const trimmed = newRoleTypeName.trim();
    if (!trimmed) return;
    const value = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '_');
    try {
      await setDoc(
        doc(db, 'Rhema Church', 'rhema', 'job_circle_settings', 'configs'),
        { opportunityTypes: arrayUnion({ label: trimmed, value }) },
        { merge: true }
      );
    } catch (e) {
      console.warn('Custom role type save:', e);
    }
    setRoleTypes((prev) => [...prev, { label: trimmed, value }]);
    setOppFormData((prev) => ({ ...prev, opportunityType: value }));
    setNewRoleTypeName('');
    setNewRoleTypeOpen(false);
    showToast(`Added opportunity type "${trimmed}".`);
  };

  const handleAddCustomCompType = async () => {
    const trimmed = newCompTypeName.trim();
    if (!trimmed) return;
    const value = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '_');
    try {
      await setDoc(
        doc(db, 'Rhema Church', 'rhema', 'job_circle_settings', 'configs'),
        { compensationTypes: arrayUnion({ label: trimmed, value }) },
        { merge: true }
      );
    } catch (e) {
      console.warn('Custom comp type save:', e);
    }
    setCompensationTypes((prev) => [...prev, { label: trimmed, value }]);
    setOppFormData((prev) => ({ ...prev, compensationType: value }));
    setNewCompTypeName('');
    setNewCompTypeOpen(false);
    showToast(`Added compensation type "${trimmed}".`);
  };

  const formatSchedulesSummary = (slots: ScheduleSlot[]): string => {
    if (!slots.length) return 'Flexible schedule';
    return slots
      .map((s) => {
        const shortDays = s.days
          .map((d) => WEEKDAYS.find((w) => w.full === d)?.label || d.slice(0, 3))
          .join(', ');
        return `${shortDays} · ${s.startTime} – ${s.endTime}`;
      })
      .join('\n');
  };

  const handleToggleDay = (slotIdx: number, dayFull: string) => {
    setSchedules((prev) =>
      prev.map((slot, idx) => {
        if (idx !== slotIdx) return slot;
        const exists = slot.days.includes(dayFull);
        if (exists && slot.days.length <= 1) return slot;
        return {
          ...slot,
          days: exists ? slot.days.filter((d) => d !== dayFull) : [...slot.days, dayFull],
        };
      })
    );
  };

  const validateOppForm = () => {
    const errors: Record<string, string> = {};
    if (!oppFormData.title.trim()) errors.title = 'Position title is required';
    if (!oppFormData.description.trim()) errors.description = 'Calling & job description is required';
    setOppFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveOpportunity = async (publish: boolean) => {
    if (!validateOppForm()) return;

    try {
      setSavingOpp(true);
      const matchedCat =
        categories.find((c) => c.id === oppFormData.categoryId) || categories[0];
      const responsibilities = responsibilitiesList.map((r) => r.trim()).filter(Boolean);
      const requiredSkills = skillsList.map((s) => s.trim()).filter(Boolean);
      const timeCommitment = formatSchedulesSummary(schedules);
      const statusToSave: AdminJobOpportunityStatus = publish ? 'approved' : 'draft';

      if (editingOppTarget) {
        await setDoc(
          doc(db, 'Rhema Church', 'rhema', 'job_circle_opportunities', editingOppTarget.id),
          {
            title: oppFormData.title.trim(),
            categoryId: matchedCat.id,
            categoryName: matchedCat.name,
            department: matchedCat.name,
            opportunityType: oppFormData.opportunityType,
            compensationType: oppFormData.compensationType,
            compensationDetails: oppFormData.compensationDetails.trim(),
            timeCommitment,
            location: oppFormData.location.trim(),
            thumbnailUrl: thumbnailUrl.trim(),
            status: statusToSave,
            description: oppFormData.description.trim(),
            responsibilities,
            requiredSkills,
            requirements: requiredSkills,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setIsEditOppModalOpen(false);
        setEditingOppTarget(null);
        showToast(publish ? `Updated & published "${oppFormData.title}"` : `Saved "${oppFormData.title}" as draft`);
      } else {
        const newRef = doc(collection(db, 'Rhema Church', 'rhema', 'job_circle_opportunities'));
        const newId = newRef.id;
        await setDoc(newRef, {
          id: newId,
          churchId: 'rhema',
          title: oppFormData.title.trim(),
          categoryId: matchedCat.id,
          categoryName: matchedCat.name,
          department: matchedCat.name,
          opportunityType: oppFormData.opportunityType,
          compensationType: oppFormData.compensationType,
          compensationDetails: oppFormData.compensationDetails.trim(),
          timeCommitment,
          location: oppFormData.location.trim(),
          thumbnailUrl: thumbnailUrl.trim(),
          status: statusToSave,
          description: oppFormData.description.trim(),
          responsibilities,
          requiredSkills,
          requirements: requiredSkills,
          postedDate: new Date().toISOString().split('T')[0],
          closingDate: oppFormData.closingDate || '2026-12-31',
          applicationsCount: 0,
          createdById: user?.uid || 'admin',
          createdByName: (profile as any)?.name || user?.displayName || 'Admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedOpportunityId(newId);
        setIsCreateOppModalOpen(false);
        showToast(publish ? `Published "${oppFormData.title}"` : `Saved "${oppFormData.title}" as draft`);
      }
    } catch (err) {
      console.error('[AdminJobCirclePage] Save opp error:', err);
      showToast('Failed to save opportunity to Firestore.');
    } finally {
      setSavingOpp(false);
    }
  };

  const handleToggleOpportunityStatus = async (
    opp: AdminJobOpportunity,
    newStatus: 'approved' | 'closed'
  ) => {
    try {
      const updates: any = {
        status: newStatus,
        updatedAt: serverTimestamp(),
      };
      if (newStatus === 'approved') {
        updates.approvedById = user?.uid || 'admin';
        updates.approvedByName = (profile as any)?.name || user?.displayName || 'Admin';
        updates.approvedAt = serverTimestamp();
      }
      await updateDoc(
        doc(db, 'Rhema Church', 'rhema', 'job_circle_opportunities', opp.id),
        updates
      );
      showToast(`Opportunity marked as ${newStatus}.`);
    } catch (err) {
      console.error('[AdminJobCirclePage] Toggle opp status error:', err);
      showToast('Could not update opportunity status.');
    }
  };

  const handleConfirmDeleteOpp = async () => {
    if (!deletingOppId) return;
    try {
      await deleteDoc(doc(db, 'Rhema Church', 'rhema', 'job_circle_opportunities', deletingOppId));
      setDeletingOppId(null);
      showToast('Ministry opportunity removed successfully.');
    } catch (err) {
      console.error('[AdminJobCirclePage] Delete opp error:', err);
      showToast('Could not delete opportunity.');
    }
  };

  // =========================================================================
  // ACTIONS: MOBILE-PARITY APPLICATION REVIEW & INTERVIEW SCHEDULER
  // =========================================================================

  const handleOpenMobileReview = (app: MobileJobApplication) => {
    setSelectedMobileApp(app);
    setAdminNotes(app.adminNotes || '');
    setReviewModalVisible(true);
  };

  const handleUpdateMobileAppStatus = async (newStatus: MobileApplicationStatus) => {
    if (!selectedMobileApp) return;
    try {
      setUpdatingStatus(true);
      await updateDoc(
        doc(db, 'Rhema Church', 'rhema', 'job_circle_applications', selectedMobileApp.id),
        {
          status: newStatus,
          reviewedBy: user?.uid || 'admin',
          reviewedByName: (profile as any)?.name || user?.displayName || 'Admin',
          reviewedAt: serverTimestamp(),
          adminNotes: adminNotes.trim(),
          updatedAt: serverTimestamp(),
        }
      );
      setSelectedMobileApp((prev) =>
        prev ? { ...prev, status: newStatus, adminNotes: adminNotes.trim() } : null
      );
      showToast(`Application updated to ${newStatus.replace(/_/g, ' ')}.`);
    } catch (err) {
      console.error('[AdminJobCirclePage] Update app status error:', err);
      showToast('Could not update application status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleOpenScheduleModal = () => {
    if (!selectedMobileApp) return;
    setInterviewDate(selectedMobileApp.meetingDate || new Date().toISOString().split('T')[0]);
    setInterviewTime(selectedMobileApp.meetingTime || '10:00 AM');
    setInterviewLocation(selectedMobileApp.meetingLocation || 'Rhema Church / Online Meet');
    setInterviewNotes(selectedMobileApp.meetingNotes || '');
    setScheduleModalVisible(true);
  };

  const handleConfirmScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMobileApp) return;
    try {
      setUpdatingStatus(true);
      const dateStr = interviewDate || new Date().toISOString().split('T')[0];
      const timeStr = interviewTime.trim() || '10:00 AM';
      const locStr = interviewLocation.trim() || 'Rhema Church / Online Meet';
      const notesStr = interviewNotes.trim();

      await updateDoc(
        doc(db, 'Rhema Church', 'rhema', 'job_circle_applications', selectedMobileApp.id),
        {
          status: 'meeting_scheduled',
          reviewedBy: user?.uid || 'admin',
          reviewedByName: (profile as any)?.name || user?.displayName || 'Admin',
          reviewedAt: serverTimestamp(),
          meetingDate: dateStr,
          meetingTime: timeStr,
          meetingLocation: locStr,
          meetingNotes: notesStr,
          adminNotes: adminNotes.trim(),
          updatedAt: serverTimestamp(),
        }
      );

      setSelectedMobileApp((prev) =>
        prev
          ? {
              ...prev,
              status: 'meeting_scheduled',
              meetingDate: dateStr,
              meetingTime: timeStr,
              meetingLocation: locStr,
              meetingNotes: notesStr,
              adminNotes: adminNotes.trim(),
            }
          : null
      );
      setScheduleModalVisible(false);
      showToast(`Interview scheduled for ${dateStr} at ${timeStr}.`);
    } catch (err) {
      console.error('[AdminJobCirclePage] Schedule interview error:', err);
      showToast('Could not schedule interview.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmDeleteMobileApp = async () => {
    if (!deletingAppTarget) return;
    try {
      await deleteDoc(
        doc(db, 'Rhema Church', 'rhema', 'job_circle_applications', deletingAppTarget.id)
      );
      if (deletingAppTarget.opportunityId) {
        await updateDoc(
          doc(
            db,
            'Rhema Church',
            'rhema',
            'job_circle_opportunities',
            deletingAppTarget.opportunityId
          ),
          { applicationsCount: increment(-1) }
        ).catch(() => {});
      }
      if (selectedMobileApp?.id === deletingAppTarget.id) {
        setReviewModalVisible(false);
        setSelectedMobileApp(null);
      }
      setDeletingAppTarget(null);
      showToast('Application removed successfully.');
    } catch (err) {
      console.error('[AdminJobCirclePage] Delete app error:', err);
      showToast('Could not delete application.');
    }
  };

  // =========================================================================
  // ACTIONS: APPLICANT STAGE ADVANCEMENT (5-STAGE PIPELINE)
  // =========================================================================

  const handleAdvanceApplicantStage = (
    oppId: string,
    appId: string,
    newStage: AdminJobApplicantStatus
  ) => {
    const nextOpps = opportunities.map((opp) => {
      if (opp.id === oppId) {
        const nextApps = (opp.applicants || []).map((app) =>
          app.id === appId ? { ...app, currentStage: newStage } : app
        );
        return { ...opp, applicants: nextApps };
      }
      return opp;
    });

    persistState(nextOpps, ministryTeams);
    if (reviewingApplicant && reviewingApplicant.id === appId) {
      setReviewingApplicant({ ...reviewingApplicant, currentStage: newStage });
    }
    showToast(`Applicant transitioned to "${newStage}" (Simulated)`);
  };

  // =========================================================================
  // ACTIONS: VOLUNTEER ASSIGNMENT & REMOVAL (5-GATE ENFORCED)
  // =========================================================================

  const handleConfirmVolunteerAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validationResult || !validationResult.valid) {
      showToast('Assignment blocked by volunteer validation gates.');
      return;
    }

    const vol = INITIAL_ADMIN_VOLUNTEERS.find((v) => v.id === assignForm.volunteerId);
    if (!vol) return;

    const newAssignment: M43AssignedVolunteer = {
      volunteerId: vol.id,
      volunteerName: vol.volunteerName,
      subteam: assignForm.subteam,
      roleName: assignForm.roleName,
      assignedDate: new Date().toISOString().split('T')[0],
      serviceSlot: assignForm.serviceSlot,
      startTime: assignForm.startTime,
      endTime: assignForm.endTime,
      assignmentStatus: 'Active',
    };

    const nextTeams = ministryTeams.map((team) => {
      if (team.teamId === assignTargetTeamId) {
        return {
          ...team,
          assignedVolunteers: [newAssignment, ...team.assignedVolunteers],
        };
      }
      return team;
    });

    persistState(opportunities, nextTeams);
    setIsAssignModalOpen(false);
    showToast(`Assigned ${vol.volunteerName} to ${newAssignment.subteam} (Simulated)`);
  };

  const handleRemoveVolunteerFromTeam = (teamId: string, volunteerId: string) => {
    const nextTeams = ministryTeams.map((team) => {
      if (team.teamId === teamId) {
        const updated = team.assignedVolunteers.filter((v) => v.volunteerId !== volunteerId);
        return { ...team, assignedVolunteers: updated };
      }
      return team;
    });

    persistState(opportunities, nextTeams);
    showToast('Removed volunteer from team roster (Simulated)');
  };

  return (
    <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
      <AdminNavigationShell>
        <div className="min-h-screen bg-[#FAF7F2] text-[#0F172A] p-4 md:p-8 space-y-6">
          {/* Top Header (Exact Mobile App Color Format) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[#0F172A] shrink-0">
                <Briefcase size={20} />
              </div>
              <div>
                <h1 className="text-xl font-serif font-bold text-[#0F172A] tracking-tight">
                  Job Circle
                </h1>
                <p className="text-xs text-[#475569]">
                  Manage church ministry postings, review applicant pipelines, and schedule interviews.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <button
                type="button"
                onClick={openCreateOppModal}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-black hover:bg-neutral-800 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Plus size={14} />
                <span>New Role</span>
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

          {/* Sub-Tabs Navigation */}
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5 shadow-sm overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('job-circle')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                activeTab === 'job-circle'
                  ? 'bg-black text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Briefcase size={15} />
              <span>Job Circle ({opportunities.length} Roles · {applications.length} Applicants)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('teams')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                activeTab === 'teams'
                  ? 'bg-[#1E6F43] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Building size={15} />
              <span>Ministry Teams &amp; Quotas (6 Departments)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('validator')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                activeTab === 'validator'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Shield size={15} />
              <span>Volunteer 5-Gate Validator</span>
            </button>
          </div>

          {/* ========================================================================= */}
          {/* TAB 1: JOB CIRCLE (EXACT MOBILE APP COLOR FORMAT & LAYOUT)                */}
          {/* ========================================================================= */}
          {activeTab === 'job-circle' && (
            <div className="space-y-5">
              {/* 6 Interactive Stat Cards (3x2 Grid matching Mobile App Gradients & Colors) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {/* 1. Total Roles */}
                <button
                  type="button"
                  onClick={() => setSelectedStat('all')}
                  className={`text-center rounded-2xl p-4 bg-gradient-to-br from-white via-[#F8FAFC] to-[#EFF6FF] transition-all shadow-sm ${
                    selectedStat === 'all'
                      ? 'border-2 border-[#1E40AF] shadow-md'
                      : 'border border-[rgba(30,64,175,0.22)] hover:border-[#1E40AF]/60'
                  }`}
                >
                  <div className="w-10 h-1 rounded-full bg-[#1E40AF] mx-auto mb-2" />
                  <div className="text-2xl font-serif font-bold text-[#1E40AF]">{kpis.totalOpps}</div>
                  <div className="flex items-center justify-center gap-1.5 mt-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${selectedStat === 'all' ? 'text-[#1E40AF]' : 'text-[#475569]'}`}>
                      Total Roles
                    </span>
                    {selectedStat === 'all' && <span className="w-1.5 h-1.5 rounded-full bg-[#1E40AF]" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {selectedStat === 'all' ? 'Selected ✓' : 'Tap to filter'}
                  </p>
                </button>

                {/* 2. Active */}
                <button
                  type="button"
                  onClick={() => setSelectedStat((prev) => (prev === 'active_opps' ? 'all' : 'active_opps'))}
                  className={`text-center rounded-2xl p-4 bg-gradient-to-br from-white via-[#F7FCF9] to-[#ECFDF5] transition-all shadow-sm ${
                    selectedStat === 'active_opps'
                      ? 'border-2 border-[#2E7D32] shadow-md'
                      : 'border border-[rgba(62,107,82,0.22)] hover:border-[#2E7D32]/60'
                  }`}
                >
                  <div className="w-10 h-1 rounded-full bg-[#2E7D32] mx-auto mb-2" />
                  <div className="text-2xl font-serif font-bold text-[#2E7D32]">{kpis.activeOppsCount}</div>
                  <div className="flex items-center justify-center gap-1.5 mt-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${selectedStat === 'active_opps' ? 'text-[#2E7D32]' : 'text-[#475569]'}`}>
                      Active
                    </span>
                    {selectedStat === 'active_opps' && <span className="w-1.5 h-1.5 rounded-full bg-[#2E7D32]" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {selectedStat === 'active_opps' ? 'Selected ✓' : 'Published'}
                  </p>
                </button>

                {/* 3. Drafts */}
                <button
                  type="button"
                  onClick={() => setSelectedStat((prev) => (prev === 'pending_opps' ? 'all' : 'pending_opps'))}
                  className={`text-center rounded-2xl p-4 bg-gradient-to-br from-white via-[#FFFDF7] to-[#FEF3C7] transition-all shadow-sm ${
                    selectedStat === 'pending_opps'
                      ? 'border-2 border-[#B45309] shadow-md'
                      : 'border border-[rgba(166,124,61,0.24)] hover:border-[#B45309]/60'
                  }`}
                >
                  <div className="w-10 h-1 rounded-full bg-[#F59E0B] mx-auto mb-2" />
                  <div className="text-2xl font-serif font-bold text-[#B45309]">{kpis.pendingOppsCount}</div>
                  <div className="flex items-center justify-center gap-1.5 mt-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${selectedStat === 'pending_opps' ? 'text-[#B45309]' : 'text-[#475569]'}`}>
                      Drafts
                    </span>
                    {selectedStat === 'pending_opps' && <span className="w-1.5 h-1.5 rounded-full bg-[#B45309]" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {selectedStat === 'pending_opps' ? 'Selected ✓' : 'Unpublished'}
                  </p>
                </button>

                {/* 4. Applicants */}
                <button
                  type="button"
                  onClick={() => setSelectedStat((prev) => (prev === 'total_apps' ? 'all' : 'total_apps'))}
                  className={`text-center rounded-2xl p-4 bg-gradient-to-br from-white via-[#FAF5FF] to-[#F3E8FF] transition-all shadow-sm ${
                    selectedStat === 'total_apps'
                      ? 'border-2 border-[#7C3AED] shadow-md'
                      : 'border border-[rgba(124,58,237,0.22)] hover:border-[#7C3AED]/60'
                  }`}
                >
                  <div className="w-10 h-1 rounded-full bg-[#7C3AED] mx-auto mb-2" />
                  <div className="text-2xl font-serif font-bold text-[#7C3AED]">{kpis.totalAppsCount}</div>
                  <div className="flex items-center justify-center gap-1.5 mt-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${selectedStat === 'total_apps' ? 'text-[#7C3AED]' : 'text-[#475569]'}`}>
                      Applicants
                    </span>
                    {selectedStat === 'total_apps' && <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {selectedStat === 'total_apps' ? 'Selected ✓' : 'All Candidates'}
                  </p>
                </button>

                {/* 5. In Review */}
                <button
                  type="button"
                  onClick={() => setSelectedStat((prev) => (prev === 'under_review' ? 'all' : 'under_review'))}
                  className={`text-center rounded-2xl p-4 bg-gradient-to-br from-white via-[#F0F9FF] to-[#E0F2FE] transition-all shadow-sm ${
                    selectedStat === 'under_review'
                      ? 'border-2 border-[#0284C7] shadow-md'
                      : 'border border-[rgba(2,132,199,0.22)] hover:border-[#0284C7]/60'
                  }`}
                >
                  <div className="w-10 h-1 rounded-full bg-[#0284C7] mx-auto mb-2" />
                  <div className="text-2xl font-serif font-bold text-[#0284C7]">{kpis.underReviewCount}</div>
                  <div className="flex items-center justify-center gap-1.5 mt-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${selectedStat === 'under_review' ? 'text-[#0284C7]' : 'text-[#475569]'}`}>
                      In Review
                    </span>
                    {selectedStat === 'under_review' && <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7]" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {selectedStat === 'under_review' ? 'Selected ✓' : 'Under Review'}
                  </p>
                </button>

                {/* 6. Appointed */}
                <button
                  type="button"
                  onClick={() => setSelectedStat((prev) => (prev === 'selected' ? 'all' : 'selected'))}
                  className={`text-center rounded-2xl p-4 bg-gradient-to-br from-white via-[#ECFDF5] to-[#D1FAE5] transition-all shadow-sm ${
                    selectedStat === 'selected'
                      ? 'border-2 border-[#059669] shadow-md'
                      : 'border border-[rgba(5,150,105,0.22)] hover:border-[#059669]/60'
                  }`}
                >
                  <div className="w-10 h-1 rounded-full bg-[#059669] mx-auto mb-2" />
                  <div className="text-2xl font-serif font-bold text-[#059669]">{kpis.selectedCount}</div>
                  <div className="flex items-center justify-center gap-1.5 mt-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${selectedStat === 'selected' ? 'text-[#059669]' : 'text-[#475569]'}`}>
                      Appointed
                    </span>
                    {selectedStat === 'selected' && <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {selectedStat === 'selected' ? 'Selected ✓' : 'Appointed'}
                  </p>
                </button>
              </div>

              {/* Full-Width Black Primary Action Button (Exact Mobile Match) */}
              <button
                type="button"
                onClick={openCreateOppModal}
                className="w-full py-3.5 px-5 rounded-full bg-black hover:bg-neutral-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all"
              >
                <Briefcase size={16} />
                <span>Post New Ministry Opportunity</span>
              </button>

              {/* Search Bar */}
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl p-3 shadow-sm">
                <Search size={15} className="text-slate-400 ml-1" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ministry postings or applicants..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1E40AF]"
                />
              </div>

              {/* Section A: Ministry Postings */}
              {showOpportunities && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0F172A]">
                      Ministry Postings ({filteredOpportunities.length})
                    </h2>
                    {selectedStat !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSelectedStat('all')}
                        className="text-xs font-bold text-[#1D4ED8] hover:underline"
                      >
                        Show All
                      </button>
                    )}
                  </div>

                  {filteredOpportunities.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
                      No ministry postings match this filter.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredOpportunities.map((opp) => {
                        const isApproved = opp.status === 'approved' || opp.status === 'Published';
                        return (
                          <div
                            key={opp.id}
                            className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-slate-300 transition-all"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="font-bold text-[#0F172A] text-base truncate">{opp.title}</h3>
                                  <p className="text-xs font-semibold text-[#1a2d5a] mt-0.5">
                                    {opp.categoryName || opp.department}
                                  </p>
                                </div>
                                <span
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                                    isApproved
                                      ? 'bg-[#E1F5EE] text-[#15803d]'
                                      : opp.status === 'closed' || opp.status === 'Closed'
                                      ? 'bg-[#FEE2E2] text-[#dc2626]'
                                      : 'bg-[#FEF3C7] text-[#b45309]'
                                  }`}
                                >
                                  {String(opp.status).toUpperCase()}
                                </span>
                              </div>

                              {opp.timeCommitment && (
                                <div className="flex flex-wrap gap-1.5 mt-3">
                                  {opp.timeCommitment
                                    .split(/\n|;/)
                                    .map((slot) => slot.trim())
                                    .filter(Boolean)
                                    .map((slot, idx) => (
                                      <span
                                        key={idx}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[11px] text-[#475569]"
                                      >
                                        <Clock size={12} className="text-[#64748B] shrink-0" />
                                        <span>{slot}</span>
                                      </span>
                                    ))}
                                </div>
                              )}

                              {opp.location && (
                                <div className="flex items-center gap-1.5 text-xs text-[#64748B] mt-2.5">
                                  <MapPin size={13} className="text-[#64748B] shrink-0" />
                                  <span>{opp.location}</span>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => openEditOppModal(opp)}
                                className="flex-1 py-2 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0F172A] flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Edit3 size={13} />
                                <span>Edit</span>
                              </button>

                              {!isApproved ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleOpportunityStatus(opp, 'approved')}
                                  className="flex-1 py-2 px-3 rounded-xl bg-[#E1F5EE] hover:bg-emerald-100 border border-[#15803d]/40 text-xs font-semibold text-[#15803d] flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <CheckCircle2 size={13} />
                                  <span>Publish</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleOpportunityStatus(opp, 'closed')}
                                  className="flex-1 py-2 px-3 rounded-xl bg-[#FFFBEB] hover:bg-amber-100 border border-amber-300 text-xs font-semibold text-[#B45309] flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <XCircle size={13} />
                                  <span>Close</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setDeletingOppId(opp.id)}
                                className="flex-1 py-2 px-3 rounded-xl bg-[#FEF2F2] hover:bg-red-100 border border-red-200 text-xs font-semibold text-[#DC2626] flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Section B: Applicant Review Pipeline */}
              {showApplications && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0F172A]">
                      Applicant Review Pipeline ({filteredMobileApplications.length})
                    </h2>
                    {selectedStat !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSelectedStat('all')}
                        className="text-xs font-bold text-[#1D4ED8] hover:underline"
                      >
                        Show All
                      </button>
                    )}
                  </div>

                  {filteredMobileApplications.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
                      No applications match the selected filter.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredMobileApplications.map((app) => (
                        <div
                          key={app.id}
                          onClick={() => handleOpenMobileReview(app)}
                          className="cursor-pointer bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 space-y-2.5 shadow-sm transition-all"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-bold text-[#0F172A] text-base truncate">{app.memberName}</h3>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  app.status === 'selected' || app.status === 'joined'
                                    ? 'bg-[#D1FAE5] text-[#059669]'
                                    : app.status === 'meeting_scheduled'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : app.status === 'under_review'
                                    ? 'bg-[#DBEAFE] text-[#2563EB]'
                                    : app.status === 'rejected'
                                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                                    : 'bg-[#F1F5F9] text-[#475569]'
                                }`}
                              >
                                {app.status.replace(/_/g, ' ').toUpperCase()}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingAppTarget(app);
                                }}
                                className="p-1.5 rounded-lg bg-[#FEE2E2] hover:bg-red-200 text-[#DC2626]"
                                title="Delete application"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          <p className="text-xs font-semibold text-[#1a2d5a]">
                            Applied for: {app.opportunityTitle}
                          </p>

                          <div className="flex items-center gap-4 text-xs text-[#64748B]">
                            <span className="flex items-center gap-1.5">
                              <Phone size={13} />
                              <span>{app.memberPhone || 'N/A'}</span>
                            </span>
                            {app.resumeAttachment && (
                              <span className="flex items-center gap-1.5 text-[#1a2d5a] font-semibold">
                                <FileText size={13} />
                                <span>CV Attached</span>
                              </span>
                            )}
                          </div>

                          {app.status === 'meeting_scheduled' && app.meetingDate && (
                            <div className="bg-[#FEF3C7] rounded-xl px-3 py-2 text-xs font-bold text-[#B45309]">
                              📅 Interview: {app.meetingDate} {app.meetingTime ? `at ${app.meetingTime}` : ''}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: MINISTRY TEAMS & QUOTAS (6 CANONICAL M39 DEPARTMENTS)              */}
          {/* ========================================================================= */}
          {activeTab === 'teams' && (
            <div className="space-y-4">
              <div className="bg-[#0B192C] border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Canonical Ministry Teams (6 M39 Departments · 160 Total Target Quota)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Each team maps to one canonical M39 department and manages specialized operational subteams.
                  </p>
                </div>
                <div className="text-right text-xs">
                  <span className="text-slate-400">Total Church Roster Quota: </span>
                  <strong className="text-amber-300">{kpis.totalActiveAssignedVolunteers} / 160 ({kpis.overallQuotaFillRatePct}%)</strong>
                </div>
              </div>

              {/* 6 Departmental Team Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ministryTeams.map((team) => {
                  const activeVolunteersCount = team.assignedVolunteers.filter(
                    (v) => v.assignmentStatus === 'Active'
                  ).length;
                  const fillPct = Math.min(
                    100,
                    Math.round((activeVolunteersCount / team.targetQuota) * 100)
                  );

                  return (
                    <div
                      key={team.teamId}
                      className="bg-[#0B192C] border border-slate-800/90 rounded-2xl p-5 space-y-4 flex flex-col justify-between shadow-sm"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950/60 text-purple-300 border border-purple-500/30">
                              {team.departmentKey}
                            </span>
                            <h3 className="font-bold text-white text-base mt-1.5">{team.teamName}</h3>
                          </div>
                          <span className="text-xs font-bold text-emerald-400">
                            {activeVolunteersCount} / {team.targetQuota}
                          </span>
                        </div>

                        {/* Quota Progress Bar */}
                        <div className="space-y-1">
                          <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                fillPct >= 90
                                  ? 'bg-emerald-500'
                                  : fillPct >= 70
                                  ? 'bg-amber-500'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${fillPct}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Quota Progress</span>
                            <span>{fillPct}%</span>
                          </div>
                        </div>

                        {/* Team Leadership & Schedule */}
                        <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs space-y-1 text-slate-300">
                          <div>Lead: <strong className="text-white">{team.teamLead}</strong></div>
                          <div>Phone: <span className="text-slate-400">{team.leadPhoneMasked}</span></div>
                          <div>Briefing: <span className="text-amber-300">{team.meetingSchedule}</span></div>
                        </div>

                        {/* Subteams Pills */}
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                            Operational Subteams
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {team.subteams.map((sub, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 font-medium"
                              >
                                {sub}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Assigned Volunteers Roster Preview */}
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                            Assigned Roster ({team.assignedVolunteers.length})
                          </span>
                          <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                            {team.assignedVolunteers.map((vol, vIdx) => (
                              <div
                                key={vIdx}
                                className="bg-slate-900/60 border border-slate-800 p-2 rounded-lg flex items-center justify-between text-xs"
                              >
                                <div>
                                  <strong className="text-white block text-[11px]">{vol.volunteerName}</strong>
                                  <span className="text-[10px] text-slate-400">{vol.roleName} · {vol.serviceSlot}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveVolunteerFromTeam(team.teamId, vol.volunteerId)}
                                  className="p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-950/40"
                                  title="Remove from team"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setAssignTargetTeamId(team.teamId);
                            setAssignForm({
                              volunteerId: 'VOL-2026-03',
                              subteam: team.subteams[0] || 'Sanctuary Logistics',
                              roleName: 'Department Steward',
                              serviceSlot: '08:30 AM (1st Service)',
                              startTime: '08:00 AM',
                              endTime: '10:30 AM',
                            });
                            setIsAssignModalOpen(true);
                          }}
                          className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white border border-slate-700 flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Plus size={14} className="text-emerald-400" />
                          <span>+ Assign Volunteer to Team</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: VOLUNTEER 5-GATE VALIDATOR & AUDIT VIEW                            */}
          {/* ========================================================================= */}
          {activeTab === 'validator' && (
            <div className="space-y-6">
              <div className="bg-[#0B192C] border border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-white text-base">
                      Five-Gate Volunteer Validation Engine
                    </h3>
                    <p className="text-xs text-slate-400">
                      Evaluates assignment requests against M39 canonical department parity, availability slots, duplicate prevention, time collisions, and team capacity.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-950/60 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                    Active Enforcement
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Gate 1</span>
                    <strong className="text-white block">Department Match</strong>
                    <p className="text-[11px] text-slate-400">
                      Volunteer M39 department must strictly match team canonical department.
                    </p>
                  </div>

                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Gate 2</span>
                    <strong className="text-white block">Slot Compatibility</strong>
                    <p className="text-[11px] text-slate-400">
                      Volunteer availability must cover target service shift (1st, 2nd, Youth, Mid-Week).
                    </p>
                  </div>

                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Gate 3</span>
                    <strong className="text-white block">Duplicate Prevention</strong>
                    <p className="text-[11px] text-slate-400">
                      Blocks assigning the same volunteer more than once to the same active role.
                    </p>
                  </div>

                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Gate 4</span>
                    <strong className="text-white block">Time Collision Check</strong>
                    <p className="text-[11px] text-slate-400">
                      Verifies no overlapping duty intervals exist across any active team roster.
                    </p>
                  </div>

                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Gate 5</span>
                    <strong className="text-white block">Quota Enforcement</strong>
                    <p className="text-[11px] text-slate-400">
                      Blocks assignment if team has reached maximum canonical target quota.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODALS & ACTION DIALOGS                                                   */}
          {/* ========================================================================= */}

          {/* 1 & 2. Unified Mobile-Parity New / Edit Opportunity Modal */}
          {(isCreateOppModalOpen || isEditOppModalOpen) && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#FAF7F2] border border-slate-200 rounded-3xl max-w-2xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden text-[#0F172A]">
                {/* Modal Top Header */}
                <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateOppModalOpen(false);
                      setIsEditOppModalOpen(false);
                      setEditingOppTarget(null);
                    }}
                    className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                    title="Close"
                  >
                    <X size={18} />
                  </button>
                  <h3 className="font-serif font-bold text-lg text-[#0F172A]">
                    {editingOppTarget ? 'Edit Opportunity' : 'New Opportunity'}
                  </h3>
                  <div className="w-9" />
                </div>

                {/* Scrollable Body */}
                <div className="p-5 md:p-6 space-y-5 overflow-y-auto">
                  {/* CARD 1: POSITION DETAILS */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#F1F5F9] flex items-center justify-center text-[#1E293B]">
                        <Briefcase size={14} />
                      </div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                        Position Details
                      </h4>
                    </div>

                    {/* Position Title */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0F172A] mb-1.5">
                        Position Title *
                      </label>
                      <input
                        type="text"
                        value={oppFormData.title}
                        onChange={(e) => setOppFormData({ ...oppFormData, title: e.target.value })}
                        placeholder="Enter ministry position title"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#1a2d5a]"
                      />
                      {oppFormErrors.title && (
                        <p className="text-red-600 text-[11px] mt-1 font-medium">{oppFormErrors.title}</p>
                      )}
                    </div>

                    {/* Ministry Category + "+ New" */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                          Ministry Category *
                        </label>
                        <button
                          type="button"
                          onClick={() => setNewCategoryOpen((v) => !v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-slate-300 text-[11px] font-bold text-[#1a2d5a]"
                        >
                          <Plus size={11} />
                          <span>New</span>
                        </button>
                      </div>

                      {newCategoryOpen && (
                        <div className="flex items-center gap-2 mb-2">
                          <input
                            type="text"
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            placeholder="New category name..."
                            className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs text-[#0F172A]"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomCategory}
                            className="px-3 py-1.5 rounded-xl bg-[#1a2d5a] text-white text-xs font-bold"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      <select
                        value={oppFormData.categoryId}
                        onChange={(e) => {
                          const cat = categories.find((c) => c.id === e.target.value);
                          setOppFormData({
                            ...oppFormData,
                            categoryId: e.target.value,
                            categoryName: cat?.name || oppFormData.categoryName,
                            department: cat?.name || oppFormData.department,
                          });
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#1a2d5a]"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Calling & Job Description */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0F172A] mb-1.5">
                        Calling &amp; Job Description *
                      </label>
                      <textarea
                        rows={3}
                        value={oppFormData.description}
                        onChange={(e) => setOppFormData({ ...oppFormData, description: e.target.value })}
                        placeholder="Describe the church calling, primary duties, team atmosphere..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#1a2d5a]"
                      />
                      {oppFormErrors.description && (
                        <p className="text-red-600 text-[11px] mt-1 font-medium">{oppFormErrors.description}</p>
                      )}
                    </div>

                    {/* Thumbnail / Banner Image */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                          Thumbnail / Banner Image
                        </label>
                        {thumbnailUrl && (
                          <button
                            type="button"
                            onClick={() => setThumbnailUrl('')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#EF4444] border border-red-300 text-[11px] font-bold"
                          >
                            <Trash2 size={11} />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      {thumbnailUrl ? (
                        <div className="relative rounded-xl overflow-hidden border border-slate-300">
                          <img src={thumbnailUrl} alt="Banner" className="w-full h-40 object-cover" />
                          <label className="cursor-pointer absolute bottom-2 right-2 px-3 py-1.5 rounded-lg bg-white/90 text-[#0F172A] text-xs font-bold flex items-center gap-1.5 shadow">
                            <Upload size={13} />
                            <span>Change Image</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleThumbnailUpload(file);
                              }}
                            />
                          </label>
                        </div>
                      ) : (
                        <label className="cursor-pointer block border-2 border-dashed border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 rounded-2xl p-6 text-center transition-colors">
                          <div className="w-10 h-10 rounded-full bg-[#E2E8F0] flex items-center justify-center mx-auto mb-2 text-[#1a2d5a]">
                            <ImageIcon size={20} />
                          </div>
                          <div className="text-sm font-bold text-[#0F172A]">
                            {uploadingThumbnail ? 'Uploading to cloud storage...' : 'Upload Opportunity Banner'}
                          </div>
                          <div className="text-xs text-[#64748B] mt-0.5">
                            Tap to choose 16:9 banner or post graphic from gallery
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingThumbnail}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleThumbnailUpload(file);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  {/* CARD 2: TERMS & COMPENSATION */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#F1F5F9] flex items-center justify-center text-[#1E293B]">
                        <Clock size={14} />
                      </div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                        Terms &amp; Compensation
                      </h4>
                    </div>

                    {/* Opportunity Type + "+ New" */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                          Opportunity Type
                        </label>
                        <button
                          type="button"
                          onClick={() => setNewRoleTypeOpen((v) => !v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-slate-300 text-[11px] font-bold text-[#1a2d5a]"
                        >
                          <Plus size={11} />
                          <span>New</span>
                        </button>
                      </div>

                      {newRoleTypeOpen && (
                        <div className="flex items-center gap-2 mb-2">
                          <input
                            type="text"
                            value={newRoleTypeName}
                            onChange={(e) => setNewRoleTypeName(e.target.value)}
                            placeholder="New opportunity type..."
                            className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs text-[#0F172A]"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomRoleType}
                            className="px-3 py-1.5 rounded-xl bg-[#1a2d5a] text-white text-xs font-bold"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      <select
                        value={oppFormData.opportunityType}
                        onChange={(e) => setOppFormData({ ...oppFormData, opportunityType: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#1a2d5a]"
                      >
                        {roleTypes.map((rt) => (
                          <option key={rt.value} value={rt.value}>{rt.label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Compensation Type + "+ New" */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                          Compensation Type
                        </label>
                        <button
                          type="button"
                          onClick={() => setNewCompTypeOpen((v) => !v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-slate-300 text-[11px] font-bold text-[#1a2d5a]"
                        >
                          <Plus size={11} />
                          <span>New</span>
                        </button>
                      </div>

                      {newCompTypeOpen && (
                        <div className="flex items-center gap-2 mb-2">
                          <input
                            type="text"
                            value={newCompTypeName}
                            onChange={(e) => setNewCompTypeName(e.target.value)}
                            placeholder="New compensation option..."
                            className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs text-[#0F172A]"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomCompType}
                            className="px-3 py-1.5 rounded-xl bg-[#1a2d5a] text-white text-xs font-bold"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      <select
                        value={oppFormData.compensationType}
                        onChange={(e) => setOppFormData({ ...oppFormData, compensationType: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#1a2d5a]"
                      >
                        {compensationTypes.map((ct) => (
                          <option key={ct.value} value={ct.value}>{ct.label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Salary / Honorarium Details (when not unpaid) */}
                    {oppFormData.compensationType !== 'unpaid' && (
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0F172A] mb-1.5">
                          Salary / Honorarium Details
                        </label>
                        <input
                          type="text"
                          value={oppFormData.compensationDetails}
                          onChange={(e) => setOppFormData({ ...oppFormData, compensationDetails: e.target.value })}
                          placeholder="e.g. ₹25,000 - ₹35,000 / month, or Ministry Stipend"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#1a2d5a]"
                        />
                      </div>
                    )}

                    {/* Location */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0F172A] mb-1.5">
                        Location
                      </label>
                      <input
                        type="text"
                        value={oppFormData.location}
                        onChange={(e) => setOppFormData({ ...oppFormData, location: e.target.value })}
                        placeholder="Enter church or ministry location"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#1a2d5a]"
                      />
                    </div>

                    {/* Schedule Timing + Presets + Slot Builder */}
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <div>
                          <label className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A] block">
                            Schedule Timing
                          </label>
                          <p className="text-[11px] text-[#64748B]">
                            Choose a quick preset or customize days &amp; hours below
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSchedules((prev) => [
                              ...prev,
                              { days: ['Sunday'], startTime: '9:00 AM', endTime: '12:00 PM' },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-slate-300 text-[11px] font-bold text-[#1a2d5a]"
                        >
                          <Plus size={11} />
                          <span>Add</span>
                        </button>
                      </div>

                      {/* Quick Presets */}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSchedules([{ days: ['Sunday'], startTime: '9:00 AM', endTime: '12:00 PM' }])
                          }
                          className="px-3 py-1.5 rounded-full bg-[#1a2d5a] text-white text-xs font-semibold"
                        >
                          ⚡ Sun Morning
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSchedules([{ days: ['Sunday'], startTime: '5:00 PM', endTime: '8:00 PM' }])
                          }
                          className="px-3 py-1.5 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-slate-200 text-[#0F172A] text-xs font-semibold"
                        >
                          ⚡ Sun Evening
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSchedules([
                              {
                                days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                                startTime: '9:00 AM',
                                endTime: '5:00 PM',
                              },
                            ])
                          }
                          className="px-3 py-1.5 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-slate-200 text-[#0F172A] text-xs font-semibold"
                        >
                          ⚡ Weekdays
                        </button>
                      </div>

                      {/* Schedule Slots */}
                      {schedules.map((slot, sIdx) => (
                        <div
                          key={sIdx}
                          className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-slate-200 text-[10px] font-bold text-[#0F172A]">
                                SLOT {sIdx + 1}
                              </span>
                              <span className="text-[11px] text-[#64748B]">
                                {slot.days.length} day{slot.days.length > 1 ? 's' : ''} selected
                              </span>
                            </div>
                            {schedules.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setSchedules((prev) => prev.filter((_, i) => i !== sIdx))}
                                className="p-1 text-red-600 hover:bg-red-50 rounded"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>

                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                              1. Tap Days of the Week
                            </div>
                            <div className="grid grid-cols-7 gap-1.5">
                              {WEEKDAYS.map((day) => {
                                const isSelected = slot.days.includes(day.full);
                                return (
                                  <button
                                    key={day.full}
                                    type="button"
                                    onClick={() => handleToggleDay(sIdx, day.full)}
                                    className={`py-2 rounded-xl text-xs border transition-colors ${
                                      isSelected
                                        ? 'bg-[#1a2d5a] border-[#1a2d5a] text-white font-bold'
                                        : 'bg-white border-slate-200 text-[#64748B] font-semibold hover:bg-slate-100'
                                    }`}
                                  >
                                    {day.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                              2. Set Hours (Start &amp; End Time)
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <span className="text-[10px] text-[#64748B] block mb-1">FROM</span>
                                <input
                                  type="text"
                                  value={slot.startTime}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setSchedules((prev) =>
                                      prev.map((s, i) => (i === sIdx ? { ...s, startTime: val } : s))
                                    );
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F172A]"
                                />
                              </div>
                              <div>
                                <span className="text-[10px] text-[#64748B] block mb-1">TO</span>
                                <input
                                  type="text"
                                  value={slot.endTime}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setSchedules((prev) =>
                                      prev.map((s, i) => (i === sIdx ? { ...s, endTime: val } : s))
                                    );
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F172A]"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="bg-[#E1F5EE] border border-emerald-200 rounded-xl px-3 py-2 text-xs font-semibold text-[#15803d] flex items-center gap-1.5">
                            <Clock size={13} />
                            <span>
                              {slot.days.join(', ')} · {slot.startTime} – {slot.endTime}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* CARD 3: KEY RESPONSIBILITIES */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-[#F1F5F9] flex items-center justify-center text-[#1E293B]">
                          <FileText size={14} />
                        </div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                          Key Responsibilities
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setResponsibilitiesList((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1a2d5a] text-white text-xs font-bold"
                      >
                        <Plus size={12} />
                        <span>Add</span>
                      </button>
                    </div>

                    {responsibilitiesList.map((resp, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={resp}
                          onChange={(e) => {
                            const val = e.target.value;
                            setResponsibilitiesList((prev) =>
                              prev.map((r, i) => (i === idx ? val : r))
                            );
                          }}
                          placeholder="e.g. Lead Sunday morning worship team"
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#1a2d5a]"
                        />
                        {responsibilitiesList.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setResponsibilitiesList((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* CARD 4: REQUIRED SKILLS & CALLING */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-[#F1F5F9] flex items-center justify-center text-[#1E293B]">
                          <CheckCircle2 size={14} />
                        </div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                          Required Skills &amp; Calling
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSkillsList((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1a2d5a] text-white text-xs font-bold"
                      >
                        <Plus size={12} />
                        <span>Add</span>
                      </button>
                    </div>

                    {skillsList.map((sk, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={sk}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSkillsList((prev) => prev.map((s, i) => (i === idx ? val : s)));
                          }}
                          placeholder="e.g. Keyboard / Piano, Sound Mixing, Preaching"
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#1a2d5a]"
                        />
                        {skillsList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setSkillsList((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* BOTTOM ACTION BUTTONS (Exact Mobile Match) */}
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      disabled={savingOpp}
                      onClick={() => handleSaveOpportunity(true)}
                      className="w-full py-3.5 rounded-full bg-black hover:bg-neutral-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md transition-colors"
                    >
                      <Send size={15} />
                      <span>{savingOpp ? 'Publishing…' : 'Publish Opportunity'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingOpp}
                      onClick={() => handleSaveOpportunity(false)}
                      className="w-full py-3 rounded-full bg-[#64748B] hover:bg-slate-600 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <FileText size={15} />
                      <span>Save as Draft</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. Review Applicant Dossier Modal (5-Stage Pipeline) */}
          {reviewingApplicant && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <User size={18} className="text-blue-400" />
                    <div>
                      <h3 className="font-bold text-white text-sm">{reviewingApplicant.applicantName}</h3>
                      <span className="text-[10px] text-slate-400">ID: {reviewingApplicant.id} · Applied: {reviewingApplicant.appliedDate}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReviewingApplicant(null)}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Stage Status Badge & Advance Actions */}
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Current Pipeline Stage</span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                        {reviewingApplicant.currentStage}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {(['Submitted', 'Under Review', 'Shortlisted', 'Approved', 'Rejected'] as AdminJobApplicantStatus[]).map(
                        (stage) => (
                          <button
                            key={stage}
                            type="button"
                            onClick={() =>
                              handleAdvanceApplicantStage(
                                reviewingApplicant.opportunityId,
                                reviewingApplicant.id,
                                stage
                              )
                            }
                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                              reviewingApplicant.currentStage === stage
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                            }`}
                          >
                            &rarr; {stage}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Synthetic Profile & Privacy Safe Information */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                      <span className="text-slate-400 text-[10px] block">Masked Mobile Contact</span>
                      <strong className="text-white text-xs">{reviewingApplicant.phoneMasked}</strong>
                    </div>
                    <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                      <span className="text-slate-400 text-[10px] block">Experience</span>
                      <strong className="text-emerald-400 text-xs">{reviewingApplicant.yearsExperience} Years Professional</strong>
                    </div>
                  </div>

                  {/* Demonstration Resume Attachment Label */}
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-amber-400" />
                      <div>
                        <span className="text-white text-xs block font-semibold">{reviewingApplicant.resumeDocName}</span>
                        <span className="text-[10px] text-slate-400">Demonstration Attachment (No real file download)</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 font-mono">
                      PDF (Sim)
                    </span>
                  </div>

                  {/* Skills Summary */}
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                      Technical &amp; Vocational Skills
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {reviewingApplicant.skillsSummary.map((s, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-emerald-300 font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Administrative Notes */}
                  {reviewingApplicant.notes && (
                    <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 text-xs space-y-1">
                      <span className="text-slate-400 text-[10px] block uppercase font-bold">Administrative Review Notes</span>
                      <p className="text-slate-300 italic">&ldquo;{reviewingApplicant.notes}&rdquo;</p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setReviewingApplicant(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold"
                  >
                    Close Dossier
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. Assign Volunteer to Ministry Team Modal (5-Gate Validator) */}
          {isAssignModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <UserCheck size={18} className="text-emerald-400" />
                    <div>
                      <h3 className="font-bold text-white text-sm">Assign Volunteer to Ministry Team</h3>
                      <span className="text-[10px] text-slate-400">
                        Target Team: {ministryTeams.find((t) => t.teamId === assignTargetTeamId)?.teamName}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAssignModalOpen(false)}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleConfirmVolunteerAssignment} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Select Volunteer from M39 Catalog *
                    </label>
                    <select
                      value={assignForm.volunteerId}
                      onChange={(e) => setAssignForm({ ...assignForm, volunteerId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    >
                      {INITIAL_ADMIN_VOLUNTEERS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.volunteerName} ({v.department}) · Avail: {v.availability}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Operational Subteam
                      </label>
                      <select
                        value={assignForm.subteam}
                        onChange={(e) => setAssignForm({ ...assignForm, subteam: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                      >
                        {(
                          ministryTeams.find((t) => t.teamId === assignTargetTeamId)?.subteams || [
                            'General Operations',
                          ]
                        ).map((sub, sIdx) => (
                          <option key={sIdx} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Role Name *</label>
                      <input
                        type="text"
                        required
                        value={assignForm.roleName}
                        onChange={(e) => setAssignForm({ ...assignForm, roleName: e.target.value })}
                        placeholder="e.g. Lead PTZ Switcher"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Service Shift</label>
                      <select
                        value={assignForm.serviceSlot}
                        onChange={(e) => setAssignForm({ ...assignForm, serviceSlot: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value="08:30 AM (1st Service)">08:30 AM (1st Service)</option>
                        <option value="11:00 AM (2nd Service)">11:00 AM (2nd Service)</option>
                        <option value="05:00 PM (Youth Service)">05:00 PM (Youth Service)</option>
                        <option value="Mid-Week Service">Mid-Week Service</option>
                        <option value="Special Events">Special Events</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Start Time</label>
                      <input
                        type="text"
                        value={assignForm.startTime}
                        onChange={(e) => setAssignForm({ ...assignForm, startTime: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">End Time</label>
                      <input
                        type="text"
                        value={assignForm.endTime}
                        onChange={(e) => setAssignForm({ ...assignForm, endTime: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Live Validation Gate Status Banner */}
                  {validationResult && (
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                        validationResult.valid
                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                          : 'bg-red-950/60 border-red-500/40 text-red-300'
                      }`}
                    >
                      {validationResult.valid ? (
                        <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle size={16} className="text-red-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <strong className="block">
                          {validationResult.valid
                            ? 'All 5 Validation Gates Passed'
                            : 'Validation Gate Blocked'}
                        </strong>
                        <p className="text-[11px] mt-0.5">
                          {validationResult.valid
                            ? 'Volunteer is cleared for assignment. Canonical department, availability, and quota criteria are met.'
                            : validationResult.error}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAssignModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!validationResult || !validationResult.valid}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold shadow-md ${
                        validationResult && validationResult.valid
                          ? 'bg-[#1E6F43] hover:bg-[#185835] text-white cursor-pointer shadow-emerald-950/40'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                      }`}
                    >
                      Confirm Assignment (Simulated)
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 5. Delete Opportunity Confirmation Dialog */}
          {deletingOppId && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-red-500/40 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-400 flex items-center justify-center mx-auto">
                  <AlertTriangle size={24} />
                </div>
                <div className="text-center space-y-1">
                  <h3 className="text-base font-bold text-white">Delete Job Opportunity?</h3>
                  <p className="text-xs text-slate-400">
                    Are you sure you want to remove this opportunity listing? Its associated candidate records will be archived from the local simulation state.
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeletingOppId(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteOpp}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 6. Mobile-Parity Application Review Modal */}
          {reviewModalVisible && selectedMobileApp && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-start justify-between border-b border-slate-800 pb-3 gap-3">
                  <div>
                    <h3 className="font-bold text-white text-base">{selectedMobileApp.memberName}</h3>
                    <p className="text-xs font-semibold text-blue-300 mt-0.5">
                      Role: {selectedMobileApp.opportunityTitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDeletingAppTarget(selectedMobileApp)}
                      className="p-2 rounded-xl bg-red-950/50 hover:bg-red-900/60 text-red-400 border border-red-500/30"
                      title="Delete Application"
                    >
                      <Trash2 size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewModalVisible(false)}
                      className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Candidate Contact */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 text-xs space-y-1">
                  <div className="text-white font-semibold">Phone: {selectedMobileApp.memberPhone || 'N/A'}</div>
                  {selectedMobileApp.memberEmail && (
                    <div className="text-slate-300">Email: {selectedMobileApp.memberEmail}</div>
                  )}
                </div>

                {/* Calling Statement */}
                {selectedMobileApp.applicationMessage && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-white block">Applicant Calling Statement</label>
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 text-xs text-slate-300 leading-relaxed">
                      {selectedMobileApp.applicationMessage}
                    </div>
                  </div>
                )}

                {/* Attached Resume / CV */}
                {selectedMobileApp.resumeAttachment && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-white block">Attached Resume / CV</label>
                    <a
                      href={selectedMobileApp.resumeAttachment.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 bg-slate-900 hover:bg-slate-800 border border-blue-500/40 rounded-xl p-3 text-xs text-blue-300 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText size={16} className="shrink-0" />
                        <span className="truncate font-semibold">{selectedMobileApp.resumeAttachment.fileName || 'Resume.pdf'}</span>
                      </div>
                      <Eye size={16} className="shrink-0" />
                    </a>
                  </div>
                )}

                {/* Scheduled Interview Info */}
                {selectedMobileApp.status === 'meeting_scheduled' && (
                  <div className="bg-amber-500/15 border border-amber-500/30 rounded-xl p-3.5 text-xs space-y-1">
                    <div className="font-bold text-amber-300">📅 Interview Scheduled</div>
                    <div className="text-white">
                      Date: {selectedMobileApp.meetingDate || 'N/A'} at {selectedMobileApp.meetingTime || 'N/A'}
                    </div>
                    {selectedMobileApp.meetingLocation && (
                      <div className="text-slate-300">Location / Link: {selectedMobileApp.meetingLocation}</div>
                    )}
                  </div>
                )}

                {/* Admin Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-white block">Admin / Leader Notes</label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Internal review notes..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* 4 Status Actions */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-white block">Update Status</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleUpdateMobileAppStatus('under_review')}
                      className="py-2.5 px-3 rounded-xl bg-blue-950/60 hover:bg-blue-900/60 border border-blue-500/40 text-blue-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Clock size={14} />
                      <span>Under Review</span>
                    </button>

                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={handleOpenScheduleModal}
                      className="py-2.5 px-3 rounded-xl bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Calendar size={14} />
                      <span>Schedule Interview</span>
                    </button>

                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleUpdateMobileAppStatus('selected')}
                      className="py-2.5 px-3 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 size={14} />
                      <span>Select / Appoint</span>
                    </button>

                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleUpdateMobileAppStatus('rejected')}
                      className="py-2.5 px-3 rounded-xl bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-red-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <XCircle size={14} />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setReviewModalVisible(false)}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 7. Schedule Ministry Interview Modal */}
          {scheduleModalVisible && selectedMobileApp && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-white text-base">Schedule Ministry Interview</h3>
                    <p className="text-xs font-semibold text-blue-300 mt-0.5">
                      Applicant: {selectedMobileApp.memberName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScheduleModalVisible(false)}
                    className="p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleConfirmScheduleInterview} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Interview Date</label>
                    <input
                      type="date"
                      required
                      value={interviewDate}
                      onChange={(e) => setInterviewDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Interview Time</label>
                    <input
                      type="text"
                      required
                      value={interviewTime}
                      onChange={(e) => setInterviewTime(e.target.value)}
                      placeholder="e.g. 10:00 AM"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Meeting Location or Meeting Link</label>
                    <input
                      type="text"
                      value={interviewLocation}
                      onChange={(e) => setInterviewLocation(e.target.value)}
                      placeholder="e.g. Rhema Church Conference Room or Google Meet URL"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Notes for Applicant (Optional)</label>
                    <textarea
                      rows={2}
                      value={interviewNotes}
                      onChange={(e) => setInterviewNotes(e.target.value)}
                      placeholder="Bring a Bible and portfolio..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScheduleModalVisible(false)}
                      className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updatingStatus}
                      className="flex-[2] py-2.5 rounded-xl bg-[#1a2d5a] hover:bg-blue-900 text-white font-bold"
                    >
                      {updatingStatus ? 'Scheduling...' : 'Confirm & Send Invite'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 8. Delete Application Confirmation Dialog */}
          {deletingAppTarget && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0B192C] border border-red-500/40 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-400 flex items-center justify-center mx-auto">
                  <AlertTriangle size={24} />
                </div>
                <div className="text-center space-y-1">
                  <h3 className="text-base font-bold text-white">Delete Application?</h3>
                  <p className="text-xs text-slate-400">
                    Are you sure you want to delete the application submitted by &ldquo;{deletingAppTarget.memberName}&rdquo; for &ldquo;{deletingAppTarget.opportunityTitle}&rdquo;? This cannot be undone.
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeletingAppTarget(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteMobileApp}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                  >
                    Delete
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
