import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, Phone, Shield, ArrowRight, MessageCircle } from 'lucide-react';
import { useCustomer } from '@/contexts/CustomerContext';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

function normalizePhone(phone: string): string {
  let p = phone.replace(/\s+/g, '').replace(/[^\d]/g, '');
  if (p.startsWith('05')) p = '966' + p.slice(1);
  if (p.startsWith('+966')) p = p.slice(1);
  if (!p.startsWith('966')) p = '966' + p;
  return p;
}

interface Props {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

const CustomerAuthGate: React.FC<Props> = ({
  children,
  title = 'تسجيل الدخول',
  description = 'سجّل دخولك للمتابعة',
}) => {
  const { isLoggedIn, login } = useCustomer();
  const [step, setStep] = useState<'info' | 'otp'>('info');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (isLoggedIn) return <>{children}</>;

  const handleSendOtp = async () => {
    if (!name.trim() || name.trim().length < 2) {
      toast.error('يرجى إدخال الاسم');
      return;
    }
    if (!phone || phone.replace(/\D/g, '').length < 9) {
      toast.error('يرجى إدخال رقم جوال صحيح');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.wait) setCooldown(data.wait);
        throw new Error(data.error);
      }
      toast.success('تم إرسال رمز التحقق عبر واتساب ✅');
      setStep('otp');
      setCooldown(60);
    } catch (e: any) {
      toast.error(e.message || 'حدث خطأ');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length !== 6) {
      toast.error('يرجى إدخال رمز التحقق المكون من 6 أرقام');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: otp, name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const customer = data.customer || {
        id: 'temp',
        name: name.trim(),
        phone: data.phone || normalizePhone(phone),
      };
      login(customer, data.subscriptions || []);
      toast.success('تم تسجيل الدخول بنجاح ✅');
    } catch (e: any) {
      toast.error(e.message || 'رمز التحقق غير صحيح');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12" dir="rtl">
      <Card className="w-full max-w-md border-border/50 bg-card/90 backdrop-blur-xl shadow-2xl">
        {step === 'info' ? (
          <>
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-4 ring-4 ring-primary/5">
                <Phone className="h-9 w-9 text-primary" />
              </div>
              <CardTitle className="text-2xl font-display">{title}</CardTitle>
              <p className="text-muted-foreground mt-2 text-sm">{description}</p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">الاسم الكامل</label>
                <Input
                  type="text"
                  placeholder="مثال: محمد أحمد"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-right"
                  maxLength={50}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">رقم الجوال</label>
                <Input
                  type="tel"
                  placeholder="966XXXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="text-center text-lg tracking-wider font-mono"
                  dir="ltr"
                  maxLength={15}
                />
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
                  {normalizePhone(phone)}
                </span>
              </p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <Input
                type="text"
                inputMode="numeric"
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="text-center text-3xl tracking-[0.6em] font-mono h-14"
                dir="ltr"
                maxLength={6}
                autoFocus
              />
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
                  }}
                >
                  تغيير الرقم
                </Button>
                <Button variant="link" size="sm" disabled={cooldown > 0} onClick={handleSendOtp}>
                  {cooldown > 0 ? `إعادة الإرسال (${cooldown}ث)` : 'إعادة إرسال الرمز'}
                </Button>
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
};

export default CustomerAuthGate;
