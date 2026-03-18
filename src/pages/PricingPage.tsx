/**
 * PricingPage.tsx
 * صفحة الباقات — فليكس برو
 */
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StoreLayout from '@/components/store/StoreLayout';
import { supabase } from '@/integrations/supabase/client';
import { useCustomer } from '@/contexts/CustomerContext';

/* ── TYPES ── */
interface Plan {
  id: string;
  name: string;
  price: number;
  period: string;
  devices: number;
  features: string[];
  accentColor: string;
  badge?: { label: string; color: string };
}

interface Stat {
  value: string;
  label: string;
}

interface TrustBadge {
  icon: string;
  title: string;
  subtitle: string;
}

/* ── DATA ── */
const PLANS: Plan[] = [
  {
    id: 'monthly',
    name: 'شهر واحد',
    price: 39,
    period: 'شهر',
    devices: 1,
    accentColor: '#6366f1',
    features: [
      'أكثر من 14,000 قناة',
      '62,000 فيلم',
      '14,000 مسلسل',
      'جودة تصل لـ 4K',
      'بث ثابت بدون تقطيع',
      'جهاز واحد',
    ],
  },
  {
    id: 'quarterly',
    name: '3 أشهر',
    price: 69,
    period: '3 أشهر',
    devices: 1,
    accentColor: '#22c55e',
    badge: { label: 'الأكثر مبيعاً', color: '#22c55e' },
    features: [
      'أكثر من 14,000 قناة',
      '62,000 فيلم',
      '14,000 مسلسل',
      'جودة تصل لـ 4K',
      'بث ثابت بدون تقطيع',
      'جهاز واحد',
    ],
  },
  {
    id: 'semi',
    name: '6 أشهر',
    price: 99,
    period: '6 أشهر',
    devices: 1,
    accentColor: '#3b82f6',
    features: [
      'أكثر من 14,000 قناة',
      '62,000 فيلم',
      '14,000 مسلسل',
      'جودة تصل لـ 4K',
      'بث ثابت بدون تقطيع',
      'جهاز واحد',
    ],
  },
  {
    id: 'yearly',
    name: 'سنة كاملة',
    price: 149,
    period: 'سنة',
    devices: 2,
    accentColor: '#e8320c',
    badge: { label: 'عرض خاص', color: '#e8320c' },
    features: [
      'أكثر من 14,000 قناة',
      '62,000 فيلم',
      '14,000 مسلسل',
      'جودة تصل لـ 4K',
      'بث ثابت بدون تقطيع',
      'جهازان — عرض حصري',
    ],
  },
];

const STATS: Stat[] = [
  { value: '+14,000', label: 'قناة' },
  { value: '+62,000', label: 'فيلم' },
  { value: '+14,000', label: 'مسلسل' },
  { value: '4K', label: 'جودة' },
];

const TRUST_BADGES: TrustBadge[] = [
  { icon: '🌐', title: 'سيرفر أجنبي', subtitle: 'استقرار عالمي' },
  { icon: '🛎️', title: 'خدمة 24/7', subtitle: 'دعم عربي' },
  { icon: '⚡', title: 'خلال دقائق', subtitle: 'تفعيل فوري' },
  { icon: '📺', title: 'بدون تقطيع', subtitle: 'جودة 4K' },
];

/* ── SUB-COMPONENTS ── */

function StatItem({ value, label }: Stat) {
  return (
    <div className="text-center">
      <div className="font-display text-2xl md:text-3xl font-black text-foreground">{value}</div>
      <div className="font-body text-xs text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

function PlanCard({
  plan,
  isSelected,
  onSelect,
}: {
  plan: Plan;
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  const isYearly = plan.devices === 2;

  return (
    <div
      onClick={() => onSelect(plan.id)}
      role="button"
      aria-pressed={isSelected}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onSelect(plan.id)}
      className="relative rounded-2xl p-6 cursor-pointer transition-all duration-200 border-2 group"
      style={{
        background: isSelected
          ? `linear-gradient(160deg, ${plan.accentColor}20, ${plan.accentColor}0a)`
          : 'hsl(var(--card))',
        borderColor: isSelected ? plan.accentColor : 'hsl(var(--border) / 0.3)',
        boxShadow: isSelected ? `0 0 24px ${plan.accentColor}25` : 'none',
      }}
    >
      {/* Badge */}
      {plan.badge && (
        <span
          className="absolute -top-3 right-4 px-3 py-1 rounded-full text-[11px] font-display font-bold text-white"
          style={{ background: plan.badge.color }}
        >
          {plan.badge.label}
        </span>
      )}

      {/* Selection indicator */}
      <div
        className="absolute top-4 left-4 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
        style={{
          borderColor: isSelected ? plan.accentColor : 'hsl(var(--muted-foreground) / 0.3)',
          background: isSelected ? plan.accentColor : 'transparent',
        }}
      >
        {isSelected && <span className="text-white text-xs">✓</span>}
      </div>

      {/* Plan name */}
      <h3 className="font-display text-base font-bold text-foreground mb-3">{plan.name}</h3>

      {/* Price */}
      <div className="flex items-baseline gap-1 mb-1">
        <span className="font-display text-3xl font-black" style={{ color: plan.accentColor }}>
          {plan.price}
        </span>
        <span className="font-body text-sm text-muted-foreground">ر.س</span>
      </div>
      <p className="font-body text-xs text-muted-foreground mb-4">لـ {plan.period}</p>

      {/* Devices */}
      <p
        className={`font-display text-xs mb-3 ${
          isYearly ? 'text-amber-400 font-bold' : 'text-muted-foreground'
        }`}
      >
        {plan.devices === 1 ? 'جهاز واحد' : 'جهازان'}
      </p>

      {/* Features */}
      <ul className="space-y-1.5">
        {plan.features.map((feature, i) => {
          const isSpecial = i === plan.features.length - 1 && isYearly;
          return (
            <li
              key={i}
              className={`flex items-center gap-2 text-xs font-body ${
                isSpecial ? 'text-amber-400 font-bold' : 'text-muted-foreground'
              }`}
            >
              <span style={{ color: plan.accentColor }} className="text-sm">✓</span>
              {feature}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StickyCheckoutBar({
  plan,
  onCheckout,
}: {
  plan: Plan;
  onCheckout: () => void;
}) {
  return (
    <div
      className="fixed bottom-0 inset-x-0 z-50 border-t backdrop-blur-xl"
      style={{
        background: 'hsl(var(--card) / 0.95)',
        borderColor: 'hsl(var(--border) / 0.3)',
      }}
    >
      <div className="max-w-lg mx-auto px-4 py-3 flex flex-col items-center gap-2.5">
        <p className="font-display text-sm text-foreground">
          باقة <span className="font-bold">{plan.name}</span> — <span className="font-bold">{plan.price} ﷼</span>
        </p>

        <button
          onClick={onCheckout}
          className="w-full max-w-[400px] py-3.5 rounded-xl border-none text-white font-display text-base font-extrabold tracking-wide transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
          style={{
            background: `linear-gradient(135deg, ${plan.accentColor}, ${plan.accentColor}cc)`,
            boxShadow: `0 8px 28px ${plan.accentColor}40`,
          }}
        >
          🚀 إتمام الاشتراك — ابدأ المشاهدة فوراً
        </button>

        <div className="flex gap-4 flex-wrap justify-center">
          {['🔒 دفع آمن', '⚡ تفعيل فوري', '📞 دعم عربي'].map((badge) => (
            <span key={badge} className="font-body text-[11px] text-muted-foreground">{badge}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── MAIN PAGE ── */
function PricingContent() {
  const navigate = useNavigate();
  const { customer } = useCustomer();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [dbPlans, setDbPlans] = useState<any[]>([]);

  // Fetch DB plans to get real IDs for checkout
  useEffect(() => {
    const fetchPlans = async () => {
      const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=plans`, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        });
        const data = await res.json();
        if (data.plans) setDbPlans(data.plans);
      } catch { /* ignore */ }
    };
    fetchPlans();
  }, []);

  const selectedPlan = PLANS.find((p) => p.id === selectedPlanId) || null;

  const handleCheckout = useCallback(() => {
    if (!selectedPlan) return;

    // Map local plan ID to DB plan by matching price
    const dbPlan = dbPlans.find((dp) => Number(dp.price) === selectedPlan.price);
    if (dbPlan) {
      navigate(`/checkout?plan_id=${dbPlan.id}`);
    } else {
      // Fallback: navigate with slug
      navigate(`/checkout?plan=${selectedPlan.id}`);
    }
  }, [selectedPlan, dbPlans, navigate]);

  return (
    <div
      className="min-h-screen relative overflow-hidden"
      dir="rtl"
      style={{ background: 'hsl(var(--background))' }}
    >
      {/* Decorative BG orbs */}
      <div
        aria-hidden
        className="absolute -top-32 -right-32 w-[500px] h-[500px] rounded-full pointer-events-none animate-pulse"
        style={{
          background: 'radial-gradient(circle, rgba(244,165,34,0.07) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden
        className="absolute -bottom-20 -left-40 w-[560px] h-[560px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(60,80,210,0.05) 0%, transparent 70%)',
          animation: 'pulse 9s ease infinite',
        }}
      />

      {/* HEADER */}
      <header className="text-center pt-12 pb-6 px-5 relative z-10" style={{ animation: 'fadeIn 0.55s ease both' }}>
        {/* Product badge */}
        <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/25 rounded-full px-4 py-1.5 mb-4">
          <span>🎬</span>
          <span className="font-display text-[13px] font-bold text-primary">
            فليكس برو — بث احترافي بدون تقطيع
          </span>
        </div>

        <h1
          className="font-display font-black text-foreground leading-tight mb-3"
          style={{ fontSize: 'clamp(26px, 5vw, 46px)' }}
        >
          اختر باقتك وابدأ المشاهدة
          <br />
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: 'linear-gradient(135deg, #f4a522, #ff6b35)' }}
          >
            فوراً بجودة 4K
          </span>
        </h1>

        <p className="font-body text-sm text-muted-foreground max-w-[460px] mx-auto">
          سيرفر أجنبي بدعم عربي 100% — آلاف القنوات والأفلام والمسلسلات
        </p>
      </header>

      {/* STATS */}
      <div
        className="flex justify-center gap-5 md:gap-12 flex-wrap px-5 pb-8 relative z-10"
        style={{ animation: 'fadeIn 0.55s ease 0.1s both' }}
      >
        {STATS.map((s) => (
          <StatItem key={s.label} {...s} />
        ))}
      </div>

      {/* PLANS GRID */}
      <main
        className="grid grid-cols-2 gap-4 max-w-[980px] mx-auto px-5 pb-4 relative z-10"
        style={{ animation: 'fadeIn 0.55s ease 0.18s both' }}
      >
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            isSelected={selectedPlanId === plan.id}
            onSelect={setSelectedPlanId}
          />
        ))}
      </main>

      {/* Guidance text */}
      {!selectedPlan && (
        <p
          className="text-center font-body text-sm text-muted-foreground/60 mt-5 relative z-10"
          style={{ animation: 'fadeIn 0.55s ease 0.3s both' }}
        >
          اضغط على أي باقة لتحديدها
        </p>
      )}

      {/* TRUST BADGES */}
      <footer
        className="flex justify-center gap-5 md:gap-10 flex-wrap mt-10 px-5 pb-28 pt-6 border-t relative z-10"
        style={{
          borderColor: 'hsl(var(--border) / 0.05)',
          animation: 'fadeIn 0.55s ease 0.28s both',
        }}
      >
        {TRUST_BADGES.map((b) => (
          <div key={b.title} className="text-center">
            <div className="text-2xl mb-1">{b.icon}</div>
            <div className="font-body text-xs text-muted-foreground font-bold">{b.title}</div>
            <div className="font-body text-[11px] text-muted-foreground/60 mt-0.5">{b.subtitle}</div>
          </div>
        ))}
      </footer>

      {/* STICKY CTA BAR */}
      {selectedPlan && (
        <StickyCheckoutBar plan={selectedPlan} onCheckout={handleCheckout} />
      )}
    </div>
  );
}

/* ── PAGE WRAPPER ── */
export default function PricingPage() {
  return (
    <StoreLayout>
      <PricingContent />
    </StoreLayout>
  );
}
