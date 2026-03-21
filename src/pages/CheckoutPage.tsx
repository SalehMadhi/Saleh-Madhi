import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useCustomer } from '@/contexts/CustomerContext';
import CustomerAuthGate from '@/components/CustomerAuthGate';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, ChevronDown, X, Check, CreditCard, ShieldCheck, User, FileText } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDiscountInput, setShowDiscountInput] = useState(false);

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
  const savedAmount = discountApplied && plan ? Math.round(Number(plan.price) - finalPrice) : 0;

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
    setShowDiscountInput(false);
  };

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
        body: JSON.stringify({ plan_id: plan.id, customer_name: customerName, customer_phone: customerPhone }),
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
        body: JSON.stringify({ plan_id: plan.id, customer_name: customerName, customer_phone: customerPhone }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkout_url) throw new Error(data.error || 'فشل إنشاء جلسة الدفع');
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
      const customData = JSON.stringify({ plan_id: plan.id, name: customerName, phone: customerPhone });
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

  const selectedMethodLabel = paymentMethods.find(pm => pm.id === selectedMethod)?.label || '';

  return (
    <div className="min-h-screen" dir="rtl" style={{ background: '#f5f5f5' }}>
      {/* Header: Name + Logo */}
      <div className="pt-6 pb-4" style={{ background: 'linear-gradient(to bottom, #e8e8e8, #f5f5f5)' }}>
        <div className="max-w-lg mx-auto px-4 flex items-center justify-center gap-3">
          <div className="text-center">
            <h1 className="font-display text-xl font-bold" style={{ color: '#1a1a1a' }}>{customerName}</h1>
            <p className="text-xs mt-0.5" style={{ color: '#888' }}>إنهاء الطلب</p>
          </div>
          <img src={logoIcon} alt="فليكس برو" className="h-14 w-14 object-contain" />
        </div>
      </div>

      {/* Divider */}
      <div className="h-1.5" style={{ background: '#e0e0e0' }} />

      <div className="max-w-lg mx-auto px-4 py-5 space-y-5 pb-28">
        {/* Order Total */}
        <div className="space-y-3" style={{ animation: 'checkoutSlideUp 0.4s ease-out' }}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold" style={{ color: '#1a1a1a' }}>اجمالي الطلب</h2>
            <div className="flex items-baseline gap-1.5">
              {discountApplied ? (
                <div className="text-left">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-2xl font-bold" style={{ color: '#1a1a1a' }}>{finalPrice}</span>
                    <span className="text-sm" style={{ color: '#888' }}>﷼</span>
                  </div>
                  <p className="text-xs font-bold" style={{ color: '#22c55e' }}>رائع لقد وفرت {savedAmount} ﷼</p>
                </div>
              ) : (
                <>
                  <span className="font-display text-2xl font-bold" style={{ color: '#1a1a1a' }}>{plan.price}</span>
                  <span className="text-sm" style={{ color: '#888' }}>﷼</span>
                </>
              )}
            </div>
          </div>

          {/* Discount Toggle */}
          {!discountApplied && !showDiscountInput && (
            <button
              onClick={() => setShowDiscountInput(true)}
              className="text-sm font-bold hover:underline"
              style={{ color: '#e5394b' }}
            >
              لديك كود خصم ؟
            </button>
          )}

          {showDiscountInput && !discountApplied && (
            <div className="flex items-center gap-2" style={{ animation: 'checkoutSlideUp 0.3s ease-out' }}>
              <Input
                value={discountCode}
                onChange={e => setDiscountCode(e.target.value.toUpperCase())}
                placeholder="ادخل رمز الكوبون"
                dir="ltr"
                className="font-mono flex-1 h-10 rounded-xl"
                style={{ background: '#fff', border: '1px solid #ddd', color: '#1a1a1a' }}
              />
              <button
                onClick={handleApplyDiscount}
                disabled={checkingDiscount}
                className="px-4 h-10 rounded-xl bg-primary text-primary-foreground text-sm font-bold shrink-0 hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {checkingDiscount ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تطبيق'}
              </button>
            </div>
          )}

          {discountApplied && (
            <div className="flex items-center justify-between p-2.5 rounded-xl" style={{ background: '#e8f9ee', border: '1px solid #b6e8c9', animation: 'checkoutBounceIn 0.4s ease-out' }}>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold" style={{ color: '#e5394b' }}>{discountCode.toUpperCase()}</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: '#d1fae5', color: '#16a34a' }}>خصم {discountPercentage}%</span>
              </div>
              <button onClick={handleRemoveDiscount} className="text-xs hover:underline" style={{ color: '#ef4444' }}>إزالة</button>
            </div>
          )}
        </div>

        {/* Order Details Button */}
        <div className="flex justify-center" style={{ animation: 'checkoutSlideUp 0.5s ease-out' }}>
          <button
            onClick={() => setShowDetailsModal(true)}
            className="px-6 py-2 rounded-full text-sm font-display font-medium transition-all hover:shadow-md active:scale-95"
            style={{ border: '1px solid #ccc', color: '#1a1a1a', background: '#fff' }}
          >
            تفاصيل الطلب
          </button>
        </div>

        {/* Divider */}
        <div className="h-1.5 -mx-4" style={{ background: '#e0e0e0' }} />

        {/* Payment Methods */}
        <div className="space-y-3" style={{ animation: 'checkoutSlideUp 0.6s ease-out' }}>
          <div className="flex items-center gap-2 justify-end">
            <h2 className="font-display text-lg font-bold" style={{ color: '#1a1a1a' }}>طريقة الدفع</h2>
            <CreditCard className="h-5 w-5" style={{ color: '#888' }} />
          </div>
          <p className="text-sm text-right" style={{ color: '#888' }}>{selectedMethodLabel}</p>

          {/* 2-column grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {paymentMethods.map((pm, idx) => {
              const img = PM_IMG[pm.id];
              const isActive = pm.is_enabled && (pm.id === 'bank_transfer' || pm.id === 'tamara' || pm.id === 'paypal');
              const isDisabled = !pm.is_enabled;
              const isSelected = selectedMethod === pm.id;
              const isTabby = pm.id === 'tabby';

              return (
                <div
                  key={pm.id}
                  onClick={() => isActive && setSelectedMethod(pm.id as PaymentMethod)}
                  style={{
                    background: '#fff',
                    border: isSelected ? '2px solid #f97316' : '2px solid #e5e5e5',
                    boxShadow: isSelected ? '0 0 0 3px rgba(249,115,22,0.15), 0 4px 12px rgba(0,0,0,0.08)' : '0 1px 3px rgba(0,0,0,0.04)',
                    transform: isSelected ? 'scale(1.02)' : 'scale(1)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    animation: `checkoutCardIn 0.4s ease-out ${idx * 0.08}s both`,
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-4 rounded-xl relative ${
                    isTabby ? 'col-span-2' : ''
                  } ${
                    isDisabled ? 'opacity-40 cursor-not-allowed' : isActive ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-center flex-1">
                    {img ? (
                      <img src={img} alt={pm.label} className="h-7 object-contain" />
                    ) : (
                      <span className="text-sm font-display font-bold" style={{ color: '#1a1a1a' }}>{pm.label}</span>
                    )}
                  </div>
                  {isActive && (
                    <div
                      className="absolute top-2.5 left-2.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        border: isSelected ? '2px solid #f97316' : '2px solid #ccc',
                        transition: 'all 0.3s ease',
                      }}
                    >
                      {isSelected && (
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ background: '#f97316', animation: 'checkoutDotPop 0.3s ease-out' }}
                        />
                      )}
                    </div>
                  )}
                  {!isActive && !isDisabled && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold" style={{ background: '#eee', color: '#888' }}>قريباً</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tamara Info */}
          {selectedMethod === 'tamara' && (
            <div className="rounded-xl p-4 space-y-3" style={{ background: '#fff', border: '1px solid #e5e5e5', animation: 'checkoutSlideUp 0.3s ease-out' }}>
              <div className="flex items-center gap-2 text-right">
                <Check className="h-4 w-4 shrink-0" style={{ color: '#22c55e' }} />
                <span className="text-sm" style={{ color: '#1a1a1a' }}>قسم فاتورتك حتي 4 دفعات بدون فوائد!</span>
              </div>
              <div className="flex items-center gap-2 text-right">
                <Check className="h-4 w-4 shrink-0" style={{ color: '#22c55e' }} />
                <span className="text-sm" style={{ color: '#1a1a1a' }}>ادفع قيمة طلبك كاملة</span>
              </div>
              <div className="pt-3 space-y-2.5" style={{ borderTop: '1px solid #eee' }}>
                <div className="flex items-center gap-2.5 justify-end">
                  <span className="text-xs" style={{ color: '#888' }}>خدمات مطابقة للشريعة الاسلامية</span>
                  <span className="text-sm font-bold px-2 py-0.5 rounded-md" style={{ color: '#16a34a', background: '#d1fae5' }}>حلال</span>
                </div>
                <div className="flex items-center gap-2.5 justify-end">
                  <span className="text-xs" style={{ color: '#888' }}>سجلك الائتماني قد يؤثر على خطط الدفع</span>
                  <FileText className="h-4 w-4 shrink-0" style={{ color: '#888' }} />
                </div>
                <div className="flex items-center gap-2.5 justify-end">
                  <span className="text-xs" style={{ color: '#888' }}>خدمات تمارا متاحة للعملاء الاكبر من 18 سنة</span>
                  <User className="h-4 w-4 shrink-0" style={{ color: '#888' }} />
                </div>
              </div>
            </div>
          )}

          {selectedMethod === 'paypal' && (
            <p className="text-xs text-center" style={{ color: '#888' }}>
              سيتم تحويل مبلغ الدفع في PayPal إلى {PAYPAL_CURRENCY} تلقائياً حسب سعر الصرف الثابت.
            </p>
          )}
        </div>

        {/* Bank Transfer Section */}
        {selectedMethod === 'bank_transfer' && (
          <div className="space-y-4" style={{ animation: 'checkoutSlideUp 0.3s ease-out' }}>
            <div className="rounded-xl p-4 space-y-3" style={{ background: '#fff', border: '1px solid #e5e5e5' }}>
              <p className="font-body text-sm text-center" style={{ color: '#888' }}>
                حوّل المبلغ <span className="font-bold" style={{ color: '#1a1a1a' }}>{finalPrice} ر.س</span> إلى الحساب التالي:
              </p>
              {[
                { label: 'البنك', value: BANK_INFO.bankName, copyable: false },
                { label: 'اسم الحساب', value: BANK_INFO.accountHolder, copyable: true },
                { label: 'IBAN', value: BANK_INFO.iban, copyable: true },
                { label: 'رقم الحساب', value: BANK_INFO.accountNumber, copyable: true },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: '#f5f5f5' }}>
                  <div>
                    <p className="text-[11px]" style={{ color: '#888' }}>{item.label}</p>
                    <p className="font-mono text-sm" style={{ color: '#1a1a1a' }} dir="ltr">{item.value}</p>
                  </div>
                  {item.copyable && (
                    <button onClick={() => copyToClipboard(item.value, item.label)} className="px-2.5 py-1 rounded-lg text-xs transition-colors shrink-0 active:scale-95" style={{ background: '#e5e5e5', color: '#1a1a1a' }}>
                      نسخ
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-xl p-4 space-y-3" style={{ background: '#fff', border: '1px solid #e5e5e5' }}>
              <h3 className="font-display text-sm font-bold" style={{ color: '#1a1a1a' }}>إيصال التحويل</h3>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/jpg,application/pdf" onChange={handleFileChange} className="hidden" />
              {receiptFile ? (
                <div className="relative">
                  {receiptPreview ? (
                    <img src={receiptPreview} alt="إيصال" className="w-full max-h-[200px] object-contain rounded-xl" style={{ border: '1px solid #e5e5e5' }} />
                  ) : (
                    <div className="w-full py-6 rounded-xl flex flex-col items-center gap-2" style={{ border: '1px solid #e5e5e5', background: '#f9f9f9' }}>
                      <span className="text-2xl">📄</span>
                      <span className="text-sm" style={{ color: '#1a1a1a' }}>{receiptFile.name}</span>
                    </div>
                  )}
                  <button onClick={() => { setReceiptFile(null); setReceiptPreview(null); }} className="absolute top-2 left-2 w-7 h-7 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center text-sm">✕</button>
                </div>
              ) : (
                <button onClick={() => fileInputRef.current?.click()} className="w-full py-8 rounded-xl border-2 border-dashed transition-colors flex flex-col items-center gap-2 active:scale-[0.98]" style={{ borderColor: '#ccc' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: '#888' }}>
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points="17,8 12,3 7,8" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="text-sm" style={{ color: '#888' }}>اضغط لرفع صورة الإيصال</span>
                  <span className="text-xs" style={{ color: '#aaa' }}>JPG, PNG, PDF — حتى 10MB</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-50 backdrop-blur-sm p-4" style={{ background: 'rgba(245,245,245,0.95)', borderTop: '1px solid #e0e0e0' }}>
        <div className="max-w-lg mx-auto">
          {selectedMethod === 'bank_transfer' ? (
            <button onClick={handleBankSubmit} disabled={submitting} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-bold text-base hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]">
              {submitting ? <><Loader2 className="h-5 w-5 animate-spin" /> جاري إرسال الطلب...</> : 'اكمال الدفع'}
            </button>
          ) : selectedMethod === 'paypal' ? (
            <button onClick={handlePayPalCheckout} disabled={submitting} className="w-full py-3.5 rounded-xl font-display font-bold text-base transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: '#0070ba', color: '#fff' }}>
              {submitting ? <><Loader2 className="h-5 w-5 animate-spin" /> جارٍ التحويل لـ PayPal...</> : <><img src={paymentPaypal} alt="PayPal" className="h-5 object-contain brightness-0 invert" /> إتمام الدفع عبر PayPal</>}
            </button>
          ) : (
            <button onClick={handleTamaraCheckout} disabled={submitting} className="w-full py-3.5 rounded-xl font-display font-bold text-base transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: '#d81e5b', color: '#fff' }}>
              {submitting ? <><Loader2 className="h-5 w-5 animate-spin" /> جارٍ التحويل لتمارا...</> : 'اكمال الدفع'}
            </button>
          )}
        </div>
      </div>

      {/* Order Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="sm:max-w-md rounded-2xl" dir="rtl">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-center">تفاصيل الطلب</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">الباقة</span>
              <span className="font-display font-bold text-foreground">{plan.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">المدة</span>
              <span className="text-sm text-foreground">{plan.duration_months} {plan.duration_months === 1 ? 'شهر' : plan.duration_months < 11 ? 'أشهر' : 'شهر'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">عدد الأجهزة</span>
              <span className="text-sm text-foreground">{plan.devices} جهاز</span>
            </div>
            <div className="border-t border-border/30 pt-3 space-y-1.5 text-xs text-muted-foreground">
              <p>📡 +14,903 قناة  •  🎬 +63,576 فيلم  •  🍿 +14,793 مسلسل</p>
              <p>⚡ جودة تصل إلى 4K  •  بث مستقر بدون تقطيع</p>
              <p>📱 جوال • 💻 لابتوب • 📺 تلفزيون • 🖥️ كمبيوتر • 📡 رسيفر</p>
            </div>
            {discountApplied && (
              <div className="border-t border-border/30 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">السعر الأصلي</span>
                  <span className="text-sm text-muted-foreground line-through">{plan.price} ﷼</span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-sm text-green-500">الخصم ({discountPercentage}%)</span>
                  <span className="text-sm text-green-500">-{savedAmount} ﷼</span>
                </div>
              </div>
            )}
            <div className="border-t border-border/30 pt-3 flex items-center justify-between">
              <span className="font-display font-bold text-foreground">الإجمالي</span>
              <span className="font-display text-xl font-bold text-primary">{finalPrice} ﷼</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const CheckoutPage: React.FC = () => (
  <CustomerAuthGate title="تسجيل الدخول" description="سجّل دخولك أو أنشئ حساباً لإتمام الطلب">
    <CheckoutContent />
  </CustomerAuthGate>
);

export default CheckoutPage;
