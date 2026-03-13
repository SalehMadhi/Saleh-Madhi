import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { product, variants, faqs, reviews, type Variant } from './ProductData';

import ContentShowcase from './ContentShowcase';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';

// Cinematic poster thumbnails for hero background grid — 4 rows of posters
const POSTER_ROWS = [
  Array.from({ length: 10 }, (_, i) => `https://picsum.photos/id/${10 + i}/200/300`),
  Array.from({ length: 10 }, (_, i) => `https://picsum.photos/id/${20 + i}/200/300`),
  Array.from({ length: 10 }, (_, i) => `https://picsum.photos/id/${30 + i}/200/300`),
  Array.from({ length: 10 }, (_, i) => `https://picsum.photos/id/${40 + i}/200/300`),
];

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

  const exitTransform = slideDir === 'next' ? 'translate-x-full' : '-translate-x-full';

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

const StorePage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [showStickyBtn, setShowStickyBtn] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  // Ordered for 2x2 grid: yearly, semi, quarterly, monthly
  const gridVariants = ['yearly', 'semi', 'quarterly', 'monthly']
    .map(id => variants.find(v => v.id === id)!)
    .filter(Boolean);

  const selectedV = variants.find(v => v.id === selectedVariant) || null;

  /* ── IntersectionObserver for sticky CTA ── */
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const shouldShow = !entry.isIntersecting;
        if (shouldShow) {
          setShowStickyBtn(true);
          // small delay so DOM renders before animating in
          requestAnimationFrame(() => setStickyVisible(true));
        } else {
          setStickyVisible(false);
          // wait for slide-down animation to finish before unmounting
          setTimeout(() => setShowStickyBtn(false), 350);
        }
      },
      { threshold: 0 }
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  /* ── Navbar scroll transparency ── */
  useEffect(() => {
    const handleScroll = () => {
      const navbar = document.querySelector('.navbar-scroll') as HTMLElement;
      if (!navbar) return;
      if (window.scrollY > 50) {
        navbar.style.background = 'rgba(0,0,0,0.85)';
        navbar.style.backdropFilter = 'blur(12px)';
      } else {
        navbar.style.background = 'transparent';
        navbar.style.backdropFilter = 'none';
      }
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  /* ── Show summary bar when package selected ── */
  useEffect(() => {
    if (selectedV) {
      setShowSummary(true);
    }
  }, [selectedV]);

  const closeSummary = () => {
    setShowSummary(false);
    setSelectedVariant(null);
  };

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* ═══ Hero Section ═══ */}
      <section ref={heroRef} id="hero" className="relative overflow-hidden min-h-[85vh] flex items-end">
        {/* Scrolling poster grid background */}
        <div className="absolute inset-0" style={{ opacity: 0.6 }}>
          <div className="absolute inset-0" style={{ transform: 'rotate(-15deg) scale(1.5)', transformOrigin: 'center center' }}>
            {POSTER_ROWS.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="flex gap-1.5 mb-1.5"
                style={{
                  animation: `heroMarquee${rowIdx % 2 === 0 ? '' : 'Reverse'} 40s linear infinite`,
                  width: 'max-content',
                }}
              >
                {/* Double the posters for seamless loop */}
                {[...row, ...row].map((url, i) => (
                  <div key={i} className="w-[120px] md:w-[150px] shrink-0 aspect-[2/3] rounded-md overflow-hidden bg-card">
                    <img src={url} alt="" loading="lazy" draggable={false} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Gradient overlay — transparent top, dark bottom */}
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.3) 30%, rgba(0,0,0,0.75) 55%, rgba(0,0,0,0.92) 75%, hsl(240 7% 6%) 100%)',
        }} />

        {/* Content */}
        <div className="relative max-w-6xl mx-auto px-4 pb-12 md:pb-16 w-full z-10">
          <div className="text-center space-y-5">
            {/* Marketing text line 1 — bold large */}
            <h1
              className="font-display font-black animate-fade-in"
              style={{
                fontSize: 'clamp(1.8rem, 5vw, 3rem)',
                color: '#f0f0f0',
              }}
            >
              بث مستقر بدون تقطيع
            </h1>

            {/* Marketing text line 2 — smaller */}
            <p
              className="font-display text-base md:text-xl font-medium animate-fade-in"
              style={{ animationDelay: '0.15s', animationFillMode: 'both', color: '#b0b0b0' }}
            >
              سيرفرات أجنبية قوية مدعومة بالعربي بالكامل
            </p>

            {/* Stats row — channels, movies, series */}
            <div className="flex items-center justify-center gap-6 md:gap-10 animate-fade-in" style={{ animationDelay: '0.3s', animationFillMode: 'both' }}>
              {[
                { number: '+14,903', label: 'قناة', icon: '📡' },
                { number: '+63,576', label: 'فيلم', icon: '🎬' },
                { number: '+14,793', label: 'مسلسل', icon: '🍿' },
              ].map((s, i) => (
                <div key={i} className="text-center">
                  <span className="text-lg md:text-xl">{s.icon}</span>
                  <p className="font-display text-lg md:text-2xl font-black" style={{ color: '#e0e0e0' }}>{s.number}</p>
                  <p className="font-body text-xs md:text-sm" style={{ color: '#999' }}>{s.label}</p>
                </div>
              ))}
            </div>

            {/* CTA Buttons — reordered */}
            <div className="flex flex-col items-center gap-3 mt-6 animate-fade-in" style={{ animationDelay: '0.5s', animationFillMode: 'both' }}>
              {/* Primary CTA — standalone */}
              <button
                onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
                className="btn-cta-primary font-display text-lg px-10 py-4"
              >
                اشترك الآن
              </button>
              {/* Secondary links — small, no background */}
              <div className="flex items-center gap-6">
                <button
                  onClick={() => navigate('/channels')}
                  className="font-display text-sm font-medium transition-colors hover:text-foreground"
                  style={{ color: '#aaa' }}
                >
                  مشاهدة الاشتراك
                </button>
                <span style={{ color: '#555' }}>|</span>
                <button
                  onClick={() => navigate('/free-trial')}
                  className="font-display text-sm font-medium transition-colors hover:text-foreground"
                  style={{ color: '#aaa' }}
                >
                  تجربة مجانية
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cinematic section divider */}
      <div className="hero-divider" />

      {/* Stats Counter Strip — moved up right after hero */}
      <section className="border-y border-border/50 bg-card/30 backdrop-blur-sm py-6">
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
                '📺 أكثر من 14,903 قناة',
                '🎥 أكثر من 63,576 فيلم',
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

      {/* Content Showcase - Poster Marquees */}
      <ContentShowcase />

      {/* Why Flix Pro */}
      <section className="py-10 bg-card/20">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-2">لماذا تختار فليكس برو؟</h2>
          <p className="font-body text-muted-foreground text-center mb-8">مميزات تجعلنا الخيار الأول للعملاء</p>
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
      <section id="pricing" className="py-12 pb-32">
        <div className="max-w-lg mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-2">اختر باقتك</h2>
          <p className="font-body text-muted-foreground text-center mb-8">جميع الباقات تشمل نفس المحتوى والمميزات</p>
          <div className="grid grid-cols-2 gap-3">
            {gridVariants.map((v) => (
              <PricingCard
                key={v.id}
                variant={v}
                isSelected={selectedVariant === v.id}
                onSelect={() => setSelectedVariant(v.id)}
              />
            ))}
          </div>

          {/* Trust points under packages — 2x2 grid */}
          <div className="mt-8">
            <p className="font-display text-sm font-bold text-foreground mb-4 text-center">لماذا يختارنا العملاء؟</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: '⚡', text: 'تفعيل فوري خلال أقل من دقيقة' },
                { icon: '🛡️', text: 'ضمان مدة الاشتراك كاملة' },
                { icon: '📡', text: 'سيرفرات مستقرة بدون تقطيع' },
                { icon: '📱', text: 'يعمل على جميع الأجهزة' },
              ].map((point, i) => (
                <div key={i} className="flex items-center gap-2.5 p-3 rounded-xl bg-card border border-border/50">
                  <span className="text-xl shrink-0">{point.icon}</span>
                  <span className="font-body text-xs text-muted-foreground leading-snug">{point.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Product Details - Collapsible */}
      <section id="details" className="py-10 bg-card/20">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-2">وصف المنتج</h2>
          <p className="font-body text-muted-foreground text-center mb-6">كل اللي تحتاج تعرفه عن اشتراك Flix Pro</p>

          <div className="p-5 rounded-2xl bg-card border border-border/50 mb-6">
            <h3 className="font-display text-base font-bold text-foreground mb-2 flex items-center gap-2">✨ اشتراك Flix Pro – سيرفر أجنبي بثبات عالي</h3>
            <p className="font-body text-sm text-muted-foreground leading-relaxed">لو تبي اشتراك ما يقطع ولا يعلّق، هذا هو الخيار الصح. سيرفر أجنبي قوي ومدعوم باللغة العربية 100% (قنوات + ترجمة + محتوى).</p>

            {!showMoreDetails && (
              <button
                onClick={() => setShowMoreDetails(true)}
                className="mt-4 flex items-center gap-1.5 font-display text-sm font-bold text-primary hover:text-primary/80 transition-colors mx-auto"
              >
                المزيد
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 9l6 6 6-6"/></svg>
              </button>
            )}
          </div>

          {showMoreDetails && (
            <Accordion type="single" collapsible className="space-y-3 animate-fade-in">
              <AccordionItem value="content" className="border border-border/50 rounded-xl overflow-hidden bg-card">
                <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline text-right">🔥 المحتوى</AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <ul className="space-y-3 font-body text-sm text-muted-foreground">
                    <li className="flex items-start gap-2.5"><span className="shrink-0">📡</span><span><strong className="text-foreground">+14,903 قناة عربية وعالمية</strong> — تشمل كل اللي تحتاجه:<br/>⚽ beIN Sports – MBC – ثمانية – قنوات رياضية وترفيهية كاملة</span></li>
                    <li className="flex items-start gap-2.5"><span className="shrink-0">🎬</span><span><strong className="text-foreground">أكثر من 63,576 فيلم</strong></span></li>
                    <li className="flex items-start gap-2.5"><span className="shrink-0">📺</span><span><strong className="text-foreground">أكثر من 14,793 مسلسل</strong></span></li>
                    <li className="text-xs text-muted-foreground/70 pr-7">مكتبة ضخمة ومحدثة باستمرار</li>
                  </ul>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="quality" className="border border-border/50 rounded-xl overflow-hidden bg-card">
                <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline text-right">⚡ الجودة والثبات</AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <ul className="space-y-2.5 font-body text-sm text-muted-foreground">
                    <li className="flex items-center gap-2.5"><span className="text-primary">✅</span> بث مستقر بدون تقطيع أو تأخير</li>
                    <li className="flex items-center gap-2.5"><span className="text-primary">✅</span> جودة عالية تصل إلى 4K</li>
                    <li className="flex items-center gap-2.5"><span className="text-primary">✅</span> السيرفر مصمم لتحمّل الضغط وقت المباريات</li>
                  </ul>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="compat" className="border border-border/50 rounded-xl overflow-hidden bg-card">
                <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline text-right">📱 التوافق</AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <p className="font-body text-sm text-muted-foreground mb-3">يشتغل على:</p>
                  <div className="grid grid-cols-2 gap-2.5 font-body text-sm text-muted-foreground">
                    <span className="flex items-center gap-2">📺 الشاشات الذكية</span>
                    <span className="flex items-center gap-2">📱 الجوال</span>
                    <span className="flex items-center gap-2">💻 الكمبيوتر</span>
                    <span className="flex items-center gap-2">📡 أجهزة IPTV</span>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="activate" className="border border-border/50 rounded-xl overflow-hidden bg-card">
                <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline text-right">🚀 طرق التفعيل</AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <p className="font-body text-sm text-muted-foreground leading-relaxed">
                    بعد إتمام الدفع، ستصلك بيانات التفعيل عبر الواتساب خلال دقائق.
                  </p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          )}
        </div>
      </section>

      {/* Reviews */}
      <section className="py-10">
        <div className="max-w-4xl mx-auto px-4">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-6">آراء العملاء</h2>
          <ReviewsCarousel />
        </div>
      </section>

      {/* FAQ — wrapped in a single collapsible */}
      <section id="faq" className="py-10 bg-card/20">
        <div className="max-w-3xl mx-auto px-4">
          <Collapsible open={faqOpen} onOpenChange={setFaqOpen}>
            <CollapsibleTrigger className="w-full flex items-center justify-center gap-2 mb-6 group cursor-pointer">
              <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground">الأسئلة الشائعة</h2>
              <svg
                width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                className={`text-muted-foreground transition-transform duration-300 ${faqOpen ? 'rotate-180' : ''}`}
              >
                <path d="M6 9l6 6 6-6"/>
              </svg>
            </CollapsibleTrigger>
            <CollapsibleContent>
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
            </CollapsibleContent>
          </Collapsible>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="py-12 bg-gradient-to-t from-card to-background">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-3">جاهز للبدء؟</h2>
          <p className="font-body text-muted-foreground mb-6">اشترك الآن واستمتع بآلاف القنوات والأفلام والمسلسلات</p>
          <button
            onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
            className="px-10 py-4 rounded-xl bg-primary text-primary-foreground font-display font-bold text-lg hover:bg-primary/90 transition-all shadow-xl shadow-primary/20"
          >
            اشترك الآن
          </button>

          {/* Social Media Links */}
          <div className="flex items-center justify-center gap-5 mt-8">
            <a
              href="https://instagram.com/FLIXPRO.KSA"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 px-5 py-3 rounded-xl bg-card border border-border/50 hover:border-pink-500/40 transition-all group"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-pink-400 group-hover:scale-110 transition-transform">
                <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.5"/>
                <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5"/>
                <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
              </svg>
              <span className="font-display text-sm text-muted-foreground group-hover:text-foreground transition-colors">FLIXPRO.KSA</span>
            </a>
            <a
              href="https://wa.me/966506936877"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 px-5 py-3 rounded-xl bg-card border border-border/50 hover:border-success/40 transition-all group"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" className="text-success group-hover:scale-110 transition-transform">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
              </svg>
              <span className="font-display text-sm text-muted-foreground group-hover:text-foreground transition-colors">واتساب</span>
            </a>
          </div>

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
        className="fixed bottom-24 left-6 z-50 group"
      >
        <div className="relative flex items-center">
          <span className="absolute left-16 bg-card border border-border rounded-lg px-3 py-1.5 font-body text-xs text-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg pointer-events-none">
            تواصل معنا عبر واتساب
          </span>
          <div className="w-14 h-14 rounded-full bg-success flex items-center justify-center shadow-lg shadow-success/30 hover:shadow-xl hover:shadow-success/40 hover:scale-105 transition-all">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" className="text-success-foreground">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
              <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
            </svg>
          </div>
          <div className="absolute inset-0 w-14 h-14 rounded-full bg-success/30 animate-ping" />
        </div>
      </a>

      {/* ═══ Sticky Bottom CTA (scroll-triggered) with smooth slide animation ═══ */}
      {showStickyBtn && !showSummary && (
        <button
          onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
          className="fixed bottom-0 left-0 right-0 z-40 h-14 font-display font-bold text-lg text-primary-foreground flex items-center justify-center"
          style={{
            background: 'linear-gradient(90deg, hsl(var(--gold)), hsl(var(--primary)))',
            boxShadow: '0 -4px 20px rgba(0,0,0,0.4)',
            transform: stickyVisible ? 'translateY(0)' : 'translateY(100%)',
            transition: 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        >
          اشترك الآن
        </button>
      )}

      {/* ═══ Pricing Summary Bar ═══ */}
      {showSummary && selectedV && (
        <>
          <div className="fixed inset-0 z-40" onClick={closeSummary} />
          <div
            className="fixed bottom-0 left-0 right-0 z-50 transition-transform duration-[350ms]"
            style={{
              background: '#1a1a2e',
              borderTop: '2px solid transparent',
              borderImage: 'linear-gradient(90deg, hsl(var(--gold)), hsl(var(--primary))) 1',
              animation: 'slideUpIn 0.35s cubic-bezier(0.4,0,0.2,1) forwards',
            }}
            dir="rtl"
          >
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
            </div>
            <div className="px-5 pb-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-foreground">{selectedV.label}</span>
                <span className="font-body text-sm text-muted-foreground">{selectedV.duration}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-sm text-muted-foreground">إجمالي الاشتراك</span>
                <span className="font-display text-2xl font-bold text-foreground">{selectedV.price} <span className="text-sm font-normal text-muted-foreground">ر.س</span></span>
              </div>
              <button
                onClick={() => {
                  if (selectedV.paymentUrl) window.open(selectedV.paymentUrl, '_blank');
                }}
                className="w-full py-3 rounded-lg font-display font-bold text-base text-primary-foreground transition-all hover:brightness-110"
                style={{ background: 'linear-gradient(90deg, hsl(var(--gold)), hsl(var(--primary)))' }}
              >
                أتمم الاشتراك
              </button>
            </div>
          </div>
        </>
      )}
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
