'use client';

import React from 'react';
import { ArrowLeft, ArrowRight, Plus, Loader2 } from 'lucide-react';
import type { ChildRecord } from '@/types/kids';

interface Props {
  childrenList: ChildRecord[];
  loadingChildren?: boolean;
  onContinue: () => void;
  onAddKid: () => void;
  onBack: () => void;
}

export function KidsSplashScreen({
  childrenList,
  loadingChildren = false,
  onContinue,
  onAddKid,
  onBack,
}: Props) {
  const hasChildren = childrenList.length > 0;

  return (
    <div className="relative min-h-[620px] sm:min-h-[680px] rounded-3xl overflow-hidden bg-[#FFFDF8] dark:bg-[#0B0F19] border border-[#EBE6DC] dark:border-[#1E293B] shadow-sm flex flex-col">
      {/* Playful Pastel Corner Shapes matching Mobile KidsSplashScreen.tsx */}
      <div
        className="pointer-events-none absolute -top-16 -left-12 w-52 h-48 rounded-full bg-[#EFE9FE] dark:bg-violet-500/15"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-[44%] -right-16 w-36 h-36 rounded-full bg-[#F3EDFF] dark:bg-violet-500/10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-6 -left-3 w-20 h-20 rounded-full bg-[#86EFAC] dark:bg-green-400/15 rotate-[25deg]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-4 left-7 w-14 h-14 rounded-full bg-[#A3E635] dark:bg-lime-400/15 -rotate-12"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-6 -right-3 w-20 h-20 rounded-full bg-[#86EFAC] dark:bg-green-400/15 -rotate-[25deg]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-4 right-7 w-14 h-14 rounded-full bg-[#A3E635] dark:bg-lime-400/15 rotate-12"
        aria-hidden="true"
      />

      {/* Top Row: Back Button */}
      <div className="relative z-10 px-5 pt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-white dark:bg-[#181E2E] border border-[#E5E7EB] dark:border-[#2D3548] flex items-center justify-center text-[#1E1B4B] dark:text-slate-100 hover:scale-105 transition cursor-pointer shadow-2xs"
          aria-label="Back to Dashboard"
        >
          <ArrowLeft size={20} strokeWidth={2.5} />
        </button>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-6 text-center max-w-md mx-auto w-full">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1E1B4B] dark:text-slate-50 tracking-tight">
          {hasChildren ? 'Welcome to Rhema Kids!' : "Welcome! Let's get started"}
        </h1>
        <p className="text-xs sm:text-sm font-medium text-[#64748B] dark:text-slate-400 mt-1.5">
          {hasChildren
            ? "We're so happy you're here!"
            : 'Sunday School, Bible stories & fun learning'}
        </p>

        {loadingChildren ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Loader2 size={34} className="animate-spin text-[#7C3AED]" />
            <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
              Loading Rhema Kids...
            </span>
          </div>
        ) : (
          <>
            {/* Welcome Girl Illustration */}
            <div className="my-5 flex items-center justify-center">
              <img
                src="/images/rhema_kids_welcome_girl.png"
                alt="Welcome to Rhema Kids"
                className="w-48 h-48 sm:w-56 sm:h-56 object-contain drop-shadow-sm"
              />
            </div>

            {/* Soft Lavender Welcome Bubble */}
            <div className="w-full rounded-3xl bg-[#EFE9FE] dark:bg-[#271E4A] px-5 py-4 space-y-1.5 mb-6 shadow-2xs">
              <p className="text-base font-extrabold text-[#1E1B4B] dark:text-[#EDE9FE]">
                Hi there! 👋
              </p>
              <p className="text-xs sm:text-[13px] font-medium text-[#1E1B4B]/85 dark:text-[#EDE9FE]/90 leading-relaxed">
                {hasChildren
                  ? "Let's explore amazing Bible stories, Sunday School lessons & songs made just for you!"
                  : 'Add your child to unlock Sunday School check-in, Bible stories, quizzes & worship songs!'}
              </p>
            </div>

            {/* Primary CTA Button */}
            {hasChildren ? (
              <div className="w-full flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={onContinue}
                  className="w-full max-w-[270px] py-3 px-5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-extrabold text-sm sm:text-base flex items-center justify-between shadow-md cursor-pointer transition"
                >
                  <span className="flex-1 text-center pl-4">Continue</span>
                  <span className="w-8 h-8 rounded-full bg-white text-[#7C3AED] flex items-center justify-center">
                    <ArrowRight size={17} strokeWidth={2.8} />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onAddKid}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
                >
                  <Plus size={14} strokeWidth={2.8} />
                  <span>Add Kid</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onAddKid}
                className="w-full max-w-[270px] py-3 px-5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-extrabold text-sm sm:text-base flex items-center justify-between shadow-md cursor-pointer transition"
              >
                <span className="flex-1 text-center pl-4">Add Kid</span>
                <span className="w-8 h-8 rounded-full bg-white text-[#7C3AED] flex items-center justify-center">
                  <Plus size={17} strokeWidth={3} />
                </span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
