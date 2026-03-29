import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Phone, Shield, ArrowRight, MessageCircle, UserPlus } from 'lucide-react';
import { useCustomer } from '@/contexts/CustomerContext';
import { normalizePhone } from '@/utils/normalizePhone';
import PhoneInput from '@/components/PhoneInput';
import { showBottomToast } from '@/components/ui/BottomToast';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const GENERIC_PHONE_ERROR = 'الرقم غير صحيح';

interface Props {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

const CustomerAuthGate: React.FC<Props> = ({
  children,
  title = 'تسجيل الدخول',
  description = 'أدخل رقم جوالك للمتابعة',
}) => {
  const { isLoggedIn, isRestoring, login } = useCustomer();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState<'info' | 'otp'>('info');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('SA');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [phoneError, setPhoneError] = useState('');
  const [authError, setAuthError] = useState('');

  const isTouchSafari = useMemo(() => isTouchSafariBrowser(), []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (isRestoring) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isLoggedIn) return <>{children}</>;

  const validatePhone = () => {
    const result = normalizePhone(phone, countryCode);
    if (!result.valid || !result.normalized) {
      setPhoneError(result.error || GENERIC_PHONE_ERROR);
      return null;
    }
    setPhoneError('');
    return result;
  };

  const getDeviceInfo = () => ({
    device_type: /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
    device_os: getDeviceOS(),
    user_agent: navigator.userAgent.slice(0, 500),
  });

  const callAuthFunction = async (path: 'send-otp' | 'verify-otp', payload: Record<string, unknown>) => {
    if (!SUPABASE_URL) {
      throw new Error('تعذر الاتصال بالخدمة، حاول مرة أخرى لاحقاً');
    }

    const res = await fetch(`${SUPABASE_URL}/functions/v1/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const raw = await res.text();
    let data: any = {};
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      data = {};
    }

    return { res, data };
  };

  const mapApiError = (status: number, data: any, fallback: string) => {
    if (typeof data?.error === 'string' && data.error.trim()) return data.error;
    if (status === 404) return 'أنت لست مسجلاً';
    if (status === 429 && typeof data?.wait === 'number') return `يرجى الانتظار ${data.wait} ثانية`;
    return fallback;
  };

  const mapClientError = (error: unknown, fallback: string) => {
    const message = error instanceof Error ? error.message : '';
    if (/failed to fetch|network|load failed/i.test(message)) {
      return 'تعذر الاتصال بالخادم، حاول مرة أخرى';
    }
    return message || fallback;
  };

  const handleSendOtp = async () => {
    if (loading) return;

    setAuthError('');

    if (mode === 'register' && (!name.trim() || name.trim().length < 2)) {
      const message = 'يرجى إدخال الاسم';
      setAuthError(message);
      showBottomToast(message);
      return;
    }

    if (!phone.trim()) {
      setPhoneError(GENERIC_PHONE_ERROR);
      setAuthError(GENERIC_PHONE_ERROR);
      showBottomToast(GENERIC_PHONE_ERROR);
      return;
    }

    const phoneResult = validatePhone();
    if (!phoneResult) {
      setAuthError(GENERIC_PHONE_ERROR);
      showBottomToast(GENERIC_PHONE_ERROR);
      return;
    }

    setLoading(true);
    try {
      const { res, data } = await callAuthFunction('send-otp', {
        phone: phoneResult.normalized,
        name: mode === 'register' ? name.trim() : undefined,
        mode,
        device_info: getDeviceInfo(),
      });

      if (!res.ok) {
        if (typeof data.wait === 'number') setCooldown(data.wait);
        const message = mapApiError(res.status, data, 'تعذر إرسال رمز التحقق');
        setAuthError(message);
        showBottomToast(message);
        return;
      }

      setAuthError('');
      showBottomToast('تم إرسال رمز التحقق عبر واتساب ✅');
      setStep('otp');
      setCooldown(60);
    } catch (error) {
      const message = mapClientError(error, 'حدث خطأ');
      setAuthError(message);
      showBottomToast(message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (loading) return;

    setAuthError('');

    if (!otp || otp.length !== 4) {
      const message = 'يرجى إدخال رمز التحقق المكون من 4 أرقام';
      setAuthError(message);
      showBottomToast(message);
      return;
    }

    const phoneResult = normalizePhone(phone, countryCode);
    if (!phoneResult.valid || !phoneResult.normalized) {
      const message = phoneResult.error || GENERIC_PHONE_ERROR;
      setPhoneError(message);
      setAuthError(message);
      showBottomToast(message);
      return;
    }

    setLoading(true);
    try {
      const { res, data } = await callAuthFunction('verify-otp', {
        phone: phoneResult.normalized,
        code: otp,
        name: mode === 'register' ? name.trim() : undefined,
        mode,
        device_info: getDeviceInfo(),
      });

      if (!res.ok) {
        const message = mapApiError(res.status, data, 'رمز التحقق غير صحيح');
        setAuthError(message);
        showBottomToast(message);
        return;
      }

      if (!data.customer) {
        const message = 'تعذر تحميل بيانات الحساب، حاول مرة أخرى';
        setAuthError(message);
        showBottomToast(message);
        return;
      }

      setAuthError('');
      const tokens = data.access_token && data.refresh_token
        ? { access_token: data.access_token, refresh_token: data.refresh_token }
        : undefined;
      login(data.customer, data.subscriptions || [], tokens);
      showBottomToast('تم تسجيل الدخول بنجاح ✅');
    } catch (error) {
      const message = mapClientError(error, 'حدث خطأ أثناء التحقق');
      setAuthError(message);
      showBottomToast(message);
    } finally {
      setLoading(false);
    }
  };

  const cardClassName = isTouchSafari
    ? 'w-full max-w-md border-border/60 bg-card shadow-lg'
    : 'w-full max-w-md border-border/50 bg-card/90 backdrop-blur-xl shadow-2xl';

  const pageClassName = isTouchSafari
    ? 'min-h-screen flex items-center justify-center px-4 py-8 pt-20'
    : 'min-h-screen flex items-center justify-center px-4 py-12 pt-20';

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <div className={pageClassName}>
        <Card className={cardClassName}>
          {step === 'info' ? (
            <>
              <CardHeader className="text-center pb-2">
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 ring-4 ring-primary/5">
                  {mode === 'login' ? (
                    <Phone className="h-9 w-9 text-primary" />
                  ) : (
                    <UserPlus className="h-9 w-9 text-primary" />
                  )}
                </div>
                <CardTitle className="text-2xl font-display">
                  {mode === 'login' ? title : 'إنشاء حساب جديد'}
                </CardTitle>
                <p className="mt-2 text-sm text-muted-foreground">
                  {mode === 'login' ? description : 'أدخل اسمك ورقم جوالك لإنشاء حساب'}
                </p>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {mode === 'register' && (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-foreground">الاسم الكامل</label>
                    <Input
                      type="text"
                      placeholder="مثال: صالح"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (authError) setAuthError('');
                      }}
                      className="text-right text-base md:text-base"
                      maxLength={50}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">رقم الجوال</label>
                  <PhoneInput
                    value={phone}
                    country={countryCode}
                    onChange={(localNumber, c) => {
                      setPhone(localNumber);
                      setCountryCode(c);
                      setPhoneError('');
                      if (authError) setAuthError('');
                    }}
                    placeholder="رقم الواتس"
                    error={phoneError}
                    safariSafe={isTouchSafari}
                  >
                    {authError && <p className="text-xs text-destructive text-center">{authError}</p>}
                    <p className="text-[11px] text-muted-foreground">
                      ملاحظة: يجب أن يكون رقم الجوال مطابقًا لرقمك المستخدم في سلة حتى يتم جلب بيانات اشتراكك.
                    </p>
                  </PhoneInput>
                </div>

                <Button className="w-full h-12 text-base font-bold" onClick={handleSendOtp} disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      إرسال رمز التحقق
                      <ArrowRight className="h-4 w-4 mr-2" />
                    </>
                  )}
                </Button>

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>سيصلك رمز التحقق عبر واتساب</span>
                </div>

                <div className="pt-1 text-center">
                  <button
                    onClick={() => {
                      setMode(mode === 'login' ? 'register' : 'login');
                      setStep('info');
                      setOtp('');
                      setAuthError('');
                    }}
                    className="text-xs text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
                  >
                    {mode === 'login' ? 'إنشاء حساب جديد' : 'لديك حساب؟ تسجيل الدخول'}
                  </button>
                </div>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader className="text-center pb-2">
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 ring-4 ring-primary/5">
                  <Shield className="h-9 w-9 text-primary" />
                </div>
                <CardTitle className="text-2xl font-display">رمز التحقق</CardTitle>
                <p className="mt-2 text-sm text-muted-foreground">
                  أدخل الرمز المرسل عبر واتساب إلى{' '}
                  <span className="font-mono text-foreground" dir="ltr">
                    {countryCode} {phone}
                  </span>
                </p>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="0000"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 4));
                    if (authError) setAuthError('');
                  }}
                  className="h-14 text-center text-3xl tracking-[0.6em] font-mono text-base md:text-base"
                  dir="ltr"
                  maxLength={4}
                  autoFocus={!isTouchSafari}
                />

                {authError && <p className="text-xs text-destructive text-center">{authError}</p>}

                <Button className="w-full h-12 text-base font-bold" onClick={handleVerifyOtp} disabled={loading}>
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'تحقق'}
                </Button>

                <div className="flex items-center justify-between">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setStep('info');
                      setOtp('');
                      setAuthError('');
                    }}
                  >
                    تغيير الرقم
                  </Button>
                  <Button variant="link" size="sm" disabled={cooldown > 0 || loading} onClick={handleSendOtp}>
                    {cooldown > 0 ? `إعادة الإرسال (${cooldown}ث)` : 'إعادة إرسال الرمز'}
                  </Button>
                </div>
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
};

function getDeviceOS(): string {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS/i.test(ua)) return 'macOS';
  if (/iPhone|iPad/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Linux/i.test(ua)) return 'Linux';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  return 'Unknown';
}

function isTouchSafariBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;

  const ua = navigator.userAgent;
  const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|EdgiOS|FxiOS|Firefox|Android/i.test(ua);
  const isAppleTouchDevice = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  return isSafari && isAppleTouchDevice;
}

export default CustomerAuthGate;
