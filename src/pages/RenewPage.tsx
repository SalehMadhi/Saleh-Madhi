import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import CountryPhoneInput from '@/components/CountryPhoneInput';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

const BANK_INFO = {
  bankName: 'بنك الراجحي',
  accountHolder: 'صالح ماضي محمد',
  iban: 'SA7780000530608010083524',
  accountNumber: '530608010083524',
};

const PM_IMG: Record<string, any> = {
  bank_transfer: null,
  mada: paymentMada,
  visa: paymentVisa,
  apple_pay: paymentApplePay,
  tabby: paymentTabby,
  tamara: paymentTamara,
};

const PM_ICON: Record<string, string> = {
  bank_transfer: '🏦',
};

type PaymentMethod = 'bank_transfer' | 'tamara';

interface PaymentMethodSetting {
  id: string;
  label: string;
  is_enabled: boolean;
  sort_order: number;
}

const RenewPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('order_id');

  const [originalOrder, setOriginalOrder] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('bank_transfer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+966');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!orderId) { toast.error('لم يتم تحديد الطلب'); navigate('/'); return; }

    const load = async () => {
      try {
        // Fetch original order + subscription data
        const orderRes = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=get_order&order_id=${orderId}`, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        });
        const orderData = await orderRes.json();
        if (!orderRes.ok || !orderData.order) { toast.error('الطلب غير موجود'); navigate('/'); return; }
        setOriginalOrder(orderData.order);
        setName(orderData.order.customer_name || '');
        setPhone(orderData.order.customer_phone || '');

        // Fetch plans
        const plansRes = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=plans`, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        });
        const plansData = await plansRes.json();
        setPlans(plansData.plans || []);

        // Fetch enabled payment methods
        const { data: pmData } = await supabase.from('payment_methods_settings' as any).select('*').eq('is_enabled', true).order('sort_order');
        setPaymentMethods((pmData || []) as unknown as PaymentMethodSetting[]);
        if (pmData && pmData.length > 0) {
          setSelectedMethod((pmData[0] as any).id as PaymentMethod);
        }
      } catch (err: any) {
        toast.error('فشل تحميل البيانات');
        navigate('/');
      }
      setLoading(false);
    };
    load();
  }, [orderId]);

  const selectedPlan = plans.find(p => p.id === selectedPlanId);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`تم نسخ ${label}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast.error('حجم الملف كبير جداً (الحد الأقصى 10MB)'); return; }
    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!allowed.includes(file.type)) { toast.error('يرجى رفع صورة (JPG/PNG) أو ملف PDF فقط'); return; }
    setReceiptFile(file);
    setReceiptPreview(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
  };

  const handleBankSubmit = async () => {
    if (!selectedPlanId) { toast.error('يرجى اختيار الباقة'); return; }
    if (!receiptFile) { toast.error('يرجى رفع إيصال التحويل'); return; }

    setSubmitting(true);
    try {
      const createRes = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=create_renewal_order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({
          parent_order_id: orderId,
          plan_id: selectedPlanId,
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          country_code: countryCode,
          payment_method: 'bank_transfer',
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.error || 'فشل إنشاء طلب التجديد');

      const formData = new FormData();
      formData.append('file', receiptFile);
      formData.append('order_id', createData.order_id);
      const uploadRes = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=upload_receipt`, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: formData,
      });
      if (!uploadRes.ok) throw new Error('فشل رفع الإيصال');

      navigate(`/order-success?order_number=${encodeURIComponent(createData.order_number)}`);
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTamaraCheckout = async () => {
    if (!selectedPlanId) { toast.error('يرجى اختيار الباقة'); return; }
    setSubmitting(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/tamara-create-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({
          plan_id: selectedPlanId,
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          country_code: countryCode,
          order_type: 'renewal',
          parent_order_id: orderId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkout_url) throw new Error(data.error || 'فشل إنشاء جلسة الدفع');
      window.location.href = data.checkout_url;
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (!originalOrder) return null;

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-sm border-b border-border/50">
        <div className="flex items-center gap-3 px-4 py-3 max-w-lg mx-auto">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
          <div className="flex items-center gap-2 flex-1">
            <img src={logoIcon} alt="سوبريم" className="h-8 w-8 object-contain" />
            <span className="font-display text-base font-bold text-foreground">تجديد الاشتراك</span>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6 pb-32">
        {/* Current Subscription Info */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-foreground">بيانات الاشتراك الحالي</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {originalOrder.iptv_username && (
              <div className="p-2 rounded-lg bg-muted/30">
                <span className="text-xs text-muted-foreground block">اسم المستخدم</span>
                <span className="font-mono text-xs" dir="ltr">{originalOrder.iptv_username}</span>
              </div>
            )}
            <div className="p-2 rounded-lg bg-muted/30">
              <span className="text-xs text-muted-foreground block">الباقة الحالية</span>
              <span className="text-xs">{originalOrder.product_name || 'الباقة الشاملة'}</span>
            </div>
            {originalOrder.subscription_end && (
              <div className="p-2 rounded-lg bg-muted/30 col-span-2">
                <span className="text-xs text-muted-foreground block">تاريخ انتهاء الاشتراك</span>
                <span className="text-xs">{new Date(originalOrder.subscription_end).toLocaleDateString('ar-SA')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Select Plan */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-foreground">اختر مدة التجديد</h3>
          <div className="grid grid-cols-2 gap-3">
            {plans.map(plan => (
              <div
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className={`rounded-xl border-2 p-4 cursor-pointer transition-all text-center ${
                  selectedPlanId === plan.id
                    ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                    : 'border-border/50 hover:border-primary/40'
                }`}
              >
                {plan.badge && (
                  <span className="inline-block px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-display font-bold mb-2">{plan.badge}</span>
                )}
                <p className="font-display text-sm font-bold">{plan.name}</p>
                <p className="font-display text-lg font-bold text-primary mt-1">{plan.price} <span className="text-xs text-muted-foreground">ر.س</span></p>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Methods */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-foreground">اختر وسيلة الدفع</h3>
          <div className="grid grid-cols-3 gap-2">
            {paymentMethods.map(pm => {
              const img = PM_IMG[pm.id];
              const icon = PM_ICON[pm.id];
              const isActive = pm.id === 'bank_transfer' || pm.id === 'tamara';
              return (
                <div
                  key={pm.id}
                  onClick={() => isActive && setSelectedMethod(pm.id as PaymentMethod)}
                  className={`relative rounded-xl border-2 p-3 text-center transition-all ${
                    isActive
                      ? selectedMethod === pm.id
                        ? 'border-primary bg-primary/10 cursor-pointer ring-2 ring-primary/30'
                        : 'border-border/50 bg-card cursor-pointer hover:border-primary/40'
                      : 'border-border/30 bg-muted/20 opacity-50 cursor-not-allowed'
                  }`}
                >
                  {img ? (
                    <img src={img} alt={pm.label} className="h-7 mx-auto mb-1 object-contain" />
                  ) : (
                    <span className="text-xl block mb-1">{icon || '💳'}</span>
                  )}
                  <span className="font-display text-[10px] text-foreground block">{pm.label}</span>
                  {isActive && selectedMethod === pm.id && (
                    <span className="absolute top-1.5 left-1.5 w-3.5 h-3.5 rounded-full bg-primary border-2 border-card flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />
                    </span>
                  )}
                  {!isActive && (
                    <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground text-[9px] font-display font-bold">قريباً</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bank Transfer Details */}
        {selectedMethod === 'bank_transfer' && selectedPlan && (
          <>
            <Accordion type="single" defaultValue="bank" collapsible>
              <AccordionItem value="bank" className="rounded-2xl border border-border/50 bg-card overflow-hidden">
                <AccordionTrigger className="px-5 py-4 font-display text-sm hover:no-underline text-right">
                  🏦 بيانات الحساب البنكي
                </AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <div className="space-y-3">
                    <p className="font-body text-sm text-muted-foreground text-center mb-3">
                      حوّل المبلغ <span className="text-foreground font-bold">{selectedPlan.price} ر.س</span> إلى الحساب التالي:
                    </p>
                    {[
                      { label: 'البنك', value: BANK_INFO.bankName, copyable: false },
                      { label: 'اسم الحساب', value: BANK_INFO.accountHolder, copyable: true },
                      { label: 'IBAN', value: BANK_INFO.iban, copyable: true },
                      { label: 'رقم الحساب', value: BANK_INFO.accountNumber, copyable: true },
                    ].map(item => (
                      <div key={item.label} className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
                        <div>
                          <p className="font-body text-[11px] text-muted-foreground">{item.label}</p>
                          <p className="font-mono text-sm text-foreground" dir="ltr">{item.value}</p>
                        </div>
                        {item.copyable && (
                          <button onClick={() => copyToClipboard(item.value, item.label)} className="px-3 py-1.5 rounded-lg bg-muted text-xs font-display text-foreground hover:bg-muted/80 transition-colors shrink-0">نسخ</button>
                        )}
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            {/* Receipt Upload */}
            <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-foreground">إيصال التحويل</h3>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/jpg,application/pdf" onChange={handleFileChange} className="hidden" />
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
                  <button onClick={() => { setReceiptFile(null); setReceiptPreview(null); }} className="absolute top-2 left-2 w-8 h-8 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center text-sm">✕</button>
                </div>
              ) : (
                <button onClick={() => fileInputRef.current?.click()} className="w-full py-10 rounded-xl border-2 border-dashed border-border hover:border-primary/50 transition-colors flex flex-col items-center gap-3">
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

      {/* Sticky Submit Button */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-sm border-t border-border/50 p-4">
        <div className="max-w-lg mx-auto">
          {selectedMethod === 'bank_transfer' ? (
            <button
              onClick={handleBankSubmit}
              disabled={submitting || !selectedPlanId}
              className="w-full py-4 rounded-xl bg-success text-success-foreground font-display font-bold text-lg hover:bg-success/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <><div className="w-5 h-5 border-2 border-success-foreground border-t-transparent rounded-full animate-spin" /> جاري إرسال الطلب...</>
              ) : 'إتمام التجديد ✅'}
            </button>
          ) : (
            <button
              onClick={handleTamaraCheckout}
              disabled={submitting || !selectedPlanId}
              className="w-full py-4 rounded-xl bg-[#d81e5b] text-white font-display font-bold text-lg hover:bg-[#c01a52] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> جارٍ التحويل لتمارا...</>
              ) : (
                <><img src={paymentTamara} alt="" className="h-5 object-contain brightness-0 invert" /> إتمام التجديد عبر تمارا</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default RenewPage;
