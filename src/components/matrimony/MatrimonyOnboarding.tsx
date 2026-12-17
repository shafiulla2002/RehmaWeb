'use client';

import React, { useState } from 'react';
import {
  HeartHandshake,
  CheckCircle2,
  Camera,
  Upload,
  ShieldCheck,
  Clock,
  XCircle,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Edit3,
  Trash2,
} from 'lucide-react';
import { webMatrimonyApi } from '@/lib/matrimonyApi';
import {
  CHILDREN_OPTIONS,
  CITIZENSHIP_OPTIONS,
  COUNTRY_OPTIONS,
  CREATED_FOR_OPTIONS,
  CURRENCY_OPTIONS,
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
import type { MatrimonyStatusResponse, StartRegistrationResponse } from '@/types/matrimony';

interface Props {
  view: 'welcome' | 'photos' | 'approval' | 'status';
  regData: StartRegistrationResponse | null;
  statusData: MatrimonyStatusResponse | null;
  onRefresh: () => Promise<void>;
  onSwitchToEdit?: () => void;
}

export function MatrimonyOnboarding({ view, regData, statusData, onRefresh }: Props) {
  const pre = regData?.prefilled;
  const prof = regData?.profile || statusData?.profile;
  const contact = regData?.contactInfo;

  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Registration Form State (aligned with mobile MatrimonyWelcome -> MatrimonyConsent screens)
  const [managedBy, setManagedBy] = useState<'self' | 'guardian'>('self');
  const [createdFor, setCreatedFor] = useState(regData?.profileManager?.createdFor || 'Self');
  const [fullName, setFullName] = useState(contact?.fullName || pre?.displayName || '');
  const [email, setEmail] = useState(contact?.email || '');
  const [phone, setPhone] = useState(contact?.phone || '');
  const [gender, setGender] = useState(prof?.gender || pre?.gender || 'Male');
  const [dob, setDob] = useState(contact?.dob || '');
  const [heightCm, setHeightCm] = useState(String(prof?.heightCm || 168));
  const [maritalStatus, setMaritalStatus] = useState(
    prof?.maritalStatus === 'Single' ? 'Never Married' : prof?.maritalStatus || 'Never Married'
  );
  const [numberOfChildren, setNumberOfChildren] = useState('None');
  const [childrenLivingStatus, setChildrenLivingStatus] = useState('Not Applicable');
  const [physicalStatus, setPhysicalStatus] = useState(prof?.physicalStatus || 'Normal');
  const [motherTongue, setMotherTongue] = useState(prof?.motherTongue || 'Telugu');
  const [baptized, setBaptized] = useState<boolean>(prof?.faithSummary?.baptized !== false);

  const [religion, setReligion] = useState(prof?.faithSummary?.religion || 'Christian');
  const [denomination, setDenomination] = useState(
    prof?.faithSummary?.denomination || 'Born Again'
  );
  const [division, setDivision] = useState(prof?.faithSummary?.division || 'Non-Denominational');
  const [openToAnyDivision, setOpenToAnyDivision] = useState<boolean>(
    prof?.faithSummary?.openToAnyDivision !== false
  );
  const [religiousValues, setReligiousValues] = useState(
    prof?.faithSummary?.religiousValues || 'Religious'
  );

  const [country, setCountry] = useState(prof?.location?.country || 'India');
  const [stateName, setStateName] = useState(prof?.location?.state || pre?.state || 'Andhra Pradesh');
  const [cityVillage, setCityVillage] = useState(
    prof?.location?.city || prof?.location?.village || pre?.city || ''
  );
  const [citizenship, setCitizenship] = useState(prof?.location?.citizenship || 'Indian');
  const [residencyStatus, setResidencyStatus] = useState('Citizen');
  const [pincode, setPincode] = useState(prof?.location?.pincode || contact?.zip || '');

  const [qualification, setQualification] = useState(
    prof?.education?.qualification || 'B.Tech. - Bachelor of Technology'
  );
  const [collegeInstitution, setCollegeInstitution] = useState(
    prof?.education?.college || ''
  );
  const [employmentType, setEmploymentType] = useState(
    prof?.career?.employmentType || 'Private'
  );
  const [profession, setProfession] = useState(prof?.career?.profession || 'Software Professional');
  const [organization, setOrganization] = useState(prof?.career?.organization || '');
  const [incomeCurrency, setIncomeCurrency] = useState(
    regData?.incomeDetails?.currency || 'INR - India'
  );
  const [incomeRange, setIncomeRange] = useState(
    regData?.incomeDetails?.annualIncomeRange || '₹ 4 Lakhs to 5 Lakhs'
  );

  const [familyValues, setFamilyValues] = useState(prof?.familySummary?.familyValues || 'Traditional');
  const [familyType, setFamilyType] = useState(prof?.familySummary?.familyType || 'Nuclear');
  const [familyStatus, setFamilyStatus] = useState(prof?.familySummary?.familyStatus || 'Middle Class');
  const [ancestralOrigin, setAncestralOrigin] = useState(regData?.familyDetails?.familyOrigin || '');
  const [siblingsCount, setSiblingsCount] = useState(regData?.familyDetails?.brothers || '1');
  const [eatingHabits, setEatingHabits] = useState(prof?.habits?.eatingHabits || 'Non-Vegetarian');
  const [smoking, setSmoking] = useState(prof?.habits?.smokingHabits || 'No');
  const [drinking, setDrinking] = useState(prof?.habits?.drinkingHabits || 'No');
  const [aboutMe, setAboutMe] = useState(prof?.aboutMe || '');
  const [interestsMap, setInterestsMap] = useState<Record<string, string[]>>({
    hobbies: prof?.interests?.hobbies || [],
    music: prof?.interests?.music || [],
    reading: prof?.interests?.reading || [],
    movies: prof?.interests?.movies || [],
    sports: prof?.interests?.sports || [],
    food: prof?.interests?.food || [],
    languages: prof?.interests?.languages || ['English'],
  });

  const [consentPub, setConsentPub] = useState(true);
  const [consentMatch, setConsentMatch] = useState(true);
  const [consentComm, setConsentComm] = useState(true);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const stateOptions = country === 'India' ? INDIA_STATES : GLOBAL_STATES;
  const incomeOptions = incomeCurrency.startsWith('INR') ? INCOME_OPTIONS_INR : INCOME_OPTIONS_GLOBAL;

  const toggleInterestTag = (catKey: string, option: string) => {
    setInterestsMap((prev) => {
      const list = prev[catKey] || [];
      return {
        ...prev,
        [catKey]: list.includes(option) ? list.filter((x) => x !== option) : [...list, option],
      };
    });
  };

  const handleCompleteRegistration = async () => {
    if (!consentPub || !consentMatch || !consentComm) {
      setError('Please accept all three Privacy & Consent declarations to proceed.');
      return;
    }
    if (!fullName.trim() || !gender || !stateName.trim() || !cityVillage.trim()) {
      setError('Please complete required personal and location details.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await webMatrimonyApi.saveDraft('complete', {
        welcome: { motherTongue, baptized, managedBy, createdFor },
        basic: { fullName: fullName.trim(), email: email.trim(), phone: phone.trim() },
        personal: {
          gender,
          dob,
          heightCm: Number(heightCm) || 168,
          physicalStatus,
          maritalStatus,
          numberOfChildren: maritalStatus === 'Never Married' ? 'None' : numberOfChildren,
          childrenLivingStatus: maritalStatus === 'Never Married' ? '' : childrenLivingStatus,
          motherTongue,
        },
        religious: { religion, denomination, division, openToAnyDivision, religiousValues },
        location: {
          country,
          state: stateName.trim(),
          city: cityVillage.trim(),
          village: cityVillage.trim(),
          citizenship,
          residencyStatus,
          pincode,
        },
        professional: {
          qualification: qualification.trim(),
          collegeInstitution: collegeInstitution.trim(),
          employmentType,
          profession: profession.trim(),
          organization: organization.trim(),
          incomeCurrency,
          incomeRange,
        },
        additional: {
          familyValues,
          familyType,
          familyStatus,
          familyOrigin: ancestralOrigin.trim(),
          brothers: siblingsCount,
          eatingHabits,
          smokingHabits: smoking,
          drinkingHabits: drinking,
          aboutMe: aboutMe.trim(),
        },
        interests: interestsMap,
        consent: {
          profilePublication: consentPub,
          matchmaking: consentMatch,
          communication: consentComm,
          managedBy,
          createdFor,
        },
      });
      setWizardOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>, isPrimary: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      await webMatrimonyApi.uploadPhotoFile(file, isPrimary);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemoveGalleryPhoto = async (index: number) => {
    const galleryPaths = [...(prof?.gallery || [])];
    if (index < 0 || index >= galleryPaths.length) return;
    galleryPaths.splice(index, 1);
    setUploadingPhoto(true);
    try {
      await webMatrimonyApi.saveDraft('photos', {
        profilePhoto: prof?.profilePhoto || null,
        gallery: galleryPaths,
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitForApproval = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await webMatrimonyApi.submitProfile();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit profile for review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetProfile = async () => {
    if (!window.confirm('Reset your rejected Matrimony profile and start a fresh registration?')) return;
    setSubmitting(true);
    setError(null);
    try {
      await webMatrimonyApi.resetProfile();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset profile.');
    } finally {
      setSubmitting(false);
    }
  };

  // Ineligibility Screen
  if (regData && !regData.eligible) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-900/50 p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto">
            <XCircle size={32} />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Matrimony Eligibility Check
          </h2>
          {regData.banReason && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-xl">
              {regData.banReason}
            </p>
          )}
          <div className="space-y-2 text-left bg-slate-50 dark:bg-slate-950/50 p-4 rounded-2xl text-xs text-slate-700 dark:text-slate-300">
            {(regData.reasons || ['Your church membership details must be verified before joining Rhema Matrimony.']).map(
              (r, idx) => (
                <p key={idx} className="flex items-start gap-2">
                  <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </p>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  // Status Screen (Pending / Rejected / Correction / Inactive / Suspended)
  if (view === 'status' && !wizardOpen) {
    const st = statusData?.profileStatus || prof?.profileStatus || 'pending';
    const isRejected = st === 'rejected' || st === 'correction_requested';
    const isInactive = st === 'inactive' || st === 'suspended';
    const statusNote =
      statusData?.inactiveReason ||
      prof?.inactiveReason ||
      statusData?.rejectionReason ||
      'Our church pastoral & matrimony verification team is reviewing your details.';

    return (
      <div className="max-w-xl mx-auto py-4 sm:py-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-6 sm:p-8 text-center space-y-5 shadow-sm">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
              isRejected
                ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/50'
                : isInactive
                ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/50'
                : 'bg-orange-100 text-[#EA580C] dark:bg-orange-950/50'
            }`}
          >
            {isRejected ? <XCircle size={32} /> : isInactive ? <AlertTriangle size={32} /> : <Clock size={32} />}
          </div>

          <div className="space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-orange-50 dark:bg-orange-950/50 text-[#EA580C] border border-orange-200 dark:border-orange-900">
              {st.replace(/_/g, ' ')}
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white pt-1">
              {st === 'rejected'
                ? 'Profile Application Rejected'
                : st === 'correction_requested'
                ? 'Profile Corrections Requested'
                : isInactive
                ? 'Profile Temporarily Inactive'
                : 'Profile Under Church Verification'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
              {statusNote}
            </p>
          </div>

          {prof?.signedProfilePhoto && (
            <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-orange-200 mx-auto">
              <img src={prof.signedProfilePhoto} alt={prof.displayName} className="w-full h-full object-cover" />
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl">{error}</p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onRefresh()}
              className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Check Live Status</span>
            </button>
            {isRejected && (
              <>
                <button
                  type="button"
                  onClick={() => setWizardOpen(true)}
                  className="px-4 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 size={13} />
                  <span>Update &amp; Resubmit</span>
                </button>
                {st === 'rejected' && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleResetProfile}
                    className="px-4 py-2 rounded-full border border-rose-300 text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Reset Profile</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Photos Upload & Submit Approval Screen (max 3 total = 1 primary + 2 gallery, matching MatrimonyMyPhotosScreen)
  if ((view === 'photos' || view === 'approval') && !wizardOpen) {
    const primaryUrl = prof?.signedProfilePhoto;
    const galleryUrls = (prof?.signedGallery || []).slice(0, 2);

    return (
      <div className="max-w-2xl mx-auto py-4 space-y-5">
        <div className="bg-gradient-to-r from-[#EA580C] to-[#9A3412] rounded-3xl p-6 text-white shadow-md">
          <span className="text-[10px] font-extrabold uppercase tracking-widest bg-white/15 px-2.5 py-0.5 rounded-full">
            Step 2 of 2 · Photo Verification
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold mt-2">
            Upload Your Matrimony Photos
          </h2>
          <p className="text-xs text-orange-100 mt-1">
            Add 1 clear primary portrait photo and up to 2 optional gallery photos before submitting for Church Admin review.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 sm:p-6 space-y-5 shadow-xs">
          {/* Primary Photo */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border-2 border-dashed border-orange-300 dark:border-orange-800 overflow-hidden flex items-center justify-center shrink-0">
                {primaryUrl ? (
                  <img src={primaryUrl} alt="Primary" className="w-full h-full object-cover" />
                ) : (
                  <Camera size={26} className="text-[#EA580C]" />
                )}
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Primary Profile Photo *
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Clear front-facing solo photo. Avoid group or blurry photos.
                </p>
              </div>
            </div>

            <label className="px-4 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0">
              <Upload size={14} />
              <span>{uploadingPhoto ? 'Uploading...' : primaryUrl ? 'Change Primary' : 'Upload Primary'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingPhoto}
                onChange={(e) => handlePhotoUpload(e, true)}
              />
            </label>
          </div>

          {/* Gallery Photos (up to 2) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Additional Gallery Photos ({galleryUrls.length}/2)
              </h4>
              {galleryUrls.length < 2 && (
                <label className="px-3 py-1.5 rounded-full border border-orange-300 dark:border-orange-800 text-[#EA580C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-orange-50 dark:hover:bg-orange-950/30">
                  <Upload size={12} />
                  <span>Add Gallery Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={(e) => handlePhotoUpload(e, false)}
                  />
                </label>
              )}
            </div>

            {galleryUrls.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {galleryUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
                  >
                    <img src={url} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => handleRemoveGalleryPhoto(idx)}
                      className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-600 cursor-pointer"
                      title="Remove photo"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="px-4 py-2 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Edit Profile Details
            </button>
            <button
              type="button"
              disabled={!primaryUrl || submitting}
              onClick={handleSubmitForApproval}
              className="px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <CheckCircle2 size={15} />
              <span>{submitting ? 'Submitting...' : 'Submit for Church Approval'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Welcome Landing + Multi-Step Wizard
  if (!wizardOpen) {
    return (
      <div className="max-w-3xl mx-auto py-4 space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#9D174D] via-[#BE185D] to-[#EA580C] text-white p-6 sm:p-10 shadow-lg">
          <div className="max-w-xl space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-wider">
              <HeartHandshake size={14} />
              <span>Rhema Christian Matrimony</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-extrabold leading-tight">
              Grace-Centered Verified Matches Within Our Church Family
            </h1>
            <p className="text-xs sm:text-sm text-rose-100 leading-relaxed">
              Every profile is verified by Church Administration. Control your photo privacy, match by faith &amp; values, and connect respectfully.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="px-6 py-3 rounded-full bg-white text-[#9D174D] hover:bg-rose-50 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-md cursor-pointer transition-transform active:scale-95"
              >
                <Sparkles size={16} />
                <span>Create Matrimony Profile</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {[
            {
              icon: ShieldCheck,
              title: 'Admin Verified',
              desc: 'Every member is reviewed and approved by Rhema leadership before browsing matches.',
              color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40',
            },
            {
              icon: Camera,
              title: 'Protected Photos',
              desc: 'Choose who sees your photos — approved members, matches only, or on request.',
              color: 'text-[#EA580C] bg-orange-50 dark:bg-orange-950/40',
            },
            {
              icon: HeartHandshake,
              title: 'Faith Alignment',
              desc: 'Filter by denomination, baptism status, mother tongue, education, and family values.',
              color: 'text-[#9D174D] bg-rose-50 dark:bg-rose-950/40',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-[#EBE6DC] dark:border-slate-800 p-4 space-y-2 shadow-xs"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${feat.color}`}>
                  <Icon size={20} />
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">{feat.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Multi-Step Wizard UI
  return (
    <div className="max-w-3xl mx-auto py-2 space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#EA580C]">
              Step {step} of 4
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {step === 1
                ? 'Basic & Personal Details'
                : step === 2
                ? 'Faith & Location'
                : step === 3
                ? 'Education, Career & Income'
                : 'Family, Lifestyle, Interests & Consent'}
            </h2>
          </div>
          <div className="flex gap-1">
            {[1, 2, 3, 4].map((s) => (
              <span
                key={s}
                className={`h-2 rounded-full transition-all ${
                  step >= s ? 'w-6 bg-[#EA580C]' : 'w-2 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-600 font-medium">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Profile Created For</label>
              <select
                value={createdFor}
                onChange={(e) => {
                  setCreatedFor(e.target.value);
                  setManagedBy(e.target.value === 'Self' ? 'self' : 'guardian');
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {CREATED_FOR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Full Name *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Gender *</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Height</label>
              <select
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h.cm} value={String(h.cm)}>{h.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Mother Tongue</label>
              <select
                value={motherTongue}
                onChange={(e) => setMotherTongue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {MOTHER_TONGUE_OPTIONS.map((mt) => (
                  <option key={mt} value={mt}>{mt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Marital Status</label>
              <select
                value={maritalStatus}
                onChange={(e) => setMaritalStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {MARITAL_STATUS_OPTIONS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Physical Status</label>
              <select
                value={physicalStatus}
                onChange={(e) => setPhysicalStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {PHYSICAL_STATUS_OPTIONS.map((ps) => (
                  <option key={ps} value={ps}>{ps}</option>
                ))}
              </select>
            </div>

            {maritalStatus !== 'Never Married' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Number of Children</label>
                  <select
                    value={numberOfChildren}
                    onChange={(e) => setNumberOfChildren(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {CHILDREN_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                {numberOfChildren !== 'None' && (
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Children Living Status</label>
                    <select
                      value={childrenLivingStatus}
                      onChange={(e) => setChildrenLivingStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="Living together">Living together</option>
                      <option value="Not living together">Not living together</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Religion</label>
              <select
                value={religion}
                onChange={(e) => setReligion(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {RELIGION_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Denomination</label>
              <select
                value={denomination}
                onChange={(e) => setDenomination(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {DENOMINATION_OPTIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Division / Fellowship</label>
              <select
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {DIVISION_OPTIONS.map((dv) => (
                  <option key={dv} value={dv}>{dv}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Religious Values</label>
              <select
                value={religiousValues}
                onChange={(e) => setReligiousValues(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {RELIGIOUS_VALUES_OPTIONS.map((rv) => (
                  <option key={rv} value={rv}>{rv}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center gap-5 py-1">
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input type="checkbox" checked={baptized} onChange={(e) => setBaptized(e.target.checked)} />
                <span>Water Baptized</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={openToAnyDivision}
                  onChange={(e) => setOpenToAnyDivision(e.target.checked)}
                />
                <span>Open to Any Division</span>
              </label>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Country *</label>
              <select
                value={country}
                onChange={(e) => {
                  const next = e.target.value;
                  setCountry(next);
                  setStateName(next === 'India' ? 'Andhra Pradesh' : GLOBAL_STATES[0]);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">State *</label>
              <select
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {stateOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">City / Town / Village *</label>
              <input
                type="text"
                value={cityVillage}
                onChange={(e) => setCityVillage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Citizenship</label>
              <select
                value={citizenship}
                onChange={(e) => setCitizenship(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {CITIZENSHIP_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Residency Status</label>
              <select
                value={residencyStatus}
                onChange={(e) => setResidencyStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {RESIDENCY_STATUS_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Pincode / Zip</label>
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Highest Education</label>
              <select
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {EDUCATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                  <option key={o.label} value={o.label}>{o.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">College / Institution</label>
              <input
                type="text"
                placeholder="e.g. JNTU, Osmania University"
                value={collegeInstitution}
                onChange={(e) => setCollegeInstitution(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Employed In</label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {EMPLOYMENT_TYPE_OPTIONS.map((o) => (
                  <option key={o.label} value={o.label}>{o.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Occupation / Profession</label>
              <select
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {OCCUPATION_OPTIONS.filter((o) => !o.isHeader).map((o) => (
                  <option key={o.label} value={o.label}>{o.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Organization / Company</label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Income Currency</label>
              <select
                value={incomeCurrency}
                onChange={(e) => {
                  const val = e.target.value;
                  setIncomeCurrency(val);
                  setIncomeRange(
                    val.startsWith('INR') ? INCOME_OPTIONS_INR[3].label : INCOME_OPTIONS_GLOBAL[1].label
                  );
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.label} value={c.label}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Annual Income</label>
              <select
                value={incomeRange}
                onChange={(e) => setIncomeRange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {incomeOptions.map((o) => (
                  <option key={o.label} value={o.label}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">Family Status</label>
                <select
                  value={familyStatus}
                  onChange={(e) => setFamilyStatus(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {FAMILY_STATUS_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Family Type</label>
                <select
                  value={familyType}
                  onChange={(e) => setFamilyType(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {FAMILY_TYPE_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Family Values</label>
                <select
                  value={familyValues}
                  onChange={(e) => setFamilyValues(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {FAMILY_VALUES_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Siblings</label>
                <select
                  value={siblingsCount}
                  onChange={(e) => setSiblingsCount(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {SIBLING_COUNT_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">Ancestral Origin</label>
                <input
                  type="text"
                  placeholder="Home town"
                  value={ancestralOrigin}
                  onChange={(e) => setAncestralOrigin(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Eating Habits</label>
                <select
                  value={eatingHabits}
                  onChange={(e) => setEatingHabits(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {EATING_HABITS_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Smoking</label>
                <select
                  value={smoking}
                  onChange={(e) => setSmoking(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {SMOKING_DRINKING_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Drinking</label>
                <select
                  value={drinking}
                  onChange={(e) => setDrinking(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {SMOKING_DRINKING_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1">About Me &amp; Faith Journey</label>
              <textarea
                rows={2}
                value={aboutMe}
                onChange={(e) => setAboutMe(e.target.value)}
                placeholder="Share a brief introduction about your background, church walk, and expectations..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            {/* Hobbies & Interests Selector */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5 max-h-48 overflow-y-auto">
              <span className="font-bold text-slate-800 dark:text-white block">
                Hobbies, Music, Sports &amp; Languages
              </span>
              {INTEREST_CATEGORIES.map((cat) => (
                <div key={cat.key} className="space-y-1">
                  <span className="text-[10.5px] font-bold text-[#EA580C] uppercase">{cat.tabLabel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {cat.options.map((opt) => {
                      const active = (interestsMap[cat.key] || []).includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleInterestTag(cat.key, opt)}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border cursor-pointer transition-colors ${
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

            {/* 3 Consents */}
            <div className="space-y-2 pt-1">
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-orange-50/60 dark:bg-slate-950 border border-orange-200/70 dark:border-slate-800 cursor-pointer">
                <input type="checkbox" checked={consentPub} onChange={(e) => setConsentPub(e.target.checked)} className="mt-0.5" />
                <span>I consent to publish my verified Matrimony profile for approved Rhema Matrimony members.</span>
              </label>
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-orange-50/60 dark:bg-slate-950 border border-orange-200/70 dark:border-slate-800 cursor-pointer">
                <input type="checkbox" checked={consentMatch} onChange={(e) => setConsentMatch(e.target.checked)} className="mt-0.5" />
                <span>I confirm all shared age, faith, education, and personal details are accurate and truthful.</span>
              </label>
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-orange-50/60 dark:bg-slate-950 border border-orange-200/70 dark:border-slate-800 cursor-pointer">
                <input type="checkbox" checked={consentComm} onChange={(e) => setConsentComm(e.target.checked)} className="mt-0.5" />
                <span>I agree to uphold Christian respect in all Matrimony chats and family communication.</span>
              </label>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep(step - 1) : setWizardOpen(false))}
            className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>{step > 1 ? 'Back' : 'Cancel'}</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="px-5 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleCompleteRegistration}
              className="px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 size={15} />
              <span>{submitting ? 'Saving...' : 'Complete Profile & Next'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
