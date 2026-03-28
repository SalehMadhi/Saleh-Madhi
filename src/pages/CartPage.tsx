/**
 * CartPage.tsx — صفحة سلة المشتريات
 * Uses StoreLayout for unified sidebar/navbar
 */
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import StoreLayout from '@/components/store/StoreLayout';
import logoIcon from '@/assets/logo-icon-transparent.png';
import sarLogo from '@/assets/sar-logo.png';
import telegramBanner from '@/assets/telegram-banner.gif';
import {
  ShoppingBag, Trash2, ArrowRight, ChevronLeft,
  HelpCircle, FileText, Smartphone, Send,
  CreditCard, Check,
} from 'lucide-react';

/* ── Payment method icons (SVG) ── */
const PaymentIcons = () => (
  <div className="flex items-center justify-center gap-3 flex-wrap">
    {/* Visa */}
    <div className="w-12 h-8 rounded-md bg-white/10 border border-border/20 flex items-center justify-center">
      <svg viewBox="0 0 48 32" className="w-8 h-5"><text x="4" y="22" fill="#1A1F71" fontWeight="bold" fontSize="16" fontFamily="Arial">VISA</text></svg>
    </div>
    {/* Mastercard */}
    <div className="w-12 h-8 rounded-md bg-white/10 border border-border/20 flex items-center justify-center">
      <svg viewBox="0 0 48 32" className="w-8 h-5">
        <circle cx="18" cy="16" r="10" fill="#EB001B" opacity="0.8"/>
        <circle cx="30" cy="16" r="10" fill="#F79E1B" opacity="0.8"/>
      </svg>
    </div>
    {/* mada */}
    <div className="w-12 h-8 rounded-md bg-white/10 border border-border/20 flex items-center justify-center">
      <span className="text-[9px] font-bold text-muted-foreground">mada</span>
    </div>
    {/* Apple Pay */}
    <div className="w-12 h-8 rounded-md bg-white/10 border border-border/20 flex items-center justify-center">
      <span className="text-[8px] font-bold text-muted-foreground"> Pay</span>
    </div>
    {/* STC Pay */}
    <div className="w-12 h-8 rounded-md bg-white/10 border border-border/20 flex items-center justify-center">
      <span className="text-[8px] font-bold text-emerald-400">STC</span>
    </div>
    {/* Tabby */}
    <div className="w-12 h-8 rounded-md bg-white/10 border border-border/20 flex items-center justify-center">
      <span className="text-[8px] font-bold text-teal-400">tabby</span>
    </div>
    {/* Tamara */}
    <div className="w-12 h-8 rounded-md bg-white/10 border border-border/20 flex items-center justify-center">
      <span className="text-[8px] font-bold text-blue-400">tamara</span>
    </div>
  </div>
);

/* Social icons — no text labels */
const SocialIcons = () => (
  <div className="flex items-center gap-4">
    {/* WhatsApp */}
    <a href="https://wa.me/966506936877" target="_blank" rel="noopener noreferrer"
      className="w-11 h-11 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center hover:bg-emerald-500/20 transition-colors">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" className="text-emerald-500">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
        <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
      </svg>
    </a>
    {/* Instagram */}
    <a href="https://instagram.com/FLIXPRO.KSA" target="_blank" rel="noopener noreferrer"
      className="w-11 h-11 rounded-full bg-pink-500/10 border border-pink-500/20 flex items-center justify-center hover:bg-pink-500/20 transition-colors">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-pink-400">
        <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.5"/>
        <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5"/>
        <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
      </svg>
    </a>
    {/* Telegram */}
    <a href="https://t.me/suprksa" target="_blank" rel="noopener noreferrer"
      className="w-11 h-11 rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center hover:bg-sky-500/20 transition-colors">
      <Send size={20} className="text-sky-400" />
    </a>
  </div>
);

/* ── Cart Page ── */
function CartContent() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planId = searchParams.get('plan_id');

  const [plan, setPlan] = useState<any>(null);
  const [allPlans, setAllPlans] = useState<any[]>([]);
  const [removed, setRemoved] = useState(false);
  const [loading, setLoading] = useState(true);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase
      .from('subscription_plans')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => {
        if (data) {
          setAllPlans(data);
          if (planId) {
            const found = data.find((p: any) => p.id === planId);
            if (found) setPlan(found);
          }
        }
        setLoading(false);
      });
  }, [planId]);

  const otherPlans = allPlans.filter((p) => p.id !== planId);
  const cartItem = !removed ? plan : null;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="pt-20">
      {/* ── Main Content ── */}
      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 mb-4 font-body text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground transition-colors">الرئيسية</Link>
          <ChevronLeft size={12} />
          <span className="text-foreground font-medium">سلة المشتريات</span>
        </div>

        <h1 className="font-display text-xl font-bold text-foreground mb-1">
          سلة المشتريات
          {cartItem && <span className="text-muted-foreground font-normal text-sm mr-2">(منتج واحد)</span>}
        </h1>

        {/* ── Cart Item ── */}
        {cartItem ? (
          <div className="mt-5 space-y-4">
            {/* Compact product card */}
            <div className="p-3 rounded-2xl bg-card border border-border/50">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-muted/40 border border-border/30 flex items-center justify-center shrink-0">
                  <img src={logoIcon} alt="" className="h-8 w-8 object-contain" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-display text-sm font-bold text-foreground truncate">فليكس برو — {cartItem.name}</h3>
                </div>
                <div className="text-left shrink-0 flex items-center gap-1">
                  <span className="font-display text-sm text-muted-foreground/70">{cartItem.price}</span>
                  <img src={sarLogo} alt="ر.س" className="h-3 w-3 inline object-contain opacity-40" />
                </div>
              </div>
              {/* Delete row */}
              <div className="flex items-center justify-end mt-2 pt-2 border-t border-border/20">
                <button onClick={() => setRemoved(true)} className="flex items-center gap-1.5 text-destructive/70 hover:text-destructive text-xs font-body transition-colors">
                  <Trash2 size={13} />
                  حذف
                </button>
              </div>
            </div>

            {/* ── Order Summary ── */}
            <div className="p-4 rounded-2xl bg-card border border-border/50">
              <h3 className="font-display text-sm font-bold text-foreground mb-3">ملخص الطلب</h3>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-body text-sm text-muted-foreground">الكمية</span>
                  <span className="font-display text-sm text-foreground">1</span>
                </div>
                <div className="h-px bg-border/30" />
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-foreground">الإجمالي</span>
                  <div className="flex items-center gap-1">
                    <span className="font-display text-xl font-black text-primary">{cartItem.price}</span>
                    <img src={sarLogo} alt="ر.س" className="h-4 w-4 object-contain opacity-60" />
                  </div>
                </div>
              </div>
              <button
                onClick={() => navigate(`/checkout?plan_id=${cartItem.id}`)}
                className="w-full mt-4 py-3.5 rounded-xl font-display text-base font-bold text-primary-foreground transition-all hover:brightness-110"
                style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--gold)))' }}
              >
                إتمام الطلب
              </button>
            </div>
          </div>
        ) : (
          /* ── Empty Cart ── */
          <div className="mt-12 text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-muted/40 border border-border/30 flex items-center justify-center mx-auto">
              <ShoppingBag size={36} className="text-muted-foreground/50" />
            </div>
            <h2 className="font-display text-lg font-bold text-foreground">السلة فارغة</h2>
            <p className="font-body text-sm text-muted-foreground">لم تقم بإضافة أي باقة بعد</p>
            <button
              onClick={() => navigate('/pricing')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-display font-bold text-sm hover:bg-primary/90 transition-all"
            >
              <ArrowRight size={16} />
              العودة إلى الباقات
            </button>
          </div>
        )}

        {/* ── Telegram Banner ── */}
        <a
          href="https://t.me/suprksa"
          target="_blank"
          rel="noopener noreferrer"
          className="block mt-8 rounded-2xl overflow-hidden border border-border/30 hover:border-primary/30 transition-colors"
        >
          <img src={telegramBanner} alt="تابعنا على التيليجرام" className="w-full h-auto" />
        </a>

        {/* ── You Might Also Like — Vertical cards carousel ── */}
        {otherPlans.length > 0 && (
          <section className="mt-8">
            <h3 className="font-display text-lg font-bold text-foreground mb-4">قد يعجبك أيضاً</h3>
            <div ref={carouselRef} className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory" style={{ WebkitOverflowScrolling: 'touch' }}>
              {otherPlans.map((p) => {
                const isYearly = p.slug === 'yearly';
                return (
                  <div
                    key={p.id}
                    onClick={() => navigate(`/cart?plan_id=${p.id}`)}
                    className={`snap-start shrink-0 w-[220px] p-5 rounded-2xl bg-card border cursor-pointer hover:border-primary/30 transition-all hover:-translate-y-1 ${
                      isYearly ? 'border-amber-500/30 ring-1 ring-amber-500/20' : 'border-border/50'
                    }`}
                  >
                    {p.badge && (
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-display font-bold text-white mb-3 ${
                        isYearly ? 'bg-amber-500' : 'bg-primary'
                      }`}>
                        {p.badge}
                      </span>
                    )}
                    <h4 className="font-display text-base font-bold text-foreground">{p.name}</h4>
                    <p className="font-body text-xs text-muted-foreground mt-1">
                      {p.duration_months} {p.duration_months === 1 ? 'شهر' : p.duration_months < 11 ? 'أشهر' : 'شهر'} • {p.devices} {p.devices === 1 ? 'جهاز' : 'جهاز'}
                    </p>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-display text-2xl font-black text-primary">{p.price}</span>
                      <img src={sarLogo} alt="ر.س" className="h-3.5 w-3.5 object-contain opacity-60" />
                    </div>
                    {/* Features */}
                    <ul className="mt-3 space-y-1.5">
                      {[
                        '+14,000 قناة',
                        '+62,000 فيلم',
                        'جودة 4K',
                        'بث بدون تقطيع',
                      ].map((f, i) => (
                        <li key={i} className="flex items-center gap-1.5 text-[11px] font-body text-muted-foreground">
                          <Check size={12} className="text-primary shrink-0" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="mt-12 border-t border-border/30 bg-card/30">
        <div className="max-w-2xl mx-auto px-4 py-10">
          {/* Logo + description */}
          <div className="flex items-start gap-3 mb-8">
            <img src={logoIcon} alt="سوبريم" className="h-10 w-10 object-contain shrink-0" />
            <p className="font-body text-xs text-muted-foreground leading-relaxed">
              سوبريم هو وجهتك الفاخرة للاشتراكات الرقمية. نقدم لك أحدث وأفضل الاشتراكات في منصات الترفيه العالمية بجودة لا تضاهى وخدمة راقية. اكتشف تجربة فريدة تجمع بين التميز والسهولة.
            </p>
          </div>

          {/* Links — stacked vertically */}
          <div className="space-y-6 mb-8">
            <div>
              <h4 className="font-display text-sm font-bold text-foreground mb-3">روابط تهمك</h4>
              <ul className="space-y-2">
                {[
                  { label: 'الأسئلة الشائعة', path: '/faq', icon: <HelpCircle size={14} /> },
                  { label: 'الشروط والأحكام', path: '/privacy', icon: <FileText size={14} /> },
                  { label: 'تصفح المحتوى', path: '/channels', icon: <Smartphone size={14} /> },
                ].map((link) => (
                  <li key={link.path}>
                    <Link to={link.path} className="flex items-center gap-2 font-body text-xs text-muted-foreground hover:text-foreground transition-colors">
                      {link.icon}
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-display text-sm font-bold text-foreground mb-3">خدمة العملاء</h4>
              <SocialIcons />
            </div>
          </div>

          {/* Payment methods */}
          <div className="pt-6 border-t border-border/20">
            <p className="font-body text-xs text-muted-foreground/70 text-center mb-3">وسائل الدفع المدعومة</p>
            <PaymentIcons />
            <div className="flex items-center justify-center gap-1.5 mt-4">
              <CreditCard size={14} className="text-muted-foreground/50" />
              <span className="font-body text-[10px] text-muted-foreground/50">جميع المدفوعات آمنة ومشفرة</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function CartPage() {
  return (
    <StoreLayout>
      <CartContent />
    </StoreLayout>
  );
}
