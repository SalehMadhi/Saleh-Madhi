import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, Phone, Shield, ArrowRight, MessageCircle, UserPlus } from 'lucide-react';
import { useCustomer } from '@/contexts/CustomerContext';
import { hasInvalidPhoneInput, normalizePhone } from '@/lib/phoneUtils';
import logoIcon from '@/assets/logo-icon-transparent.png';
import CountryPhoneInput from '@/components/CountryPhoneInput';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const GENERIC_PHONE_ERROR = 'الرقم غير صحيح';

interface Props {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

const NAV_ITEMS = [
  { icon: '🏠', label: 'الرئيسية', path: '/' },
  { icon: '📺', label: 'القنوات', path: '/channels' },
  { icon: '🎬', label: 'الأفلام', path: '/movies' },
  { icon: '🍿', label: 'المسلسلات', path: '/series' },
  { icon: '🚀', label: 'اختبار السرعة', path: '/speed' },
  { icon: '🎁', label: 'التجربة المجانية', path: '/free-trial' },
  { icon: '👤', label: 'حسابي', path: '/my-account' },
  { icon: '❓', label: 'الأسئلة الشائعة', path: '/faq' },
];

const CustomerAuthGate: React.FC<Props> = ({
  children,
  title = 'تسجيل الدخول',
  description = 'أدخل رقم جوالك للمتابعة',
}) => {
  const navigate = useNavigate();
  const { isLoggedIn, isRestoring, login } = useCustomer();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState<'info' | 'otp'>('info');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+966');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [phoneError, setPhoneError] = useState('');
  const [authError, setAuthError] = useState('');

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

  const getFullPhone = () => {
    const stripped = phone.replace(/[^0-9]/g, '');
    const codeDigits = countryCode.replace('+', '');
    // If user already typed with country code, don't double it
    if (stripped.startsWith(codeDigits)) return stripped;
    // If starts with 0 (local), remove leading 0
    if (stripped.startsWith('0')) return codeDigits + stripped.slice(1);
    return codeDigits + stripped;
  };

  const validatePhone = () => {
    const fullPhone = getFullPhone();
    const result = normalizePhone(fullPhone);
    if (!result.isValid) {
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
      toast.error(message);
      return;
    }

    if (hasInvalidPhoneInput(phone)) {
      setPhoneError(GENERIC_PHONE_ERROR);
      setAuthError(GENERIC_PHONE_ERROR);
      toast.error(GENERIC_PHONE_ERROR);
      return;
    }

    const phoneResult = validatePhone();
    if (!phoneResult) {
      setAuthError(GENERIC_PHONE_ERROR);
      toast.error(GENERIC_PHONE_ERROR);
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
        toast.error(message);
        return;
      }

      setAuthError('');
      toast.success('تم إرسال رمز التحقق عبر واتساب ✅');
      setStep('otp');
      setCooldown(60);
    } catch (error) {
      const message = mapClientError(error, 'حدث خطأ');
      setAuthError(message);
      toast.error(message);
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
      toast.error(message);
      return;
    }

    if (hasInvalidPhoneInput(phone)) {
      setPhoneError(GENERIC_PHONE_ERROR);
      setAuthError(GENERIC_PHONE_ERROR);
      toast.error(GENERIC_PHONE_ERROR);
      return;
    }

    const phoneResult = normalizePhone(phone);
    if (!phoneResult.isValid) {
      const message = phoneResult.error || GENERIC_PHONE_ERROR;
      setPhoneError(message);
      setAuthError(message);
      toast.error(message);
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
        toast.error(message);
        return;
      }

      if (!data.customer) {
        const message = 'تعذر تحميل بيانات الحساب، حاول مرة أخرى';
        setAuthError(message);
        toast.error(message);
        return;
      }

      setAuthError('');
      const tokens = data.access_token && data.refresh_token
        ? { access_token: data.access_token, refresh_token: data.refresh_token }
        : undefined;
      login(data.customer, data.subscriptions || [], tokens);
      toast.success('تم تسجيل الدخول بنجاح ✅');
    } catch (error) {
      const message = mapClientError(error, 'حدث خطأ أثناء التحقق');
      setAuthError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Auth content */}
      <div className="min-h-screen flex items-center justify-center px-4 py-12 pt-20">
        <Card className="w-full max-w-md border-border/50 bg-card/90 backdrop-blur-xl shadow-2xl">
          {step === 'info' ? (
            <>
              <CardHeader className="text-center pb-2">
                <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-4 ring-4 ring-primary/5">
                  {mode === 'login' ? (
                    <Phone className="h-9 w-9 text-primary" />
                  ) : (
                    <UserPlus className="h-9 w-9 text-primary" />
                  )}
                </div>
                <CardTitle className="text-2xl font-display">
                  {mode === 'login' ? title : 'إنشاء حساب جديد'}
                </CardTitle>
                <p className="text-muted-foreground mt-2 text-sm">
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
                      className="text-right"
                      maxLength={50}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">رقم الجوال</label>
                  <CountryPhoneInput
                    phone={phone}
                    onPhoneChange={(val) => {
                      setPhone(val);
                      setPhoneError(hasInvalidPhoneInput(val) ? GENERIC_PHONE_ERROR : '');
                      if (authError) setAuthError('');
                    }}
                    countryCode={countryCode}
                    onCountryCodeChange={setCountryCode}
                    placeholder="رقم الواتس"
                    error={phoneError}
                  >
                    {authError && <p className="text-xs text-destructive text-center">{authError}</p>}
                    <p className="text-[11px] text-muted-foreground">
                      ملاحظة: يجب أن يكون رقم الجوال مطابقًا لرقمك المستخدم في سلة حتى يتم جلب بيانات اشتراكك.
                    </p>
                  </CountryPhoneInput>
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

                <div className="text-center pt-1">
                  <button
                    onClick={() => {
                      setMode(mode === 'login' ? 'register' : 'login');
                      setStep('info');
                      setOtp('');
                      setAuthError('');
                    }}
                    className="text-xs text-primary hover:text-primary/80 underline underline-offset-4 transition-colors"
                  >
                    {mode === 'login' ? 'إنشاء حساب جديد' : 'لديك حساب؟ تسجيل الدخول'}
                  </button>
                </div>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader className="text-center pb-2">
                <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-4 ring-4 ring-primary/5">
                  <Shield className="h-9 w-9 text-primary" />
                </div>
                <CardTitle className="text-2xl font-display">رمز التحقق</CardTitle>
                <p className="text-muted-foreground mt-2 text-sm">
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
                  className="text-center text-3xl tracking-[0.6em] font-mono h-14"
                  dir="ltr"
                  maxLength={4}
                  autoFocus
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

export default CustomerAuthGate;
