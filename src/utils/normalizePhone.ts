/**
 * Phone normalization utility using libphonenumber-js.
 * Outputs E.164 format: +[countryCode][number]
 */
import { parsePhoneNumber, isValidPhoneNumber, CountryCode } from 'libphonenumber-js';

const ARABIC_TO_LATIN: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

function toLatinDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_TO_LATIN[d] ?? d);
}

function inferSaudiPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');

  if (/^05\d{8}$/.test(digits)) {
    return `+966${digits.slice(1)}`;
  }

  if (/^5\d{8}$/.test(digits)) {
    return `+966${digits}`;
  }

  if (/^9665\d{8}$/.test(digits)) {
    return `+${digits}`;
  }

  return null;
}

export interface NormalizeResult {
  normalized: string | null;
  valid: boolean;
  country: string | null;
  error?: string;
}

/**
 * Normalize any phone input to E.164 format (+XXXXXXXXXXX).
 * @param rawPhone  Raw user input
 * @param countryHint  ISO 3166-1 alpha-2 country code (e.g. "SA", "AE")
 */
export function normalizePhone(rawPhone: string, countryHint: string = 'SA'): NormalizeResult {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { normalized: null, valid: false, country: null, error: 'رقم الجوال مطلوب' };
  }

  // Step 1: Convert Arabic/Persian digits → Latin, strip non-digits except +
  let cleaned = toLatinDigits(rawPhone.trim());
  // Remove spaces, dashes, parentheses, dots
  cleaned = cleaned.replace(/[\s\-\(\)\.]/g, '');

  // Handle 00 prefix → +
  if (cleaned.startsWith('00') && !cleaned.startsWith('+')) {
    cleaned = '+' + cleaned.slice(2);
  }

  // Only infer Saudi patterns when country hint is SA
  if (countryHint.toUpperCase() === 'SA') {
    const inferredSaudi = inferSaudiPhone(cleaned);
    if (inferredSaudi) {
      return {
        normalized: inferredSaudi,
        valid: true,
        country: 'SA',
      };
    }
  }

  // If no +, try to add it based on common patterns
  if (!cleaned.startsWith('+')) {
    const cc = countryHint.toUpperCase() as CountryCode;
    
    // If starts with country code digits directly (e.g. 966512345678)
    // Try parsing as-is with + prefix
    const withPlus = '+' + cleaned;
    try {
      const parsed = parsePhoneNumber(withPlus);
      if (parsed && parsed.isValid()) {
        return {
          normalized: parsed.format('E.164'),
          valid: true,
          country: parsed.country || null,
        };
      }
    } catch { /* continue */ }

    // Try parsing as local number with country hint
    try {
      const parsed = parsePhoneNumber(cleaned, cc);
      if (parsed && parsed.isValid()) {
        return {
          normalized: parsed.format('E.164'),
          valid: true,
          country: parsed.country || null,
        };
      }
    } catch { /* continue */ }

    // Manual fallback for Saudi numbers
    if (cc === 'SA') {
      if (cleaned.startsWith('05') && cleaned.length === 10) {
        cleaned = '+966' + cleaned.slice(1);
      } else if (cleaned.startsWith('5') && cleaned.length === 9) {
        cleaned = '+966' + cleaned;
      } else if (cleaned.startsWith('966') && cleaned.length >= 12) {
        cleaned = '+' + cleaned;
      }
    }
  }

  // Final attempt with libphonenumber
  try {
    const parsed = parsePhoneNumber(cleaned, countryHint.toUpperCase() as CountryCode);
    if (parsed && parsed.isValid()) {
      return {
        normalized: parsed.format('E.164'),
        valid: true,
        country: parsed.country || null,
      };
    }
  } catch { /* fall through */ }

  // Try direct parse if it looks like it has + already
  if (cleaned.startsWith('+')) {
    try {
      const parsed = parsePhoneNumber(cleaned);
      if (parsed && parsed.isValid()) {
        return {
          normalized: parsed.format('E.164'),
          valid: true,
          country: parsed.country || null,
        };
      }
    } catch { /* fall through */ }
  }

  return { normalized: null, valid: false, country: null, error: 'الرقم غير صحيح' };
}

/**
 * Check if two phone numbers normalize to the same E.164 string.
 */
export function isSamePhone(phone1: string, phone2: string, countryHint: string = 'SA'): boolean {
  const r1 = normalizePhone(phone1, countryHint);
  const r2 = normalizePhone(phone2, countryHint);
  if (!r1.normalized || !r2.normalized) return false;
  return r1.normalized === r2.normalized;
}

/**
 * Find an existing customer by phone number, with fallback fuzzy matching
 * for legacy non-normalized records.
 */
export async function findExistingCustomer(
  rawPhone: string,
  countryHint: string,
  supabaseClient: any,
): Promise<any | null> {
  const { normalized } = normalizePhone(rawPhone, countryHint);
  if (!normalized) return null;

  // Exact match on normalized E.164
  const { data: exact } = await supabaseClient
    .from('customers')
    .select('*')
    .eq('phone', normalized)
    .maybeSingle();

  if (exact) return exact;

  // Fallback: match on last 9 digits (catches legacy 966XXX without +)
  const digits = normalized.replace(/\D/g, '');
  const last9 = digits.slice(-9);

  if (last9.length === 9) {
    const { data: fuzzy } = await supabaseClient
      .from('customers')
      .select('*')
      .like('phone', `%${last9}`)
      .limit(1)
      .maybeSingle();

    return fuzzy || null;
  }

  return null;
}

/**
 * Convert legacy format (966XXX) to E.164 (+966XXX).
 * Used for backward compatibility during migration.
 */
export function legacyToE164(phone: string): string {
  if (!phone) return phone;
  if (phone.startsWith('+')) return phone;
  // Already has country code digits
  return '+' + phone;
}

/**
 * Strip the + prefix for APIs that don't accept it (e.g. Karzoun WhatsApp).
 */
export function stripPlus(e164: string): string {
  return e164.startsWith('+') ? e164.slice(1) : e164;
}
