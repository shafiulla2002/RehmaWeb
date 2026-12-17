'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { AppShell } from '@/components/layout/AppShell';
import { MatrimonyOnboarding } from '@/components/matrimony/MatrimonyOnboarding';
import { MatrimonyPortal } from '@/components/matrimony/MatrimonyPortal';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { resolveMatrimonyEntryView, webMatrimonyApi } from '@/lib/matrimonyApi';
import type { MatrimonyStatusResponse, StartRegistrationResponse } from '@/types/matrimony';
import { HeartHandshake, RefreshCw } from 'lucide-react';

export default function MatrimonyPage() {
  const { user } = useAuth();
  const uid = user?.uid || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [regData, setRegData] = useState<StartRegistrationResponse | null>(null);
  const [statusData, setStatusData] = useState<MatrimonyStatusResponse | null>(null);
  const [entryView, setEntryView] = useState<'welcome' | 'photos' | 'approval' | 'status' | 'portal'>(
    'welcome'
  );

  const loadMatrimonyEntry = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const reg = await webMatrimonyApi.startRegistration();
      setRegData(reg);
      const view = resolveMatrimonyEntryView(reg);
      setEntryView(view);
      if (view === 'status') {
        const st = await webMatrimonyApi.getStatus().catch(() => null);
        if (st) setStatusData(st);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Rhema Matrimony.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (uid) {
      loadMatrimonyEntry();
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
          loadMatrimonyEntry();
        } else if (
          ['inactive', 'suspended', 'rejected', 'correction_requested', 'deleted'].includes(liveStatus) &&
          entryView === 'portal'
        ) {
          loadMatrimonyEntry();
        }
      },
      () => {}
    );
    return () => unsub();
  }, [uid, entryView, loadMatrimonyEntry]);

  return (
    <AppShell allowedRoles={['member', 'admin', 'superadmin']}>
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
              onClick={() => loadMatrimonyEntry()}
              className="px-4 py-2 rounded-full bg-[#EA580C] text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : entryView === 'portal' ? (
          <MatrimonyPortal regData={regData} onRefreshParent={loadMatrimonyEntry} />
        ) : (
          <MatrimonyOnboarding
            view={entryView}
            regData={regData}
            statusData={statusData}
            onRefresh={loadMatrimonyEntry}
          />
        )}
      </div>
    </AppShell>
  );
}
