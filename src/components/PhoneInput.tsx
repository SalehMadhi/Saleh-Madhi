import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { normalizePhone } from '@/utils/normalizePhone';
import { cn } from '@/lib/utils';

interface CountryEntry {
  iso: string;
  flag: string;
  dial: string;
  nameAr: string;
}

const COUNTRIES: CountryEntry[] = [
  { iso: 'SA', flag: '🇸🇦', dial: '+966', nameAr: 'السعودية' },
  { iso: 'AE', flag: '🇦🇪', dial: '+971', nameAr: 'الإمارات' },
  { iso: 'KW', flag: '🇰🇼', dial: '+965', nameAr: 'الكويت' },
  { iso: 'QA', flag: '🇶🇦', dial: '+974', nameAr: 'قطر' },
  { iso: 'BH', flag: '🇧🇭', dial: '+973', nameAr: 'البحرين' },
  { iso: 'OM', flag: '🇴🇲', dial: '+968', nameAr: 'عُمان' },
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
  safariSafe?: boolean;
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
  safariSafe = false,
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
    let digits = raw.replace(/[^\d]/g, '');

    const dialDigits = selectedCountry.dial.replace('+', '');
    if (digits.startsWith(dialDigits) && digits.length > dialDigits.length + 4) {
      digits = digits.slice(dialDigits.length);
    }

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
  const selectorClassName = safariSafe
    ? 'h-11 min-w-[100px] rounded-md border border-input bg-background px-2.5 text-base flex items-center gap-1.5 disabled:opacity-50'
    : 'h-10 min-w-[100px] rounded-md border border-input bg-background px-2.5 text-sm flex items-center gap-1.5 transition-colors hover:bg-accent/50 disabled:opacity-50';

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex gap-2" dir="ltr">
        <div className="relative">
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled}
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className={selectorClassName}
          >
            <span className="text-base">{selectedCountry.flag}</span>
            <span className="font-mono text-xs text-muted-foreground">{selectedCountry.dial}</span>
            <svg
              className={cn('ml-auto h-3 w-3 text-muted-foreground transition-transform', dropdownOpen && 'rotate-180')}
              viewBox="0 0 12 12"
              fill="none"
            >
              <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>

          {dropdownOpen && (
            <div
              ref={dropdownRef}
              className="absolute left-0 top-full z-50 mt-1 max-h-64 w-64 overflow-hidden rounded-lg border border-border bg-popover shadow-xl"
            >
              <div className="border-b border-border p-2">
                <input
                  type="text"
                  placeholder="بحث..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-transparent px-2 py-1.5 text-base outline-none placeholder:text-muted-foreground"
                  dir="rtl"
                  autoFocus={!safariSafe}
                />
              </div>
              <div className="max-h-48 overflow-y-auto">
                {filtered.map((c) => (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => selectCountry(c)}
                    className={cn(
                      'flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-accent/50',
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
                  <p className="py-4 text-center text-sm text-muted-foreground">لا توجد نتائج</p>
                )}
              </div>
            </div>
          )}
        </div>

        <Input
          type="tel"
          inputMode="numeric"
          placeholder={placeholder}
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
          className="flex-1 text-base md:text-base"
          disabled={disabled}
          dir="ltr"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      </div>
      {displayError && <p className="text-xs text-destructive">{displayError}</p>}
      {children}
    </div>
  );
};

export default PhoneInput;
export { COUNTRIES };
