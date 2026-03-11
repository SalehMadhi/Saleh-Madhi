import React, { useState } from 'react';
import { product, variants, faqs, reviews, paymentMethods, type Variant } from './ProductData';
import CheckoutDialog from './CheckoutDialog';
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

const StorePage: React.FC<StorePageProps> = ({ onNavigate }) => {
  const [selectedVariant, setSelectedVariant] = useState<string>('quarterly');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const selectedV = variants.find(v => v.id === selectedVariant) || null;

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Hero Section */}
      <section id="hero" className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-card via-background to-background" />
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-20 right-20 w-72 h-72 rounded-full bg-primary/20 blur-[100px]" />
          <div className="absolute bottom-10 left-10 w-96 h-96 rounded-full bg-gold/10 blur-[120px]" />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 py-16 md:py-24">
          <div className="text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gold/10 border border-gold/20">
              <span className="w-2 h-2 rounded-full bg-gold animate-pulse" />
              <span className="font-body text-xs text-gold">تفعيل فوري — جاهز خلال دقائق</span>
            </div>
            <h1 className="font-display text-3xl md:text-5xl font-bold text-foreground leading-tight">
              {product.shortTitle}
            </h1>
            <p className="font-body text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              {product.heroSubline}
            </p>
            <div className="flex flex-wrap justify-center gap-3 mt-6">
              <button
                onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-8 py-3.5 rounded-lg bg-primary text-primary-foreground font-display font-bold text-lg hover:bg-primary/90 transition-all shadow-lg shadow-primary/25"
              >
                اشترك الآن
              </button>
              <a
                href={WA_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="px-8 py-3.5 rounded-lg bg-success text-success-foreground font-display font-bold text-lg hover:bg-success/90 transition-all flex items-center gap-2"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                  <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
                </svg>
                تواصل واتساب
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="border-y border-border bg-card/50 py-6">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-wrap items-center justify-center gap-6 md:gap-10">
            <div className="flex items-center gap-2 text-gold">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <span className="font-body text-sm text-muted-foreground">موثّق في منصة الأعمال</span>
            </div>
            <div className="flex items-center gap-2 text-gold">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              <span className="font-body text-sm text-muted-foreground">دفع آمن ومشفّر</span>
            </div>
            <div className="flex items-center gap-2 text-gold">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
              <span className="font-body text-sm text-muted-foreground">تقييم 4.9/5 من العملاء</span>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {paymentMethods.slice(0, 5).map(m => (
                <span key={m} className="px-2.5 py-1 rounded bg-muted text-xs font-body text-muted-foreground">{m}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Content Sections - Quick Navigation */}
      <section className="py-12">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-8">استكشف المحتوى</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { key: 'live', title: 'القنوات المباشرة', count: '+14,600', desc: 'قنوات عربية وعالمية ورياضية', icon: '📺' },
              { key: 'vod', title: 'الأفلام', count: '+63,000', desc: 'أفلام بجودة عالية مترجمة', icon: '🎬' },
              { key: 'series', title: 'المسلسلات', count: '+14,000', desc: 'مسلسلات عربية وأجنبية', icon: '📀' },
            ].map(section => (
              <button
                key={section.key}
                onClick={() => onNavigate(section.key)}
                className="group relative p-6 rounded-xl bg-card border border-border hover:border-primary/50 transition-all text-right overflow-hidden"
              >
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-l from-primary to-gold opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="text-3xl mb-3 block">{section.icon}</span>
                <h3 className="font-display text-lg font-bold text-foreground mb-1">{section.title}</h3>
                <p className="font-display text-2xl font-bold text-primary mb-1">{section.count}</p>
                <p className="font-body text-sm text-muted-foreground">{section.desc}</p>
                <div className="absolute bottom-4 left-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary rotate-180">
                    <path d="M8 4L14 10L8 16" strokeLinecap="round" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Why Flix Pro */}
      <section className="py-12 bg-card/30">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-2">لماذا تختار فليكس برو؟</h2>
          <p className="font-body text-muted-foreground text-center mb-10">مميزات تجعلنا الخيار الأول للعملاء</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: '⚡', title: 'ثبات في البث', desc: 'بدون تقطيع حتى وقت المباريات' },
              { icon: '📚', title: 'مكتبة ضخمة', desc: 'أفلام ومسلسلات محدثة يومياً' },
              { icon: '🌐', title: 'دعم عربي', desc: 'فريق دعم متخصص 24/7' },
              { icon: '🚀', title: 'تفعيل فوري', desc: 'جاهز خلال دقائق من الدفع' },
            ].map((f, i) => (
              <div key={i} className="p-5 rounded-xl bg-card border border-border text-center">
                <span className="text-3xl mb-3 block">{f.icon}</span>
                <h3 className="font-display text-sm font-bold text-foreground mb-1">{f.title}</h3>
                <p className="font-body text-xs text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-16">
        <div className="max-w-5xl mx-auto px-4">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-2">اختر باقتك</h2>
          <p className="font-body text-muted-foreground text-center mb-10">جميع الباقات تشمل نفس المحتوى والمميزات</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {variants.map((v) => (
              <PricingCard
                key={v.id}
                variant={v}
                isSelected={selectedVariant === v.id}
                onSelect={() => setSelectedVariant(v.id)}
              />
            ))}
          </div>
          <div className="text-center mt-8">
            <button
              onClick={() => setCheckoutOpen(true)}
              className="px-10 py-4 rounded-lg bg-primary text-primary-foreground font-display font-bold text-xl hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 animate-pulse-glow"
            >
              اشترك الآن — {selectedV?.price} ر.س
            </button>
            <p className="font-body text-xs text-muted-foreground mt-3">سيتم توجيهك لإتمام الطلب</p>
          </div>
        </div>
      </section>

      {/* Product Details Accordion */}
      <section id="details" className="py-12 bg-card/30">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-8">التفاصيل التقنية</h2>
          <Accordion type="single" collapsible className="space-y-2">
            <AccordionItem value="desc" className="border border-border rounded-lg overflow-hidden bg-card">
              <AccordionTrigger className="px-4 py-3 font-display text-sm hover:no-underline">وصف المنتج</AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <ul className="space-y-2">
                  {product.fullDescription.map((line, i) => (
                    <li key={i} className="font-body text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      {line}
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="compat" className="border border-border rounded-lg overflow-hidden bg-card">
              <AccordionTrigger className="px-4 py-3 font-display text-sm hover:no-underline">الأجهزة المتوافقة</AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <p className="font-body text-sm text-muted-foreground">
                  يعمل على: شاشات ذكية (Android TV, Samsung, LG)، أجهزة الجوال (Android/iOS)، أجهزة الكمبيوتر (Windows/Mac)، وأجهزة IPTV المخصصة.
                </p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="activate" className="border border-border rounded-lg overflow-hidden bg-card">
              <AccordionTrigger className="px-4 py-3 font-display text-sm hover:no-underline">طرق التفعيل</AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <p className="font-body text-sm text-muted-foreground">
                  بعد إتمام الدفع، ستصلك بيانات التفعيل عبر البريد الإلكتروني والواتساب خلال دقائق. يمكنك أيضاً الوصول لبيانات اشتراكك من صفحة حسابك.
                </p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="refund" className="border border-border rounded-lg overflow-hidden bg-card">
              <AccordionTrigger className="px-4 py-3 font-display text-sm hover:no-underline">سياسة الاسترداد</AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <p className="font-body text-sm text-muted-foreground">
                  الاشتراكات الرقمية غير قابلة للاسترداد بعد التفعيل. ننصح بتجربة الباقة الشهرية أولاً. في حال وجود مشكلة تقنية، فريق الدعم جاهز لمساعدتك.
                </p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </section>

      {/* Reviews */}
      <section className="py-12">
        <div className="max-w-4xl mx-auto px-4">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-8">آراء العملاء</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {reviews.map((r, i) => (
              <div key={i} className="p-5 rounded-xl bg-card border border-border">
                <div className="flex gap-0.5 mb-3">
                  {Array.from({ length: r.rating }).map((_, j) => (
                    <svg key={j} width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-gold">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                  ))}
                </div>
                <p className="font-body text-sm text-muted-foreground mb-3">"{r.text}"</p>
                <p className="font-display text-xs font-bold text-foreground">{r.name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-12 bg-card/30">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-8">الأسئلة الشائعة</h2>
          <Accordion type="single" collapsible className="space-y-2">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border border-border rounded-lg overflow-hidden bg-card">
                <AccordionTrigger className="px-4 py-3 font-display text-sm hover:no-underline text-right">{faq.q}</AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <p className="font-body text-sm text-muted-foreground">{faq.a}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="py-16 bg-gradient-to-t from-card to-background">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="font-display text-2xl font-bold text-foreground mb-3">جاهز للبدء؟</h2>
          <p className="font-body text-muted-foreground mb-6">اشترك الآن واستمتع بآلاف القنوات والأفلام والمسلسلات</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
              className="px-8 py-3.5 rounded-lg bg-primary text-primary-foreground font-display font-bold hover:bg-primary/90 transition-all"
            >
              اشترك الآن
            </button>
            <a
              href={WA_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-3.5 rounded-lg bg-success text-success-foreground font-display font-bold hover:bg-success/90 transition-all flex items-center gap-2"
            >
              تواصل واتساب
            </a>
          </div>
          <p className="font-body text-xs text-muted-foreground mt-8">
            سوبريم — متجر معتمد | شروط الاستخدام | سياسة الاسترجاع
          </p>
        </div>
      </section>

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
      className={`relative p-5 rounded-xl border-2 transition-all text-right ${
        isSelected
          ? 'border-primary bg-primary/5 shadow-lg shadow-primary/10'
          : 'border-border bg-card hover:border-muted-foreground/30'
      } ${isYearly ? 'ring-2 ring-gold/30' : ''}`}
    >
      {variant.badge && (
        <span className={`absolute -top-3 right-4 px-3 py-0.5 rounded-full text-xs font-display font-bold ${
          isYearly ? 'bg-gold text-gold-foreground' : 'bg-primary text-primary-foreground'
        }`}>
          {variant.badge}
        </span>
      )}
      <h3 className="font-display text-sm font-bold text-foreground mb-3 mt-1">{variant.label}</h3>
      <div className="mb-3">
        <span className="font-display text-3xl font-bold text-foreground">{variant.price}</span>
        <span className="font-body text-sm text-muted-foreground mr-1">ر.س</span>
      </div>
      <div className="space-y-1.5 text-xs font-body text-muted-foreground">
        <p>المدة: {variant.duration}</p>
        <p>الأجهزة: {variant.devices}</p>
      </div>
      {isSelected && (
        <div className="absolute top-3 left-3 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-primary-foreground">
            <path d="M2 6L5 9L10 3" />
          </svg>
        </div>
      )}
    </button>
  );
};

export default StorePage;
