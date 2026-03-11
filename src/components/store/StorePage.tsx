import React, { useState, useEffect, useCallback, useRef } from 'react';
import { product, variants, faqs, reviews, type Variant } from './ProductData';
import logoIcon from '@/assets/logo-icon-transparent.png';
import logoIcon from '@/assets/logo-icon-transparent.png';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

interface StorePageProps {
  onNavigate: (section: string) => void;
}

const WA_LINK = 'https://wa.me/966506936877';

/* ── Reviews auto-scrolling carousel ── */
const ReviewsCarousel: React.FC = () => {
  const [current, setCurrent] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [animating, setAnimating] = useState(false);
  const touchStart = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const total = reviews.length;

  const goTo = useCallback((index: number, dir: 'next' | 'prev' = 'next') => {
    if (animating) return;
    setSlideDir(dir);
    setAnimating(true);
    setTimeout(() => {
      setCurrent(((index % total) + total) % total);
      setTimeout(() => setAnimating(false), 50);
    }, 300);
  }, [total, animating]);

  const next = useCallback(() => goTo(current + 1, 'next'), [current, goTo]);
  const prev = useCallback(() => goTo(current - 1, 'prev'), [current, goTo]);

  useEffect(() => {
    intervalRef.current = setInterval(next, 3500);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [next]);

  const handleManual = (dir: 'next' | 'prev') => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    dir === 'next' ? next() : prev();
    intervalRef.current = setInterval(next, 3500);
  };

  const onTouchStart = (e: React.TouchEvent) => { touchStart.current = e.touches[0].clientX; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStart.current === null) return;
    const diff = touchStart.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) handleManual(diff < 0 ? 'next' : 'prev');
    touchStart.current = null;
  };

  const r = reviews[current];

  // RTL: "next" slides from left, "prev" slides from right
  const exitTransform = slideDir === 'next' ? 'translate-x-full' : '-translate-x-full';
  const enterFrom = slideDir === 'next' ? '-translate-x-full' : 'translate-x-full';

  return (
    <div className="relative" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="overflow-hidden rounded-2xl bg-card border border-border/50 p-8 md:p-10 min-h-[180px] flex items-center justify-center relative">
        <div
          key={current}
          className="text-center w-full transition-all duration-300 ease-out"
          style={{
            transform: animating
              ? `translateX(${exitTransform === 'translate-x-full' ? '100%' : '-100%'})`
              : 'translateX(0)',
            opacity: animating ? 0 : 1,
          }}
        >
          <div className="flex justify-center gap-1 mb-4">
            {Array.from({ length: r.rating }).map((_, j) => (
              <svg key={j} width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-gold">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            ))}
          </div>
          <p className="font-body text-base md:text-lg text-muted-foreground mb-5 leading-relaxed">"{r.text}"</p>
          <p className="font-display text-sm font-bold text-foreground">{r.name}</p>
        </div>
      </div>

      <button onClick={() => handleManual('prev')} className="absolute top-1/2 right-0 -translate-y-1/2 translate-x-1/2 md:translate-x-full w-9 h-9 rounded-full bg-card border border-border/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-gold/40 transition-colors">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>
      </button>
      <button onClick={() => handleManual('next')} className="absolute top-1/2 left-0 -translate-y-1/2 -translate-x-1/2 md:-translate-x-full w-9 h-9 rounded-full bg-card border border-border/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-gold/40 transition-colors">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>

      <div className="flex justify-center gap-2 mt-5">
        {reviews.map((_, i) => (
          <button
            key={i}
            onClick={() => { if (intervalRef.current) clearInterval(intervalRef.current); goTo(i, i > current ? 'next' : 'prev'); intervalRef.current = setInterval(next, 3500); }}
            className={`w-2 h-2 rounded-full transition-all duration-300 ${i === current ? 'bg-gold w-5' : 'bg-muted-foreground/30 hover:bg-muted-foreground/50'}`}
          />
        ))}
      </div>
    </div>
  );
};

/* ── Animated Counter ── */
const AnimatedCounter: React.FC<{ target: number; suffix?: string; prefix?: string }> = ({ target, suffix = '', prefix = '' }) => {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLParagraphElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          const duration = 1800;
          const steps = 60;
          const increment = target / steps;
          let current = 0;
          const timer = setInterval(() => {
            current += increment;
            if (current >= target) {
              setCount(target);
              clearInterval(timer);
            } else {
              setCount(Math.floor(current));
            }
          }, duration / steps);
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target]);

  const formatted = count >= 1000 ? count.toLocaleString('en-US') : count.toString();
  return <p ref={ref} className="font-display text-2xl md:text-4xl font-black text-primary">{prefix}{formatted}{suffix}</p>;
};

const StorePage: React.FC<StorePageProps> = ({ onNavigate }) => {
  const [selectedVariant, setSelectedVariant] = useState<string>('quarterly');

  const selectedV = variants.find(v => v.id === selectedVariant) || null;

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Hero Section */}
      <section id="hero" className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-card via-background to-background" />
        <div className="absolute inset-0">
          <div className="absolute top-10 right-10 w-[500px] h-[500px] rounded-full bg-primary/8 blur-[150px]" />
          <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full bg-gold/6 blur-[120px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full bg-accent/5 blur-[100px]" />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 py-20 md:py-28">
          <div className="text-center space-y-6">
            {/* Logo with animation */}
            <div className="flex justify-center mb-2">
              <img src={logoIcon} alt="فليكس برو" className="h-24 md:h-32 object-contain drop-shadow-2xl animate-[fadeInScale_1.2s_ease-out_forwards]" />
            </div>

            {/* Brand Name */}
            <h1 className="font-display text-4xl md:text-6xl lg:text-7xl font-black bg-gradient-to-l from-gold via-gold to-primary bg-clip-text text-transparent animate-fade-in drop-shadow-lg">
              فليكس برو
            </h1>

            {/* Subtitle */}
            <p className="font-display text-lg md:text-2xl text-muted-foreground font-medium animate-fade-in leading-relaxed" style={{ animationDelay: '0.2s', animationFillMode: 'both' }}>
              أكثر من 14 ألف قناة وأكثر من 62 ألف فيلم ومسلسل في اشتراك واحد، ويعمل على كل الأجهزة
            </p>

            {/* Features pills */}
            <div className="flex flex-wrap justify-center gap-3 animate-fade-in" style={{ animationDelay: '0.4s', animationFillMode: 'both' }}>
              {[
                { icon: '🔴', text: 'بث مستقر 100%' },
                { icon: '🎬', text: 'مكتبة ضخمة من الأفلام والمسلسلات والقنوات الرياضية' },
                { icon: '⚡', text: 'تفعيل فوري' },
              ].map((f, i) => (
                <span key={i} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card/80 border border-border/60 backdrop-blur-sm font-body text-sm text-foreground/90">
                  <span>{f.icon}</span>
                  {f.text}
                </span>
              ))}
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 mt-8 animate-fade-in" style={{ animationDelay: '0.6s', animationFillMode: 'both' }}>
              <button
                onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-6 md:px-8 py-3 rounded-full bg-gradient-to-l from-primary to-primary/80 text-primary-foreground font-display font-bold text-sm md:text-base hover:brightness-110 transition-all duration-300 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/35 hover:-translate-y-0.5 border border-primary-foreground/10"
              >
                اشترك الآن
              </button>
              <button
                onClick={() => onNavigate('live')}
                className="px-6 md:px-8 py-3 rounded-full bg-gradient-to-l from-gold/90 to-gold/70 text-gold-foreground font-display font-bold text-sm md:text-base hover:brightness-110 transition-all duration-300 shadow-lg shadow-gold/20 hover:shadow-xl hover:shadow-gold/30 hover:-translate-y-0.5 border border-gold/30"
              >
                <span className="hidden sm:inline">مشاهدة القنوات والأفلام والمسلسلات</span>
                <span className="sm:hidden">مشاهدة الاشتراك</span>
              </button>
              <button
                onClick={() => onNavigate('trial')}
                className="px-6 md:px-8 py-3 rounded-full bg-gradient-to-l from-trial to-trial/80 text-trial-foreground font-display font-bold text-sm md:text-base hover:brightness-110 transition-all duration-300 shadow-lg shadow-trial/20 hover:shadow-xl hover:shadow-trial/30 hover:-translate-y-0.5 border border-trial/30"
              >
                تجربة مجانية
              </button>
            </div>
          </div>
        </div>

      </section>

      {/* Stats Counter Strip */}
      <section className="border-y border-border/50 bg-card/30 backdrop-blur-sm py-10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-3 gap-4 md:gap-8 text-center">
            {[
              { target: 7000, label: 'طلب مكتمل', icon: '📦', prefix: '+' },
              { target: 6000, label: 'عميل نشط', icon: '👥', prefix: '+' },
              { target: 94, label: 'نسبة رضا العملاء', icon: '⭐', suffix: '%', prefix: '+' },
            ].map((stat, i) => (
              <div key={i} className="space-y-1.5">
                <span className="text-2xl">{stat.icon}</span>
                <AnimatedCounter target={stat.target} suffix={stat.suffix} prefix={stat.prefix} />
                <p className="font-body text-xs md:text-sm text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="border-b border-border/50 bg-card/20 py-6">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-12">
            {[
              { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>, text: 'موثّق في منصة الأعمال' },
              { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>, text: 'دفع آمن ومشفّر' },
              { icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>, text: 'تقييم 4.9/5 من العملاء' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2.5 text-gold/80">
                {item.icon}
                <span className="font-body text-sm text-muted-foreground">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Infinite Marquee Ticker */}
      <section className="bg-muted/40 py-2 overflow-hidden border-b border-border/50">
        <div className="marquee-track">
          {[0, 1].map((loop) => (
            <div key={loop} className="marquee-content" aria-hidden={loop === 1}>
              {[
                '⚽ دوريات عالمية ومحلية',
                '🎬 أفلام ومسلسلات حصرية',
                '📺 أكثر من 14,000 قناة',
                '🎥 أكثر من 62,000 فيلم',
                '🎞️ وثائقيات حصرية',
                '🛠️ دعم فني 24 ساعة',
                '🌐 سيرفرات أجنبية قوية',
                '🔴 بث مستقر 100% بدون تقطيع',
                '🍿 أحدث إصدارات Netflix، شاهد، OSN، Disney وغيرها',
                '📱 يدعم جميع الأجهزة',
                '🗣️ جميع الأفلام والمسلسلات مترجمة للعربية',
                '📚 مكتبة ضخمة يتم تحديثها بأحدث المحتويات',
              ].map((text, i) => (
                <span key={`${loop}-${i}`} className="inline-flex items-center mx-4 font-body text-xs text-foreground/60 whitespace-nowrap">
                  {text}
                  <span className="mx-4 text-primary/40">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Content Sections - Quick Navigation */}
      <section className="py-16">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-3">استكشف المحتوى</h2>
          <p className="font-body text-muted-foreground text-center mb-10">اضغط على أي قسم لتصفح المحتوى المتاح</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { key: 'live', title: 'القنوات المباشرة', count: '+14,600', desc: 'قنوات عربية وعالمية ورياضية', icon: '📺', gradient: 'from-primary/20 to-primary/5' },
              { key: 'vod', title: 'الأفلام', count: '+63,000', desc: 'أفلام بجودة عالية مترجمة', icon: '🎬', gradient: 'from-gold/20 to-gold/5' },
              { key: 'series', title: 'المسلسلات', count: '+14,000', desc: 'مسلسلات عربية وأجنبية', icon: '📀', gradient: 'from-accent/20 to-accent/5' },
            ].map(section => (
              <button
                key={section.key}
                onClick={() => onNavigate(section.key)}
                className="group relative p-7 rounded-2xl bg-card border border-border/50 hover:border-primary/40 transition-all duration-300 text-right overflow-hidden hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${section.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                <div className="relative">
                  <span className="text-4xl mb-4 block">{section.icon}</span>
                  <h3 className="font-display text-lg font-bold text-foreground mb-1">{section.title}</h3>
                  <p className="font-display text-3xl font-bold text-primary mb-2">{section.count}</p>
                  <p className="font-body text-sm text-muted-foreground mb-4">{section.desc}</p>
                  {/* Arrow indicator */}
                  <div className="flex items-center gap-2 text-primary/70 group-hover:text-primary transition-colors">
                    <span className="font-body text-xs font-medium">اضغط للتصفح</span>
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" className="rotate-180 transition-transform group-hover:-translate-x-1">
                      <path d="M7 4L12 9L7 14" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Why Flix Pro */}
      <section className="py-16 bg-card/20">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-3">لماذا تختار فليكس برو؟</h2>
          <p className="font-body text-muted-foreground text-center mb-12">مميزات تجعلنا الخيار الأول للعملاء</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {[
              { icon: '🟢', title: 'سيرفرات مستمرة', desc: 'خوادم تعمل على مدار الساعة بدون توقف' },
              { icon: '🛠️', title: 'دعم فني 24 ساعة', desc: 'فريق دعم متخصص جاهز لمساعدتك في أي وقت' },
              { icon: '📡', title: 'بدون تقطيع', desc: 'بث مستقر حتى في أوقات الذروة والمباريات' },
              { icon: '🔄', title: 'تحديث أولاً بأول', desc: 'محتوى جديد يُضاف يومياً — أفلام ومسلسلات وقنوات' },
            ].map((f, i) => (
              <div key={i} className="group p-6 rounded-2xl bg-card border border-border/50 text-center hover:border-primary/30 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5">
                <span className="text-4xl mb-4 block group-hover:scale-110 transition-transform">{f.icon}</span>
                <h3 className="font-display text-sm font-bold text-foreground mb-2">{f.title}</h3>
                <p className="font-body text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="max-w-5xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-3">اختر باقتك</h2>
          <p className="font-body text-muted-foreground text-center mb-12">جميع الباقات تشمل نفس المحتوى والمميزات</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {variants.map((v) => (
              <PricingCard
                key={v.id}
                variant={v}
                isSelected={selectedVariant === v.id}
                onSelect={() => setSelectedVariant(v.id)}
              />
            ))}
          </div>
          <div className="text-center mt-10">
            <button
              onClick={() => {
                if (selectedV?.paymentUrl) {
                  window.open(selectedV.paymentUrl, '_blank');
                }
              }}
              className="group px-10 py-3.5 rounded-full bg-gradient-to-l from-primary to-primary/80 text-primary-foreground font-display font-bold text-lg hover:brightness-110 transition-all duration-300 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/35 hover:-translate-y-0.5 border border-primary-foreground/10"
            >
              اشترك الآن — {selectedV?.price} ر.س
            </button>
            <p className="font-body text-xs text-muted-foreground mt-4">سيتم توجيهك لصفحة الدفع لإتمام عملية الشراء</p>
          </div>
        </div>
      </section>

      {/* Product Details */}
      <section id="details" className="py-16 bg-card/20">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-3">وصف المنتج</h2>
          <p className="font-body text-muted-foreground text-center mb-10">كل اللي تحتاج تعرفه عن اشتراك Flix Pro</p>

          <div className="space-y-8">
            {/* Intro */}
            <div className="p-6 rounded-2xl bg-card border border-border/50">
              <h3 className="font-display text-base font-bold text-foreground mb-3 flex items-center gap-2">✨ اشتراك Flix Pro – سيرفر أجنبي بثبات عالي</h3>
              <p className="font-body text-sm text-muted-foreground leading-relaxed">لو تبي اشتراك ما يقطع ولا يعلّق، هذا هو الخيار الصح. سيرفر أجنبي قوي ومدعوم باللغة العربية 100% (قنوات + ترجمة + محتوى).</p>
            </div>

            {/* Content */}
            <div className="p-6 rounded-2xl bg-card border border-border/50">
              <h3 className="font-display text-base font-bold text-foreground mb-4 flex items-center gap-2">🔥 المحتوى</h3>
              <ul className="space-y-3 font-body text-sm text-muted-foreground">
                <li className="flex items-start gap-2.5"><span className="shrink-0">📡</span><span><strong className="text-foreground">+14,600 قناة عربية وعالمية</strong> — تشمل كل اللي تحتاجه:<br/>⚽ beIN Sports – MBC – ثمانية – قنوات رياضية وترفيهية كاملة</span></li>
                <li className="flex items-start gap-2.5"><span className="shrink-0">🎬</span><span><strong className="text-foreground">أكثر من 63,000 فيلم</strong></span></li>
                <li className="flex items-start gap-2.5"><span className="shrink-0">📺</span><span><strong className="text-foreground">أكثر من 14,000 مسلسل</strong></span></li>
                <li className="text-xs text-muted-foreground/70 pr-7">مكتبة ضخمة ومحدثة باستمرار</li>
              </ul>
            </div>

            {/* Quality */}
            <div className="p-6 rounded-2xl bg-card border border-border/50">
              <h3 className="font-display text-base font-bold text-foreground mb-4 flex items-center gap-2">⚡ الجودة والثبات</h3>
              <ul className="space-y-2.5 font-body text-sm text-muted-foreground">
                <li className="flex items-center gap-2.5"><span className="text-primary">✅</span> بث مستقر بدون تقطيع أو تأخير</li>
                <li className="flex items-center gap-2.5"><span className="text-primary">✅</span> جودة عالية تصل إلى 4K</li>
                <li className="flex items-center gap-2.5"><span className="text-primary">✅</span> السيرفر مصمم لتحمّل الضغط وقت المباريات</li>
              </ul>
            </div>

            {/* Compatibility */}
            <div className="p-6 rounded-2xl bg-card border border-border/50">
              <h3 className="font-display text-base font-bold text-foreground mb-4 flex items-center gap-2">📱 التوافق</h3>
              <p className="font-body text-sm text-muted-foreground mb-3">يشتغل على:</p>
              <div className="grid grid-cols-2 gap-2.5 font-body text-sm text-muted-foreground">
                <span className="flex items-center gap-2">📺 الشاشات الذكية</span>
                <span className="flex items-center gap-2">📱 الجوال</span>
                <span className="flex items-center gap-2">💻 الكمبيوتر</span>
                <span className="flex items-center gap-2">📡 أجهزة IPTV</span>
              </div>
            </div>

            {/* Key Features */}
            <div className="p-6 rounded-2xl bg-card border border-primary/20">
              <h3 className="font-display text-base font-bold text-foreground mb-4 flex items-center gap-2">🎯 أهم المميزات</h3>
              <ul className="space-y-2.5 font-body text-sm text-muted-foreground">
                <li className="flex items-center gap-2.5"><span className="text-gold">✔️</span> سيرفر أجنبي = ثبات أعلى</li>
                <li className="flex items-center gap-2.5"><span className="text-gold">✔️</span> دعم عربي كامل</li>
                <li className="flex items-center gap-2.5"><span className="text-gold">✔️</span> تفعيل سريع</li>
                <li className="flex items-center gap-2.5"><span className="text-gold">✔️</span> استخدام سهل بدون تعقيد</li>
              </ul>
            </div>
          </div>

          {/* Additional Accordions */}
          <Accordion type="single" collapsible className="space-y-3 mt-8">
            <AccordionItem value="activate" className="border border-border/50 rounded-xl overflow-hidden bg-card">
              <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline">طرق التفعيل</AccordionTrigger>
              <AccordionContent className="px-5 pb-5">
                <p className="font-body text-sm text-muted-foreground leading-relaxed">
                  بعد إتمام الدفع، ستصلك بيانات التفعيل عبر البريد الإلكتروني والواتساب خلال دقائق. يمكنك أيضاً الوصول لبيانات اشتراكك من صفحة حسابك.
                </p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="refund" className="border border-border/50 rounded-xl overflow-hidden bg-card">
              <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline">سياسة الاسترداد</AccordionTrigger>
              <AccordionContent className="px-5 pb-5">
                <p className="font-body text-sm text-muted-foreground leading-relaxed">
                  الاشتراكات الرقمية غير قابلة للاسترداد بعد التفعيل. ننصح بتجربة الباقة الشهرية أولاً. في حال وجود مشكلة تقنية، فريق الدعم جاهز لمساعدتك.
                </p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </section>

      {/* Reviews – Auto-scrolling carousel */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-10">آراء العملاء</h2>
          <ReviewsCarousel />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 bg-card/20">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-10">الأسئلة الشائعة</h2>
          <Accordion type="single" collapsible className="space-y-3">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border border-border/50 rounded-xl overflow-hidden bg-card">
                <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline text-right">{faq.q}</AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <p className="font-body text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="py-20 bg-gradient-to-t from-card to-background">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-4">جاهز للبدء؟</h2>
          <p className="font-body text-muted-foreground mb-8">اشترك الآن واستمتع بآلاف القنوات والأفلام والمسلسلات</p>
          <button
            onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
            className="px-10 py-4 rounded-xl bg-primary text-primary-foreground font-display font-bold text-lg hover:bg-primary/90 transition-all shadow-xl shadow-primary/20"
          >
            اشترك الآن
          </button>
          <p className="font-body text-xs text-muted-foreground mt-10">
            سوبريم — متجر معتمد | شروط الاستخدام | سياسة الاسترجاع
          </p>
        </div>
      </section>

      {/* Floating WhatsApp Button */}
      <a
        href={WA_LINK}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 left-6 z-50 group"
      >
        <div className="relative flex items-center">
          {/* Tooltip */}
          <span className="absolute left-16 bg-card border border-border rounded-lg px-3 py-1.5 font-body text-xs text-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg pointer-events-none">
            تواصل معنا عبر واتساب
          </span>
          {/* Button */}
          <div className="w-14 h-14 rounded-full bg-success flex items-center justify-center shadow-lg shadow-success/30 hover:shadow-xl hover:shadow-success/40 hover:scale-105 transition-all">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" className="text-success-foreground">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
              <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
            </svg>
          </div>
          {/* Pulse ring */}
          <div className="absolute inset-0 w-14 h-14 rounded-full bg-success/30 animate-ping" />
        </div>
      </a>

      {/* Checkout Dialog */}
      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        variant={selectedV}
      />
    </div>
  );
};

const PricingCard: React.FC<{
  variant: Variant;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ variant, isSelected, onSelect }) => {
  const isYearly = variant.id === 'yearly';

  return (
    <button
      onClick={onSelect}
      className={`relative p-6 rounded-2xl border-2 transition-all duration-300 text-right hover:-translate-y-1 ${
        isSelected
          ? 'border-primary bg-primary/5 shadow-xl shadow-primary/10'
          : 'border-border/50 bg-card hover:border-muted-foreground/30'
      } ${isYearly ? 'ring-2 ring-gold/30' : ''}`}
    >
      {variant.badge && (
        <span className={`absolute -top-3 right-4 px-3 py-1 rounded-full text-xs font-display font-bold ${
          isYearly ? 'bg-gold text-gold-foreground' : 'bg-primary text-primary-foreground'
        }`}>
          {variant.badge}
        </span>
      )}
      <h3 className="font-display text-sm font-bold text-foreground mb-4 mt-1">{variant.label}</h3>
      <div className="mb-4">
        <span className="font-display text-3xl font-bold text-foreground">{variant.price}</span>
        <span className="font-body text-sm text-muted-foreground mr-1">ر.س</span>
      </div>
      <div className="space-y-2 text-xs font-body text-muted-foreground">
        <p>المدة: {variant.duration}</p>
        <p>الأجهزة: {variant.devices}</p>
      </div>
      {isSelected && (
        <div className="absolute top-3 left-3 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
          <svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-primary-foreground">
            <path d="M2 6L5 9L10 3" />
          </svg>
        </div>
      )}
    </button>
  );
};

export default StorePage;
