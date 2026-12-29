'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bell,
  Camera,
  ChevronRight,
  Crown,
  FilePenLine,
  IdCard,
  Settings,
  ShieldCheck,
  UserPen,
  X,
} from 'lucide-react';

export type DrawerSettingsTarget = 'edit' | 'preferences' | 'photos' | 'notifications' | 'account';

interface Props {
  open: boolean;
  onClose: () => void;
  displayName: string;
  profileCode: string;
  membershipLabel: string;
  avatarUrl?: string | null;
  unreadNotifications?: number;
  hasActiveMembership?: boolean;
  onNavigateSettings: (target: DrawerSettingsTarget) => void;
  onNavigatePlans: () => void;
}

export function MatrimonyMenuDrawer({
  open,
  onClose,
  displayName,
  profileCode,
  membershipLabel,
  avatarUrl,
  unreadNotifications = 0,
  hasActiveMembership = false,
  onNavigateSettings,
  onNavigatePlans,
}: Props) {
  if (!open) return null;

  const menuItems: {
    key: string;
    label: string;
    icon: React.ElementType;
    badge?: number;
    onClick: () => void;
  }[] = [
    {
      key: 'edit-profile',
      label: 'Edit profile',
      icon: UserPen,
      onClick: () => {
        onClose();
        onNavigateSettings('edit');
      },
    },
    {
      key: 'edit-preferences',
      label: 'Edit partner preferences',
      icon: FilePenLine,
      onClick: () => {
        onClose();
        onNavigateSettings('preferences');
      },
    },
    {
      key: 'my-photos',
      label: 'My Photos & Requests',
      icon: Camera,
      onClick: () => {
        onClose();
        onNavigateSettings('photos');
      },
    },
    {
      key: 'verify-profile',
      label: 'Verify your profile',
      icon: IdCard,
      onClick: () => {
        onClose();
        onNavigateSettings('edit');
      },
    },
    {
      key: 'privacy-settings',
      label: 'Privacy settings',
      icon: ShieldCheck,
      onClick: () => {
        onClose();
        onNavigateSettings('photos');
      },
    },
    {
      key: 'account-settings',
      label: 'Account settings',
      icon: Settings,
      onClick: () => {
        onClose();
        onNavigateSettings('account');
      },
    },
    {
      key: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications,
      onClick: () => {
        onClose();
        onNavigateSettings('notifications');
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex justify-end sm:justify-start"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[86vw] max-w-[330px] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Profile Identity Header matching Mobile MatrimonyMenuDrawer */}
        <div className="relative p-5 bg-gradient-to-br from-[#FFF4EC] via-[#FFE9DC] to-white dark:from-[#261410] dark:via-[#1B1218] dark:to-slate-900 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-white/80 dark:bg-slate-800/80 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            aria-label="Close Menu"
          >
            <X size={16} />
          </button>

          <div className="flex items-center gap-3.5 pr-7">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateSettings('photos');
              }}
              className="relative w-14 h-14 rounded-full bg-[#EA580C] text-white font-extrabold text-xl overflow-hidden shrink-0 border-2 border-white shadow-sm flex items-center justify-center cursor-pointer"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span>{displayName.charAt(0).toUpperCase()}</span>
              )}
              <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center border border-slate-200 dark:border-slate-700">
                <Camera size={11} />
              </span>
            </button>

            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                {displayName}
              </h3>
              <p className="text-[11px] font-mono font-bold text-[#9D174D] dark:text-amber-300 mt-0.5">
                {profileCode || 'VERIFIED'}
              </p>
              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#EA580C]/10 text-[#EA580C] text-[10px] font-extrabold uppercase">
                {membershipLabel}
              </span>
            </div>
          </div>

          {!hasActiveMembership && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigatePlans();
              }}
              className="mt-4 w-full px-3.5 py-2.5 rounded-xl bg-[#FFF3EB] dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50 flex items-center justify-between text-left cursor-pointer hover:bg-orange-100/70 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Crown size={16} className="text-[#E25B12]" />
                <div>
                  <div className="text-xs font-extrabold text-[#E25B12]">Upgrade Membership</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Unlock contacts, chat &amp; spotlight
                  </div>
                </div>
              </div>
              <ChevronRight size={15} className="text-[#E25B12]" />
            </button>
          )}
        </div>

        {/* Menu List */}
        <div className="flex-1 overflow-y-auto py-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <Icon size={18} className="text-slate-600 dark:text-slate-300" />
                  <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {item.label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {item.badge && item.badge > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#EA580C] text-white text-[10px] font-black">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : null}
                  <ChevronRight size={15} className="text-slate-400" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <Link
            href="/dashboard"
            onClick={onClose}
            className="w-full px-4 py-2.5 rounded-xl border border-[#EA580C] text-[#EA580C] text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-orange-50 dark:hover:bg-orange-950/20 transition-colors"
          >
            <ArrowLeft size={15} />
            <span>Back to Rhema App</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
