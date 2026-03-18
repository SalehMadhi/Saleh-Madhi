/**
 * MatchesUpsell.tsx
 * عناصر تسويقية أنيقة في صفحة مباريات اليوم
 * المبدأ: لا إزعاج — العميل يتصفح المباريات براحة
 * والعروض تظهر بشكل طبيعي كجزء من الصفحة
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCustomer } from '@/contexts/CustomerContext';

/* ── Types ── */
interface MatchInfo {
  homeTeam: string;
  awayTeam: string;
  homeLogo: string;
  awayLogo: string;
  time: string;
  league: string;
}

/* ── Shared CTA Button ── */
const CTAButton = ({
  label,
  onClick,
  size = 'md',
}: {
  label: string;
  onClick: () => void;
  size?: 'sm' | 'md';
}) => (
  <button
    onClick={onClick}
    className={`font-display font-bold text-white border-none cursor-pointer whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 shrink-0 ${
      size === 'sm'
        ? 'text-xs rounded-lg px-3.5 py-1.5'
        : 'text-[13px] rounded-[10px] px-5 py-2.5'
    }`}
    style={{
      background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))',
      boxShadow: '0 4px 14px hsl(var(--primary) / 0.35)',
    }}
  >
    {label}
  </button>
);

/* ══════════════════════════════════════════
   COMPONENT 1: MatchPromo
   نص تسويقي أنيق داخل صفحة تفاصيل المباراة
   يتغير حسب الدوري أو حالة المباراة
   ══════════════════════════════════════════ */
interface MatchPromoProps {
  leagueId?: number;
  homeTeam?: string;
  awayTeam?: string;
  status?: string;
}

const promoVariants: Record<string, { title: string; subtitle: string }> = {
  // الدوري السعودي
  'saudi': {
    title: '🏟️ لا تفوّت أجواء الدوري السعودي بجودة <span class="text-primary">4K</span>',
    subtitle: 'تابع فريقك المفضل مباشرة بدون تقطيع',
  },
  // دوري أبطال أوروبا
  'ucl': {
    title: '🌟 ليالي الأبطال تستحق جودة <span class="text-primary">4K</span>',
    subtitle: 'كل مباريات دوري أبطال أوروبا على فليكس برو',
  },
  // الدوري الإنجليزي
  'epl': {
    title: '⚡ البريميرليغ بأعلى جودة <span class="text-primary">4K</span>',
    subtitle: 'شاهد أقوى دوري في العالم بدون انقطاع',
  },
  // الدوري الإسباني
  'laliga': {
    title: '🔥 الليغا الإسبانية بجودة <span class="text-primary">4K</span> خرافية',
    subtitle: 'إل كلاسيكو وكل المباريات الكبرى على فليكس برو',
  },
  // مباراة مباشرة
  'live': {
    title: '🔴 المباراة بدأت! شاهدها الآن بجودة <span class="text-primary">4K</span>',
    subtitle: 'اشترك وتابع اللحظات الحاسمة بدون تأخير',
  },
  // افتراضي
  'default': {
    title: '📺 شاهد هذه المباراة بجودة <span class="text-primary">4K</span> بدون تقطيع',
    subtitle: 'فليكس برو — أكثر من 14,000 قناة',
  },
};

// Saudi league IDs in API-Football
const SAUDI_LEAGUES = [307, 308, 309, 310, 311, 553];
const UCL_LEAGUES = [2, 3, 848];
const EPL_LEAGUES = [39];
const LALIGA_LEAGUES = [140];

function getPromoVariant(leagueId?: number, status?: string): { title: string; subtitle: string } {
  if (status && ['1H', '2H', 'ET', 'P', 'HT'].includes(status)) return promoVariants['live'];
  if (leagueId) {
    if (SAUDI_LEAGUES.includes(leagueId)) return promoVariants['saudi'];
    if (UCL_LEAGUES.includes(leagueId)) return promoVariants['ucl'];
    if (EPL_LEAGUES.includes(leagueId)) return promoVariants['epl'];
    if (LALIGA_LEAGUES.includes(leagueId)) return promoVariants['laliga'];
  }
  return promoVariants['default'];
}

export function MatchPromo({ leagueId, homeTeam, awayTeam, status }: MatchPromoProps) {
  const navigate = useNavigate();
  const { subscriptions } = useCustomer();
  const isSubscribed = subscriptions.length > 0;

  if (isSubscribed) return null;

  const variant = getPromoVariant(leagueId, status);

  return (
    <div
      onClick={() => navigate('/pricing')}
      className="mx-4 -mt-1 mb-1 cursor-pointer group"
    >
      <div
        className="relative overflow-hidden rounded-xl px-4 py-3 text-center transition-all duration-300 group-hover:scale-[1.01]"
        style={{
          background: 'linear-gradient(135deg, hsl(var(--primary) / 0.08) 0%, hsl(var(--accent) / 0.12) 100%)',
          border: '1px solid hsl(var(--primary) / 0.15)',
        }}
      >
        {/* Decorative glow */}
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          style={{
            background: 'radial-gradient(circle at center, hsl(var(--primary) / 0.08) 0%, transparent 70%)',
          }}
        />
        <p
          className="relative font-display text-[12px] font-bold text-foreground leading-relaxed"
          dangerouslySetInnerHTML={{ __html: variant.title }}
        />
        <p className="relative font-body text-[10px] text-muted-foreground mt-0.5">
          {variant.subtitle} • اشترك بـ <span className="font-bold text-primary">39 ر.س</span>
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   COMPONENT 2: LeagueBanner
   شريط رفيع بين الدوريات — يظهر مرة كل 3 دوريات
   ══════════════════════════════════════════ */
export function LeagueBanner() {
  const navigate = useNavigate();
  const { subscriptions } = useCustomer();
  const isSubscribed = subscriptions.length > 0;
  const [dismissed, setDismissed] = useState(false);

  if (isSubscribed || dismissed) return null;

  return (
    <div
      className="rounded-xl overflow-hidden border shadow-sm mb-0"
      style={{
        background: 'linear-gradient(135deg, hsl(var(--card)) 0%, hsl(var(--muted)) 100%)',
        borderColor: 'hsl(var(--primary) / 0.2)',
        padding: '14px 18px',
        direction: 'rtl',
      }}
    >
      <div className="flex items-center justify-between flex-wrap gap-3">
        {/* النص */}
        <div className="flex-1 min-w-0">
          <p className="font-display text-[13px] font-bold text-foreground mb-0.5">
            شاهد كل المباريات بجودة 4K
          </p>
          <p className="font-body text-[11px] text-muted-foreground">
            فليكس برو — أكثر من 14,000 قناة بدعم عربي 100%
          </p>
          <p className="font-display text-[12px] text-primary font-bold mt-1">
            اشترك بـ 39 ر.س
          </p>
        </div>

        {/* الأزرار */}
        <div className="flex items-center gap-2 shrink-0">
          <CTAButton
            label="اشترك الآن"
            onClick={() => navigate('/pricing')}
            size="sm"
          />
          <button
            onClick={(e) => { e.stopPropagation(); setDismissed(true); }}
            className="bg-transparent border-none text-muted-foreground cursor-pointer text-base p-0.5 leading-none transition-colors hover:text-foreground"
            title="إغلاق"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   COMPONENT 3: MatchCountdown
   عداد تنازلي للمباراة القادمة + CTA
   يظهر فقط إذا كانت هناك مباراة خلال أقل من ساعتين
   ══════════════════════════════════════════ */
export function MatchCountdown({ match }: { match: MatchInfo }) {
  const navigate = useNavigate();
  const { subscriptions } = useCustomer();
  const isSubscribed = subscriptions.length > 0;

  const [timeLeft, setTimeLeft] = useState({ h: '00', m: '00', s: '00' });
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const target = new Date();
    const [hours, minutes] = match.time.split(':').map(Number);
    target.setHours(hours, minutes, 0, 0);

    const update = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        setExpired(true);
        return;
      }
      const totalSeconds = Math.floor(diff / 1000);
      const h = Math.floor(totalSeconds / 3600);
      const m = Math.floor((totalSeconds % 3600) / 60);
      const s = totalSeconds % 60;
      setTimeLeft({
        h: String(h).padStart(2, '0'),
        m: String(m).padStart(2, '0'),
        s: String(s).padStart(2, '0'),
      });
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [match.time]);

  if (isSubscribed || expired) return null;

  return (
    <div
      className="rounded-xl overflow-hidden border shadow-sm"
      style={{
        background: 'linear-gradient(135deg, hsl(var(--card)) 0%, hsl(var(--muted)) 100%)',
        borderColor: 'hsl(var(--primary) / 0.2)',
        padding: '14px 18px',
        marginBottom: '12px',
        direction: 'rtl',
      }}
    >
      <div className="flex items-center justify-between flex-wrap gap-3">
        {/* معلومات المباراة */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <img
              src={match.homeLogo}
              alt={match.homeTeam}
              className="w-7 h-7 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
            <span className="text-[13px] text-muted-foreground font-semibold">{match.homeTeam}</span>
          </div>
          <span className="text-[11px] text-muted-foreground font-bold">VS</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] text-muted-foreground font-semibold">{match.awayTeam}</span>
            <img
              src={match.awayLogo}
              alt={match.awayTeam}
              className="w-7 h-7 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          </div>
        </div>

        {/* العداد التنازلي */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">تبدأ بعد</span>
          <div className="flex items-center gap-1">
            {[timeLeft.h, timeLeft.m, timeLeft.s].map((unit, i) => (
              <span key={i} className="flex items-center gap-1">
                <span
                  className="font-display text-sm font-bold text-primary rounded-md px-1.5 py-0.5"
                  style={{ background: 'hsl(var(--primary) / 0.1)' }}
                >
                  {unit}
                </span>
                {i < 2 && <span className="text-muted-foreground text-xs font-bold">:</span>}
              </span>
            ))}
          </div>
          <CTAButton
            label="شاهد بـ 4K"
            onClick={() => navigate('/pricing')}
            size="sm"
          />
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   COMPONENT 4: EndOfPageCard
   بطاقة في نهاية الصفحة — بعد آخر LeagueBlock
   تظهر عندما يصل العميل لنهاية الصفحة
   ══════════════════════════════════════════ */
export function EndOfPageCard() {
  const navigate = useNavigate();
  const { subscriptions } = useCustomer();
  const isSubscribed = subscriptions.length > 0;

  if (isSubscribed) return null;

  const plans = [
    { label: 'شهر', price: '39' },
    { label: '3 أشهر', price: '69' },
    { label: '6 أشهر', price: '99' },
    { label: 'سنة', price: '149' },
  ];

  return (
    <div
      className="rounded-xl overflow-hidden border shadow-md"
      style={{
        background: 'linear-gradient(135deg, hsl(var(--card)) 0%, hsl(var(--muted)) 100%)',
        borderColor: 'hsl(var(--primary) / 0.2)',
        padding: '20px',
        direction: 'rtl',
      }}
    >
      {/* العنوان */}
      <p className="font-display text-[15px] font-bold text-center text-foreground mb-1">
        لا تكتفِ بمتابعة النتائج
      </p>
      <p className="font-body text-[12px] text-center text-muted-foreground mb-4">
        شاهد كل هذه المباريات بجودة 4K بدون تقطيع
        <br />
        فليكس برو — أكثر من 14,000 قناة بدعم عربي 100%
      </p>

      {/* الباقات المختصرة */}
      <div className="flex justify-center gap-2.5 flex-wrap mb-5">
        {plans.map((p) => (
          <div
            key={p.label}
            onClick={() => navigate('/pricing')}
            className="rounded-[10px] px-4 py-2 cursor-pointer transition-all duration-200 text-center hover:border-primary/30 hover:bg-primary/10"
            style={{
              background: 'hsl(var(--foreground) / 0.04)',
              border: '1px solid hsl(var(--foreground) / 0.08)',
            }}
          >
            <div className="font-display text-base font-black text-primary">{p.price}</div>
            <div className="font-body text-[10px] text-muted-foreground">ر.س / {p.label}</div>
          </div>
        ))}
      </div>

      {/* زر CTA رئيسي */}
      <div className="flex justify-center">
        <CTAButton
          label="🚀 اختر باقتك — ابدأ المشاهدة فوراً"
          onClick={() => navigate('/pricing')}
        />
      </div>

      <div className="text-center mt-3">
        <span className="font-body text-[11px] text-muted-foreground">
          دعم عربي 📞&nbsp;&nbsp;تفعيل فوري ⚡&nbsp;&nbsp;دفع آمن 🔒
        </span>
      </div>
    </div>
  );
}
