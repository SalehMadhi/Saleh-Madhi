import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useCustomer } from '@/contexts/CustomerContext';
import CustomerAuthGate from '@/components/CustomerAuthGate';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import logoIcon from '@/assets/logo-icon-transparent.png';
import paymentMada from '@/assets/payment-mada.png';
import paymentVisa from '@/assets/payment-visa.png';
import paymentApplePay from '@/assets/payment-applepay.png';
import paymentTabby from '@/assets/payment-tabby.png';
import paymentTamara from '@/assets/payment-tamara.png';
import paymentPaypal from '@/assets/payment-paypal.svg';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const PAYPAL_CURRENCY = 'USD';
const SAR_TO_USD_RATE = 3.75;

const BANK_INFO = {
  bankName: 'بنك الراجحي',
  accountHolder: 'صالح ماضي محمد',
  iban: 'SA7780000530608010083524',
  accountNumber: '530608010083524',
};

type PaymentMethod = 'bank_transfer' | 'tamara' | 'paypal';

interface PaymentMethodSetting {
  id: string;
  label: string;
  is_enabled: boolean;
  sort_order: number;
}

const PM_IMG: Record<string, string | null> = {
  bank_transfer: null,
  mada: paymentMada,
  visa: paymentVisa,
  apple_pay: paymentApplePay,
  tabby: paymentTabby,
  tamara: paymentTamara,
  paypal: paymentPaypal,
};

const PM_ICON: Record<string, string> = {
  bank_transfer: '🏦',
};

const CheckoutContent: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planId = searchParams.get('plan_id');
  const { customer } = useCustomer();

  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('bank_transfer');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodSetting[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Discount code state
  const [discountCode, setDiscountCode] = useState('');
  const [discountPercentage, setDiscountPercentage] = useState(0);
  const [discountApplied, setDiscountApplied] = useState(false);
  const [checkingDiscount, setCheckingDiscount] = useState(false);

  const customerName = customer?.name || '';
  const customerPhone = customer?.phone || '';

  useEffect(() => {
    if (!planId) { navigate('/'); return; }
    const fetchPlan = async () => {
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=plans`, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        });
        const data = await res.json();
        const found = (data.plans || []).find((p: any) => p.id === planId);
        if (!found) { toast.error('الباقة غير موجودة'); navigate('/'); return; }
        setPlan(found);
      } catch {
        navigate('/');
      }
      setLoading(false);
    };
    fetchPlan();
  }, [planId, navigate]);

  useEffect(() => {
    const fetchPM = async () => {
      const { data } = await supabase.from('payment_methods_settings' as any).select('*').order('sort_order');
      if (data && data.length > 0) {
        setPaymentMethods(data as unknown as PaymentMethodSetting[]);
        const firstEnabled = (data as any[]).find((d) => d.is_enabled);
        if (firstEnabled) setSelectedMethod(firstEnabled.id as PaymentMethod);
      }
    };
    fetchPM();
  }, []);

  const finalPrice = discountApplied && plan ? Math.round(Number(plan.price) * (1 - discountPercentage / 100)) : plan?.price;

  const handleApplyDiscount = async () => {
    const code = discountCode.trim().toUpperCase();
    if (!code) { toast.error('أدخل كود الخصم'); return; }
    setCheckingDiscount(true);
    const { data, error } = await supabase.from('discount_codes').select('*').eq('code', code).eq('is_active', true).maybeSingle();
    if (error || !data) {
      toast.error('كود الخصم غير صحيح أو منتهي');
      setDiscountApplied(false);
      setDiscountPercentage(0);
    } else {
      const d = data as unknown as { percentage: number };
      setDiscountPercentage(d.percentage);
      setDiscountApplied(true);
      toast.success(`تم تطبيق خصم ${d.percentage}% ✅`);
    }
    setCheckingDiscount(false);
  };

  const handleRemoveDiscount = () => {
    setDiscountCode('');
    setDiscountPercentage(0);
    setDiscountApplied(false);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`تم نسخ ${label}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم الملف كبير جداً (الحد الأقصى 10MB)');
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      toast.error('يرجى رفع صورة (JPG/PNG) أو ملف PDF فقط');
      return;
    }
    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      setReceiptPreview(URL.createObjectURL(file));
    } else {
      setReceiptPreview(null);
    }
  };

  const handleBankSubmit = async () => {
    if (!receiptFile) { toast.error('يرجى رفع إيصال التحويل'); return; }
    if (!plan) return;

    setSubmitting(true);
    try {
      const createRes = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=create_order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({
          plan_id: plan.id,
          customer_name: customerName,
          customer_phone: customerPhone,
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.error || 'فشل إنشاء الطلب');

      const formData = new FormData();
      formData.append('file', receiptFile);
      formData.append('order_id', createData.order_id);

      const uploadRes = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=upload_receipt`, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || 'فشل رفع الإيصال');

      navigate(`/order-success?order_number=${encodeURIComponent(createData.order_number)}`);
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTamaraCheckout = async () => {
    if (!plan) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/tamara-create-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({
          plan_id: plan.id,
          customer_name: customerName,
          customer_phone: customerPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkout_url) {
        throw new Error(data.error || 'فشل إنشاء جلسة الدفع');
      }
      window.location.href = data.checkout_url;
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ أثناء الاتصال بتمارا');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayPalCheckout = async () => {
    if (!plan) return;

    setSubmitting(true);
    try {
      const paypalRef = crypto.randomUUID();
      const paypalAmount = (Number(plan.price) / SAR_TO_USD_RATE).toFixed(2);
      const customData = JSON.stringify({
        plan_id: plan.id,
        name: customerName,
        phone: customerPhone,
      });

      const paypalUrl = new URL('https://www.paypal.com/cgi-bin/webscr');
      paypalUrl.searchParams.set('cmd', '_xclick');
      paypalUrl.searchParams.set('business', 'z0501153305@gmail.com');
      paypalUrl.searchParams.set('amount', paypalAmount);
      paypalUrl.searchParams.set('currency_code', PAYPAL_CURRENCY);
      paypalUrl.searchParams.set('item_name', `اشتراك ${plan.name} - سوبريم`);
      paypalUrl.searchParams.set('invoice', paypalRef);
      paypalUrl.searchParams.set('custom', customData);
      paypalUrl.searchParams.set('return', `${window.location.origin}/payment/success?method=paypal&ref=${paypalRef}`);
      paypalUrl.searchParams.set('cancel_return', `${window.location.origin}/payment/cancel?method=paypal`);
      paypalUrl.searchParams.set('notify_url', `${SUPABASE_URL}/functions/v1/paypal-ipn`);
      paypalUrl.searchParams.set('no_shipping', '1');
      paypalUrl.searchParams.set('charset', 'utf-8');

      window.location.href = paypalUrl.toString();
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ');
      setSubmitting(false);
    }
  };

  if (loading || !plan) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-sm border-b border-border/50">
        <div className="flex items-center gap-3 px-4 py-3 max-w-lg mx-auto">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
          <div className="flex items-center gap-2 flex-1">
            <img src={logoIcon} alt="فليكس برو" className="h-8 w-8 object-contain" />
            <span className="font-display text-base font-bold text-foreground">إتمام الطلب</span>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6 pb-32">
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-foreground">{plan.name}</h2>
            {plan.badge && (
              <span className="px-2.5 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-display font-bold">{plan.badge}</span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            {discountApplied ? (
              <>
                <span className="font-display text-3xl font-bold text-primary">{finalPrice}</span>
                <span className="font-body text-sm text-muted-foreground">ر.س</span>
                <span className="font-display text-lg text-muted-foreground line-through">{plan.price}</span>
                <span className="text-xs bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full font-bold">-{discountPercentage}%</span>
              </>
            ) : (
              <>
                <span className="font-display text-3xl font-bold text-primary">{plan.price}</span>
                <span className="font-body text-sm text-muted-foreground">ر.س</span>
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-body text-muted-foreground">
            <span>📱 {plan.devices} جهاز</span>
            <span>⏱️ {plan.duration_months} {plan.duration_months === 1 ? 'شهر' : plan.duration_months < 11 ? 'أشهر' : 'شهر'}</span>
          </div>
          <div className="border-t border-border/30 pt-3 space-y-1.5 text-xs font-body text-muted-foreground">
            <p>📡 +14,903 قناة  •  🎬 +63,576 فيلم  •  🍿 +14,793 مسلسل</p>
            <p>⚡ جودة تصل إلى 4K  •  بث مستقر بدون تقطيع</p>
            <p>📱 جوال • 💻 لابتوب • 📺 تلفزيون ذكي • 🖥️ كمبيوتر • 📡 رسيفر</p>
          </div>
        </div>

        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-foreground">بيانات العميل</h3>
          <div>
            <label className="font-display text-xs text-muted-foreground mb-1.5 block">الاسم</label>
            <Input value={customerName} readOnly className="text-right bg-muted/30 cursor-not-allowed" />
          </div>
          <div>
            <label className="font-display text-xs text-muted-foreground mb-1.5 block">رقم الواتساب</label>
            <Input value={customerPhone} readOnly dir="ltr" className="text-left bg-muted/30 cursor-not-allowed font-mono" />
          </div>
          <p className="font-body text-[11px] text-muted-foreground/70 text-center">📲 بيانات الاشتراك سوف تصلك عن طريق الواتساب</p>
        </div>

        <div className="rounded-2xl bg-card border border-border/50 p-4 space-y-2.5">
          <h3 className="font-display text-sm font-bold text-foreground">اختر وسيلة الدفع</h3>
          <div className="space-y-1.5">
            {paymentMethods.map((pm) => {
              const img = PM_IMG[pm.id];
              const icon = PM_ICON[pm.id];
              const isActive = pm.is_enabled && (pm.id === 'bank_transfer' || pm.id === 'tamara' || pm.id === 'paypal');
              const isDisabled = !pm.is_enabled;
              return (
                <div
                  key={pm.id}
                  onClick={() => isActive && setSelectedMethod(pm.id as PaymentMethod)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all ${
                    isDisabled
                      ? 'border-border/20 bg-muted/10 opacity-40 cursor-not-allowed'
                      : isActive
                        ? selectedMethod === pm.id
                          ? 'border-primary bg-primary/10 cursor-pointer ring-1 ring-primary/30'
                          : 'border-border/40 bg-card cursor-pointer hover:border-primary/40'
                        : 'border-border/20 bg-muted/10 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="w-9 h-7 flex items-center justify-center shrink-0">
                    {img ? (
                      <img src={img} alt={pm.label} className="h-6 object-contain" />
                    ) : (
                      <span className="text-lg">{icon || '💳'}</span>
                    )}
                  </div>
                  <span className="font-display text-[13px] font-medium text-foreground flex-1">{pm.label}</span>
                  {isActive && (
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${selectedMethod === pm.id ? 'border-primary bg-primary' : 'border-muted-foreground/30'}`}>
                      {selectedMethod === pm.id && <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />}
                    </div>
                  )}
                  {!isActive && !isDisabled && (
                    <span className="px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground text-[9px] font-display font-bold shrink-0">قريباً</span>
                  )}
                </div>
              );
            })}
          </div>
          {selectedMethod === 'paypal' && (
            <p className="font-body text-[11px] text-muted-foreground text-center">
              سيتم تحويل مبلغ الدفع في PayPal إلى {PAYPAL_CURRENCY} تلقائياً حسب سعر الصرف الثابت.
            </p>
          )}
        </div>

        {/* Discount Code */}
        <div className="rounded-2xl bg-card border border-border/50 p-4 space-y-3">
          <h3 className="font-display text-sm font-bold text-foreground flex items-center gap-2">🏷️ كود الخصم</h3>
          {discountApplied ? (
            <div className="flex items-center justify-between p-3 rounded-xl bg-green-500/5 border border-green-500/20">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-primary">{discountCode.toUpperCase()}</span>
                <span className="text-xs bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full font-bold">خصم {discountPercentage}%</span>
              </div>
              <button onClick={handleRemoveDiscount} className="text-xs text-destructive hover:underline">إزالة</button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input
                value={discountCode}
                onChange={e => setDiscountCode(e.target.value.toUpperCase())}
                placeholder="أدخل كود الخصم"
                dir="ltr"
                className="font-mono flex-1"
              />
              <Button onClick={handleApplyDiscount} disabled={checkingDiscount} variant="outline" size="sm" className="h-9 shrink-0">
                {checkingDiscount ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تطبيق'}
              </Button>
            </div>
          )}
        </div>

        {selectedMethod === 'bank_transfer' && (
          <>
            <Accordion type="single" defaultValue="bank" collapsible>
              <AccordionItem value="bank" className="rounded-2xl border border-border/50 bg-card overflow-hidden">
                <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline text-right">
                  🏦 بيانات الحساب البنكي
                </AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <div className="space-y-3">
                    <p className="font-body text-sm text-muted-foreground text-center mb-3">
                      حوّل المبلغ <span className="text-foreground font-bold">{finalPrice} ر.س</span> إلى الحساب التالي:
                    </p>
                    {[
                      { label: 'البنك', value: BANK_INFO.bankName, copyable: false },
                      { label: 'اسم الحساب', value: BANK_INFO.accountHolder, copyable: true },
                      { label: 'IBAN', value: BANK_INFO.iban, copyable: true },
                      { label: 'رقم الحساب', value: BANK_INFO.accountNumber, copyable: true },
                    ].map((item) => (
                      <div key={item.label} className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
                        <div>
                          <p className="font-body text-[11px] text-muted-foreground">{item.label}</p>
                          <p className="font-mono text-sm text-foreground" dir="ltr">{item.value}</p>
                        </div>
                        {item.copyable && (
                          <button
                            onClick={() => copyToClipboard(item.value, item.label)}
                            className="px-3 py-1.5 rounded-lg bg-muted text-xs font-display text-foreground hover:bg-muted/80 transition-colors shrink-0"
                          >
                            نسخ
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-foreground">إيصال التحويل</h3>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/jpg,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              {receiptFile ? (
                <div className="relative">
                  {receiptPreview ? (
                    <img src={receiptPreview} alt="إيصال" className="w-full max-h-[250px] object-contain rounded-xl border border-border" />
                  ) : (
                    <div className="w-full py-8 rounded-xl border border-border bg-muted/20 flex flex-col items-center gap-2">
                      <span className="text-3xl">📄</span>
                      <span className="font-body text-sm text-foreground">{receiptFile.name}</span>
                    </div>
                  )}
                  <button
                    onClick={() => { setReceiptFile(null); setReceiptPreview(null); }}
                    className="absolute top-2 left-2 w-8 h-8 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center text-sm"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-10 rounded-xl border-2 border-dashed border-border hover:border-primary/50 transition-colors flex flex-col items-center gap-3"
                >
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-muted-foreground">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points="17,8 12,3 7,8" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="font-display text-sm text-muted-foreground">اضغط لرفع صورة الإيصال</span>
                  <span className="font-body text-xs text-muted-foreground/60">JPG, PNG, PDF — حتى 10MB</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-sm border-t border-border/50 p-4">
        <div className="max-w-lg mx-auto">
          {selectedMethod === 'bank_transfer' ? (
            <button
              onClick={handleBankSubmit}
              disabled={submitting}
              className="w-full py-4 rounded-xl bg-success text-success-foreground font-display font-bold text-lg hover:bg-success/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-success-foreground border-t-transparent rounded-full animate-spin" />
                  جاري إرسال الطلب...
                </>
              ) : (
                'أتمم عملية الطلب ✅'
              )}
            </button>
          ) : selectedMethod === 'paypal' ? (
            <button
              onClick={handlePayPalCheckout}
              disabled={submitting}
              className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-display font-bold text-lg hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  جارٍ التحويل لـ PayPal...
                </>
              ) : (
                <>
                  <img src={paymentPaypal} alt="PayPal" className="h-6 object-contain" />
                  إتمام الدفع عبر PayPal
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleTamaraCheckout}
              disabled={submitting}
              className="w-full py-4 rounded-xl bg-[#d81e5b] text-white font-display font-bold text-lg hover:bg-[#c01a52] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  جارٍ التحويل لتمارا...
                </>
              ) : (
                <>
                  <img src={paymentTamara} alt="" className="h-5 object-contain brightness-0 invert" />
                  إتمام الدفع عبر تمارا
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const CheckoutPage: React.FC = () => (
  <CustomerAuthGate
    title="تسجيل الدخول"
    description="سجّل دخولك أو أنشئ حساباً لإتمام الطلب"
  >
    <CheckoutContent />
  </CustomerAuthGate>
);

export default CheckoutPage;
