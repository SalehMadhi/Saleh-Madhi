import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { normalizePhone } from '@/utils/normalizePhone';
import { cn } from '@/lib/utils';

// Country data: flag, ISO code, dial code, Arabic name
interface CountryEntry {
  iso: string;
  flag: string;
  dial: string;
  nameAr: string;
}

const COUNTRIES: CountryEntry[] = [
  // Gulf
  { iso: 'SA', flag: '🇸🇦', dial: '+966', nameAr: 'السعودية' },
  { iso: 'AE', flag: '🇦🇪', dial: '+971', nameAr: 'الإمارات' },
  { iso: 'KW', flag: '🇰🇼', dial: '+965', nameAr: 'الكويت' },
  { iso: 'QA', flag: '🇶🇦', dial: '+974', nameAr: 'قطر' },
  { iso: 'BH', flag: '🇧🇭', dial: '+973', nameAr: 'البحرين' },
  { iso: 'OM', flag: '🇴🇲', dial: '+968', nameAr: 'عُمان' },
  // Arab
  { iso: 'EG', flag: '🇪🇬', dial: '+20', nameAr: 'مصر' },
  { iso: 'JO', flag: '🇯🇴', dial: '+962', nameAr: 'الأردن' },
  { iso: 'IQ', flag: '🇮🇶', dial: '+964', nameAr: 'العراق' },
  { iso: 'LB', flag: '🇱🇧', dial: '+961', nameAr: 'لبنان' },
  { iso: 'YE', flag: '🇾🇪', dial: '+967', nameAr: 'اليمن' },
  { iso: 'SY', flag: '🇸🇾', dial: '+963', nameAr: 'سوريا' },
  { iso: 'PS', flag: '🇵🇸', dial: '+970', nameAr: 'فلسطين' },
  { iso: 'SD', flag: '🇸🇩', dial: '+249', nameAr: 'السودان' },
  { iso: 'LY', flag: '🇱🇾', dial: '+218', nameAr: 'ليبيا' },
  { iso: 'TN', flag: '🇹🇳', dial: '+216', nameAr: 'تونس' },
  { iso: 'DZ', flag: '🇩🇿', dial: '+213', nameAr: 'الجزائر' },
  { iso: 'MA', flag: '🇲🇦', dial: '+212', nameAr: 'المغرب' },
  { iso: 'MR', flag: '🇲🇷', dial: '+222', nameAr: 'موريتانيا' },
  { iso: 'SO', flag: '🇸🇴', dial: '+252', nameAr: 'الصومال' },
  // Other popular
  { iso: 'TR', flag: '🇹🇷', dial: '+90', nameAr: 'تركيا' },
  { iso: 'PK', flag: '🇵🇰', dial: '+92', nameAr: 'باكستان' },
  { iso: 'IN', flag: '🇮🇳', dial: '+91', nameAr: 'الهند' },
  { iso: 'BD', flag: '🇧🇩', dial: '+880', nameAr: 'بنغلاديش' },
  { iso: 'PH', flag: '🇵🇭', dial: '+63', nameAr: 'الفلبين' },
  { iso: 'ID', flag: '🇮🇩', dial: '+62', nameAr: 'إندونيسيا' },
  { iso: 'MY', flag: '🇲🇾', dial: '+60', nameAr: 'ماليزيا' },
  { iso: 'US', flag: '🇺🇸', dial: '+1', nameAr: 'أمريكا / كندا' },
  { iso: 'GB', flag: '🇬🇧', dial: '+44', nameAr: 'بريطانيا' },
  { iso: 'DE', flag: '🇩🇪', dial: '+49', nameAr: 'ألمانيا' },
  { iso: 'FR', flag: '🇫🇷', dial: '+33', nameAr: 'فرنسا' },
  { iso: 'NL', flag: '🇳🇱', dial: '+31', nameAr: 'هولندا' },
  { iso: 'SE', flag: '🇸🇪', dial: '+46', nameAr: 'السويد' },
  { iso: 'AU', flag: '🇦🇺', dial: '+61', nameAr: 'أستراليا' },
  { iso: 'BR', flag: '🇧🇷', dial: '+55', nameAr: 'البرازيل' },
  { iso: 'ZA', flag: '🇿🇦', dial: '+27', nameAr: 'جنوب أفريقيا' },
  { iso: 'NG', flag: '🇳🇬', dial: '+234', nameAr: 'نيجيريا' },
  { iso: 'KE', flag: '🇰🇪', dial: '+254', nameAr: 'كينيا' },
  { iso: 'ET', flag: '🇪🇹', dial: '+251', nameAr: 'إثيوبيا' },
];

export interface PhoneInputProps {
  value: string;
  country: string;
  onChange: (localNumber: string, country: string) => void;
  onNormalized?: (e164: string) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const PhoneInput: React.FC<PhoneInputProps> = ({
  value,
  country,
  onChange,
  onNormalized,
  placeholder = 'رقم الجوال',
  error,
  disabled,
  className,
  children,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [validationError, setValidationError] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedCountry = useMemo(
    () => COUNTRIES.find((c) => c.iso === country) || COUNTRIES[0],
    [country],
  );

  const filtered = useMemo(() => {
    if (!search) return COUNTRIES;
    const q = search.toLowerCase();
    return COUNTRIES.filter(
      (c) => c.nameAr.includes(q) || c.dial.includes(q) || c.iso.toLowerCase().includes(q),
    );
  }, [search]);

  // Validate and fire onNormalized when value changes
  useEffect(() => {
    if (!value) {
      setValidationError('');
      return;
    }
    const result = normalizePhone(value, country);
    if (result.valid && result.normalized) {
      setValidationError('');
      onNormalized?.(result.normalized);
    } else if (value.length > 4) {
      setValidationError(result.error || 'الرقم غير صحيح');
    } else {
      setValidationError('');
    }
  }, [value, country, onNormalized]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [dropdownOpen]);

  const handleInputChange = (raw: string) => {
    // Strip non-digit chars (allow user to paste full numbers)
    let digits = raw.replace(/[^\d]/g, '');

    // Detect if user pasted a full number with country code
    const dialDigits = selectedCountry.dial.replace('+', '');
    if (digits.startsWith(dialDigits) && digits.length > dialDigits.length + 4) {
      digits = digits.slice(dialDigits.length);
    }
    // Strip leading zero (local format)
    if (digits.startsWith('0') && digits.length > 1) {
      digits = digits.slice(1);
    }

    onChange(digits, country);
  };

  const selectCountry = (c: CountryEntry) => {
    onChange(value, c.iso);
    setDropdownOpen(false);
    setSearch('');
  };

  const displayError = error || validationError;

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex gap-2" dir="ltr">
        {/* Country selector */}
        <div className="relative">
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled}
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="h-10 px-2.5 rounded-md border border-input bg-background text-sm flex items-center gap-1.5 hover:bg-accent/50 transition-colors min-w-[100px] disabled:opacity-50"
          >
            <span className="text-base">{selectedCountry.flag}</span>
            <span className="text-muted-foreground font-mono text-xs">{selectedCountry.dial}</span>
            <svg
              className={cn('h-3 w-3 text-muted-foreground transition-transform ml-auto', dropdownOpen && 'rotate-180')}
              viewBox="0 0 12 12"
              fill="none"
            >
              <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>

          {dropdownOpen && (
            <div
              ref={dropdownRef}
              className="absolute z-50 top-full mt-1 left-0 w-64 bg-popover border border-border rounded-lg shadow-xl max-h-64 overflow-hidden"
            >
              <div className="p-2 border-b border-border">
                <input
                  type="text"
                  placeholder="بحث..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-transparent text-sm px-2 py-1.5 outline-none placeholder:text-muted-foreground"
                  dir="rtl"
                  autoFocus
                />
              </div>
              <div className="overflow-y-auto max-h-48">
                {filtered.map((c) => (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => selectCountry(c)}
                    className={cn(
                      'w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent/50 transition-colors',
                      c.iso === country && 'bg-accent text-accent-foreground',
                    )}
                    dir="rtl"
                  >
                    <span className="text-base">{c.flag}</span>
                    <span className="flex-1 text-right">{c.nameAr}</span>
                    <span className="font-mono text-xs text-muted-foreground">{c.dial}</span>
                  </button>
                ))}
                {filtered.length === 0 && (
                  <p className="text-center text-sm text-muted-foreground py-4">لا توجد نتائج</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Phone input */}
        <Input
          type="tel"
          inputMode="numeric"
          placeholder={placeholder}
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
          className="flex-1"
          disabled={disabled}
          dir="ltr"
        />
      </div>
      {displayError && <p className="text-xs text-destructive">{displayError}</p>}
      {children}
    </div>
  );
};

export default PhoneInput;
export { COUNTRIES };
