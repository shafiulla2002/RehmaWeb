'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { AppShell } from '@/components/layout/AppShell';
import { MatrimonyOnboarding } from '@/components/matrimony/MatrimonyOnboarding';
import { MatrimonyPortal } from '@/components/matrimony/MatrimonyPortal';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import {
  resolveMatrimonyEntryView,
  webMatrimonyApi,
  type HomeSummaryPayload,
} from '@/lib/matrimonyApi';
import type { MatrimonyStatusResponse, StartRegistrationResponse } from '@/types/matrimony';
import { HeartHandshake, RefreshCw } from 'lucide-react';

export default function MatrimonyPage() {
  const { user } = useAuth();
  const uid = user?.uid || '';

  const [regData, setRegData] = useState<StartRegistrationResponse | null>(null);
  const [homeData, setHomeData] = useState<HomeSummaryPayload | null>(null);
  const [statusData, setStatusData] = useState<MatrimonyStatusResponse | null>(null);
  const [entryView, setEntryView] = useState<'welcome' | 'photos' | 'approval' | 'status' | 'portal'>('welcome');
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  const loadMatrimonyEntry = useCallback(async (forceRefresh = false) => {
    // 0ms instant hydration from localStorage/memory cache
    const cachedReg = webMatrimonyApi.getCachedRegistration();
    const cachedHome = webMatrimonyApi.getCachedHomeSummary();
    if (cachedReg && !forceRefresh) {
      setRegData(cachedReg);
      if (cachedHome) setHomeData(cachedHome);
      setEntryView(resolveMatrimonyEntryView(cachedReg));
      setLoading(false);
    } else if (!cachedReg) {
      setLoading(true);
    }

    setError(null);
    try {
      // Fetch registration & home summary in PARALLEL (1x latency instead of 2x sequential)
      const [regRes, homeRes] = await Promise.allSettled([
        webMatrimonyApi.startRegistration({ force: forceRefresh }),
        webMatrimonyApi.getHomeSummary({ force: forceRefresh }),
      ]);

      const resolvedHome =
        homeRes.status === 'fulfilled' && homeRes.value?.success ? homeRes.value : null;
      if (resolvedHome) {
        setHomeData(resolvedHome);
      }

      const resolvedReg =
        regRes.status === 'fulfilled'
          ? regRes.value
          : resolvedHome?.registration || null;

      if (resolvedReg) {
        setRegData(resolvedReg);
        const view = resolveMatrimonyEntryView(resolvedReg);
        setEntryView(view);
        if (view === 'status') {
          const st = resolvedHome?.status || (await webMatrimonyApi.getStatus({ force: true }).catch(() => null));
          if (st) setStatusData(st);
        }
      } else if (regRes.status === 'rejected') {
        throw regRes.reason;
      }
    } catch (err) {
      if (!webMatrimonyApi.getCachedRegistration()) {
        setError(err instanceof Error ? err.message : 'Unable to load Rhema Matrimony.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (uid) {
      loadMatrimonyEntry(false);
    } else {
      setLoading(false);
    }
  }, [uid, loadMatrimonyEntry]);

  // Real-time listener for profileStatus changes (e.g., admin approval)
  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(
      doc(db, 'matrimony_profiles', uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() || {};
        const liveStatus = String(data.profileStatus || '');
        if (liveStatus === 'approved' && entryView === 'status') {
          loadMatrimonyEntry(true);
        } else if (
          ['inactive', 'suspended', 'rejected', 'correction_requested', 'deleted'].includes(liveStatus) &&
          entryView === 'portal'
        ) {
          loadMatrimonyEntry(true);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [uid, entryView, loadMatrimonyEntry]);

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin']}>
      {showSplash && (
        <div
          aria-label="Rhema Matrimony Splash"
          className="fixed inset-0 z-50 bg-[#FCE9EB] flex items-center justify-center overflow-hidden animate-in fade-in duration-300"
        >
          <div className="relative h-full w-full flex items-center justify-center">
            <img
              src="/images/matrimony-splash.jpg"
              alt="Rhema Matrimony"
              className="max-h-screen w-auto max-w-full object-contain select-none"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[#FCE9EB]"
            />
          </div>
        </div>
      )}
      <div className="space-y-4">
        {loading ? (
          <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-[#EBE6DC] dark:border-slate-800 space-y-3">
            <HeartHandshake size={32} className="text-[#EA580C] mx-auto animate-pulse" />
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              <RefreshCw size={14} className="animate-spin text-[#EA580C]" />
              <span>Opening Rhema Matrimony...</span>
            </div>
          </div>
        ) : error ? (
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 text-center space-y-3 max-w-lg mx-auto">
            <p className="text-xs text-rose-600 font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => loadMatrimonyEntry(true)}
              className="px-4 py-2 rounded-full bg-[#EA580C] text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : entryView === 'portal' ? (
          <MatrimonyPortal
            regData={regData}
            initialHomeData={homeData}
            onRefreshParent={() => loadMatrimonyEntry(true)}
          />
        ) : (
          <MatrimonyOnboarding
            view={entryView}
            regData={regData}
            statusData={statusData}
            onRefresh={() => loadMatrimonyEntry(true)}
          />
        )}
      </div>
    </AppShell>
  );
}
