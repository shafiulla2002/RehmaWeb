'use client';

import React from 'react';
import { BIBLE_BOOKS, CHAPTER_COUNTS } from '@/lib/bible-api';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  selectedBookIndex: number;
  selectedChapter: number;
  onSelect: (bookIndex: number, chapter: number) => void;
}

export function BibleNavigator({
  selectedBookIndex,
  selectedChapter,
  onSelect,
}: Props) {
  const currentChapterCount = CHAPTER_COUNTS[selectedBookIndex] || 1;

  const handlePrevChapter = () => {
    if (selectedChapter > 1) {
      onSelect(selectedBookIndex, selectedChapter - 1);
    } else if (selectedBookIndex > 0) {
      const prevBook = selectedBookIndex - 1;
      onSelect(prevBook, CHAPTER_COUNTS[prevBook] || 1);
    }
  };

  const handleNextChapter = () => {
    if (selectedChapter < currentChapterCount) {
      onSelect(selectedBookIndex, selectedChapter + 1);
    } else if (selectedBookIndex < BIBLE_BOOKS.length - 1) {
      onSelect(selectedBookIndex + 1, 1);
    }
  };

  return (
    <div className="bg-white dark:bg-[#131C27] rounded-2xl border border-[#EBE6DC] dark:border-[#222F3E] p-4 shadow-xs space-y-3">
      {/* Book & Chapter Dropdowns + Prev/Next */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-6">
          <label className="text-[10px] font-bold text-[#5C665F] dark:text-slate-400 uppercase tracking-wider block mb-1">
            Book
          </label>
          <select
            value={selectedBookIndex}
            onChange={(e) => onSelect(Number(e.target.value), 1)}
            className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-xs font-semibold rounded-xl px-3 py-2 text-[#18221B] dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1E6F43]"
          >
            <optgroup label="Old Testament (39 Books)">
              {BIBLE_BOOKS.slice(0, 39).map((b, i) => (
                <option key={b} value={i}>
                  {b}
                </option>
              ))}
            </optgroup>
            <optgroup label="New Testament (27 Books)">
              {BIBLE_BOOKS.slice(39).map((b, i) => (
                <option key={b} value={i + 39}>
                  {b}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="sm:col-span-4">
          <label className="text-[10px] font-bold text-[#5C665F] dark:text-slate-400 uppercase tracking-wider block mb-1">
            Chapter
          </label>
          <select
            value={selectedChapter}
            onChange={(e) => onSelect(selectedBookIndex, Number(e.target.value))}
            className="w-full bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] text-xs font-semibold rounded-xl px-3 py-2 text-[#18221B] dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1E6F43]"
          >
            {Array.from({ length: currentChapterCount }, (_, i) => i + 1).map((ch) => (
              <option key={ch} value={ch}>
                Chapter {ch}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevChapter}
            title="Previous Chapter"
            className="flex-1 py-2 rounded-xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-[#1E6F43] text-[#18221B] dark:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={handleNextChapter}
            title="Next Chapter"
            className="flex-1 py-2 rounded-xl bg-[#FBF9F4] dark:bg-[#0E1520] border border-[#EBE6DC] dark:border-[#222F3E] hover:border-[#1E6F43] text-[#18221B] dark:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Compact Single-Row Scrollable Chapter Strip */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
          Ch (1–{currentChapterCount}):
        </span>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin flex-1">
          {Array.from({ length: currentChapterCount }, (_, i) => i + 1).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => onSelect(selectedBookIndex, ch)}
              className={`w-7 h-7 rounded-lg text-xs font-bold shrink-0 transition-all cursor-pointer ${
                selectedChapter === ch
                  ? 'bg-[#1E6F43] text-white shadow-xs'
                  : 'bg-[#FBF9F4] dark:bg-[#0E1520] text-slate-700 dark:text-slate-300 hover:bg-[#E8F3EC] border border-[#EBE6DC] dark:border-[#222F3E]'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
