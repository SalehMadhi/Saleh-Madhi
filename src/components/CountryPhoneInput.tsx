import React, { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface CountryCode {
  code: string;
  flag: string;
  name: string;
  nameAr: string;
}

// Comprehensive list of world countries sorted by region priority (Gulf → Arab → rest)
export const ALL_COUNTRY_CODES: CountryCode[] = [
  // Gulf
  { code: '+966', flag: '🇸🇦', name: 'Saudi Arabia', nameAr: 'السعودية' },
  { code: '+971', flag: '🇦🇪', name: 'UAE', nameAr: 'الإمارات' },
  { code: '+965', flag: '🇰🇼', name: 'Kuwait', nameAr: 'الكويت' },
  { code: '+973', flag: '🇧🇭', name: 'Bahrain', nameAr: 'البحرين' },
  { code: '+968', flag: '🇴🇲', name: 'Oman', nameAr: 'عُمان' },
  { code: '+974', flag: '🇶🇦', name: 'Qatar', nameAr: 'قطر' },
  // Arab - Levant
  { code: '+962', flag: '🇯🇴', name: 'Jordan', nameAr: 'الأردن' },
  { code: '+964', flag: '🇮🇶', name: 'Iraq', nameAr: 'العراق' },
  { code: '+963', flag: '🇸🇾', name: 'Syria', nameAr: 'سوريا' },
  { code: '+961', flag: '🇱🇧', name: 'Lebanon', nameAr: 'لبنان' },
  { code: '+970', flag: '🇵🇸', name: 'Palestine', nameAr: 'فلسطين' },
  // Arab - Africa
  { code: '+20', flag: '🇪🇬', name: 'Egypt', nameAr: 'مصر' },
  { code: '+249', flag: '🇸🇩', name: 'Sudan', nameAr: 'السودان' },
  { code: '+218', flag: '🇱🇾', name: 'Libya', nameAr: 'ليبيا' },
  { code: '+216', flag: '🇹🇳', name: 'Tunisia', nameAr: 'تونس' },
  { code: '+213', flag: '🇩🇿', name: 'Algeria', nameAr: 'الجزائر' },
  { code: '+212', flag: '🇲🇦', name: 'Morocco', nameAr: 'المغرب' },
  { code: '+222', flag: '🇲🇷', name: 'Mauritania', nameAr: 'موريتانيا' },
  { code: '+252', flag: '🇸🇴', name: 'Somalia', nameAr: 'الصومال' },
  { code: '+253', flag: '🇩🇯', name: 'Djibouti', nameAr: 'جيبوتي' },
  { code: '+269', flag: '🇰🇲', name: 'Comoros', nameAr: 'جزر القمر' },
  { code: '+967', flag: '🇾🇪', name: 'Yemen', nameAr: 'اليمن' },
  // Turkey & Iran
  { code: '+90', flag: '🇹🇷', name: 'Turkey', nameAr: 'تركيا' },
  { code: '+98', flag: '🇮🇷', name: 'Iran', nameAr: 'إيران' },
  // South Asia
  { code: '+92', flag: '🇵🇰', name: 'Pakistan', nameAr: 'باكستان' },
  { code: '+91', flag: '🇮🇳', name: 'India', nameAr: 'الهند' },
  { code: '+880', flag: '🇧🇩', name: 'Bangladesh', nameAr: 'بنغلاديش' },
  { code: '+94', flag: '🇱🇰', name: 'Sri Lanka', nameAr: 'سريلانكا' },
  { code: '+977', flag: '🇳🇵', name: 'Nepal', nameAr: 'نيبال' },
  { code: '+93', flag: '🇦🇫', name: 'Afghanistan', nameAr: 'أفغانستان' },
  // Southeast Asia
  { code: '+62', flag: '🇮🇩', name: 'Indonesia', nameAr: 'إندونيسيا' },
  { code: '+60', flag: '🇲🇾', name: 'Malaysia', nameAr: 'ماليزيا' },
  { code: '+63', flag: '🇵🇭', name: 'Philippines', nameAr: 'الفلبين' },
  { code: '+66', flag: '🇹🇭', name: 'Thailand', nameAr: 'تايلاند' },
  { code: '+84', flag: '🇻🇳', name: 'Vietnam', nameAr: 'فيتنام' },
  { code: '+65', flag: '🇸🇬', name: 'Singapore', nameAr: 'سنغافورة' },
  // East Asia
  { code: '+86', flag: '🇨🇳', name: 'China', nameAr: 'الصين' },
  { code: '+81', flag: '🇯🇵', name: 'Japan', nameAr: 'اليابان' },
  { code: '+82', flag: '🇰🇷', name: 'South Korea', nameAr: 'كوريا الجنوبية' },
  // Europe
  { code: '+44', flag: '🇬🇧', name: 'United Kingdom', nameAr: 'بريطانيا' },
  { code: '+33', flag: '🇫🇷', name: 'France', nameAr: 'فرنسا' },
  { code: '+49', flag: '🇩🇪', name: 'Germany', nameAr: 'ألمانيا' },
  { code: '+39', flag: '🇮🇹', name: 'Italy', nameAr: 'إيطاليا' },
  { code: '+34', flag: '🇪🇸', name: 'Spain', nameAr: 'إسبانيا' },
  { code: '+31', flag: '🇳🇱', name: 'Netherlands', nameAr: 'هولندا' },
  { code: '+32', flag: '🇧🇪', name: 'Belgium', nameAr: 'بلجيكا' },
  { code: '+46', flag: '🇸🇪', name: 'Sweden', nameAr: 'السويد' },
  { code: '+47', flag: '🇳🇴', name: 'Norway', nameAr: 'النرويج' },
  { code: '+45', flag: '🇩🇰', name: 'Denmark', nameAr: 'الدنمارك' },
  { code: '+358', flag: '🇫🇮', name: 'Finland', nameAr: 'فنلندا' },
  { code: '+41', flag: '🇨🇭', name: 'Switzerland', nameAr: 'سويسرا' },
  { code: '+43', flag: '🇦🇹', name: 'Austria', nameAr: 'النمسا' },
  { code: '+48', flag: '🇵🇱', name: 'Poland', nameAr: 'بولندا' },
  { code: '+30', flag: '🇬🇷', name: 'Greece', nameAr: 'اليونان' },
  { code: '+351', flag: '🇵🇹', name: 'Portugal', nameAr: 'البرتغال' },
  { code: '+353', flag: '🇮🇪', name: 'Ireland', nameAr: 'أيرلندا' },
  { code: '+420', flag: '🇨🇿', name: 'Czech Republic', nameAr: 'التشيك' },
  { code: '+36', flag: '🇭🇺', name: 'Hungary', nameAr: 'المجر' },
  { code: '+40', flag: '🇷🇴', name: 'Romania', nameAr: 'رومانيا' },
  { code: '+380', flag: '🇺🇦', name: 'Ukraine', nameAr: 'أوكرانيا' },
  { code: '+7', flag: '🇷🇺', name: 'Russia', nameAr: 'روسيا' },
  // Americas
  { code: '+1', flag: '🇺🇸', name: 'USA / Canada', nameAr: 'أمريكا / كندا' },
  { code: '+52', flag: '🇲🇽', name: 'Mexico', nameAr: 'المكسيك' },
  { code: '+55', flag: '🇧🇷', name: 'Brazil', nameAr: 'البرازيل' },
  { code: '+54', flag: '🇦🇷', name: 'Argentina', nameAr: 'الأرجنتين' },
  { code: '+57', flag: '🇨🇴', name: 'Colombia', nameAr: 'كولومبيا' },
  { code: '+56', flag: '🇨🇱', name: 'Chile', nameAr: 'تشيلي' },
  { code: '+51', flag: '🇵🇪', name: 'Peru', nameAr: 'بيرو' },
  { code: '+58', flag: '🇻🇪', name: 'Venezuela', nameAr: 'فنزويلا' },
  // Africa (non-Arab)
  { code: '+234', flag: '🇳🇬', name: 'Nigeria', nameAr: 'نيجيريا' },
  { code: '+27', flag: '🇿🇦', name: 'South Africa', nameAr: 'جنوب أفريقيا' },
  { code: '+254', flag: '🇰🇪', name: 'Kenya', nameAr: 'كينيا' },
  { code: '+233', flag: '🇬🇭', name: 'Ghana', nameAr: 'غانا' },
  { code: '+255', flag: '🇹🇿', name: 'Tanzania', nameAr: 'تنزانيا' },
  { code: '+251', flag: '🇪🇹', name: 'Ethiopia', nameAr: 'إثيوبيا' },
  { code: '+256', flag: '🇺🇬', name: 'Uganda', nameAr: 'أوغندا' },
  { code: '+237', flag: '🇨🇲', name: 'Cameroon', nameAr: 'الكاميرون' },
  { code: '+225', flag: '🇨🇮', name: "Côte d'Ivoire", nameAr: 'ساحل العاج' },
  { code: '+221', flag: '🇸🇳', name: 'Senegal', nameAr: 'السنغال' },
  // Oceania
  { code: '+61', flag: '🇦🇺', name: 'Australia', nameAr: 'أستراليا' },
  { code: '+64', flag: '🇳🇿', name: 'New Zealand', nameAr: 'نيوزيلندا' },
];

interface CountryPhoneInputProps {
  phone: string;
  onPhoneChange: (phone: string) => void;
  countryCode: string;
  onCountryCodeChange: (code: string) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
  /** Additional content below the input */
  children?: React.ReactNode;
}

const CountryPhoneInput: React.FC<CountryPhoneInputProps> = ({
  phone,
  onPhoneChange,
  countryCode,
  onCountryCodeChange,
  placeholder = 'رقم الواتس',
  error,
  disabled,
  className,
  children,
}) => {
  const [search, setSearch] = useState('');

  const selectedCountry = useMemo(
    () => ALL_COUNTRY_CODES.find(c => c.code === countryCode) || ALL_COUNTRY_CODES[0],
    [countryCode]
  );

  return (
    <div className={className}>
      <div className="flex gap-2" dir="ltr">
        <Select value={countryCode} onValueChange={onCountryCodeChange} disabled={disabled}>
          <SelectTrigger className="w-[120px] shrink-0">
            <SelectValue>
              {selectedCountry.flag} {selectedCountry.code}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-[280px]">
            {ALL_COUNTRY_CODES.map(cc => (
              <SelectItem key={cc.code + cc.name} value={cc.code}>
                {cc.flag} {cc.code} {cc.nameAr}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="tel"
          placeholder={placeholder}
          value={phone}
          onChange={e => onPhoneChange(e.target.value)}
          className="flex-1"
          disabled={disabled}
          dir="ltr"
        />
      </div>
      {error && <p className="text-xs text-destructive mt-1">{error}</p>}
      {children}
    </div>
  );
};

export default CountryPhoneInput;
