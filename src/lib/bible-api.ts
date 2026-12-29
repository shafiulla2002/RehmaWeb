export interface BibleVerse {
  text: string;
  verse: number;
}

export interface BibleChapter {
  verses: BibleVerse[];
}

const BOLLS_BASE = 'https://bolls.life';
const HELLOAO_BIBLE_BASE = 'https://bible.helloao.org/api';

export const TRANSLATIONS: Record<string, string> = {
  en: 'KJV',
  te: 'te-IRV',
  hi: 'hi-IRV',
  ta: 'ta-IRV',
  mr: 'mr-IRV',
  ml: 'ml-IRV',
  kn: 'kn-IRV',
};

export const EN_VERSIONS = ['KJV', 'NKJV', 'ESV', 'NIV', 'NLT', 'NASB', 'AMP', 'MSG'];

export const BIBLE_BOOK_USFM = [
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA',
  '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO',
  'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO',
  'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL',
  'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH',
  'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS',
  '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
];

function cleanVerseText(text: string): string {
  if (!text) return '';
  return text
    .replace(/<S>\d*<\/S>/gi, '')
    .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function fetchFromHelloAO(
  translationId: string,
  usfm: string,
  chapter: number
): Promise<BibleVerse[]> {
  try {
    const res = await fetch(`${HELLOAO_BIBLE_BASE}/${translationId}/${usfm}/${chapter}.json`);
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data?.chapter?.content)) {
      const verses: BibleVerse[] = [];
      for (const c of data.chapter.content) {
        if (c.type === 'verse') {
          const rawText = Array.isArray(c.content)
            ? c.content
                .map((part: unknown) => {
                  if (typeof part === 'string') return part;
                  if (part && typeof part === 'object' && 'text' in part) {
                    return String((part as { text?: unknown }).text || '');
                  }
                  return '';
                })
                .join(' ')
            : String(c.content || '');
          const cleaned = cleanVerseText(rawText);
          if (cleaned) {
            verses.push({
              verse: Number(c.number) || verses.length + 1,
              text: cleaned,
            });
          }
        }
      }
      return verses;
    }
    return [];
  } catch {
    return [];
  }
}

async function fetchFromBolls(
  translationId: string,
  bookNum: number,
  chapter: number
): Promise<BibleVerse[]> {
  try {
    const res = await fetch(`${BOLLS_BASE}/get-text/${translationId}/${bookNum}/${chapter}/`);
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return [];
    return data.map((item: { verse?: number | string; text?: string }, idx: number) => ({
      verse: item.verse !== undefined ? Number(item.verse) : idx + 1,
      text: cleanVerseText(item.text || ''),
    }));
  } catch {
    return [];
  }
}

let cachedLocalTelugu: { Book?: Array<{ Chapter?: Array<{ Verse?: Array<{ Verse?: string }> }> }> } | null = null;

async function fetchFromLocalTelugu(bookNum: number, chapter: number): Promise<BibleVerse[]> {
  try {
    if (!cachedLocalTelugu && typeof window !== 'undefined') {
      const res = await fetch('/telugu_bible.json');
      if (res.ok) {
        cachedLocalTelugu = await res.json();
      }
    }
    const rawVerses = cachedLocalTelugu?.Book?.[bookNum - 1]?.Chapter?.[chapter - 1]?.Verse;
    if (Array.isArray(rawVerses) && rawVerses.length > 0) {
      return rawVerses.map((v, idx) => ({
        verse: idx + 1,
        text: cleanVerseText(v.Verse || ''),
      }));
    }
    return [];
  } catch {
    return [];
  }
}

function resolveLanguageKey(translation: string): string {
  const lower = (translation || 'KJV').toLowerCase();
  if (lower.startsWith('te')) return 'te';
  if (lower.startsWith('hi')) return 'hi';
  if (lower.startsWith('ta')) return 'ta';
  if (lower.startsWith('kn')) return 'kn';
  if (lower.startsWith('ml')) return 'ml';
  if (lower.startsWith('mr')) return 'mr';
  return 'en';
}

export async function fetchChapter(
  translation: string,
  bookNum: number,
  chapter: number
): Promise<BibleVerse[]> {
  const lang = resolveLanguageKey(translation);
  const usfm = BIBLE_BOOK_USFM[bookNum - 1] || 'GEN';

  if (lang === 'te') {
    // Match Mobile BibleService.ts: prioritize curated bundled Telugu JSON first
    const localTe = await fetchFromLocalTelugu(bookNum, chapter);
    if (localTe.length > 0) return localTe;

    const helloao = await fetchFromHelloAO('tel_irv', usfm, chapter);
    if (helloao.length > 0) return helloao;

    for (const bollsId of ['TELBSI', 'BSITEL']) {
      const b = await fetchFromBolls(bollsId, bookNum, chapter);
      if (b.length > 0) return b;
    }

    return [];
  }

  if (lang === 'mr') {
    for (const tid of ['mar_cbi', 'mar_irv']) {
      const h = await fetchFromHelloAO(tid, usfm, chapter);
      if (h.length > 0) return h;
    }
    return [];
  }

  const bollsMap: Record<string, string[]> = {
    en: [translation || 'KJV', 'KJV', 'ASV'],
    hi: ['HIOV'],
    ta: ['TBSI', 'TAMBL98', 'TAMOVR'],
    kn: ['KNCL', 'ERVKN'],
    ml: ['MOV'],
  };

  const helloaoFallback: Record<string, string> = {
    hi: 'HINIRV',
    ta: 'tam_irv',
    kn: 'kan_irv',
    ml: 'mal_bib',
    en: 'BSB',
  };

  for (const bollsId of bollsMap[lang] || ['KJV']) {
    const b = await fetchFromBolls(bollsId, bookNum, chapter);
    if (b.length > 0) return b;
  }

  const fallbackTid = helloaoFallback[lang];
  if (fallbackTid) {
    const h = await fetchFromHelloAO(fallbackTid, usfm, chapter);
    if (h.length > 0) return h;
  }

  return [];
}

export const BIBLE_BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra',
  'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon',
  'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah',
  'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians',
  '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians',
  '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James',
  '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
];

export const CHAPTER_COUNTS = [
  50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5,
  48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4,
  3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22,
];
