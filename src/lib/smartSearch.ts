/**
 * Smart Local Search Engine
 * 
 * Provides fuzzy matching, Arabic/English text normalization,
 * and partial word search — all locally with ZERO cost.
 * 
 * Features:
 * 1. Arabic normalization (إأآا → ا, ة → ه, ى → ي, remove tashkeel)
 * 2. Fuzzy matching via Levenshtein distance for typo tolerance
 * 3. Partial/substring matching
 * 4. Multi-term AND search (all words must match)
 */

/* ── Arabic text normalization ── */

/** Map of Arabic character variants → normalized form */
const ARABIC_NORM_MAP: Record<string, string> = {
  'إ': 'ا', 'أ': 'ا', 'آ': 'ا', 'ٱ': 'ا',  // all alef forms → bare alef
  'ة': 'ه',  // taa marbuta → haa
  'ى': 'ي',  // alef maqsura → yaa
  'ؤ': 'و',  // waw with hamza → waw
  'ئ': 'ي',  // yaa with hamza → yaa
};

/** Regex to strip Arabic diacritics/tashkeel (فتحة ضمة كسرة شدة سكون تنوين) */
const TASHKEEL_REGEX = /[\u064B-\u065F\u0670]/g;

/**
 * Normalize text for search comparison:
 * - Lowercase
 * - Strip Arabic tashkeel
 * - Normalize Arabic character variants
 * - Collapse whitespace
 */
export function normalizeText(text: string): string {
  if (!text) return '';

  let result = text.toLowerCase();

  // Remove Arabic diacritics
  result = result.replace(TASHKEEL_REGEX, '');

  // Normalize Arabic character variants
  let normalized = '';
  for (let i = 0; i < result.length; i++) {
    const ch = result[i];
    normalized += ARABIC_NORM_MAP[ch] || ch;
  }

  // Collapse whitespace
  return normalized.replace(/\s+/g, ' ').trim();
}

/* ── Levenshtein distance for fuzzy matching ── */

/**
 * Calculate edit distance between two strings.
 * Optimized with single-row DP to minimize memory allocation.
 * Returns number of edits needed to transform `a` into `b`.
 */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // Use shorter string as column to minimize memory
  if (a.length > b.length) { const t = a; a = b; b = t; }

  const aLen = a.length;
  const bLen = b.length;
  const row = new Uint16Array(aLen + 1);

  // Initialize first row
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

/**
 * Calculate similarity ratio (0-1) between two strings.
 * 1.0 = identical, 0.0 = completely different.
 */
function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/* ── Smart search index ── */

export interface SmartSearchEntry {
  id: number;
  /** Original name (for display) */
  originalName: string;
  /** Normalized text for exact/partial matching */
  normalizedText: string;
  /** Individual normalized words for fuzzy per-word matching */
  words: string[];
}

/**
 * Build a search index from content items.
 * Call once when data loads; store in useRef.
 */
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
const FUZZY_THRESHOLD = 0.65; // 65% similarity = match (tolerates ~2-3 char typos in short words)

/**
 * Check if a single search term matches any word in the entry.
 * Uses three strategies in order of speed:
 * 1. Substring match (fastest — "سبونج" matches "سبونجبوب")
 * 2. Fuzzy word match (Levenshtein — "سبيدرمان" ≈ "سبايدرمان")
 */
function termMatchesEntry(term: string, entry: SmartSearchEntry): boolean {
  // Strategy 1: Substring match on full normalized text (fast path)
  if (entry.normalizedText.includes(term)) {
    return true;
  }

  // Strategy 2: Fuzzy match against individual words
  // Only apply fuzzy if term is at least 3 chars (avoid false positives on short terms)
  if (term.length >= 3) {
    for (const word of entry.words) {
      // Skip very short words for fuzzy (too many false positives)
      if (word.length < 3) continue;

      const sim = similarity(term, word);
      if (sim >= FUZZY_THRESHOLD) {
        return true;
      }

      // Also check if either contains a large portion of the other (partial fuzzy)
      if (word.length > term.length + 2) {
        // Check sliding window on longer word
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
 * Search the index with a query string.
 * All terms must match (AND logic).
 * Returns array of matching IDs sorted by relevance.
 */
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
    // All terms must match
    let allMatch = true;
    let totalScore = 0;

    for (const term of terms) {
      if (!termMatchesEntry(term, entry)) {
        allMatch = false;
        break;
      }

      // Calculate relevance score for sorting
      if (entry.normalizedText.includes(term)) {
        // Exact substring = high score
        // Bonus if it's at the start
        totalScore += entry.normalizedText.startsWith(term) ? 3 : 2;
      } else {
        // Fuzzy match = lower score
        totalScore += 1;
      }
    }

    if (allMatch) {
      results.push({ id: entry.id, score: totalScore });
    }
  }

  // Sort by score descending (most relevant first)
  results.sort((a, b) => b.score - a.score);

  return results;
}
