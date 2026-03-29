import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Save, Megaphone, Eye, Timer, LayoutList, CreditCard, Target } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { showBottomToast } from '@/components/ui/BottomToast';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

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
  countdown_fixture_id: number | null;
  countdown_match_label: string | null;
}

interface MatchOption {
  fixtureId: number;
  label: string;
  time: string;
}

const PROMO_TITLE_OPTIONS = [
  'شاهد كل المباريات بجودة 4K',
  'لا تفوّت ولا مباراة مع فليكس برو',
  'كل الدوريات العالمية في مكان واحد',
  'جودة 4K بدون تقطيع — جرّب الآن',
  'اشترك وتابع أقوى المباريات مباشرة',
  'البث الأقوى في السعودية — فليكس برو',
  'شاهد مبارياتك المفضلة بدون إعلانات',
  'استمتع ببث مباشر بجودة سينمائية',
  'كل المباريات الكبيرة في شاشتك الآن',
  'لا تقطيع، لا تأخير — فقط فليكس برو',
  // الدوري السعودي
  'دوري روشن السعودي مباشر بجودة 4K 🏟️',
  'شاهد ديربي الرياض مباشرة على فليكس برو',
  'كلاسيكو السعودية — الهلال vs الاتحاد مباشر',
  'تابع الأهلي والنصر بأعلى جودة بث',
  'كل مباريات الدوري السعودي بدون تشفير',
  'شاهد نجوم الدوري السعودي — رونالدو، بنزيما، نيمار',
  'مباريات دوري روشن الحاسمة — لا تفوّتها',
  'ديربي جدة مباشر — الأهلي vs الاتحاد 🔥',
  // كأس العالم والبطولات الكبرى
  'كأس العالم للأندية مباشر على فليكس برو',
  'دوري أبطال أوروبا — كل المباريات مباشرة',
  'دوري أبطال آسيا — تابع أنديتنا السعودية',
  'الكلاسيكو — ريال مدريد vs برشلونة مباشر',
  'ليالي الأبطال الأوروبية بجودة لا مثيل لها',
  'الدوري الإنجليزي — كل الجولات مباشرة',
];

const PROMO_SUBTITLE_OPTIONS = [
  'فليكس برو — أكثر من 14,000 قناة بدعم عربي 100%',
  'بث مباشر بدون تأخير أو تقطيع',
  'أكثر من 14,000 قناة عربية وعالمية',
  'جميع القنوات الرياضية العربية والعالمية',
  'تفعيل فوري — ادفع وشاهد خلال دقيقة',
  'دعم فني 24/7 — نحن معك دائماً',
  'يدعم جميع الأجهزة: TV، جوال، كمبيوتر',
  'باقات تبدأ بـ 39 ريال فقط — اختر الأنسب لك',
  'بدون عقود — إلغاء في أي وقت',
  'أكثر من 50,000 فيلم ومسلسل حصري',
  // خاص بالدوري السعودي
  'SSC وجميع القنوات الرياضية السعودية متوفرة',
  'شاهد جميع مباريات دوري روشن بتعليق عربي',
  'بث مباشر لجميع ملاعب السعودية بدون تأخير',
  'قنوات SSC + beIN + كل القنوات الرياضية في مكان واحد',
  'تابع ترتيب الدوري السعودي وشاهد كل جولة مباشرة',
  'جودة بث تنافس الملعب — كأنك في المدرج الأول',
  'فليكس برو — الراعي الرسمي لمتعتك الرياضية ⚽',
];

const CTA_OPTIONS = [
  'اشترك الآن',
  'جرّب مجاناً',
  'شاهد بـ 4K',
  'ابدأ المشاهدة',
  'اطلب اشتراكك',
  'فعّل اشتراكك الآن',
  'احصل على العرض',
  'ابدأ تجربتك المجانية',
  'شاهد المباراة الآن',
  'لا تفوّت الديربي — اشترك',
  'تابع الدوري السعودي مباشر',
  'اشترك قبل صافرة البداية ⚽',
];

const END_CARD_TITLE_OPTIONS = [
  'لا تكتفِ بمتابعة النتائج',
  'شاهد المباريات بجودة 4K',
  'لا تفوّت الأكشن — اشترك الآن',
  'كل المباريات في مكان واحد',
  'شاهد بدل ما تقرأ — البث المباشر أحلى',
  'وش تنتظر؟ كل المباريات عندك',
  'حوّل متابعتك من النتائج إلى البث المباشر',
  // ديربيات ومباريات كبيرة
  'الديربي القادم — لا تشاهده من تويتر!',
  'المباراة انتهت؟ القادمة أقوى — اشترك الآن',
  'كل جولة أقوى من اللي قبلها — لا تطوفك',
  'شاهد الأهداف لحظة بلحظة مو بعد ساعة',
  'رونالدو، بنزيما، نيمار — شاهدهم مباشر',
];

const END_CARD_CTA_OPTIONS = [
  '🚀 اختر باقتك — ابدأ المشاهدة فوراً',
  '⚡ اشترك الآن وشاهد كل المباريات',
  '🔥 ابدأ مشاهدتك بجودة 4K',
  '📺 جرّب فليكس برو مجاناً',
  '🎯 عرض محدود — اشترك قبل المباراة',
  '💎 باقتك تنتظرك — فعّل الآن',
  '🏆 شاهد الديربي مباشر — اشترك بثوانٍ',
  '⚽ لا تفوّت الجولة القادمة — فعّل الآن',
  '🎉 عرض الدوري السعودي — اشترك بـ 39 ر.س',
];

const TICKER_OPTIONS = [
  'تستطيع مشاهدة جميع المباريات على اشتراك فليكس برو ⚽',
  'اشترك في فليكس برو وتابع كل المباريات بجودة 4K 🔥',
  'فليكس برو — بث مباشر بدون تقطيع وبأعلى جودة 📺',
  'جميع الدوريات العالمية والعربية على فليكس برو ⭐',
  'عرض خاص! اشترك اليوم واحصل على أفضل تجربة بث 🎉',
  'أكثر من 14,000 قناة — كلها بين يديك الآن 🌟',
  'فليكس برو — الخيار الأول للمشاهدة بدون حدود 🏆',
  // الدوري السعودي والمباريات الكبرى
  'دوري روشن السعودي — كل المباريات مباشرة على فليكس برو 🇸🇦',
  'ديربي الرياض القادم مباشر — لا تفوّته على فليكس برو 🏟️',
  'شاهد نجوم الدوري السعودي مباشرة بجودة 4K — رونالدو، بنزيما، نيمار ⭐',
  'مباريات الجولة القادمة من دوري روشن — اشترك الآن وشاهد مباشر 🔥',
  'كأس الملك مباشر على فليكس برو — كل الأدوار بدون تشفير 👑',
  'SSC وbeIN وجميع القنوات الرياضية — كلها في اشتراك واحد 📺',
  'دوري أبطال آسيا — شجّع أنديتنا السعودية مباشرة 🌏',
  'تابع ترتيب الدوري السعودي لحظة بلحظة مع فليكس برو 📊',
  'الكلاسيكو السعودي — الهلال والاتحاد مباشر بأعلى جودة ⚡',
  'فليكس برو — شريكك في كل مباراة من الدوري السعودي 🤝',
];

const PRICE_OPTIONS = [
  '39 ر.س',
  '79 ر.س / 3 أشهر',
  '99 ر.س / 6 أشهر',
  '149 ر.س / سنة',
  'اشترك بـ 39 ر.س فقط',
  'بـ 13 ر.س شهرياً فقط',
  '3 أشهر بـ 79 ر.س — أفضل قيمة',
  'سنة كاملة بـ 149 ر.س — وفّر 60%',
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
  const [matchOptions, setMatchOptions] = useState<MatchOption[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  useEffect(() => {
    loadSettings();
    loadTodayMatches();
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
      showBottomToast('فشل تحميل إعدادات الإعلانات');
    } finally {
      setLoading(false);
    }
  };

  const loadTodayMatches = async () => {
    setLoadingMatches(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/football-matches`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      if (data.groups) {
        const options: MatchOption[] = [];
        for (const group of data.groups) {
          for (const match of group.matches) {
            if (['NS', 'TBD', ''].includes(match.fixture.status.short)) {
              const time = new Date(match.fixture.date).toLocaleTimeString('ar-SA', {
                hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh', hour12: false,
              });
              options.push({
                fixtureId: match.fixture.id,
                label: `${match.teams.home.name} vs ${match.teams.away.name}`,
                time,
              });
            }
          }
        }
        setMatchOptions(options);
      }
    } catch {
      console.error('Failed to load matches for countdown selector');
    } finally {
      setLoadingMatches(false);
    }
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('match_ad_settings')
        .update({ ...settings, updated_at: new Date().toISOString() } as any)
        .eq('id', 1);
      if (error) throw error;
      showBottomToast('تم حفظ إعدادات الإعلانات ✅');
    } catch {
      showBottomToast('فشل الحفظ');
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
              <ToggleRow label="العداد التنازلي" desc="عداد تنازلي لمباراة مختارة" icon={<Timer className="h-4 w-4" />} checked={settings.countdown_enabled} onChange={v => update('countdown_enabled', v)} />
              <ToggleRow label="شريط الدوريات" desc="يظهر بين كل 3 دوريات" icon={<LayoutList className="h-4 w-4" />} checked={settings.league_banner_enabled} onChange={v => update('league_banner_enabled', v)} />
              <ToggleRow label="بطاقة نهاية الصفحة" desc="تظهر بعد آخر دوري" icon={<CreditCard className="h-4 w-4" />} checked={settings.end_card_enabled} onChange={v => update('end_card_enabled', v)} />
            </CardContent>
          </Card>

          {/* Countdown match selector */}
          {settings.countdown_enabled && (
            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Target className="h-4 w-4" /> اختيار مباراة العداد التنازلي
                </CardTitle>
                <p className="text-[10px] text-muted-foreground mt-1">
                  اختر المباراة التي تريد عرض العداد التنازلي لها (بغض النظر عن الوقت المتبقي)
                </p>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-3">
                {loadingMatches ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" /> جاري تحميل المباريات...
                  </div>
                ) : matchOptions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد مباريات قادمة اليوم</p>
                ) : (
                  <>
                    <Select
                      value={settings.countdown_fixture_id ? String(settings.countdown_fixture_id) : 'auto'}
                      onValueChange={(v) => {
                        if (v === 'auto') {
                          update('countdown_fixture_id', null);
                          update('countdown_match_label', null);
                        } else {
                          const id = parseInt(v);
                          const match = matchOptions.find(m => m.fixtureId === id);
                          update('countdown_fixture_id', id);
                          update('countdown_match_label', match?.label || null);
                        }
                      }}
                    >
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue placeholder="اختر مباراة" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto" className="text-xs">
                          🔄 تلقائي (أقرب مباراة خلال ساعتين)
                        </SelectItem>
                        {matchOptions.map(m => (
                          <SelectItem key={m.fixtureId} value={String(m.fixtureId)} className="text-xs">
                            {m.label} — {m.time}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {settings.countdown_fixture_id && (
                      <div className="text-[10px] text-primary bg-primary/5 rounded-lg px-3 py-2">
                        ✅ المباراة المختارة: {settings.countdown_match_label || 'غير معروف'}
                      </div>
                    )}
                  </>
                )}
                <SelectField label="نص زر العداد" value={settings.countdown_cta_text} options={CTA_OPTIONS} onChange={v => update('countdown_cta_text', v)} />
              </CardContent>
            </Card>
          )}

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
