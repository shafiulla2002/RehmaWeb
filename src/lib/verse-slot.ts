export type SlotLabel = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export const SLOTS: SlotLabel[] = ['Morning', 'Afternoon', 'Evening', 'Night'];
export const TOTAL_VERSES = 5863;
const EPOCH = new Date('2026-10-30T00:00:00Z');
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getIndicesForDate(
  date: Date,
  totalVerses = TOTAL_VERSES,
  scheduleStartDate = '2026-10-30'
): number[] {
  const safeTotal = totalVerses > 0 ? totalVerses : TOTAL_VERSES;
  const parts = String(scheduleStartDate || '2026-10-30').split('-').map(Number);
  const eY = parts[0] || EPOCH.getUTCFullYear();
  const eM = parts[1] || EPOCH.getUTCMonth() + 1;
  const eD = parts[2] || EPOCH.getUTCDate();
  const epochUtc = Date.UTC(eY, eM - 1, eD);
  const targetUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.floor((targetUtc - epochUtc) / MS_PER_DAY);
  const base = diffDays * 4;
  return [0, 1, 2, 3].map((i) => ((base + i) % safeTotal + safeTotal) % safeTotal);
}

export function getCurrentSlot(date: Date = new Date()): SlotLabel {
  const hour = date.getHours();
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  if (hour < 20) return 'Evening';
  return 'Night';
}

export function isSlotUnlocked(slot: SlotLabel, date: Date): boolean {
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  if (!isToday) return true; // past days are always unlocked
  const hour = today.getHours();
  const unlockHours: Record<SlotLabel, number> = {
    Morning: 0,
    Afternoon: 12,
    Evening: 17,
    Night: 20,
  };
  return hour >= unlockHours[slot];
}

export function formatDateStrip(date: Date): string {
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function getLast7Days(): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
}
