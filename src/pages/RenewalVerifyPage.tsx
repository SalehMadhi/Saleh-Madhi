import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import logoIcon from '@/assets/logo-icon-transparent.png';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

type VerifyStatus = 'loading' | 'success' | 'failed';

export default function RenewalVerifyPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('order_id');

  const [status, setStatus] = useState<VerifyStatus>('loading');
  const [countdown, setCountdown] = useState(30);
  const [resultData, setResultData] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const calledRef = useRef(false);

  // Countdown timer
  useEffect(() => {
    if (status !== 'loading') return;
    const id = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(id); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [status]);

  // Execute renewal
  useEffect(() => {
    if (!orderId || calledRef.current) return;
    calledRef.current = true;

    const execute = async () => {
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/execute-renewal`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: ANON_KEY },
          body: JSON.stringify({ order_id: orderId }),
        });
        const data = await res.json();

        if (data.success || data.already_completed) {
          setResultData(data);
          setStatus('success');
        } else if (data.pending) {
          // Order not yet ready, poll
          pollOrderStatus();
        } else {
          setErrorMessage(data.message || data.error || 'فشل التمديد');
          setStatus('failed');
        }
      } catch (e: any) {
        setErrorMessage(e.message || 'حدث خطأ');
        setStatus('failed');
      }
    };

    const pollOrderStatus = async () => {
      for (let i = 0; i < 15; i++) {
        await new Promise(r => setTimeout(r, 2000));
        try {
          const res = await fetch(`${SUPABASE_URL}/functions/v1/execute-renewal`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: ANON_KEY },
            body: JSON.stringify({ order_id: orderId }),
          });
          const data = await res.json();
          if (data.success || data.already_completed) {
            setResultData(data);
            setStatus('success');
            return;
          }
          if (data.status === 'renewal_failed') {
            setErrorMessage(data.message || 'فشل التمديد');
            setStatus('failed');
            return;
          }
        } catch {}
      }
      setErrorMessage('انتهت مدة الانتظار. يرجى التحقق من صفحة حسابي.');
      setStatus('failed');
    };

    execute();
  }, [orderId]);

  if (!orderId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center" dir="rtl">
        <p className="text-muted-foreground">لم يتم تحديد الطلب</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4" dir="rtl">
      <div className="max-w-md w-full text-center space-y-6">
        {status === 'loading' && (
          <>
            {/* Animated loading circle with countdown */}
            <div className="relative w-32 h-32 mx-auto">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="54" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
                <circle
                  cx="60" cy="60" r="54" fill="none"
                  stroke="hsl(var(--primary))"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 54}`}
                  strokeDashoffset={`${2 * Math.PI * 54 * (1 - countdown / 30)}`}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-3xl font-bold font-mono text-primary">{countdown}</span>
              </div>
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">جارٍ تمديد اشتراكك...</h2>
            <p className="text-sm text-muted-foreground">يرجى عدم إغلاق هذه الصفحة</p>
            <div className="flex justify-center gap-1.5">
              {[0, 1, 2].map(i => (
                <div key={i} className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-24 h-24 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto animate-in zoom-in-50 duration-500">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-emerald-500">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h2 className="font-display text-2xl font-bold text-foreground">✅ تم تمديد اشتراكك بنجاح</h2>

            {resultData && (
              <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3 text-right">
                {resultData.order_number && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">رقم الطلب</span>
                    <span className="font-mono font-bold text-primary">#{resultData.order_number}</span>
                  </div>
                )}
                {resultData.duration_label && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">المدة المضافة</span>
                    <span className="font-bold text-foreground">{resultData.duration_label}</span>
                  </div>
                )}
                {resultData.new_expires_at && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">تاريخ الانتهاء الجديد</span>
                    <span className="font-bold text-foreground">{new Date(resultData.new_expires_at).toLocaleDateString('ar-SA')}</span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3 pt-2">
              <button
                onClick={() => navigate('/my-account')}
                className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-bold text-base hover:bg-primary/90 transition-all"
              >
                عرض حسابي
              </button>
              <button
                onClick={() => navigate('/')}
                className="w-full py-3 rounded-xl bg-card border border-border/50 text-foreground font-display font-medium text-sm hover:bg-muted transition-all"
              >
                العودة للصفحة الرئيسية
              </button>
            </div>
          </>
        )}

        {status === 'failed' && (
          <>
            <div className="w-24 h-24 rounded-full bg-destructive/15 flex items-center justify-center mx-auto animate-in zoom-in-50 duration-500">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-destructive">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">⚠️ لم يتم تمديد اشتراكك</h2>
            <p className="text-sm text-muted-foreground">{errorMessage || 'يرجى التواصل مع خدمة العملاء'}</p>

            <div className="space-y-3 pt-2">
              <a
                href="https://wa.me/966506936877"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-xl bg-emerald-600 text-white font-display font-bold text-base hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                  <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                </svg>
                تواصل عبر واتساب
              </a>
              <button
                onClick={() => navigate('/my-account')}
                className="w-full py-3 rounded-xl bg-card border border-border/50 text-foreground font-display font-medium text-sm hover:bg-muted transition-all"
              >
                العودة لحسابي
              </button>
            </div>
          </>
        )}

        {/* Logo */}
        <div className="pt-4 flex items-center justify-center gap-2 opacity-40">
          <img src={logoIcon} alt="" className="h-6 w-6" />
          <span className="font-display text-xs text-muted-foreground">فليكس برو — متجر سوبريم</span>
        </div>
      </div>
    </div>
  );
}
