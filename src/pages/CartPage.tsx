/**
 * CartPage.tsx — صفحة سلة المشتريات
 */
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import logoIcon from '@/assets/logo-icon-transparent.png';
import sarLogo from '@/assets/sar-logo.png';
import telegramBanner from '@/assets/telegram-banner.gif';
import {
  ShoppingCart, User, Menu, X, Trash2, ShoppingBag,
  ArrowRight, HelpCircle, FileText, Smartphone, MessageCircle,
  Send, CreditCard, ChevronLeft,
} from 'lucide-react';

/* ── Cart Page ── */
export default function CartPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planId = searchParams.get('plan_id');

  const [plan, setPlan] = useState<any>(null);
  const [allPlans, setAllPlans] = useState<any[]>([]);
  const [removed, setRemoved] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
      });
  }, [planId]);

  const otherPlans = allPlans.filter((p) => p.id !== planId);
  const cartItem = !removed ? plan : null;

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* ── Header ── */}
      <header className="sticky top-0 z-50 border-b border-border/30 bg-card/95 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 py-3 max-w-2xl mx-auto">
          {/* Right: menu */}
          <button onClick={() => setSidebarOpen(true)} className="w-9 h-9 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-muted/50 transition-colors">
            <Menu size={22} />
          </button>

          {/* Center: logo */}
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
            <img src={logoIcon} alt="سوبريم" className="h-8 w-8 object-contain" />
          </div>

          {/* Left: account + cart */}
          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/my-account')} className="w-9 h-9 rounded-full bg-muted/50 border border-border/30 flex items-center justify-center text-muted-foreground hover:text-primary transition-colors">
              <User size={18} />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-primary/10 border border-primary/20">
              <ShoppingCart size={16} className="text-primary" />
              <span className="font-display text-xs font-bold text-primary">
                {cartItem ? `${cartItem.price} ر.س` : '0'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Sidebar Overlay ── */}
      {sidebarOpen && <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-[110]" onClick={() => setSidebarOpen(false)} />}
      <aside className={`fixed top-0 right-0 h-full z-[120] bg-card border-l border-border/50 w-72 transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="p-4 border-b border-border/50 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { navigate('/'); setSidebarOpen(false); }}>
            <img src={logoIcon} alt="فليكس برو" className="h-9 w-9 object-contain" />
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">فليكس برو</h2>
              <p className="font-body text-[10px] text-muted-foreground">متجر سوبريم</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X size={16} />
          </button>
        </div>
        <nav className="p-4 space-y-1">
          {[
            { label: 'الشاشة الرئيسية', path: '/' },
            { label: 'الباقات', path: '/pricing' },
            { label: 'حسابي', path: '/my-account' },
            { label: 'الأسئلة الشائعة', path: '/faq' },
          ].map((item) => (
            <button key={item.path} onClick={() => { navigate(item.path); setSidebarOpen(false); }} className="w-full text-right px-4 py-2.5 rounded-lg font-display text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors">
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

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
            <div className="p-4 rounded-2xl bg-card border border-border/50">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-muted/40 border border-border/30 flex items-center justify-center shrink-0">
                  <img src={logoIcon} alt="" className="h-10 w-10 object-contain" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-display text-sm font-bold text-foreground truncate">اشتراك فليكس برو — {cartItem.name}</h3>
                  <p className="font-body text-xs text-muted-foreground mt-1">
                    {cartItem.duration_months} {cartItem.duration_months === 1 ? 'شهر' : 'أشهر'} • {cartItem.devices} {cartItem.devices === 1 ? 'جهاز' : 'جهاز'}
                  </p>
                </div>
                <div className="text-left shrink-0">
                  <span className="font-display text-lg font-bold text-foreground">{cartItem.price}</span>
                  <img src={sarLogo} alt="ر.س" className="h-3.5 w-3.5 inline object-contain opacity-60 mr-0.5" />
                </div>
              </div>

              {/* Quantity */}
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/30">
                <span className="font-body text-xs text-muted-foreground">الكمية</span>
                <div className="flex items-center gap-2">
                  <div className="px-4 py-1.5 rounded-lg bg-muted/40 border border-border/30 font-display text-sm font-bold text-foreground">1</div>
                </div>
              </div>

              {/* Subtotal + delete */}
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/30">
                <span className="font-body text-sm text-muted-foreground">المجموع</span>
                <div className="flex items-center gap-3">
                  <span className="font-display text-lg font-bold text-foreground">{cartItem.price} <img src={sarLogo} alt="ر.س" className="h-3.5 w-3.5 inline object-contain opacity-60" /></span>
                  <button onClick={() => setRemoved(true)} className="w-8 h-8 rounded-lg bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive hover:bg-destructive/20 transition-colors">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>

            {/* ── Order Summary ── */}
            <div className="p-4 rounded-2xl bg-card border border-border/50">
              <h3 className="font-display text-sm font-bold text-foreground mb-3">ملخص الطلب</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-body text-sm text-muted-foreground">مجموع المنتجات</span>
                  <span className="font-display text-sm font-bold text-foreground">{cartItem.price} <img src={sarLogo} alt="ر.س" className="h-3 w-3 inline object-contain opacity-60" /></span>
                </div>
                <div className="h-px bg-border/30" />
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-foreground">الإجمالي</span>
                  <span className="font-display text-xl font-black text-primary">{cartItem.price} <img src={sarLogo} alt="ر.س" className="h-4 w-4 inline object-contain opacity-60" /></span>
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

        {/* ── You Might Also Like ── */}
        {otherPlans.length > 0 && (
          <section className="mt-8">
            <h3 className="font-display text-lg font-bold text-foreground mb-4">قد يعجبك أيضاً</h3>
            <div ref={carouselRef} className="flex gap-3 overflow-x-auto pb-3 scrollbar-hide snap-x snap-mandatory" style={{ WebkitOverflowScrolling: 'touch' }}>
              {otherPlans.map((p) => (
                <div
                  key={p.id}
                  onClick={() => navigate(`/cart?plan_id=${p.id}`)}
                  className="snap-start shrink-0 w-[200px] p-4 rounded-2xl bg-card border border-border/50 cursor-pointer hover:border-primary/30 transition-all hover:-translate-y-1"
                >
                  <div className="w-10 h-10 rounded-lg bg-muted/40 border border-border/30 flex items-center justify-center mb-3">
                    <img src={logoIcon} alt="" className="h-6 w-6 object-contain" />
                  </div>
                  <h4 className="font-display text-sm font-bold text-foreground">{p.name}</h4>
                  <p className="font-body text-xs text-muted-foreground mt-1">{p.duration_months} {p.duration_months === 1 ? 'شهر' : 'أشهر'}</p>
                  <div className="mt-2">
                    <span className="font-display text-xl font-bold text-primary">{p.price}</span>
                    <img src={sarLogo} alt="ر.س" className="h-3 w-3 inline object-contain opacity-60 mr-0.5" />
                  </div>
                </div>
              ))}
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

          <div className="grid grid-cols-2 gap-8 mb-8">
            {/* Links */}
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

            {/* Customer service */}
            <div>
              <h4 className="font-display text-sm font-bold text-foreground mb-3">خدمة العملاء</h4>
              <ul className="space-y-2">
                <li>
                  <a href="https://wa.me/966506936877" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-body text-xs text-muted-foreground hover:text-emerald-400 transition-colors">
                    <MessageCircle size={14} className="text-emerald-500" />
                    واتساب
                  </a>
                </li>
                <li>
                  <a href="https://instagram.com/FLIXPRO.KSA" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-body text-xs text-muted-foreground hover:text-pink-400 transition-colors">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-pink-400">
                      <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.5"/>
                      <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5"/>
                      <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
                    </svg>
                    إنستجرام
                  </a>
                </li>
                <li>
                  <a href="https://t.me/suprksa" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-body text-xs text-muted-foreground hover:text-sky-400 transition-colors">
                    <Send size={14} className="text-sky-400" />
                    تيليجرام
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Payment methods */}
          <div className="pt-6 border-t border-border/20">
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {['مدى', 'Visa', 'Mastercard', 'Apple Pay', 'STC Pay', 'Tabby', 'Tamara'].map((m) => (
                <span key={m} className="px-2.5 py-1 rounded-md bg-muted/30 border border-border/20 font-body text-[10px] text-muted-foreground">
                  {m}
                </span>
              ))}
            </div>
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
