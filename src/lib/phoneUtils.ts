/**
 * International phone number normalization utility.
 * Handles Saudi, Gulf, Arab, and international numbers.
 */

// Country calling codes (most common Arab/Gulf + international)
const COUNTRY_CODES: Record<string, { code: string; length: number[]; name: string }> = {
  SA: { code: '966', length: [9], name: 'Saudi Arabia' },
  AE: { code: '971', length: [9], name: 'UAE' },
  KW: { code: '965', length: [8], name: 'Kuwait' },
  BH: { code: '973', length: [8], name: 'Bahrain' },
  QA: { code: '974', length: [8], name: 'Qatar' },
  OM: { code: '968', length: [8], name: 'Oman' },
  EG: { code: '20', length: [10, 11], name: 'Egypt' },
  JO: { code: '962', length: [9], name: 'Jordan' },
  LB: { code: '961', length: [7, 8], name: 'Lebanon' },
  IQ: { code: '964', length: [10], name: 'Iraq' },
  YE: { code: '967', length: [9], name: 'Yemen' },
  SY: { code: '963', length: [9], name: 'Syria' },
  SD: { code: '249', length: [9], name: 'Sudan' },
  LY: { code: '218', length: [9, 10], name: 'Libya' },
  TN: { code: '216', length: [8], name: 'Tunisia' },
  DZ: { code: '213', length: [9], name: 'Algeria' },
  MA: { code: '212', length: [9], name: 'Morocco' },
  PS: { code: '970', length: [9], name: 'Palestine' },
  TR: { code: '90', length: [10], name: 'Turkey' },
  US: { code: '1', length: [10], name: 'USA/Canada' },
  GB: { code: '44', length: [10, 11], name: 'UK' },
  DE: { code: '49', length: [10, 11], name: 'Germany' },
  FR: { code: '33', length: [9], name: 'France' },
  IN: { code: '91', length: [10], name: 'India' },
  PK: { code: '92', length: [10], name: 'Pakistan' },
};

// All country codes sorted by length (longest first for greedy matching)
const SORTED_CODES = Object.values(COUNTRY_CODES)
  .map(c => c.code)
  .sort((a, b) => b.length - a.length);

export interface PhoneResult {
  normalized: string;    // Full international format without +
  countryCode: string;   // e.g. "966"
  localNumber: string;   // Number without country code
  isValid: boolean;
  country?: string;      // Country name
  error?: string;
}

/**
 * Normalize any phone number to international format (without +).
 * Handles:
 * - Saudi numbers starting with 05, 5
 * - Numbers with + prefix
 * - Numbers with 00 prefix
 * - Numbers with spaces, dashes, parentheses
 * - International numbers with country codes
 * 
 * Default country: Saudi Arabia (966)
 */
export function normalizePhone(phone: string, defaultCountryCode = '966'): PhoneResult {
  if (!phone || typeof phone !== 'string') {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: 'رقم الجوال مطلوب' };
  }

  // Strip all non-digit characters except +
  let cleaned = phone.replace(/[\s\-\(\)\.]/g, '');
  
  // Remove + prefix
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }
  
  // Remove 00 international prefix
  if (cleaned.startsWith('00')) {
    cleaned = cleaned.slice(2);
  }

  // Remove any remaining non-digit characters
  cleaned = cleaned.replace(/[^\d]/g, '');

  if (cleaned.length < 7) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: 'رقم الجوال قصير جداً' };
  }

  if (cleaned.length > 15) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: 'رقم الجوال طويل جداً' };
  }

  // Saudi-specific: starts with 05 → replace 0 with 966
  if (cleaned.startsWith('05') && cleaned.length === 10) {
    return buildResult('966', cleaned.slice(1));
  }

  // Saudi-specific: starts with 5 and is 9 digits (without 0 or country code)
  if (cleaned.startsWith('5') && cleaned.length === 9) {
    return buildResult('966', cleaned);
  }

  // Try to match a known country code
  for (const code of SORTED_CODES) {
    if (cleaned.startsWith(code)) {
      const local = cleaned.slice(code.length);
      if (local.length >= 7 && local.length <= 12) {
        return buildResult(code, local);
      }
    }
  }

  // Egyptian: starts with 01 and is 11 digits
  if (cleaned.startsWith('01') && cleaned.length === 11) {
    return buildResult('20', cleaned.slice(1));
  }

  // If starts with 0 (local format), assume default country
  if (cleaned.startsWith('0')) {
    return buildResult(defaultCountryCode, cleaned.slice(1));
  }

  // Assume default country code
  return buildResult(defaultCountryCode, cleaned);
}

function buildResult(countryCode: string, localNumber: string): PhoneResult {
  const country = Object.values(COUNTRY_CODES).find(c => c.code === countryCode);
  const normalized = countryCode + localNumber;
  
  return {
    normalized,
    countryCode,
    localNumber,
    isValid: true,
    country: country?.name,
  };
}

/**
 * Simple normalizer that returns just the string (backward compatible)
 */
export function normalizePhoneSimple(phone: string): string {
  const result = normalizePhone(phone);
  return result.normalized || phone.replace(/[^\d]/g, '');
}
