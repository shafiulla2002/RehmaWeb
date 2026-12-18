import type { SupportedLanguage } from './index';

export interface AdminTranslationDict {
  // Brand & Shell Navigation
  rhemaAdmin: string;
  rhemaMinistryOperations: string;
  adminSubtitle: string;
  adminConsole: string;
  ministryOperations: string;
  ministryWordActive: string;
  eventsFinanceManagement: string;
  memberView: string;
  memberPortalView: string;
  signedInRole: string;
  roleDisclaimer: string;
  soon: string;
  upcoming: string;
  notifications: string;
  adminAlerts: string;
  markAllRead: string;
  allCaughtUp: string;
  noUnreadAlerts: string;
  footerText: string;
  switchThemeLight: string;
  switchThemeDark: string;

  // Navigation Titles (Sidebar + Breadcrumbs + Cards)
  navAdminDashboard: string;
  navDailyPromises: string;
  navDailyVerses: string;
  navSermonsManager: string;
  navSongbookSetlists: string;
  navBibleQuizStudio: string;
  navMembersCrm: string;
  navAttendanceMgmt: string;
  navPrayerModeration: string;
  navTestimonyModeration: string;
  navCareCellsMgmt: string;
  navBaptismRequests: string;
  navVolunteerMgmt: string;
  navEventsRsvp: string;
  navServiceRoster: string;
  navPastorItinerary: string;
  navJobCircle: string;
  navMatrimonyModeration: string;
  navRhemaKidsHub: string;
  navFinanceCelebrations: string;
  navMediaCommunications: string;
  navChurchMgmt: string;

  // Admin Dashboard Page
  rhemaChristianMinistry: string;
  togetherInChrist: string;
  welcomeBack: string;
  welcomeBackLower: string;
  rhemaMinistryAdmin: string;
  heroSubtitle: string;
  liveFirestoreSynced: string;
  roleLabel: string;
  lastSync: string;
  heroQuote: string;
  heroQuoteRef: string;
  signOut: string;

  // KPIs
  totalMembers: string;
  active: string;
  activeSessions: string;
  checkInsVerified: string;
  sermons: string;
  published: string;
  drafts: string;
  songs: string;
  allCategories: string;
  dailyVerses: string;
  slotsPerDayAuto: string;
  tithesGiving: string;
  thisPeriodTotal: string;

  // Operational Status
  operationalStatus: string;
  prayerRequests: string;
  pending: string;
  careCells: string;
  baptismRequests: string;
  volunteers: string;
  registrations: string;
  pendingReview: string;

  // Charts & Middle Row
  ministryOverview: string;
  last6Months: string;
  thisYear: string;
  ministryEngagement: string;
  members: string;
  activeMembers: string;
  inactiveMembers: string;
  healthyRetention: string;
  followUpRetention: string;
  noMemberRecords: string;

  // Quick Actions
  quickActions: string;
  addMember: string;
  newSermon: string;
  addSong: string;
  recordAttendance: string;
  addEvent: string;
  createVerse: string;

  // Featured Matrimony Card
  rhemaMatrimony: string;
  matrimonySub: string;
  profiles: string;
  verified: string;
  reports: string;
  inactive: string;
  add30TestUsers: string;
  deleteTestUsers: string;

  // Bottom Row & Mobile Sections
  ministryModules: string;
  modulesSub: string;
  viewAll: string;
  showLess: string;
  recentActivity: string;
  liveUpdates: string;
  noActivity: string;
  upcomingImportant: string;
  next7Days: string;
  next30Days: string;
  noUpcomingEvents: string;
  sectionMinistryWord: string;
  sectionPeopleFellowship: string;
  sectionServicesEvents: string;
  sectionFinanceMedia: string;

  // Common Subpage Terms (Kids, Members, Attendance, Sermons, etc.)
  overview: string;
  children: string;
  classes: string;
  curriculum: string;
  enroll: string;
  kiosk: string;
  sync: string;
  reportsLabel: string;
  exportCsv: string;
  search: string;
  all: string;
  checkedIn: string;
  checkedOut: string;
  pendingConsent: string;
  allergyAlert: string;
  refresh: string;
  save: string;
  cancel: string;
  edit: string;
  delete: string;
  add: string;
  inspect: string;
  checkIn: string;
  checkOut: string;
  kidsMinistryHub: string;
  kidsHubSubtitle: string;
  membersCrmTitle: string;
  membersCrmSubtitle: string;
  congregationDirectory: string;
  registrationQueue: string;
}

const en: AdminTranslationDict = {
  rhemaAdmin: 'Rhema Admin',
  rhemaMinistryOperations: 'Rhema Ministry Operations',
  adminSubtitle: 'Complete Church Administration & Ministry Management',
  adminConsole: 'Admin Console',
  ministryOperations: 'Ministry Operations',
  ministryWordActive: 'Ministry & Word (Active)',
  eventsFinanceManagement: 'Events, Finance & Management',
  memberView: 'Member View',
  memberPortalView: 'Member Portal View',
  signedInRole: 'Signed-in Role',
  roleDisclaimer: 'UI role guard is for demonstration navigation only; not backend enforcement.',
  soon: 'Soon',
  upcoming: 'Upcoming',
  notifications: 'Notifications',
  adminAlerts: 'Admin alerts & moderation logs',
  markAllRead: 'Mark all read',
  allCaughtUp: 'All caught up!',
  noUnreadAlerts: 'No unread admin notifications or prayer alerts.',
  footerText: 'Rhema Christian Ministry Administration Console • Live Connected Cloud Architecture',
  switchThemeLight: 'Switch to Light Mode',
  switchThemeDark: 'Switch to Dark Mode',

  navAdminDashboard: 'Admin Dashboard',
  navDailyPromises: 'Daily Promise & Schedule',
  navDailyVerses: 'Daily Verses (5,863)',
  navSermonsManager: 'Sermons Manager',
  navSongbookSetlists: 'Songbook & Setlists',
  navBibleQuizStudio: 'Bible Quiz Studio',
  navMembersCrm: 'Members CRM & Registration Approvals',
  navAttendanceMgmt: 'Attendance Management',
  navPrayerModeration: 'Prayer Request Moderation',
  navTestimonyModeration: 'Testimony Moderation',
  navCareCellsMgmt: 'Care Cells Management',
  navBaptismRequests: 'Baptism Requests',
  navVolunteerMgmt: 'Volunteer Management',
  navEventsRsvp: 'Admin Events & RSVP Analytics',
  navServiceRoster: 'Service Roster',
  navPastorItinerary: "Pastor's Itinerary",
  navJobCircle: 'Job Circle',
  navMatrimonyModeration: 'Matrimony Moderation & Plans',
  navRhemaKidsHub: 'Rhema Kids Hub',
  navFinanceCelebrations: 'Finance & Celebrations',
  navMediaCommunications: 'Media & Communications',
  navChurchMgmt: 'Church Management',

  rhemaChristianMinistry: 'Rhema Christian Ministry',
  togetherInChrist: 'Together in Christ',
  welcomeBack: 'Welcome Back,',
  welcomeBackLower: 'Welcome back,',
  rhemaMinistryAdmin: 'Rhema Ministry Admin',
  heroSubtitle: 'Manage your church, people, ministries, and operations — all in one place.',
  liveFirestoreSynced: 'Live Firestore Synchronized',
  roleLabel: 'ROLE',
  lastSync: 'Last Sync',
  heroQuote: 'Commit to the LORD whatever you do, and He will establish your plans.',
  heroQuoteRef: 'Proverbs 16:3',
  signOut: 'Sign Out',

  totalMembers: 'Total Members',
  active: 'Active',
  activeSessions: 'Active Sessions',
  checkInsVerified: 'check-ins verified',
  sermons: 'Sermons',
  published: 'published',
  drafts: 'drafts',
  songs: 'Songs',
  allCategories: 'All categories',
  dailyVerses: 'Daily Verses',
  slotsPerDayAuto: '4 slots/day · Auto',
  tithesGiving: 'Tithes & Giving',
  thisPeriodTotal: 'This period total',

  operationalStatus: 'Operational Status:',
  prayerRequests: 'Prayer Requests',
  pending: 'pending',
  careCells: 'Care Cells',
  baptismRequests: 'Baptism Requests',
  volunteers: 'Volunteers',
  registrations: 'Registrations',
  pendingReview: 'pending review',

  ministryOverview: 'Ministry Overview',
  last6Months: 'Last 6 Months',
  thisYear: 'This Year',
  ministryEngagement: 'Ministry Engagement',
  members: 'Members',
  activeMembers: 'Active Members',
  inactiveMembers: 'Inactive Members',
  healthyRetention: 'Healthy retention rate across all ministries',
  followUpRetention: 'Follow up with inactive members to improve retention',
  noMemberRecords: 'No member records synced yet',

  quickActions: 'Quick Actions',
  addMember: 'Add Member',
  newSermon: 'New Sermon',
  addSong: 'Add Song',
  recordAttendance: 'Record Attendance',
  addEvent: 'Add Event',
  createVerse: 'Create Verse',

  rhemaMatrimony: 'Rhema Matrimony',
  matrimonySub: 'Review & verify member profiles, safety reports, and subscription plans',
  profiles: 'Profiles',
  verified: 'Verified',
  reports: 'Reports',
  inactive: 'Inactive',
  add30TestUsers: 'Add 30 Test Users',
  deleteTestUsers: 'Delete Test Users',

  ministryModules: 'Ministry Modules',
  modulesSub: 'Access and manage all church operations',
  viewAll: 'View All',
  showLess: 'Show Less',
  recentActivity: 'Recent Activity',
  liveUpdates: 'Live ministry updates',
  noActivity: 'No recent ministry activity recorded yet.',
  upcomingImportant: 'Upcoming & Important',
  next7Days: 'Next 7 Days',
  next30Days: 'Next 30 Days',
  noUpcomingEvents: 'No upcoming events in this range.',
  sectionMinistryWord: 'Ministry & Word',
  sectionPeopleFellowship: 'People & Fellowship',
  sectionServicesEvents: 'Services & Events',
  sectionFinanceMedia: 'Finance & Media',

  overview: 'Overview',
  children: 'Children',
  classes: 'Classes',
  curriculum: 'Curriculum',
  enroll: 'Enroll',
  kiosk: 'Kiosk',
  sync: 'Sync',
  reportsLabel: 'Reports',
  exportCsv: 'Export CSV',
  search: 'Search',
  all: 'All',
  checkedIn: 'Checked In',
  checkedOut: 'Check Out',
  pendingConsent: 'Pending Consent',
  allergyAlert: 'Allergy Alert',
  refresh: 'Refresh',
  save: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  delete: 'Delete',
  add: 'Add',
  inspect: 'Inspect',
  checkIn: 'Check In',
  checkOut: 'Check Out',
  kidsMinistryHub: 'Kids Ministry Hub',
  kidsHubSubtitle: 'Sunday School & Child Safety Administration',
  membersCrmTitle: 'Members CRM & Pastoral Registry',
  membersCrmSubtitle:
    'Manage congregation directory, verify registration queues, assign pastoral roles, and track member engagement.',
  congregationDirectory: 'Congregation Directory',
  registrationQueue: 'Registration Queue',
};

const te: AdminTranslationDict = {
  rhemaAdmin: 'రేమా అడ్మిన్',
  rhemaMinistryOperations: 'రేమా పరిచర్య నిర్వహణ',
  adminSubtitle: 'సంపూర్ణ సంఘ నిర్వహణ & పరిచర్య పర్యవేక్షణ',
  adminConsole: 'అడ్మిన్ కన్సోల్',
  ministryOperations: 'పరిచర్య కార్యకలాపాలు',
  ministryWordActive: 'పరిచర్య & వాక్యం (సక్రియం)',
  eventsFinanceManagement: 'కార్యక్రమాలు, ఆర్థిక & నిర్వహణ',
  memberView: 'సభ్యుల వ్యూ',
  memberPortalView: 'సభ్యుల పోర్టల్ వ్యూ',
  signedInRole: 'ప్రస్తుత పాత్ర',
  roleDisclaimer: 'UI పాత్ర గార్డు కేవలం నావిగేషన్ కొరకు మాత్రమే.',
  soon: 'త్వరలో',
  upcoming: 'రాబోయేవి',
  notifications: 'ప్రకటనలు',
  adminAlerts: 'అడ్మిన్ హెచ్చరికలు & నియంత్రణ లాగ్‌లు',
  markAllRead: 'అన్ని చదివినట్లు గుర్తించు',
  allCaughtUp: 'అన్నీ చదవబడ్డాయి!',
  noUnreadAlerts: 'చదవని అడ్మిన్ ప్రకటనలు లేదా ప్రార్థన హెచ్చరికలు లేవు.',
  footerText: 'రేమా క్రిస్టియన్ మినిస్ట్రీ అడ్మిన్ కన్సోల్ • లైవ్ క్లౌడ్ కనెక్టెడ్',
  switchThemeLight: 'లైట్ మోడ్‌కు మార్చండి',
  switchThemeDark: 'డార్క్ మోడ్‌కు మార్చండి',

  navAdminDashboard: 'అడ్మిన్ డ్యాష్‌బోర్డ్',
  navDailyPromises: 'దిన వాగ్దానం & షెడ్యూల్',
  navDailyVerses: 'దిన వాక్యాలు (5,863)',
  navSermonsManager: 'ప్రసంగాల నిర్వహణ',
  navSongbookSetlists: 'కీర్తనల పుస్తకం & సెట్‌లిస్టులు',
  navBibleQuizStudio: 'బైబిల్ క్విజ్ స్టూడియో',
  navMembersCrm: 'సభ్యుల CRM & నమోదు ఆమోదాలు',
  navAttendanceMgmt: 'హాజరు నిర్వహణ',
  navPrayerModeration: 'ప్రార్థన విజ్ఞప్తుల నియంత్రణ',
  navTestimonyModeration: 'సాక్ష్యాల నియంత్రణ',
  navCareCellsMgmt: 'కేర్ సెల్స్ నిర్వహణ',
  navBaptismRequests: 'బాప్టిజం అభ్యర్థనలు',
  navVolunteerMgmt: 'వాలంటీర్ల నిర్వహణ',
  navEventsRsvp: 'కార్యక్రమాలు & RSVP విశ్లేషణ',
  navServiceRoster: 'సేవా రోస్టర్',
  navPastorItinerary: 'పాస్టర్ గారి ప్రయాణ వివరాలు',
  navJobCircle: 'జాబ్ సర్కిల్',
  navMatrimonyModeration: 'వివాహ పరిచర్య నియంత్రణ & ప్లాన్లు',
  navRhemaKidsHub: 'రేమా కిడ్స్ హబ్',
  navFinanceCelebrations: 'ఆర్థిక & వేడుకలు',
  navMediaCommunications: 'మీడియా & కమ్యూనికేషన్స్',
  navChurchMgmt: 'సంఘ నిర్వహణ',

  rhemaChristianMinistry: 'రేమా క్రిస్టియన్ మినిస్ట్రీ',
  togetherInChrist: 'క్రీస్తులో ఐక్యత',
  welcomeBack: 'తిరిగి స్వాగతం,',
  welcomeBackLower: 'తిరిగి స్వాగతం,',
  rhemaMinistryAdmin: 'రేమా పరిచర్య అడ్మిన్',
  heroSubtitle: 'మీ సంఘం, సభ్యులు, పరిచర్యలు మరియు కార్యకలాపాలను ఒకే చోట నుండి నిర్వహించండి.',
  liveFirestoreSynced: 'లైవ్ ఫైర్‌స్టోర్ సింక్ చేయబడింది',
  roleLabel: 'పాత్ర',
  lastSync: 'చివరి సింక్',
  heroQuote: 'నీ పనుల భారము యెహోవామీద నుంచుము అప్పుడు నీ ఉద్దేశములు సఫలమగును.',
  heroQuoteRef: 'సామెతలు 16:3',
  signOut: 'సైన్ అవుట్',

  totalMembers: 'మొత్తం సభ్యులు',
  active: 'యాక్టివ్',
  activeSessions: 'యాక్టివ్ సెషన్స్',
  checkInsVerified: 'చెక్-ఇన్లు ధృవీకరించబడ్డాయి',
  sermons: 'ప్రసంగాలు',
  published: 'ప్రచురించబడ్డాయి',
  drafts: 'డ్రాఫ్ట్‌లు',
  songs: 'కీర్తనలు',
  allCategories: 'అన్ని విభాగాలు',
  dailyVerses: 'దిన వాక్యాలు',
  slotsPerDayAuto: 'రోజుకు 4 స్లాట్లు · ఆటో',
  tithesGiving: 'దశమభాగాలు & కానుకలు',
  thisPeriodTotal: 'ఈ కాలం మొత్తం',

  operationalStatus: 'కార్యాచరణ స్థితి:',
  prayerRequests: 'ప్రార్థన విజ్ఞప్తులు',
  pending: 'పెండింగ్‌లో',
  careCells: 'కేర్ సెల్స్',
  baptismRequests: 'బాప్టిజం అభ్యర్థనలు',
  volunteers: 'వాలంటీర్లు',
  registrations: 'నమోదులు',
  pendingReview: 'సమీక్షలో ఉన్నాయి',

  ministryOverview: 'పరిచర్య అవలోకనం',
  last6Months: 'గత 6 నెలలు',
  thisYear: 'ఈ సంవత్సరం',
  ministryEngagement: 'పరిచర్య భాగస్వామ్యం',
  members: 'సభ్యులు',
  activeMembers: 'యాక్టివ్ సభ్యులు',
  inactiveMembers: 'ఇనాక్టివ్ సభ్యులు',
  healthyRetention: 'అన్ని పరిచర్యలలో ఆరోగ్యకరమైన భాగస్వామ్య రేటు',
  followUpRetention: 'ఇనాక్టివ్ సభ్యులను సంప్రదించి భాగస్వామ్యం పెంచండి',
  noMemberRecords: 'సభ్యుల రికార్డులు ఇంకా సింక్ కాలేదు',

  quickActions: 'త్వరిత చర్యలు',
  addMember: 'సభ్యుని చేర్చు',
  newSermon: 'కొత్త ప్రసంగం',
  addSong: 'కీర్తన చేర్చు',
  recordAttendance: 'హాజరు నమోదు',
  addEvent: 'కార్యక్రమం చేర్చు',
  createVerse: 'వాక్యం సృష్టించు',

  rhemaMatrimony: 'రేమా వివాహ పరిచర్య',
  matrimonySub: 'ప్రొఫైళ్లను పరిశీలించి ఆమోదించండి, నివేదికలు మరియు ప్లాన్లను నిర్వహించండి',
  profiles: 'ప్రొఫైళ్లు',
  verified: 'ధృవీకరించబడినవి',
  reports: 'నివేదికలు',
  inactive: 'నిష్క్రియం',
  add30TestUsers: '30 టెస్ట్ యూజర్లను చేర్చు',
  deleteTestUsers: 'టెస్ట్ యూజర్లను తొలగించు',

  ministryModules: 'పరిచర్య మాడ్యూల్స్',
  modulesSub: 'అన్ని సంఘ కార్యకలాపాలను నిర్వహించండి',
  viewAll: 'అన్నీ చూడండి',
  showLess: 'తక్కువ చూడండి',
  recentActivity: 'ఇటీవలి కార్యకలాపాలు',
  liveUpdates: 'లైవ్ పరిచర్య అప్డేట్లు',
  noActivity: 'ఇటీవలి పరిచర్య కార్యకలాపాలు ఇంకా నమోదు కాలేదు.',
  upcomingImportant: 'రాబోయే & ముఖ్యమైనవి',
  next7Days: 'రాబోయే 7 రోజులు',
  next30Days: 'రాబోయే 30 రోజులు',
  noUpcomingEvents: 'రాబోయే కార్యక్రమాలు లేవు.',
  sectionMinistryWord: 'పరిచర్య & వాక్యం',
  sectionPeopleFellowship: 'ప్రజలు & సహవాసం',
  sectionServicesEvents: 'సేవలు & కార్యక్రమాలు',
  sectionFinanceMedia: 'ఆర్థిక & మీడియా',

  overview: 'అవలోకనం',
  children: 'పిల్లలు',
  classes: 'తరగతులు',
  curriculum: 'పాఠ్యప్రణాళిక',
  enroll: 'నమోదు',
  kiosk: 'కియోస్క్',
  sync: 'సింక్',
  reportsLabel: 'నివేదికలు',
  exportCsv: 'CSV డౌన్‌లోడ్',
  search: 'వెతకండి',
  all: 'అన్నీ',
  checkedIn: 'చెక్ ఇన్ అయింది',
  checkedOut: 'చెక్ అవుట్',
  pendingConsent: 'అనుమతి పెండింగ్',
  allergyAlert: 'అలెర్జీ హెచ్చరిక',
  refresh: 'రిఫ్రెష్',
  save: 'సేవ్',
  cancel: 'రద్దు',
  edit: 'సవరించు',
  delete: 'తొలగించు',
  add: 'జోడించు',
  inspect: 'పరిశీలించు',
  checkIn: 'చెక్ ఇన్',
  checkOut: 'చెక్ అవుట్',
  kidsMinistryHub: 'రేమా కిడ్స్ హబ్',
  kidsHubSubtitle: 'ఆదివారపు బడి & పిల్లల భద్రతా నిర్వహణ',
  membersCrmTitle: 'సభ్యుల CRM & పాస్టోరల్ రిజిస్ట్రీ',
  membersCrmSubtitle: 'సంఘ సభ్యుల వివరాలు, నమోదు ఆమోదాలు మరియు పాస్టోరల్ బాధ్యతలను నిర్వహించండి.',
  congregationDirectory: 'సభ్యుల డైరెక్టరీ',
  registrationQueue: 'నమోదు వరుస',
};

const hi: AdminTranslationDict = {
  ...en,
  rhemaAdmin: 'रेमा एडमिन',
  rhemaMinistryOperations: 'रेमा सेवकाई संचालन',
  adminSubtitle: 'संपूर्ण कलीसिया प्रशासन और सेवकाई प्रबंधन',
  adminConsole: 'एडमिन कंसोल',
  ministryOperations: 'सेवकाई संचालन',
  ministryWordActive: 'सेवकाई और वचन (सक्रिय)',
  eventsFinanceManagement: 'कार्यक्रम, वित्त और प्रबंधन',
  memberView: 'सदस्य व्यू',
  memberPortalView: 'सदस्य पोर्टल व्यू',
  signedInRole: 'लॉग-इन भूमिका',
  soon: 'जल्द',
  upcoming: 'आगामी',
  notifications: 'सूचनाएं',
  markAllRead: 'सभी को पढ़ा हुआ मानें',
  allCaughtUp: 'सब अपडेट है!',
  navAdminDashboard: 'एडमिन डैशबोर्ड',
  navDailyPromises: 'दैनिक प्रतिज्ञा और समय',
  navDailyVerses: 'दैनिक वचन (5,863)',
  navSermonsManager: 'संदेश प्रबंधक',
  navSongbookSetlists: 'गीत पुस्तक और सूची',
  navBibleQuizStudio: 'बाइबिल क्विज़ स्टूडियो',
  navMembersCrm: 'सदस्य CRM और पंजीकरण',
  navAttendanceMgmt: 'उपस्थिति प्रबंधन',
  navPrayerModeration: 'प्रार्थना अनुरोध नियंत्रण',
  navTestimonyModeration: 'गवाही नियंत्रण',
  navCareCellsMgmt: 'केयर सेल प्रबंधन',
  navBaptismRequests: 'बपतिस्मा अनुरोध',
  navVolunteerMgmt: 'स्वयंसेवक प्रबंधन',
  navEventsRsvp: 'कार्यक्रम और RSVP',
  navServiceRoster: 'सेवा रोस्टर',
  navPastorItinerary: 'पास्टर यात्रा विवरण',
  navJobCircle: 'जॉब सर्कल',
  navMatrimonyModeration: 'विवाह सेवा नियंत्रण और प्लान',
  navRhemaKidsHub: 'रेमा किड्स हब',
  navFinanceCelebrations: 'वित्त और उत्सव',
  navMediaCommunications: 'मीडिया और संचार',
  navChurchMgmt: 'कलीसिया प्रबंधन',
  rhemaChristianMinistry: 'रेमा क्रिश्चियन मिनिस्ट्री',
  togetherInChrist: 'मसीह में एकता',
  welcomeBack: 'पुनः स्वागत है,',
  welcomeBackLower: 'पुनः स्वागत है,',
  rhemaMinistryAdmin: 'रेमा सेवकाई एडमिन',
  heroSubtitle: 'अपनी कलीसिया, सदस्यों, सेवकाइयों और कार्यों को एक ही स्थान से प्रबंधित करें।',
  liveFirestoreSynced: 'लाइव फ़ायरस्टोर सिंक',
  roleLabel: 'भूमिका',
  lastSync: 'अंतिम सिंक',
  signOut: 'साइन आउट',
  totalMembers: 'कुल सदस्य',
  active: 'सक्रिय',
  activeSessions: 'सक्रिय सत्र',
  sermons: 'संदेश',
  published: 'प्रकाशित',
  drafts: 'ड्राफ्ट',
  songs: 'गीत',
  allCategories: 'सभी श्रेणियां',
  dailyVerses: 'दैनिक वचन',
  tithesGiving: 'दशमांश और भेंट',
  operationalStatus: 'परिचालन स्थिति:',
  prayerRequests: 'प्रार्थना अनुरोध',
  pending: 'लंबित',
  careCells: 'केयर सेल्स',
  baptismRequests: 'बपतिस्मा अनुरोध',
  volunteers: 'स्वयंसेवक',
  registrations: 'पंजीकरण',
  ministryOverview: 'सेवकाई अवलोकन',
  last6Months: 'पिछले 6 महीने',
  thisYear: 'इस वर्ष',
  ministryEngagement: 'सेवकाई सहभागिता',
  members: 'सदस्य',
  activeMembers: 'सक्रिय सदस्य',
  inactiveMembers: 'निष्क्रिय सदस्य',
  quickActions: 'त्वरित कार्य',
  addMember: 'सदस्य जोड़ें',
  newSermon: 'नया संदेश',
  addSong: 'गीत जोड़ें',
  recordAttendance: 'उपस्थिति दर्ज करें',
  addEvent: 'कार्यक्रम जोड़ें',
  createVerse: 'वचन जोड़ें',
  rhemaMatrimony: 'रेमा विवाह सेवा',
  profiles: 'प्रोफ़ाइल',
  verified: 'सत्यापित',
  reports: 'रिपोर्ट',
  inactive: 'निष्क्रिय',
  ministryModules: 'सेवकाई मॉड्यूल',
  viewAll: 'सभी देखें',
  showLess: 'कम देखें',
  recentActivity: 'हाल की गतिविधि',
  upcomingImportant: 'आगामी और महत्वपूर्ण',
  next7Days: 'अगले 7 दिन',
  next30Days: 'अगले 30 दिन',
  overview: 'अवलोकन',
  children: 'बच्चे',
  classes: 'कक्षाएं',
  curriculum: 'पाठ्यक्रम',
  enroll: 'नामांकन',
  search: 'खोजें',
  all: 'सभी',
  save: 'सहेजें',
  cancel: 'रद्द करें',
  edit: 'संपादित करें',
  delete: 'हटाएं',
  kidsMinistryHub: 'रेमा किड्स हब',
  membersCrmTitle: 'सदस्य CRM और रजिस्ट्री',
};

const ta: AdminTranslationDict = {
  ...en,
  rhemaAdmin: 'ரேமா அட்மின்',
  rhemaMinistryOperations: 'ரேமா ஊழிய நிர்வாகம்',
  adminSubtitle: 'முழு திருச்சபை மற்றும் ஊழிய மேலாண்மை',
  adminConsole: 'அட்மின் கன்சோல்',
  ministryOperations: 'ஊழிய செயல்பாடுகள்',
  memberView: 'உறுப்பினர் பார்வை',
  memberPortalView: 'உறுப்பினர் தளம்',
  notifications: 'அறிவிப்புகள்',
  navAdminDashboard: 'அட்மின் டாஷ்போர்டு',
  navDailyPromises: 'தினசரி வாக்குத்தத்தம்',
  navDailyVerses: 'தினசரி வசனங்கள் (5,863)',
  navSermonsManager: 'பிரசங்கங்கள் மேலாண்மை',
  navSongbookSetlists: 'பாடல் புத்தகம்',
  navBibleQuizStudio: 'வேதாகம வினாடி வினா',
  navMembersCrm: 'உறுப்பினர்கள் CRM & ஒப்புதல்',
  navAttendanceMgmt: 'வருகை பதிவு',
  navPrayerModeration: 'ஜெப விண்ணப்பங்கள்',
  navTestimonyModeration: 'சாட்சிகள்',
  navCareCellsMgmt: 'கேர் செல்கள்',
  navBaptismRequests: 'ஞானஸ்நான விண்ணப்பம்',
  navVolunteerMgmt: 'தன்னார்வலர்கள்',
  navEventsRsvp: 'நிகழ்வுகள் & RSVP',
  navServiceRoster: 'ஊழிய அட்டவணை',
  navPastorItinerary: 'போதகர் பயணம்',
  navJobCircle: 'வேலை வாய்ப்பு வட்டம்',
  navMatrimonyModeration: 'திருமண சேவை நிர்வாகம்',
  navRhemaKidsHub: 'ரேமா கிட்ஸ் ஹப்',
  navFinanceCelebrations: 'நிதி & கொண்டாட்டங்கள்',
  navMediaCommunications: 'மீடியா & தொடர்புகள்',
  navChurchMgmt: 'சபை மேலாண்மை',
  welcomeBack: 'நல்வரவு,',
  rhemaMinistryAdmin: 'ரேமா ஊழிய அட்மின்',
  totalMembers: 'மொத்த உறுப்பினர்கள்',
  activeSessions: 'நடப்பு அமர்வுகள்',
  sermons: 'பிரசங்கங்கள்',
  songs: 'பாடல்கள்',
  dailyVerses: 'தினசரி வசனங்கள்',
  tithesGiving: 'தசமபாகம் & காணிக்கை',
  quickActions: 'விரைவு செயல்கள்',
  addMember: 'உறுப்பினர் சேர்',
  newSermon: 'புதிய பிரசங்கம்',
  addSong: 'பாடல் சேர்',
  recordAttendance: 'வருகை பதிவு',
  addEvent: 'நிகழ்வு சேர்',
  createVerse: 'வசனம் சேர்',
  ministryModules: 'ஊழிய பிரிவுகள்',
  recentActivity: 'சமீபத்திய செயல்பாடுகள்',
  upcomingImportant: 'வரவிருக்கும் நிகழ்வுகள்',
  rhemaMatrimony: 'ரேமா திருமண சேவை',
  kidsMinistryHub: 'ரேமா கிட்ஸ் ஹப்',
  membersCrmTitle: 'உறுப்பினர்கள் CRM',
};

const mr: AdminTranslationDict = {
  ...en,
  rhemaAdmin: 'रेमा अॅडमिन',
  rhemaMinistryOperations: 'रेमा सेवाकार्य प्रशासन',
  adminConsole: 'अॅडमिन कन्सोल',
  ministryOperations: 'सेवाकार्य विभाग',
  memberView: 'सदस्य दृश्य',
  memberPortalView: 'सदस्य पोर्टल',
  navAdminDashboard: 'अॅडमिन डॅशबोर्ड',
  navMembersCrm: 'सदस्य CRM आणि नोंदणी',
  navAttendanceMgmt: 'उपस्थिती व्यवस्थापन',
  navSermonsManager: 'संदेश व्यवस्थापन',
  navSongbookSetlists: 'गीतसंग्रह',
  navPrayerModeration: 'प्रार्थना विनंत्या',
  navMatrimonyModeration: 'विवाह सेवा व्यवस्थापन',
  navRhemaKidsHub: 'रेमा किड्स हब',
  welcomeBack: 'पुन्हा स्वागत,',
  rhemaMinistryAdmin: 'रेमा सेवाकार्य अॅडमिन',
  totalMembers: 'एकूण सदस्य',
  activeSessions: 'सक्रिय सत्रे',
  sermons: 'संदेश',
  songs: 'गीते',
  dailyVerses: 'दैनिक वचने',
  tithesGiving: 'दशमांश व अर्पण',
  quickActions: 'त्वरित क्रिया',
  addMember: 'सदस्य जोडा',
  newSermon: 'नवीन संदेश',
  addSong: 'गीत जोडा',
  recordAttendance: 'उपस्थिती नोंदवा',
  addEvent: 'कार्यक्रम जोडा',
  createVerse: 'वचन जोडा',
  rhemaMatrimony: 'रेमा विवाह सेवा',
  kidsMinistryHub: 'रेमा किड्स हब',
  membersCrmTitle: 'सदस्य CRM आणि नोंदणी',
};

const ml: AdminTranslationDict = {
  ...en,
  rhemaAdmin: 'റേമ അഡ്മിൻ',
  rhemaMinistryOperations: 'റേമ ശുശ്രൂഷാ ഭരണം',
  adminConsole: 'അഡ്മിൻ കൺസോൾ',
  ministryOperations: 'ശുശ്രൂഷാ വിഭാഗങ്ങൾ',
  memberView: 'അംഗങ്ങളുടെ കാഴ്ച',
  memberPortalView: 'അംഗ പോർട്ടൽ',
  navAdminDashboard: 'അഡ്മിൻ ഡാഷ്‌ബോർഡ്',
  navMembersCrm: 'അംഗങ്ങൾ CRM & അംഗീകാരം',
  navAttendanceMgmt: 'ഹാജർ മാനേജ്മെന്റ്',
  navSermonsManager: 'പ്രസംഗങ്ങൾ',
  navSongbookSetlists: 'പാട്ടുപുസ്തകം',
  navPrayerModeration: 'പ്രാർത്ഥനാ വിഷയങ്ങൾ',
  navMatrimonyModeration: 'മാട്രിമോണി നിയന്ത്രണം',
  navRhemaKidsHub: 'റേമ കിഡ്സ് ഹബ്',
  welcomeBack: 'തിരികെ സ്വാഗതം,',
  rhemaMinistryAdmin: 'റേമ ശുശ്രൂഷാ അഡ്മിൻ',
  totalMembers: 'ആകെ അംഗങ്ങൾ',
  activeSessions: 'സജീവ സെഷനുകൾ',
  sermons: 'പ്രസംഗങ്ങൾ',
  songs: 'ഗാനങ്ങൾ',
  dailyVerses: 'ദൈനംദിന വാക്യങ്ങൾ',
  tithesGiving: 'ദശാംശവും സ്തോത്രകാഴ്ചയും',
  quickActions: 'ദ്രുത പ്രവർത്തനങ്ങൾ',
  addMember: 'അംഗത്തെ ചേർക്കുക',
  newSermon: 'പുതിയ പ്രസംഗം',
  addSong: 'ഗാനം ചേർക്കുക',
  recordAttendance: 'ഹാജർ രേഖപ്പെടുത്തുക',
  addEvent: 'പരിപാടി ചേർക്കുക',
  createVerse: 'വാക്യം ചേർക്കുക',
  rhemaMatrimony: 'റേമ മാട്രിമോണി',
  kidsMinistryHub: 'റേമ കിഡ്സ് ഹബ്',
  membersCrmTitle: 'അംഗങ്ങൾ CRM',
};

const kn: AdminTranslationDict = {
  ...en,
  rhemaAdmin: 'ರೇಮಾ ಅಡ್ಮಿನ್',
  rhemaMinistryOperations: 'ರೇಮಾ ಸೇವಾ ನಿರ್ವಹಣೆ',
  adminConsole: 'ಅಡ್ಮಿನ್ ಕನ್ಸೋಲ್',
  ministryOperations: 'ಸೇವಾ ಕಾರ್ಯಾಚರಣೆಗಳು',
  memberView: 'ಸದಸ್ಯರ ನೋಟ',
  memberPortalView: 'ಸದಸ್ಯರ ಪೋರ್ಟಲ್',
  navAdminDashboard: 'ಅಡ್ಮಿನ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  navMembersCrm: 'ಸದಸ್ಯರ CRM ಮತ್ತು ಅನುಮೋದನೆ',
  navAttendanceMgmt: 'ಹಾಜರಾತಿ ನಿರ್ವಹಣೆ',
  navSermonsManager: 'ಪ್ರಸಂಗಗಳ ನಿರ್ವಹಣೆ',
  navSongbookSetlists: 'ಗೀತೆಗಳ ಪುಸ್ತಕ',
  navPrayerModeration: 'ಪ್ರಾರ್ಥನಾ ವಿನಂತಿಗಳು',
  navMatrimonyModeration: 'ವಿವಾಹ ಸೇವೆ ನಿರ್ವಹಣೆ',
  navRhemaKidsHub: 'ರೇಮಾ ಕಿಡ್ಸ್ ಹಬ್',
  welcomeBack: 'ಮತ್ತೆ ಸುಸ್ವಾಗತ,',
  rhemaMinistryAdmin: 'ರೇಮಾ ಸೇವಾ ಅಡ್ಮಿನ್',
  totalMembers: 'ಒಟ್ಟು ಸದಸ್ಯರು',
  activeSessions: 'ಸಕ್ರಿಯ ಸೆಷನ್‌ಗಳು',
  sermons: 'ಪ್ರಸಂಗಗಳು',
  songs: 'ಹಾಡುಗಳು',
  dailyVerses: 'ದೈನಂದಿನ ವಚನಗಳು',
  tithesGiving: 'ದಶಮಾಂಶ ಮತ್ತು ಕಾಣಿಕೆ',
  quickActions: 'ತ್ವರಿತ ಕ್ರಿಯೆಗಳು',
  addMember: 'ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ',
  newSermon: 'ಹೊಸ ಪ್ರಸಂಗ',
  addSong: 'ಹಾಡು ಸೇರಿಸಿ',
  recordAttendance: 'ಹಾಜರಾತಿ ದಾಖಲಿಸಿ',
  addEvent: 'ಕಾರ್ಯಕ್ರಮ ಸೇರಿಸಿ',
  createVerse: 'ವಚನ ಸೇರಿಸಿ',
  rhemaMatrimony: 'ರೇಮಾ ವಿವಾಹ ಸೇವೆ',
  kidsMinistryHub: 'ರೇಮಾ ಕಿಡ್ಸ್ ಹಬ್',
  membersCrmTitle: 'ಸದಸ್ಯರ CRM',
};

export const ADMIN_TRANSLATIONS: Record<SupportedLanguage, AdminTranslationDict> = {
  en,
  te,
  hi,
  ta,
  mr,
  ml,
  kn,
};

export function getAdminDict(language: SupportedLanguage): AdminTranslationDict {
  return ADMIN_TRANSLATIONS[language] || ADMIN_TRANSLATIONS.en;
}
