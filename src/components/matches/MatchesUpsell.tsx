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
   COMPONENT 1: WatchBadge
   شارة صغيرة "📺 4K" بجانب كل مباراة
   يظهر فقط لغير المشتركين
   ══════════════════════════════════════════ */
export function WatchBadge() {
  const navigate = useNavigate();
  const { subscriptions } = useCustomer();
  const isSubscribed = subscriptions.length > 0;

  if (isSubscribed) return null;

  return (
    <div
      onClick={() => navigate('/pricing')}
      title="شاهد بجودة 4K على فليكس برو"
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 cursor-pointer transition-all duration-200 shrink-0 hover:bg-primary/15 hover:border-primary/40"
      style={{
        background: 'hsl(var(--primary) / 0.1)',
        border: '1px solid hsl(var(--primary) / 0.2)',
      }}
    >
      <span className="text-[11px]">📺</span>
      <span className="text-[11px] font-bold text-primary">4K</span>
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
            اشترك من 39 ر.س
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
