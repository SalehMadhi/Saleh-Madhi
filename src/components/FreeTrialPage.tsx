import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

const WA_NUMBER = '966506936877';

/* ── Step data ── */
const steps = [
  {
    num: 1,
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
        <path d="M14 2L14 8M14 8L10 4M14 8L18 4" />
        <rect x="6" y="10" width="16" height="14" rx="3" />
        <path d="M11 17H17" />
      </svg>
    ),
    title: 'تحميل التطبيق',
    desc: 'قم بتحميل تطبيق فليكس برو على جهازك من الرابط التالي:',
    link: 'https://www.flixproplayer.com/ar-SA',
    linkLabel: 'تحميل التطبيق',
  },
  {
    num: 2,
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
        <rect x="4" y="3" width="20" height="22" rx="3" />
        <path d="M10 12H18M10 16H15" />
        <circle cx="14" cy="8" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    ),
    title: 'فتح التطبيق',
    desc: 'بعد فتح التطبيق سيظهر لك باركود مع معلومات الجهاز.',
  },
  {
    num: 3,
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
        <path d="M8 6H20C21.1 6 22 6.9 22 8V20C22 21.1 21.1 22 20 22H8C6.9 22 6 21.1 6 20V8C6 6.9 6.9 6 8 6Z" />
        <path d="M10 10H14M10 14H18M10 18H16" />
      </svg>
    ),
    title: 'نسخ بيانات الجهاز',
    desc: 'ستجد داخل التطبيق: عنوان الماك (MAC Address) ومفتاح الجهاز (Device Key).',
  },
  {
    num: 4,
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
        <path d="M22 4L14 14L10 10" />
        <path d="M6 14V22C6 23.1 6.9 24 8 24H20C21.1 24 22 23.1 22 22V14" />
      </svg>
    ),
    title: 'إرسال البيانات',
    desc: 'قم بكتابة البيانات في الخانات أدناه وارفق صورة الباركود، ثم اضغط إرسال.',
  },
];

const FreeTrialPage: React.FC = () => {
  const navigate = useNavigate();
  const [macAddress, setMacAddress] = useState('');
  const [deviceKey, setDeviceKey] = useState('');
  const [barcodeImage, setBarcodeImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [visibleSteps, setVisibleSteps] = useState<boolean[]>(new Array(steps.length).fill(false));

  /* Scroll-triggered animations for timeline steps */
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    stepRefs.current.forEach((el, i) => {
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setVisibleSteps(prev => { const next = [...prev]; next[i] = true; return next; });
            obs.disconnect();
          }
        },
        { threshold: 0.2 }
      );
      obs.observe(el);
      observers.push(obs);
    });
    return () => observers.forEach(o => o.disconnect());
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setBarcodeImage(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const isFormValid = macAddress.trim() && deviceKey.trim() && barcodeImage;

  const handleSubmit = async () => {
    if (!isFormValid || !barcodeImage) return;
    setUploading(true);
    try {
      const fileExt = barcodeImage.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
      const { error } = await supabase.storage.from('trial-barcodes').upload(fileName, barcodeImage);
      if (error) throw error;

      const { data: urlData, error: signError } = await supabase.storage
        .from('trial-barcodes')
        .createSignedUrl(fileName, 3600);
      if (signError || !urlData?.signedUrl) throw signError || new Error('Failed to generate URL');

      const message = `🔹 *طلب تجربة مجانية - فليكس برو*\n\n📌 *عنوان الماك (MAC Address):*\n${macAddress.trim()}\n\n🔑 *مفتاح الجهاز (Device Key):*\n${deviceKey.trim()}\n\n📷 *صورة الباركود:*\n${urlData.signedUrl}`;
      window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`, '_blank');
    } catch (err) {
      console.error('Upload error:', err);
      alert('حدث خطأ أثناء رفع الصورة، حاول مرة أخرى');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <div className="max-w-2xl mx-auto px-4 py-8 md:py-16">
        {/* Back button */}
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 mb-6 font-display text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          الرجوع إلى المتجر
        </button>

        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent/10 text-accent font-display text-xs font-bold mb-4 animate-fade-in">
            🎁 تجربة مجانية
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-black text-foreground mb-3 animate-fade-in">
            اطلب تجربة مجانية
          </h1>
          <p className="font-body text-muted-foreground animate-fade-in" style={{ animationDelay: '0.1s', animationFillMode: 'both' }}>
            اتبع الخطوات التالية للحصول على تجربة مجانية لاشتراك فليكس برو
          </p>
        </div>

        {/* ══════════════════════════════════════
           VERTICAL TIMELINE INFOGRAPHIC
           ══════════════════════════════════════ */}
        <div className="relative mb-12 px-2">
          {steps.map((step, i) => {
            const isLast = i === steps.length - 1;
            return (
              <div
                key={i}
                ref={el => { stepRefs.current[i] = el; }}
                className="relative flex gap-4 transition-all duration-700 ease-out"
                style={{
                  opacity: visibleSteps[i] ? 1 : 0,
                  transform: visibleSteps[i] ? 'translateY(0)' : 'translateY(30px)',
                  transitionDelay: `${i * 120}ms`,
                }}
              >
                {/* Timeline column: circle + line */}
                <div className="flex flex-col items-center shrink-0" style={{ width: 48 }}>
                  {/* Numbered circle with gradient border */}
                  <div
                    className="relative w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))',
                      padding: 2,
                    }}
                  >
                    <div className="w-full h-full rounded-full bg-card flex items-center justify-center">
                      <span className="font-display text-lg font-black text-primary">{step.num}</span>
                    </div>
                  </div>
                  {/* Connecting line (not on last step) */}
                  {!isLast && (
                    <div
                      className="w-[2px] flex-1 min-h-[24px]"
                      style={{
                        background: 'linear-gradient(to bottom, hsl(var(--primary) / 0.4), hsl(var(--primary) / 0.1))',
                      }}
                    />
                  )}
                </div>

                {/* Content card */}
                <div className={`flex-1 pb-8 ${isLast ? 'pb-0' : ''}`}>
                  <div className="p-4 rounded-2xl bg-card border border-border/50 hover:border-primary/30 transition-colors">
                    <div className="flex items-start gap-3">
                      {/* Icon */}
                      <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        {step.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display text-sm font-bold text-foreground mb-1">{step.title}</h3>
                        <p className="font-body text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                        {step.link && (
                          <a
                            href={step.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 mt-3 px-4 py-2 rounded-lg font-display text-xs font-bold text-white transition-all hover:brightness-110"
                            style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))' }}
                          >
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                              <path d="M7 2V12M2 7H12" />
                            </svg>
                            {step.linkLabel}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ══════════════════════════════════════
           FORM — Device data
           ══════════════════════════════════════ */}
        <div className="p-6 rounded-2xl bg-card border border-border/50 space-y-5 animate-fade-in" style={{ animationDelay: '0.5s', animationFillMode: 'both' }}>
          <h2 className="font-display text-lg font-bold text-foreground text-center mb-2">بيانات الجهاز</h2>

          {/* MAC Address */}
          <div>
            <label className="block font-display text-sm font-bold text-foreground mb-1.5">
              عنوان الماك <span className="text-muted-foreground font-body font-normal">(MAC Address)</span>
            </label>
            <input
              type="text"
              value={macAddress}
              onChange={(e) => setMacAddress(e.target.value)}
              placeholder="مثال: 00:1A:2B:3C:4D:5E"
              className="w-full bg-muted border border-border rounded-xl py-3 px-4 text-sm font-body text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all"
              dir="ltr"
            />
          </div>

          {/* Device Key */}
          <div>
            <label className="block font-display text-sm font-bold text-foreground mb-1.5">
              مفتاح الجهاز <span className="text-muted-foreground font-body font-normal">(Device Key)</span>
            </label>
            <input
              type="text"
              value={deviceKey}
              onChange={(e) => setDeviceKey(e.target.value)}
              placeholder="أدخل مفتاح الجهاز الظاهر في التطبيق"
              className="w-full bg-muted border border-border rounded-xl py-3 px-4 text-sm font-body text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all"
              dir="ltr"
            />
          </div>

          {/* Barcode Image */}
          <div>
            <label className="block font-display text-sm font-bold text-foreground mb-1.5">
              صورة الباركود <span className="text-muted-foreground font-body font-normal">(من داخل التطبيق بعد التحميل)</span>
            </label>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
            {imagePreview ? (
              <div className="relative">
                <img src={imagePreview} alt="باركود" className="w-full max-h-48 object-contain rounded-xl border border-border bg-muted" />
                <button
                  onClick={() => { setBarcodeImage(null); setImagePreview(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                  className="absolute top-2 left-2 w-8 h-8 rounded-full bg-destructive/90 text-destructive-foreground flex items-center justify-center hover:bg-destructive transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M3 3L11 11M11 3L3 11" />
                  </svg>
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-8 rounded-xl border-2 border-dashed border-border hover:border-primary/50 bg-muted/30 flex flex-col items-center gap-3 transition-all hover:bg-muted/50"
              >
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-muted-foreground">
                  <rect x="4" y="4" width="24" height="24" rx="4" />
                  <path d="M4 22L12 16L18 20L24 14L28 18" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="11" cy="11" r="2" />
                </svg>
                <span className="font-body text-sm text-muted-foreground">اضغط لرفع صورة الباركود</span>
              </button>
            )}
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={!isFormValid || uploading}
            className={`w-full py-3.5 rounded-xl font-display font-bold text-base transition-all duration-300 flex items-center justify-center gap-2 ${
              isFormValid && !uploading
                ? 'bg-[#25D366] text-white hover:brightness-110 shadow-lg shadow-[#25D366]/25 hover:shadow-xl hover:-translate-y-0.5'
                : 'bg-muted text-muted-foreground cursor-not-allowed'
            }`}
          >
            {uploading ? (
              <span>جاري رفع الصورة...</span>
            ) : (
              <>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10 0C4.477 0 0 4.477 0 10c0 1.764.459 3.422 1.26 4.867L.05 19.95l5.187-1.174A9.953 9.953 0 0010 20c5.523 0 10-4.477 10-10S15.523 0 10 0zm5.834 14.166c-.242.682-1.416 1.306-1.953 1.389-.537.083-1.016.242-3.416-.713-2.906-1.154-4.76-4.108-4.904-4.3-.144-.19-1.177-1.566-1.177-2.987 0-1.42.744-2.122.998-2.414.254-.292.568-.365.757-.365.19 0 .38.002.546.01.176.008.412-.067.644.49.232.558.8 1.952.87 2.093.07.14.118.308.024.498-.094.19-.141.308-.282.474-.14.166-.296.37-.423.497-.14.14-.286.292-.123.573.163.282.726 1.197 1.559 1.938 1.069.952 1.97 1.247 2.252 1.387.282.14.446.117.61-.07.163-.19.7-.817.886-1.098.187-.282.374-.234.632-.14.258.094 1.633.77 1.914.91.282.14.47.21.54.326.07.117.07.682-.172 1.364z" />
                </svg>
                إرسال الطلب عبر الواتساب
              </>
            )}
          </button>
          <p className="font-body text-xs text-muted-foreground text-center">
            سيتم رفع صورة الباركود وإرسال رابطها مع البيانات عبر واتساب
          </p>
        </div>
      </div>
    </div>
  );
};

export default FreeTrialPage;
