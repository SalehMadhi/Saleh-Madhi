import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2, Save, Megaphone, Eye, EyeOff, Timer, LayoutList, CreditCard } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface AdSettings {
  ads_enabled: boolean;
  countdown_enabled: boolean;
  league_banner_enabled: boolean;
  end_card_enabled: boolean;
  promo_title: string;
  promo_subtitle: string;
  cta_text: string;
  cta_link: string;
  countdown_cta_text: string;
  end_card_title: string;
  end_card_subtitle: string;
  end_card_cta: string;
  ticker_promo_text: string;
  price_display: string;
}

const PROMO_TITLE_OPTIONS = [
  'شاهد كل المباريات بجودة 4K',
  'لا تفوّت ولا مباراة مع فليكس برو',
  'كل الدوريات العالمية في مكان واحد',
  'جودة 4K بدون تقطيع — جرّب الآن',
  'اشترك وتابع أقوى المباريات مباشرة',
];

const PROMO_SUBTITLE_OPTIONS = [
  'فليكس برو — أكثر من 14,000 قناة بدعم عربي 100%',
  'بث مباشر بدون تأخير أو تقطيع',
  'أكثر من 14,000 قناة عربية وعالمية',
  'جميع القنوات الرياضية العربية والعالمية',
  'تفعيل فوري — ادفع وشاهد خلال دقيقة',
];

const CTA_OPTIONS = [
  'اشترك الآن',
  'جرّب مجاناً',
  'شاهد بـ 4K',
  'ابدأ المشاهدة',
  'اطلب اشتراكك',
];

const END_CARD_TITLE_OPTIONS = [
  'لا تكتفِ بمتابعة النتائج',
  'شاهد المباريات بجودة 4K',
  'لا تفوّت الأكشن — اشترك الآن',
  'كل المباريات في مكان واحد',
];

const END_CARD_CTA_OPTIONS = [
  '🚀 اختر باقتك — ابدأ المشاهدة فوراً',
  '⚡ اشترك الآن وشاهد كل المباريات',
  '🔥 ابدأ مشاهدتك بجودة 4K',
  '📺 جرّب فليكس برو مجاناً',
];

const TICKER_OPTIONS = [
  'تستطيع مشاهدة جميع المباريات على اشتراك فليكس برو ⚽',
  'اشترك في فليكس برو وتابع كل المباريات بجودة 4K 🔥',
  'فليكس برو — بث مباشر بدون تقطيع وبأعلى جودة 📺',
  'جميع الدوريات العالمية والعربية على فليكس برو ⭐',
];

const PRICE_OPTIONS = [
  '39 ر.س',
  '69 ر.س / 3 أشهر',
  '99 ر.س / 6 أشهر',
  '149 ر.س / سنة',
  'ابتداءً من 39 ر.س',
];

const CTA_LINK_OPTIONS = [
  { value: '/pricing', label: 'صفحة الباقات' },
  { value: '/checkout', label: 'صفحة الدفع' },
  { value: '/free-trial', label: 'التجربة المجانية' },
];

export default function AdminMatchAds() {
  const [settings, setSettings] = useState<AdSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('match_ad_settings')
        .select('*')
        .eq('id', 1)
        .single();
      if (error) throw error;
      setSettings(data as any);
    } catch {
      toast.error('فشل تحميل إعدادات الإعلانات');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('match_ad_settings')
        .update({ ...settings, updated_at: new Date().toISOString() })
        .eq('id', 1);
      if (error) throw error;
      toast.success('تم حفظ إعدادات الإعلانات ✅');
    } catch {
      toast.error('فشل الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const update = <K extends keyof AdSettings>(key: K, value: AdSettings[K]) => {
    setSettings(prev => prev ? { ...prev, [key]: value } : prev);
  };

  if (loading || !settings) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Master toggle */}
      <Card>
        <CardContent className="py-4 px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Megaphone className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-bold text-sm">الإعلانات التسويقية</h3>
                <p className="text-[11px] text-muted-foreground">تفعيل / إيقاف جميع الإعلانات</p>
              </div>
            </div>
            <Switch checked={settings.ads_enabled} onCheckedChange={v => update('ads_enabled', v)} />
          </div>
        </CardContent>
      </Card>

      {settings.ads_enabled && (
        <>
          {/* Individual toggles */}
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm flex items-center gap-2">
                <Eye className="h-4 w-4" /> التحكم بالعناصر
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-3">
              <ToggleRow label="العداد التنازلي" desc="يظهر عند اقتراب موعد مباراة" icon={<Timer className="h-4 w-4" />} checked={settings.countdown_enabled} onChange={v => update('countdown_enabled', v)} />
              <ToggleRow label="شريط الدوريات" desc="يظهر بين كل 3 دوريات" icon={<LayoutList className="h-4 w-4" />} checked={settings.league_banner_enabled} onChange={v => update('league_banner_enabled', v)} />
              <ToggleRow label="بطاقة نهاية الصفحة" desc="تظهر بعد آخر دوري" icon={<CreditCard className="h-4 w-4" />} checked={settings.end_card_enabled} onChange={v => update('end_card_enabled', v)} />
            </CardContent>
          </Card>

          {/* Text customization */}
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">نصوص الإعلانات</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-4">
              <SelectField label="العنوان الرئيسي" value={settings.promo_title} options={PROMO_TITLE_OPTIONS} onChange={v => update('promo_title', v)} />
              <SelectField label="العنوان الفرعي" value={settings.promo_subtitle} options={PROMO_SUBTITLE_OPTIONS} onChange={v => update('promo_subtitle', v)} />
              <SelectField label="نص زر الإجراء" value={settings.cta_text} options={CTA_OPTIONS} onChange={v => update('cta_text', v)} />
              <SelectField label="رابط الزر" value={settings.cta_link} options={CTA_LINK_OPTIONS.map(o => o.value)} labels={CTA_LINK_OPTIONS.map(o => o.label)} onChange={v => update('cta_link', v)} />
              <SelectField label="السعر المعروض" value={settings.price_display} options={PRICE_OPTIONS} onChange={v => update('price_display', v)} />
            </CardContent>
          </Card>

          {/* Countdown settings */}
          {settings.countdown_enabled && (
            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Timer className="h-4 w-4" /> العداد التنازلي
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-4">
                <SelectField label="نص زر العداد" value={settings.countdown_cta_text} options={CTA_OPTIONS} onChange={v => update('countdown_cta_text', v)} />
              </CardContent>
            </Card>
          )}

          {/* End card settings */}
          {settings.end_card_enabled && (
            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CreditCard className="h-4 w-4" /> بطاقة نهاية الصفحة
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-4">
                <SelectField label="عنوان البطاقة" value={settings.end_card_title} options={END_CARD_TITLE_OPTIONS} onChange={v => update('end_card_title', v)} />
                <InputField label="العنوان الفرعي" value={settings.end_card_subtitle} onChange={v => update('end_card_subtitle', v)} />
                <SelectField label="نص زر البطاقة" value={settings.end_card_cta} options={END_CARD_CTA_OPTIONS} onChange={v => update('end_card_cta', v)} />
              </CardContent>
            </Card>
          )}

          {/* Ticker */}
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">الشريط المتحرك</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <SelectField label="نص الشريط الترويجي" value={settings.ticker_promo_text} options={TICKER_OPTIONS} onChange={v => update('ticker_promo_text', v)} />
            </CardContent>
          </Card>
        </>
      )}

      {/* Save */}
      <Button onClick={handleSave} disabled={saving} className="w-full h-10 gap-2">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        حفظ إعدادات الإعلانات
      </Button>
    </div>
  );
}

/* ── Helper Components ── */
function ToggleRow({ label, desc, icon, checked, onChange }: { label: string; desc: string; icon: React.ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-1">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <div>
          <p className="text-xs font-semibold">{label}</p>
          <p className="text-[10px] text-muted-foreground">{desc}</p>
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function SelectField({ label, value, options, labels, onChange }: { label: string; value: string; options: string[]; labels?: string[]; onChange: (v: string) => void }) {
  // If current value not in options, add it
  const allOptions = options.includes(value) ? options : [value, ...options];
  const allLabels = labels ? (options.includes(value) ? labels : [value, ...labels]) : undefined;

  return (
    <div>
      <label className="text-[11px] text-muted-foreground mb-1 block">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {allOptions.map((opt, i) => (
            <SelectItem key={opt} value={opt} className="text-xs">
              {allLabels ? allLabels[i] : opt}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function InputField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-[11px] text-muted-foreground mb-1 block">{label}</label>
      <Input value={value} onChange={e => onChange(e.target.value)} className="h-9 text-xs" />
    </div>
  );
}
