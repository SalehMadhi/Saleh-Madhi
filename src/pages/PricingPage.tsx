/**
 * PricingPage.tsx
 * صفحة الباقات — فليكس برو
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import sarLogo from '@/assets/sar-logo.png';
import { useNavigate } from 'react-router-dom';
import StoreLayout from '@/components/store/StoreLayout';
import { supabase } from '@/integrations/supabase/client';
import { useCustomer } from '@/contexts/CustomerContext';
import { toast } from 'sonner';
import { reviews } from '@/components/store/ProductData';
import { Globe, Headphones, Zap, MonitorPlay } from 'lucide-react';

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
    price: 79,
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

const TRUST_BADGES = [
  { Icon: Globe, title: 'سيرفر أجنبي', subtitle: 'استقرار عالمي', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
  { Icon: Headphones, title: 'خدمة 24/7', subtitle: 'دعم عربي', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  { Icon: Zap, title: 'خلال دقائق', subtitle: 'تفعيل فوري', color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' },
  { Icon: MonitorPlay, title: 'بدون تقطيع', subtitle: 'جودة 4K', color: 'text-violet-400', bg: 'bg-violet-500/10', border: 'border-violet-500/20' },
];

/* ── SUB-COMPONENTS ── */

/* ── Reviews Carousel for Pricing ── */
const PricingReviewsCarousel: React.FC = () => {
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const total = reviews.length;

  const next = useCallback(() => {
    if (animating) return;
    setAnimating(true);
    setTimeout(() => {
      setCurrent((c) => (c + 1) % total);
      setTimeout(() => setAnimating(false), 50);
    }, 300);
  }, [animating, total]);

  useEffect(() => {
    intervalRef.current = setInterval(next, 3500);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [next]);

  const r = reviews[current];

  return (
    <div className="max-w-md mx-auto">
      <div className="overflow-hidden rounded-2xl bg-card border border-border/50 p-6 min-h-[140px] flex items-center justify-center">
        <div
          key={current}
          className="text-center w-full transition-all duration-300 ease-out"
          style={{ opacity: animating ? 0 : 1, transform: animating ? 'translateY(8px)' : 'translateY(0)' }}
        >
          <div className="flex justify-center gap-1 mb-3">
            {Array.from({ length: r.rating }).map((_, j) => (
              <svg key={j} width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-amber-400">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            ))}
          </div>
          <p className="font-body text-sm text-muted-foreground mb-3 leading-relaxed">"{r.text}"</p>
          <p className="font-display text-xs font-bold text-foreground">{r.name}</p>
        </div>
      </div>
      <div className="flex justify-center gap-1.5 mt-3">
        {reviews.map((_, i) => (
          <button
            key={i}
            onClick={() => { setCurrent(i); if (intervalRef.current) clearInterval(intervalRef.current); intervalRef.current = setInterval(next, 3500); }}
            className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${i === current ? 'bg-primary w-4' : 'bg-muted-foreground/30'}`}
          />
        ))}
      </div>
    </div>
  );
};


function StatItem({ value, label }: Stat) {
  return (
    <>
      <span className="font-display text-xs font-bold text-primary">{value}</span>
      <span className="font-body text-[10px] text-muted-foreground">{label}</span>
    </>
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
      onClick={(e) => { e.stopPropagation(); onSelect(plan.id); }}
      role="button"
      aria-pressed={isSelected}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onSelect(plan.id)}
      className="relative rounded-3xl p-6 cursor-pointer transition-all duration-300 border group"
      style={{
        background: isSelected
          ? `linear-gradient(160deg, ${plan.accentColor}18, ${plan.accentColor}08)`
          : 'hsl(var(--card))',
        borderColor: isSelected ? plan.accentColor : 'hsl(var(--border) / 0.15)',
        boxShadow: isSelected
          ? `0 8px 32px ${plan.accentColor}20, 0 2px 8px hsl(var(--foreground) / 0.05)`
          : '0 2px 12px hsl(var(--foreground) / 0.04), 0 1px 4px hsl(var(--foreground) / 0.03)',
        transform: isSelected ? 'scale(1.02)' : 'scale(1)',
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
        <img src={sarLogo} alt="ر.س" className="h-4 w-4 object-contain opacity-60 inline" />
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
          باقة <span className="font-bold">{plan.name}</span> — <span className="font-bold">{plan.price} <img src={sarLogo} alt="ر.س" className="h-3.5 w-3.5 inline object-contain opacity-60" /></span>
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

  useEffect(() => {
    supabase.from('subscription_plans').select('*').eq('is_active', true).order('sort_order').then(({ data }) => {
      if (data) {
        setDbPlans(data);
        const durationMap: Record<string, string> = { '1': 'monthly', '3': 'quarterly', '6': 'semi', '12': 'yearly' };
        data.forEach((dp: any) => {
          const localId = durationMap[String(dp.duration_months)];
          const local = PLANS.find(p => p.id === localId);
          if (local) local.price = Number(dp.price);
        });
      }
    });
  }, []);

  const selectedPlan = PLANS.find((p) => p.id === selectedPlanId) || null;

  const handleCheckout = useCallback(() => {
    if (!selectedPlan) return;
    const durationMap: Record<string, number> = { monthly: 1, quarterly: 3, semi: 6, yearly: 12 };
    const duration = durationMap[selectedPlan.id] || 0;
    const dbPlan = dbPlans.find((dp) => Number(dp.duration_months) === duration);
    if (dbPlan) {
      navigate(`/cart?plan_id=${dbPlan.id}`);
    } else {
      toast.error('الباقة غير متوفرة حالياً');
    }
  }, [selectedPlan, dbPlans, navigate]);

  return (
    <div
      className="min-h-screen relative overflow-hidden"
      dir="rtl"
      onClick={() => setSelectedPlanId(null)}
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
      <header className="text-center pt-28 pb-4 px-5 relative z-10" style={{ animation: 'fadeIn 0.55s ease both' }}>
        <h1
          className="font-display font-black leading-snug mb-2"
          style={{ fontSize: 'clamp(22px, 5vw, 36px)' }}
        >
          <span className="text-foreground">اختر باقتك </span>
          <span className="bg-gradient-to-l from-primary to-accent bg-clip-text text-transparent">وابدأ المشاهدة</span>
        </h1>
        <p className="font-body text-xs text-muted-foreground max-w-[360px] mx-auto">
          سيرفر أجنبي بدعم عربي 100% — جودة تصل لـ 4K
        </p>
      </header>

      {/* STATS — compact pills */}
      <div
        className="flex justify-center gap-1.5 flex-wrap px-4 pb-5 pt-1 relative z-10"
        style={{ animation: 'fadeIn 0.55s ease 0.1s both' }}
      >
        {STATS.map((s) => (
          <div key={s.label} className="flex items-center gap-1 bg-muted/40 border border-border/20 rounded-full px-2 py-0.5">
            <StatItem {...s} />
          </div>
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

      {/* REVIEWS CAROUSEL */}
      <section
        className="py-8 px-5 relative z-10"
        style={{ animation: 'fadeIn 0.55s ease 0.25s both' }}
      >
        <h2 className="font-display text-lg font-bold text-foreground text-center mb-5">آراء العملاء</h2>
        <PricingReviewsCarousel />
      </section>

      {/* TRUST BADGES */}
      <footer
        className="flex justify-center gap-5 md:gap-10 flex-wrap mt-4 px-5 pb-28 pt-6 border-t relative z-10"
        style={{
          borderColor: 'hsl(var(--border) / 0.05)',
          animation: 'fadeIn 0.55s ease 0.28s both',
        }}
      >
        {TRUST_BADGES.map((b) => (
          <div key={b.title} className="text-center">
            <div className={`w-11 h-11 rounded-full ${b.bg} border ${b.border} flex items-center justify-center mx-auto mb-1.5`}>
              <b.Icon size={22} className={b.color} />
            </div>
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
