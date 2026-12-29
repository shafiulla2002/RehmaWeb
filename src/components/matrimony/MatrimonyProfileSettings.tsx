'use client';

import React, { useEffect, useState } from 'react';
import {
  Bell,
  Camera,
  CheckCircle2,
  EyeOff,
  Heart,
  Lock,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { webMatrimonyApi } from '@/lib/matrimonyApi';
import {
  CHILDREN_OPTIONS,
  CITIZENSHIP_OPTIONS,
  COUNTRY_OPTIONS,
  CURRENCY_OPTIONS,
  DELETE_REASON_OPTIONS,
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
  INCOME_OPTIONS_GLOBAL,
  INCOME_OPTIONS_INR,
  INDIA_STATES,
  INTEREST_CATEGORIES,
  MARITAL_STATUS_OPTIONS,
  MOTHER_TONGUE_OPTIONS,
  OCCUPATION_OPTIONS,
  PHYSICAL_STATUS_OPTIONS,
  RELIGION_OPTIONS,
  RELIGIOUS_VALUES_OPTIONS,
  RESIDENCY_STATUS_OPTIONS,
  SIBLING_COUNT_OPTIONS,
  SMOKING_DRINKING_OPTIONS,
} from '@/constants/matrimonyOptions';
import type {
  MatrimonyHiddenProfileItem,
  MatrimonyMatchCandidate,
  MatrimonyMobilePrivacy,
  MatrimonyNotificationFeedItem,
  MatrimonyNotificationPreferences,
  MatrimonyPhotoRequestItem,
  MatrimonyPhotoVisibility,
  PreferenceImportance,
  StartRegistrationResponse,
} from '@/types/matrimony';

export type SettingsSubTab = 'edit' | 'preferences' | 'photos' | 'notifications' | 'account';

interface Props {
  regData: StartRegistrationResponse | null;
  notificationsFeed: MatrimonyNotificationFeedItem[];
  photoRequests: MatrimonyPhotoRequestItem[];
  hiddenProfiles: MatrimonyHiddenProfileItem[];
  blockedProfiles: MatrimonyHiddenProfileItem[];
  initialSubTab?: SettingsSubTab;
  onRefreshParent: () => Promise<void>;
  onReloadSettingsData: () => Promise<void>;
  onSelectCandidate?: (candidate: MatrimonyMatchCandidate) => void;
  onNavigateTab?: (tab: 'home' | 'matches' | 'interests' | 'messages' | 'plans' | 'profile') => void;
  flash: (msg: string) => void;
}

const DEFAULT_NOTIF_PREFS: MatrimonyNotificationPreferences = {
  request: true,
  shortlist: true,
  profileViews: true,
  interestAcceptance: true,
  recentlyJoined: true,
  dailyMatches: true,
  cityMatches: true,
  photoMatches: true,
  similarMatches: true,
  newMatches: true,
  dailyRecommendations: true,
  basedOnActivity: true,
  membershipOffers: true,
};

const NOTIFICATION_TOGGLE_ITEMS: {
  key: keyof MatrimonyNotificationPreferences;
  group: string;
  title: string;
  subtitle: string;
}[] = [
  { key: 'request', group: 'Member Activity', title: 'Requests', subtitle: 'Photo & profile detail requests' },
  { key: 'shortlist', group: 'Member Activity', title: 'Shortlists', subtitle: 'When matching members shortlist you' },
  { key: 'profileViews', group: 'Member Activity', title: 'Profile Views', subtitle: 'Instant alert when members view your profile' },
  { key: 'interestAcceptance', group: 'Member Activity', title: 'Interest Acceptance', subtitle: 'When members accept your interest' },
  { key: 'recentlyJoined', group: 'Matches & Alerts', title: 'Recently Joined', subtitle: 'New members matching your preferences' },
  { key: 'dailyMatches', group: 'Matches & Alerts', title: 'Daily Matches', subtitle: 'Recommended profiles every day' },
  { key: 'cityMatches', group: 'Matches & Alerts', title: 'City Matches', subtitle: 'Weekly update on matches near you' },
  { key: 'photoMatches', group: 'Matches & Alerts', title: 'Photo Matches', subtitle: 'Matches who recently added photos' },
  { key: 'similarMatches', group: 'Matches & Alerts', title: 'Similar Matches', subtitle: 'Based on members you recently contacted' },
  { key: 'newMatches', group: 'Matches & Alerts', title: 'New Matches', subtitle: 'Daily alerts for newly verified matches' },
  { key: 'dailyRecommendations', group: 'Matches & Alerts', title: 'Daily Recommendations', subtitle: 'Handpicked daily compatibility matches' },
  { key: 'basedOnActivity', group: 'Matches & Alerts', title: 'Based on Your Activity', subtitle: 'Profiles similar to ones you like' },
  { key: 'membershipOffers', group: 'Membership', title: 'Membership Offers', subtitle: 'Plans, discounts & special church offers' },
];

export function MatrimonyProfileSettings({
  regData,
  notificationsFeed,
  photoRequests,
  hiddenProfiles,
  blockedProfiles,
  initialSubTab,
  onRefreshParent,
  onReloadSettingsData,
  onSelectCandidate,
  onNavigateTab,
  flash,
}: Props) {
  const profile = regData?.profile;
  const contact = regData?.contactInfo;
  const familyDetails = regData?.familyDetails;
  const incomeDetails = regData?.incomeDetails;
  const prefs = regData?.preferences;

  const [subTab, setSubTab] = useState<SettingsSubTab>(initialSubTab || 'edit');

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [saving, setSaving] = useState(false);

  // Edit Profile State
  const [fullName, setFullName] = useState(contact?.fullName || profile?.displayName || '');
  const [phone, setPhone] = useState(contact?.phone || '');
  const [email, setEmail] = useState(contact?.email || '');
  const [dob, setDob] = useState(contact?.dob || '');
  const [heightCm, setHeightCm] = useState(String(profile?.heightCm || 168));
  const [maritalStatus, setMaritalStatus] = useState(
    profile?.maritalStatus === 'Single' ? 'Never Married' : profile?.maritalStatus || 'Never Married'
  );
  const [physicalStatus, setPhysicalStatus] = useState(profile?.physicalStatus || 'Normal');
  const [motherTongue, setMotherTongue] = useState(profile?.motherTongue || 'Telugu');
  const [numberOfChildren, setNumberOfChildren] = useState('None');

  const [religion, setReligion] = useState(profile?.faithSummary?.religion || 'Christian');
  const [denomination, setDenomination] = useState(profile?.faithSummary?.denomination || 'Born Again');
  const [division, setDivision] = useState(profile?.faithSummary?.division || 'Non-Denominational');
  const [religiousValues, setReligiousValues] = useState(profile?.faithSummary?.religiousValues || 'Religious');
  const [baptized, setBaptized] = useState(profile?.faithSummary?.baptized !== false);
  const [openToAnyDivision, setOpenToAnyDivision] = useState(profile?.faithSummary?.openToAnyDivision !== false);

  const [country, setCountry] = useState(profile?.location?.country || 'India');
  const [stateName, setStateName] = useState(profile?.location?.state || 'Andhra Pradesh');
  const [city, setCity] = useState(profile?.location?.city || profile?.location?.village || '');
  const [citizenship, setCitizenship] = useState(profile?.location?.citizenship || 'Indian');
  const [residencyStatus, setResidencyStatus] = useState('Citizen');
  const [pincode, setPincode] = useState(profile?.location?.pincode || contact?.zip || '');

  const [qualification, setQualification] = useState(profile?.education?.qualification || '');
  const [collegeInstitution, setCollegeInstitution] = useState(profile?.education?.college || '');
  const [employmentType, setEmploymentType] = useState(profile?.career?.employmentType || 'Private');
  const [profession, setProfession] = useState(profile?.career?.profession || '');
  const [organization, setOrganization] = useState(profile?.career?.organization || '');
  const [incomeCurrency, setIncomeCurrency] = useState(incomeDetails?.currency || 'INR - India');
  const [incomeRange, setIncomeRange] = useState(incomeDetails?.annualIncomeRange || '₹ 4 Lakhs to 5 Lakhs');

  const [familyStatus, setFamilyStatus] = useState(profile?.familySummary?.familyStatus || 'Middle Class');
  const [familyType, setFamilyType] = useState(profile?.familySummary?.familyType || 'Nuclear');
  const [familyValues, setFamilyValues] = useState(profile?.familySummary?.familyValues || 'Traditional');
  const [siblingsCount, setSiblingsCount] = useState(familyDetails?.brothers || '1');
  const [fatherOccupation, setFatherOccupation] = useState(familyDetails?.fatherOccupation || '');
  const [motherOccupation, setMotherOccupation] = useState(familyDetails?.motherOccupation || '');
  const [brothersCount, setBrothersCount] = useState(familyDetails?.brothers || 'None');
  const [sistersCount, setSistersCount] = useState(familyDetails?.sisters || 'None');
  const [ancestralOrigin, setAncestralOrigin] = useState(familyDetails?.familyOrigin || '');
  const [aboutFamily, setAboutFamily] = useState(familyDetails?.familyIntro || '');

  const [eatingHabits, setEatingHabits] = useState(profile?.habits?.eatingHabits || 'Not Specified');
  const [smoking, setSmoking] = useState(profile?.habits?.smokingHabits || 'No');
  const [drinking, setDrinking] = useState(profile?.habits?.drinkingHabits || 'No');
  const [aboutMe, setAboutMe] = useState(profile?.aboutMe || '');
  const [interestsMap, setInterestsMap] = useState<Record<string, string[]>>({
    hobbies: profile?.interests?.hobbies || [],
    music: profile?.interests?.music || [],
    reading: profile?.interests?.reading || [],
    movies: profile?.interests?.movies || [],
    sports: profile?.interests?.sports || [],
    food: profile?.interests?.food || [],
    languages: profile?.interests?.languages || ['English'],
  });

  // Partner Preferences State
  const [prefMinAge, setPrefMinAge] = useState(String(prefs?.age?.min || 21));
  const [prefMaxAge, setPrefMaxAge] = useState(String(prefs?.age?.max || 35));
  const [prefAgeImp, setPrefAgeImp] = useState<PreferenceImportance>(prefs?.age?.importance || 'preferred');
  const [prefMinHeightCm, setPrefMinHeightCm] = useState(String(prefs?.height?.minCm || 152));
  const [prefMaxHeightCm, setPrefMaxHeightCm] = useState(String(prefs?.height?.maxCm || 188));
  const [prefHeightImp, setPrefHeightImp] = useState<PreferenceImportance>(prefs?.height?.importance || 'preferred');
  const [prefMarital, setPrefMarital] = useState((prefs?.maritalStatuses || ['Never Married']).join(', '));
  const [prefMaritalImp, setPrefMaritalImp] = useState<PreferenceImportance>('essential');
  const [prefMotherTongue, setPrefMotherTongue] = useState(prefs?.motherTongue || '');
  const [prefDenomination, setPrefDenomination] = useState(prefs?.denomination || '');
  const [prefEducation, setPrefEducation] = useState((prefs?.education?.acceptable || []).join(', '));
  const [prefOccupation, setPrefOccupation] = useState(prefs?.occupation || '');
  const [prefAnnualIncome, setPrefAnnualIncome] = useState(prefs?.annualIncome || '');
  const [prefCountry, setPrefCountry] = useState((prefs?.locations?.preferredCountries || ['India']).join(', '));
  const [prefState, setPrefState] = useState((prefs?.locations?.preferredStates || []).join(', '));
  const [prefExpectations, setPrefExpectations] = useState(prefs?.partnerExpectations || '');

  // Privacy & Photos
  const [photoVis, setPhotoVis] = useState<MatrimonyPhotoVisibility>(
    profile?.photoVisibility || 'approved_members'
  );
  const [mobilePrivacy, setMobilePrivacy] = useState<MatrimonyMobilePrivacy>(
    profile?.mobilePrivacy || 'show_all'
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Notification Preferences
  const [notifPrefs, setNotifPrefs] = useState<MatrimonyNotificationPreferences>({
    ...DEFAULT_NOTIF_PREFS,
    ...(profile?.notificationPreferences || {}),
  });

  // Delete Account Modal / Form
  const [deleteReason, setDeleteReason] = useState(DELETE_REASON_OPTIONS[0]);
  const [deleteDetails, setDeleteDetails] = useState('');

  const stateOptions = country === 'India' ? INDIA_STATES : GLOBAL_STATES;
  const incomeOptions = incomeCurrency.startsWith('INR') ? INCOME_OPTIONS_INR : INCOME_OPTIONS_GLOBAL;

  const toggleInterest = (catKey: string, val: string) => {
    setInterestsMap((prev) => {
      const list = prev[catKey] || [];
      return {
        ...prev,
        [catKey]: list.includes(val) ? list.filter((x) => x !== val) : [...list, val],
      };
    });
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await webMatrimonyApi.saveDraft('basic', {
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
      });
      await webMatrimonyApi.saveDraft('personal', {
        gender: profile?.gender || 'Male',
        dob,
        heightCm: Number(heightCm) || 168,
        physicalStatus,
        maritalStatus,
        motherTongue,
        numberOfChildren: maritalStatus === 'Never Married' ? 'None' : numberOfChildren,
      });
      await webMatrimonyApi.saveDraft('religious', {
        religion,
        denomination,
        division,
        religiousValues,
        baptized,
        openToAnyDivision,
      });
      await webMatrimonyApi.saveDraft('location', {
        country,
        state: stateName,
        city: city.trim(),
        village: city.trim(),
        citizenship,
        residencyStatus,
        pincode: pincode.trim(),
      });
      await webMatrimonyApi.saveDraft('professional', {
        qualification,
        collegeInstitution: collegeInstitution.trim(),
        employmentType,
        profession,
        organization: organization.trim(),
        incomeCurrency,
        incomeRange,
      });
      await webMatrimonyApi.saveDraft('additional', {
        familyValues,
        familyType,
        familyStatus,
        fatherOccupation: fatherOccupation.trim(),
        motherOccupation: motherOccupation.trim(),
        brothers: brothersCount,
        sisters: sistersCount,
        familyOrigin: ancestralOrigin.trim(),
        familyIntro: aboutFamily.trim(),
        eatingHabits,
        smokingHabits: smoking,
        drinkingHabits: drinking,
        aboutMe: aboutMe.trim(),
      });
      await webMatrimonyApi.saveDraft('interests', interestsMap);
      flash('All Matrimony profile sections saved!');
      await onRefreshParent();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const splitCsv = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);

  const handleSavePreferences = async () => {
    setSaving(true);
    try {
      await webMatrimonyApi.saveDraft('preferences', {
        minAge: Number(prefMinAge) || 21,
        maxAge: Number(prefMaxAge) || 35,
        ageImportance: prefAgeImp,
        minHeightCm: Number(prefMinHeightCm) || 152,
        maxHeightCm: Number(prefMaxHeightCm) || 188,
        heightImportance: prefHeightImp,
        maritalStatuses: splitCsv(prefMarital),
        motherTongue: prefMotherTongue.trim(),
        denomination: prefDenomination.trim(),
        acceptableEducation: splitCsv(prefEducation),
        occupation: prefOccupation.trim(),
        annualIncome: prefAnnualIncome.trim(),
        preferredCountries: splitCsv(prefCountry),
        preferredStates: splitCsv(prefState),
        partnerExpectations: prefExpectations.trim(),
      });
      flash('Partner preferences saved!');
      await onRefreshParent();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGalleryPhoto = async (index: number) => {
    const gallery = [...(profile?.gallery || [])];
    gallery.splice(index, 1);
    setUploadingPhoto(true);
    try {
      await webMatrimonyApi.saveDraft('photos', {
        profilePhoto: profile?.profilePhoto || null,
        gallery,
      });
      flash('Photo removed.');
      await onRefreshParent();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to remove photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSetAsPrimary = async (index: number) => {
    const gallery = [...(profile?.gallery || [])];
    const targetPath = gallery[index];
    const oldPrimary = profile?.profilePhoto;
    if (!targetPath) return;
    gallery.splice(index, 1);
    if (oldPrimary) gallery.unshift(oldPrimary);
    setUploadingPhoto(true);
    try {
      await webMatrimonyApi.saveDraft('photos', {
        profilePhoto: targetPath,
        gallery: gallery.slice(0, 2),
      });
      flash('Primary photo updated!');
      await onRefreshParent();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to update primary photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleToggleNotifPref = async (key: keyof MatrimonyNotificationPreferences) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    try {
      await webMatrimonyApi.saveNotificationPreferences(next);
      flash('Notification preference saved.');
    } catch {
      setNotifPrefs(notifPrefs);
      flash('Unable to update preference.');
    }
  };

  const galleryUrls = (profile?.signedGallery || []).slice(0, 2);

  return (
    <div className="space-y-4">
      {/* Sub-navigation Bar matching Mobile Drawer Options */}
      <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-[#EBE6DC] dark:border-slate-800">
        {[
          { key: 'edit', label: 'Edit Profile', icon: User },
          { key: 'preferences', label: 'Partner Preferences', icon: SlidersHorizontal },
          { key: 'photos', label: 'Photos & Privacy', icon: Camera },
          { key: 'notifications', label: 'Alerts & Notif Settings', icon: Bell },
          { key: 'account', label: 'Hidden / Account', icon: Shield },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setSubTab(item.key as SettingsSubTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon size={14} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. EDIT PROFILE */}
      {subTab === 'edit' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 sm:p-6 space-y-6 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles size={16} className="text-[#EA580C]" />
                <span>Edit Full Matrimony Profile</span>
              </h3>
              <p className="text-[11px] text-slate-500">All updates sync directly with Rhema Matrimony Firebase backend.</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveProfile}
              className="px-5 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>

          {/* Section A: Basic & Personal */}
          <div className="space-y-3">
            <h4 className="font-extrabold uppercase tracking-wider text-[10.5px] text-[#EA580C]">
              Basic &amp; Personal Details
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">Full Name</label>
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Mobile Number</label>
                <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Date of Birth</label>
                <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Height</label>
                <select value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {HEIGHT_OPTIONS.map((h) => (
                    <option key={h.cm} value={String(h.cm)}>{h.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Mother Tongue</label>
                <select value={motherTongue} onChange={(e) => setMotherTongue(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {MOTHER_TONGUE_OPTIONS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Marital Status</label>
                <select value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {MARITAL_STATUS_OPTIONS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Physical Status</label>
                <select value={physicalStatus} onChange={(e) => setPhysicalStatus(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {PHYSICAL_STATUS_OPTIONS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              {maritalStatus !== 'Never Married' && (
                <div>
                  <label className="block font-bold mb-1">Children</label>
                  <select value={numberOfChildren} onChange={(e) => setNumberOfChildren(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                    {CHILDREN_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Section B: Faith & Location */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="font-extrabold uppercase tracking-wider text-[10.5px] text-[#EA580C]">
              Faith &amp; Location
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">Religion</label>
                <select value={religion} onChange={(e) => setReligion(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {RELIGION_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Denomination</label>
                <select value={denomination} onChange={(e) => setDenomination(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {DENOMINATION_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Division</label>
                <select value={division} onChange={(e) => setDivision(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {DIVISION_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Religious Values</label>
                <select value={religiousValues} onChange={(e) => setReligiousValues(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {RELIGIOUS_VALUES_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-4">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={baptized} onChange={(e) => setBaptized(e.target.checked)} />
                  <span>Water Baptized</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={openToAnyDivision} onChange={(e) => setOpenToAnyDivision(e.target.checked)} />
                  <span>Open to Any Division</span>
                </label>
              </div>

              <div>
                <label className="block font-bold mb-1">Country</label>
                <select
                  value={country}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCountry(next);
                    setStateName(next === 'India' ? 'Andhra Pradesh' : GLOBAL_STATES[0]);
                  }}
                  className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">State</label>
                <select value={stateName} onChange={(e) => setStateName(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {stateOptions.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">City / Town / Village</label>
                <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Citizenship</label>
                <select value={citizenship} onChange={(e) => setCitizenship(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {CITIZENSHIP_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Residency Status</label>
                <select value={residencyStatus} onChange={(e) => setResidencyStatus(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {RESIDENCY_STATUS_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Pincode</label>
                <input type="text" value={pincode} onChange={(e) => setPincode(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
            </div>
          </div>

          {/* Section C: Education, Career & Income */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="font-extrabold uppercase tracking-wider text-[10.5px] text-[#EA580C]">
              Education, Career &amp; Income
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">Highest Education</label>
                <select value={qualification} onChange={(e) => setQualification(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  <option value="">Select Education</option>
                  {EDUCATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                    <option key={o.label} value={o.label}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">College / Institution</label>
                <input type="text" value={collegeInstitution} onChange={(e) => setCollegeInstitution(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Employment Type</label>
                <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {EMPLOYMENT_TYPE_OPTIONS.map((o) => (
                    <option key={o.label} value={o.label}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Profession</label>
                <select value={profession} onChange={(e) => setProfession(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  <option value="">Select Profession</option>
                  {OCCUPATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                    <option key={o.label} value={o.label}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Organization</label>
                <input type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Income Currency</label>
                <select value={incomeCurrency} onChange={(e) => setIncomeCurrency(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.label} value={c.label}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block font-bold mb-1">Annual Income</label>
                <select value={incomeRange} onChange={(e) => setIncomeRange(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {incomeOptions.map((o) => (
                    <option key={o.label} value={o.label}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section D: Extended Family & Lifestyle */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="font-extrabold uppercase tracking-wider text-[10.5px] text-[#EA580C]">
              Family Details &amp; Lifestyle
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">Family Status</label>
                <select value={familyStatus} onChange={(e) => setFamilyStatus(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {FAMILY_STATUS_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Family Type</label>
                <select value={familyType} onChange={(e) => setFamilyType(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {FAMILY_TYPE_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Family Values</label>
                <select value={familyValues} onChange={(e) => setFamilyValues(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {FAMILY_VALUES_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Total Siblings</label>
                <select value={siblingsCount} onChange={(e) => setSiblingsCount(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {SIBLING_COUNT_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Father Occupation</label>
                <input type="text" value={fatherOccupation} onChange={(e) => setFatherOccupation(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Mother Occupation</label>
                <input type="text" value={motherOccupation} onChange={(e) => setMotherOccupation(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Brothers</label>
                <select value={brothersCount} onChange={(e) => setBrothersCount(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {SIBLING_COUNT_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Sisters</label>
                <select value={sistersCount} onChange={(e) => setSistersCount(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {SIBLING_COUNT_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Ancestral Origin</label>
                <input type="text" value={ancestralOrigin} onChange={(e) => setAncestralOrigin(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-bold mb-1">Eating Habits</label>
                <select value={eatingHabits} onChange={(e) => setEatingHabits(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {EATING_HABITS_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Smoking</label>
                <select value={smoking} onChange={(e) => setSmoking(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {SMOKING_DRINKING_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Drinking</label>
                <select value={drinking} onChange={(e) => setDrinking(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                  {SMOKING_DRINKING_OPTIONS.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">About Me</label>
                <textarea rows={2} value={aboutMe} onChange={(e) => setAboutMe(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">About My Family</label>
                <textarea rows={2} value={aboutFamily} onChange={(e) => setAboutFamily(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
              </div>
            </div>
          </div>

          {/* Section E: Hobbies & Interests */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="font-extrabold uppercase tracking-wider text-[10.5px] text-[#EA580C]">
              Hobbies, Music, Sports &amp; Languages
            </h4>
            <div className="space-y-3 max-h-60 overflow-y-auto p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              {INTEREST_CATEGORIES.map((cat) => (
                <div key={cat.key} className="space-y-1.5">
                  <span className="font-bold text-[10.5px] text-slate-700 dark:text-slate-300">{cat.tabLabel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {cat.options.map((opt) => {
                      const active = (interestsMap[cat.key] || []).includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleInterest(cat.key, opt)}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border cursor-pointer ${
                            active
                              ? 'bg-[#EA580C] text-white border-transparent'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveProfile}
              className="px-6 py-2.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Full Profile'}
            </button>
          </div>
        </div>
      )}

      {/* 2. PARTNER PREFERENCES */}
      {subTab === 'preferences' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                <Heart size={16} className="text-[#EA580C]" />
                <span>Partner Preferences</span>
              </h3>
              <p className="text-[11px] text-slate-500">Define age, height, faith, profession, location &amp; importance.</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSavePreferences}
              className="px-5 py-2 rounded-full bg-[#EA580C] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block font-bold mb-1">Partner Min Age</label>
              <input type="number" min={18} max={70} value={prefMinAge} onChange={(e) => setPrefMinAge(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Partner Max Age</label>
              <input type="number" min={18} max={70} value={prefMaxAge} onChange={(e) => setPrefMaxAge(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Age Priority</label>
              <select value={prefAgeImp} onChange={(e) => setPrefAgeImp(e.target.value as PreferenceImportance)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                <option value="essential">Compulsory (Essential)</option>
                <option value="preferred">Preferred</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">Partner Min Height</label>
              <select value={prefMinHeightCm} onChange={(e) => setPrefMinHeightCm(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.cm} value={String(h.cm)}>{h.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Partner Max Height</label>
              <select value={prefMaxHeightCm} onChange={(e) => setPrefMaxHeightCm(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.cm} value={String(h.cm)}>{h.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Height Priority</label>
              <select value={prefHeightImp} onChange={(e) => setPrefHeightImp(e.target.value as PreferenceImportance)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                <option value="essential">Compulsory (Essential)</option>
                <option value="preferred">Preferred</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">Marital Statuses (comma-separated)</label>
              <input type="text" placeholder="Never Married, Widowed" value={prefMarital} onChange={(e) => setPrefMarital(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Marital Priority</label>
              <select value={prefMaritalImp} onChange={(e) => setPrefMaritalImp(e.target.value as PreferenceImportance)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950">
                <option value="essential">Compulsory (Essential)</option>
                <option value="preferred">Preferred</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Preferred Mother Tongues</label>
              <input type="text" placeholder="Telugu, Tamil, English" value={prefMotherTongue} onChange={(e) => setPrefMotherTongue(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>

            <div>
              <label className="block font-bold mb-1">Preferred Denominations</label>
              <input type="text" placeholder="Born Again, Pentecostal" value={prefDenomination} onChange={(e) => setPrefDenomination(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Preferred Education</label>
              <input type="text" placeholder="Any Graduate, B.Tech, MBA" value={prefEducation} onChange={(e) => setPrefEducation(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Preferred Occupations</label>
              <input type="text" placeholder="Software Professional, Doctor" value={prefOccupation} onChange={(e) => setPrefOccupation(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Preferred Annual Income</label>
              <input type="text" placeholder="e.g. ₹ 5 Lakhs & above" value={prefAnnualIncome} onChange={(e) => setPrefAnnualIncome(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Preferred Countries</label>
              <input type="text" placeholder="India, United States" value={prefCountry} onChange={(e) => setPrefCountry(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-bold mb-1">Preferred States</label>
              <input type="text" placeholder="Andhra Pradesh, Telangana" value={prefState} onChange={(e) => setPrefState(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-bold mb-1">Partner Expectations</label>
              <textarea rows={3} value={prefExpectations} onChange={(e) => setPrefExpectations(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950" />
            </div>
          </div>
        </div>
      )}

      {/* 3. PHOTOS & PRIVACY */}
      {subTab === 'photos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Camera size={16} className="text-[#EA580C]" />
                  <span>My Matrimony Photos ({(profile?.signedProfilePhoto ? 1 : 0) + galleryUrls.length}/3)</span>
                </h3>
                <p className="text-[11px] text-slate-500">1 Primary photo + up to 2 gallery photos.</p>
              </div>
              {galleryUrls.length < 2 && (
                <label className="px-3.5 py-1.5 rounded-full bg-[#EA580C] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Upload size={12} />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Add Gallery Photo'}</span>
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
                        await onRefreshParent();
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Upload failed.');
                      } finally {
                        setUploadingPhoto(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {/* Primary slot */}
              <div className="rounded-2xl border border-orange-200 dark:border-orange-900/50 bg-orange-50/40 dark:bg-slate-950 p-2 space-y-2">
                <div className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  {profile?.signedProfilePhoto ? (
                    <img src={profile.signedProfilePhoto} alt="Primary" className="w-full h-full object-cover" />
                  ) : (
                    <Camera size={24} className="text-slate-400" />
                  )}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-black text-[#EA580C] uppercase">Primary</span>
                  <label className="text-[10.5px] font-bold text-slate-700 dark:text-slate-300 underline cursor-pointer">
                    Replace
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
                          await webMatrimonyApi.uploadPhotoFile(f, true);
                          flash('Primary photo replaced.');
                          await onRefreshParent();
                        } finally {
                          setUploadingPhoto(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Gallery slots */}
              {galleryUrls.map((url, idx) => (
                <div key={idx} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 space-y-2">
                  <div className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <img src={url} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => handleSetAsPrimary(idx)}
                      className="text-[10px] font-bold text-emerald-600 underline cursor-pointer"
                    >
                      Make Primary
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGalleryPhoto(idx)}
                      className="text-[10px] font-bold text-rose-600 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-3">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                <Lock size={15} className="text-[#EA580C]" />
                <span>Photo &amp; Contact Privacy</span>
              </h3>
              <div>
                <label className="block font-bold mb-1">Photo Visibility</label>
                <select
                  value={photoVis}
                  onChange={(e) => setPhotoVis(e.target.value as MatrimonyPhotoVisibility)}
                  className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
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
                  className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                >
                  <option value="show_all">Show to Paid Unlocks</option>
                  <option value="messages_only">Hide Phone (Messages Only)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await webMatrimonyApi.savePrivacySettings({
                      photoVisibility: photoVis,
                      mobilePrivacy,
                    });
                    flash('Privacy settings updated.');
                  } catch (err) {
                    flash(err instanceof Error ? err.message : 'Unable to save privacy.');
                  }
                }}
                className="w-full py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold cursor-pointer"
              >
                Save Privacy Settings
              </button>
            </div>

            {photoRequests.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-2.5">
                <h4 className="font-bold text-sm">Incoming Photo Requests ({photoRequests.length})</h4>
                {photoRequests.map((req) => (
                  <div key={req.uid} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950">
                    <span className="font-semibold truncate">{req.displayName} ({req.profileCode})</span>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await webMatrimonyApi.respondPhotoRequest(req.uid, 'approve');
                          onReloadSettingsData();
                        }}
                        className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await webMatrimonyApi.respondPhotoRequest(req.uid, 'decline');
                          onReloadSettingsData();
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
      )}

      {/* 4. NOTIFICATIONS FEED + 13 TOGGLES */}
      {subTab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                <Bell size={16} className="text-[#EA580C]" />
                <span>Matrimony Alerts Feed</span>
              </h3>
              {notificationsFeed.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await webMatrimonyApi.manageNotification('mark_all_read');
                    onReloadSettingsData();
                  }}
                  className="text-[11px] font-bold text-[#EA580C] cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {notificationsFeed.length === 0 ? (
                <p className="py-10 text-center text-slate-400">No Matrimony notifications yet.</p>
              ) : (
                notificationsFeed.map((n) => {
                  const defaultLabel =
                    n.actionType === 'view_profile'
                      ? 'View profile'
                      : n.actionType === 'view_interests'
                      ? 'View interests'
                      : n.actionType === 'view_offers'
                      ? 'View offers'
                      : n.actionType === 'view_photo_requests'
                      ? 'Manage request'
                      : n.actionType === 'view_status'
                      ? 'View status'
                      : 'View matches';
                  const ctaLabel = n.actionLabel || defaultLabel;

                  const triggerAction = () => {
                    if (!n.read) {
                      webMatrimonyApi
                        .manageNotification('mark_read', n.id)
                        .then(() => onReloadSettingsData())
                        .catch(() => {});
                    }
                    if (n.actionType === 'view_profile' && n.candidate) {
                      onSelectCandidate?.(n.candidate);
                      return;
                    }
                    if (n.actionType === 'view_photo_requests') {
                      setSubTab('photos');
                      return;
                    }
                    if (n.actionType === 'view_interests') {
                      onNavigateTab?.('interests');
                      return;
                    }
                    if (n.actionType === 'view_offers') {
                      onNavigateTab?.('plans');
                      return;
                    }
                    if (n.actionType === 'view_status') {
                      setSubTab('edit');
                      return;
                    }
                    onNavigateTab?.('matches');
                  };

                  return (
                    <div
                      key={n.id}
                      onClick={triggerAction}
                      className={`p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                        !n.read
                          ? 'bg-orange-50/70 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900/40'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-100 dark:border-slate-800 hover:border-orange-200 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="relative w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-950/50 overflow-hidden shrink-0 flex items-center justify-center">
                          {n.senderPhoto || n.candidate?.signedProfilePhoto ? (
                            <img
                              src={n.senderPhoto || n.candidate?.signedProfilePhoto || ''}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Bell size={16} className="text-[#EA580C]" />
                          )}
                          {!n.read && (
                            <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#EA580C] border-2 border-white dark:border-slate-900" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-slate-900 dark:text-white truncate">{n.title}</strong>
                            <div
                              className="flex items-center gap-2 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {!n.read && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await webMatrimonyApi.manageNotification('mark_read', n.id);
                                    onReloadSettingsData();
                                  }}
                                  className="text-[10px] font-bold text-emerald-600 cursor-pointer"
                                  title="Mark as read"
                                >
                                  <CheckCircle2 size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  await webMatrimonyApi.manageNotification('delete', n.id);
                                  onReloadSettingsData();
                                }}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Delete notification"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{n.body}</p>

                          <div
                            className="flex flex-wrap items-center gap-2 mt-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {n.type === 'PHOTO_REQUEST_RECEIVED' && n.senderUid ? (
                              <>
                                {(n.incomingPhotoRequestStatus || 'pending') === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await webMatrimonyApi.respondPhotoRequest(n.senderUid!, 'approve');
                                        onReloadSettingsData();
                                      }}
                                      className="px-3.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      Allow
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await webMatrimonyApi.respondPhotoRequest(n.senderUid!, 'decline');
                                        onReloadSettingsData();
                                      }}
                                      className="px-3.5 py-1 rounded-full border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-bold cursor-pointer"
                                    >
                                      Deny
                                    </button>
                                  </>
                                )}
                                {n.candidate && (
                                  <button
                                    type="button"
                                    onClick={triggerAction}
                                    className="px-4 py-1 rounded-full border border-[#EA580C] bg-white dark:bg-slate-900 text-[#EA580C] text-[11px] font-bold cursor-pointer hover:bg-orange-50 dark:hover:bg-orange-950/20"
                                  >
                                    View profile
                                  </button>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={triggerAction}
                                className="px-4 py-1 rounded-full border border-[#EA580C] bg-white dark:bg-slate-900 text-[#EA580C] text-[11px] font-bold cursor-pointer hover:bg-orange-50 dark:hover:bg-orange-950/20 transition-colors"
                              >
                                {ctaLabel}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-3">
            <h3 className="font-extrabold text-sm">Notification Alert Settings</h3>
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {NOTIFICATION_TOGGLE_ITEMS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 dark:text-white block">{item.title}</span>
                    <span className="text-[10.5px] text-slate-500 block truncate">{item.subtitle}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(notifPrefs[item.key])}
                    onChange={() => handleToggleNotifPref(item.key)}
                    className="h-4 w-4 accent-[#EA580C] shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. ACCOUNT SETTINGS (Exact 4 Mobile Cards: Ignored, Blocked, Deactivate, Delete) */}
      {subTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          {/* Card 1: Ignored Profiles */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Ignored Profiles ({hiddenProfiles.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  View or restore profiles you marked Don&apos;t Show
                </p>
              </div>
            </div>
            {hiddenProfiles.length === 0 ? (
              <p className="py-6 text-center text-slate-400">No ignored profiles.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {hiddenProfiles.map((p) => (
                  <div
                    key={`ignored-${p.uid}`}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950"
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {p.displayName} ({p.profileCode})
                      </span>
                      <span className="text-[10.5px] text-slate-500">Marked Don&apos;t Show</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await webMatrimonyApi.restoreDismissedMatches('dont_show', p.uid);
                        await onReloadSettingsData();
                        flash('Profile restored to your matches.');
                      }}
                      className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: Blocked Profiles */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 space-y-3">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                Blocked Profiles ({blockedProfiles.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Manage profiles you have blocked
              </p>
            </div>
            {blockedProfiles.length === 0 ? (
              <p className="py-6 text-center text-slate-400">No blocked profiles.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {blockedProfiles.map((p) => (
                  <div
                    key={`blocked-${p.uid}`}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950"
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {p.displayName} ({p.profileCode})
                      </span>
                      <span className="text-[10.5px] text-rose-500">Blocked</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await webMatrimonyApi.restoreDismissedMatches('blocked', p.uid);
                        await onReloadSettingsData();
                        flash('Profile unblocked and restored.');
                      }}
                      className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 3: Deactivate / Hide Account */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-amber-200 dark:border-amber-900/50 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <EyeOff size={16} className="text-amber-600" />
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Deactivate / Hide Account
                </h3>
                <p className="text-[11px] text-slate-500">
                  Temporarily hide your profile from matches without losing chats or membership.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const currentlySelfDeactivated = Boolean(profile?.selfDeactivated);
                await webMatrimonyApi.deactivateMyAccount(!currentlySelfDeactivated);
                flash(currentlySelfDeactivated ? 'Profile reactivated.' : 'Profile hidden temporarily.');
                await onRefreshParent();
              }}
              className="px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer"
            >
              {profile?.selfDeactivated ? 'Reactivate My Profile' : 'Deactivate / Hide Profile'}
            </button>
          </div>

          {/* Card 4: Delete Account */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-900/50 p-5 space-y-3">
            <div>
              <h3 className="font-extrabold text-sm text-rose-700 dark:text-rose-400">
                Delete Account
              </h3>
              <p className="text-[11px] text-slate-500">
                Permanently delete your matrimony profile and photos
              </p>
            </div>
            <select
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              {DELETE_REASON_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Optional feedback details..."
              value={deleteDetails}
              onChange={(e) => setDeleteDetails(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm('Permanently delete your Rhema Matrimony profile and photos?')) return;
                await webMatrimonyApi.deleteMyAccount(deleteReason, deleteDetails.trim() || undefined);
                await onRefreshParent();
              }}
              className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
            >
              Delete Account Permanently
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
