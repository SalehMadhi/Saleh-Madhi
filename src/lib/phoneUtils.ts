/**
 * International phone number normalization utility.
 * Handles Saudi, Gulf, Arab, and international numbers.
 */

const GENERIC_PHONE_ERROR = 'الرقم غير صحيح';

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

const ARABIC_TO_LATIN_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

// All country codes sorted by length (longest first for greedy matching)
const SORTED_CODES = Object.values(COUNTRY_CODES)
  .map((c) => c.code)
  .sort((a, b) => b.length - a.length);

const CODE_TO_COUNTRY = new Map(Object.values(COUNTRY_CODES).map((country) => [country.code, country]));

export interface PhoneResult {
  normalized: string; // Full international format without +
  countryCode: string; // e.g. "966"
  localNumber: string; // Number without country code
  isValid: boolean;
  country?: string; // Country name
  error?: string;
}

export function toLatinDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (digit) => ARABIC_TO_LATIN_DIGITS[digit] ?? digit);
}

export function hasInvalidPhoneInput(input: string): boolean {
  if (!input) return false;
  const ascii = toLatinDigits(input.trim());

  // Reject letters explicitly (Arabic/English/all languages)
  if (/[\p{L}]/u.test(ascii)) return true;

  // Allow only digits + common phone separators
  return /[^0-9+\s().-]/.test(ascii);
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

  const raw = toLatinDigits(phone.trim());
  if (!raw) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: 'رقم الجوال مطلوب' };
  }

  if (hasInvalidPhoneInput(raw)) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: GENERIC_PHONE_ERROR };
  }

  const plusMatches = raw.match(/\+/g)?.length ?? 0;
  if (plusMatches > 1 || (raw.includes('+') && !raw.startsWith('+'))) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: GENERIC_PHONE_ERROR };
  }

  let cleaned = raw.replace(/[\s\-\(\)\.]/g, '');

  if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }

  if (cleaned.startsWith('00')) {
    cleaned = cleaned.slice(2);
  }

  cleaned = cleaned.replace(/[^\d]/g, '');

  if (cleaned.length < 7 || cleaned.length > 15) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: GENERIC_PHONE_ERROR };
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
    if (!cleaned.startsWith(code)) continue;

    const local = cleaned.slice(code.length);
    return buildResult(code, local);
  }

  // Egyptian local format: starts with 01 and is 11 digits
  if (cleaned.startsWith('01') && cleaned.length === 11) {
    return buildResult('20', cleaned.slice(1));
  }

  // If starts with 0 (local format), assume default country
  if (cleaned.startsWith('0') && cleaned.length > 1) {
    return buildResult(defaultCountryCode, cleaned.slice(1));
  }

  // Assume default country code
  return buildResult(defaultCountryCode, cleaned);
}

function buildResult(countryCode: string, localNumber: string): PhoneResult {
  if (!localNumber || !/^\d+$/.test(localNumber)) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: GENERIC_PHONE_ERROR };
  }

  const country = CODE_TO_COUNTRY.get(countryCode);
  if (country) {
    if (!country.length.includes(localNumber.length)) {
      return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: GENERIC_PHONE_ERROR };
    }
  } else if (localNumber.length < 7 || localNumber.length > 12) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: GENERIC_PHONE_ERROR };
  }

  const normalized = countryCode + localNumber;
  if (normalized.length < 8 || normalized.length > 15) {
    return { normalized: '', countryCode: '', localNumber: '', isValid: false, error: GENERIC_PHONE_ERROR };
  }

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
  return result.normalized || toLatinDigits(phone).replace(/[^\d]/g, '');
}

