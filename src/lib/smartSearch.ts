/**
 * Smart Local Search Engine
 * 
 * Provides fuzzy matching, Arabic/English text normalization,
 * alias mapping for common channels, and partial word search — all locally with ZERO cost.
 */

/* ── Arabic text normalization ── */

const ARABIC_NORM_MAP: Record<string, string> = {
  'إ': 'ا', 'أ': 'ا', 'آ': 'ا', 'ٱ': 'ا',
  'ة': 'ه',
  'ى': 'ي',
  'ؤ': 'و',
  'ئ': 'ي',
};

const TASHKEEL_REGEX = /[\u064B-\u065F\u0670]/g;

export function normalizeText(text: string): string {
  if (!text) return '';
  let result = text.toLowerCase();
  result = result.replace(TASHKEEL_REGEX, '');
  let normalized = '';
  for (let i = 0; i < result.length; i++) {
    const ch = result[i];
    normalized += ARABIC_NORM_MAP[ch] || ch;
  }
  return normalized.replace(/\s+/g, ' ').trim();
}

/* ── Alias mapping: Arabic ↔ English brand names ── */
const ALIASES: [string[], string[]][] = [
  // [Arabic variants, English variants] — both directions
  [['بي ان', 'بي إن', 'بي ان سبورت', 'بي إن سبورت', 'بي ان سبورتس', 'بيان', 'بين'], ['bein', 'bein sport', 'bein sports', 'beinsport', 'beinsports']],
  [['ام بي سي', 'إم بي سي', 'ام بى سى'], ['mbc']],
  [['ثمانيه', 'ثمانية'], ['thmanyah', 'thamaniyah', 'thmanya']],
  [['الكاس', 'الكأس'], ['alkass', 'al-kass', 'al kass', 'alkass']],
  [['شاهد'], ['shahid', 'shaheed']],
  [['سما دبي', 'سما'], ['sama dubai', 'sama', 'samadubai']],
];

/** Build a flat lookup: normalized alias → list of all related aliases */
const ALIAS_LOOKUP: Map<string, string[]> = new Map();
for (const [arVariants, enVariants] of ALIASES) {
  const allNormalized = [
    ...arVariants.map(normalizeText),
    ...enVariants.map(v => v.toLowerCase()),
  ];
  for (const alias of allNormalized) {
    ALIAS_LOOKUP.set(alias, allNormalized);
  }
}

/** Expand a search term into all its alias variants */
function expandAliases(term: string): string[] {
  const results = [term];
  // Check exact match
  if (ALIAS_LOOKUP.has(term)) {
    results.push(...ALIAS_LOOKUP.get(term)!);
  }
  // Check if term is a substring of any alias key
  for (const [key, values] of ALIAS_LOOKUP) {
    if (key.includes(term) || term.includes(key)) {
      results.push(...values);
    }
  }
  return [...new Set(results)];
}

/* ── Levenshtein distance for fuzzy matching ── */

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  if (a.length > b.length) { const t = a; a = b; b = t; }
  const aLen = a.length;
  const bLen = b.length;
  const row = new Uint16Array(aLen + 1);
  for (let i = 0; i <= aLen; i++) row[i] = i;
  for (let j = 1; j <= bLen; j++) {
    let prev = row[0];
    row[0] = j;
    for (let i = 1; i <= aLen; i++) {
      const val = a[i - 1] === b[j - 1]
        ? prev
        : 1 + Math.min(prev, row[i], row[i - 1]);
      prev = row[i];
      row[i] = val;
    }
  }
  return row[aLen];
}

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/* ── Smart search index ── */

export interface SmartSearchEntry {
  id: number;
  originalName: string;
  normalizedText: string;
  words: string[];
}

export function buildSmartIndex(items: { stream_id?: number; series_id?: number; name: string }[]): SmartSearchEntry[] {
  return items.map((item) => {
    const normalized = normalizeText(item.name || '');
    return {
      id: (item.stream_id || item.series_id)!,
      originalName: item.name || '',
      normalizedText: normalized,
      words: normalized.split(/\s+/).filter(Boolean),
    };
  });
}

/* ── Fuzzy search threshold ── */
const FUZZY_THRESHOLD = 0.65;

function termMatchesEntry(term: string, entry: SmartSearchEntry): boolean {
  // Strategy 1: Substring match
  if (entry.normalizedText.includes(term)) return true;

  // Strategy 2: Fuzzy match against individual words
  if (term.length >= 3) {
    for (const word of entry.words) {
      if (word.length < 3) continue;
      if (similarity(term, word) >= FUZZY_THRESHOLD) return true;
      if (word.length > term.length + 2) {
        for (let i = 0; i <= word.length - term.length; i++) {
          const slice = word.substring(i, i + term.length);
          if (similarity(term, slice) >= 0.75) return true;
        }
      }
    }
  }
  return false;
}

/**
 * Check if a term (with alias expansion) matches an entry.
 */
function termWithAliasesMatchesEntry(term: string, entry: SmartSearchEntry): boolean {
  const expanded = expandAliases(term);
  for (const variant of expanded) {
    if (termMatchesEntry(variant, entry)) return true;
  }
  return false;
}

export function smartSearch(
  query: string,
  index: SmartSearchEntry[]
): { id: number; score: number }[] {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return [];

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const results: { id: number; score: number }[] = [];

  for (const entry of index) {
    let allMatch = true;
    let totalScore = 0;

    for (const term of terms) {
      if (!termWithAliasesMatchesEntry(term, entry)) {
        allMatch = false;
        break;
      }
      if (entry.normalizedText.includes(term)) {
        totalScore += entry.normalizedText.startsWith(term) ? 3 : 2;
      } else {
        totalScore += 1;
      }
    }

    if (allMatch) {
      results.push({ id: entry.id, score: totalScore });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}
