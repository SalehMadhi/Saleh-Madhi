import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useCustomer } from '@/contexts/CustomerContext';
import CustomerAuthGate from '@/components/CustomerAuthGate';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, ChevronDown, X, Check, CreditCard, ShieldCheck, User, FileText } from 'lucide-react';
import logoIcon from '@/assets/logo-icon-transparent.png';
import paymentMada from '@/assets/payment-mada.png';
import paymentVisa from '@/assets/payment-visa.png';
import paymentApplePay from '@/assets/payment-applepay.png';
import paymentTabby from '@/assets/payment-tabby.png';
import paymentTamara from '@/assets/payment-tamara.png';
import paymentPaypal from '@/assets/payment-paypal.svg';
import sarLogo from '@/assets/sar-logo.png';
import { showBottomToast } from '@/components/ui/BottomToast';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const PAYPAL_CURRENCY = 'USD';
const SAR_TO_USD_RATE = 3.75;

const BANK_INFO = {
  bankName: 'بنك الراجحي',
  accountHolder: 'صالح ماضي محمد',
  iban: 'SA7780000530608010083524',
  accountNumber: '530608010083524',
};

type PaymentMethod = 'bank_transfer' | 'tamara' | 'paypal' | 'tabby';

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
        if (!found) { showBottomToast('الباقة غير موجودة'); navigate('/'); return; }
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
    if (!code) { showBottomToast('أدخل كود الخصم'); return; }
    setCheckingDiscount(true);
    const { data, error } = await supabase.from('discount_codes').select('*').eq('code', code).eq('is_active', true).maybeSingle();
    if (error || !data) {
      showBottomToast('كود الخصم غير صحيح أو منتهي');
      setDiscountApplied(false);
      setDiscountPercentage(0);
    } else {
      const d = data as unknown as { percentage: number };
      setDiscountPercentage(d.percentage);
      setDiscountApplied(true);
      showBottomToast(`تم تطبيق خصم ${d.percentage}% ✅`);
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
    showBottomToast(`تم نسخ ${label}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { showBottomToast('حجم الملف كبير جداً (الحد الأقصى 10MB)'); return; }
    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!allowed.includes(file.type)) { showBottomToast('يرجى رفع صورة (JPG/PNG) أو ملف PDF فقط'); return; }
    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      setReceiptPreview(URL.createObjectURL(file));
    } else {
      setReceiptPreview(null);
    }
  };

  const handleBankSubmit = async () => {
    if (!receiptFile) { showBottomToast('يرجى رفع إيصال التحويل'); return; }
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
      showBottomToast(err.message || 'حدث خطأ');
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
          override_amount: discountApplied ? finalPrice : undefined,
          discount_code: discountApplied ? discountCode.trim().toUpperCase() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkout_url) throw new Error(data.error || 'فشل إنشاء جلسة الدفع');
      window.location.href = data.checkout_url;
    } catch (err: any) {
      showBottomToast(err.message || 'حدث خطأ أثناء الاتصال بتمارا');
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
      showBottomToast(err.message || 'حدث خطأ');
      setSubmitting(false);
    }
  };

  const handleTabbyCheckout = async () => {
    if (!plan) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/tabby-create-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({
          plan_id: plan.id,
          customer_name: customerName,
          customer_phone: customerPhone,
          override_amount: discountApplied ? finalPrice : undefined,
          discount_code: discountApplied ? discountCode.trim().toUpperCase() : undefined,
        }),
      });
      const data = await res.json();
      if (data.eligible === false) {
        showBottomToast(data.rejectionReason || 'تابي غير قادرة على الموافقة على هذا الطلب');
        setSubmitting(false);
        return;
      }
      if (!res.ok || !data.checkout_url) throw new Error(data.error || 'فشل إنشاء جلسة الدفع');
      window.location.href = data.checkout_url;
    } catch (err: any) {
      showBottomToast(err.message || 'حدث خطأ أثناء الاتصال بتابي');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !plan) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  const selectedMethodLabel = paymentMethods.find(pm => pm.id === selectedMethod)?.label || '';

  return (
    <div className="min-h-screen" dir="rtl" style={{ background: '#f5f5f5' }}>
      {/* Header: Logo right + Name */}
      <div className="pt-5 pb-3" style={{ background: 'linear-gradient(to bottom, #ececec, #f5f5f5)' }}>
        <div className="max-w-lg mx-auto px-4 flex items-center gap-3">
          <img src={logoIcon} alt="فليكس برو" className="h-12 w-12 object-contain rounded-lg cursor-pointer" style={{ background: '#fff', padding: '4px' }} onClick={() => navigate('/')} />
          <div className="text-right">
            <h1 className="font-display text-lg font-bold" style={{ color: '#1a1a1a' }}>{customerName}</h1>
            <p className="text-[11px] mt-0.5" style={{ color: '#999' }}>
              <span style={{ textDecoration: 'underline', cursor: 'pointer' }} onClick={() => navigate('/cart')}>سلة المشتريات</span>
              {' / '}
              <span>إنهاء الطلب</span>
            </p>
          </div>
        </div>
      </div>

      {/* Thin elegant divider */}
      <div className="max-w-lg mx-auto px-6">
        <div className="h-px" style={{ background: 'linear-gradient(90deg, transparent, #d0d0d0 20%, #d0d0d0 80%, transparent)' }} />
      </div>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-4 pb-24">
        {/* Order Total */}
        <div className="space-y-2.5" style={{ animation: 'checkoutSlideUp 0.4s ease-out' }}>
          <div className="flex items-start justify-between">
            <h2 className="font-display text-base font-bold text-right" style={{ color: '#1a1a1a' }}>اجمالي الطلب</h2>
            <div className="text-left">
           {discountApplied ? (
                <>
                  <div className="flex items-center gap-1">
                    <span className="font-display text-xl font-bold" style={{ color: '#1a1a1a' }}>{finalPrice}</span>
                    <img src={sarLogo} alt="ر.س" className="h-4 w-4 object-contain opacity-60" />
                  </div>
                  <p className="text-[11px] font-bold" style={{ color: '#22c55e' }}>رائع لقد وفرت {savedAmount} <img src={sarLogo} alt="ر.س" className="h-3 w-3 inline object-contain opacity-60" /></p>
                </>
              ) : (
                <div className="flex items-center gap-1">
                  <span className="font-display text-xl font-bold" style={{ color: '#1a1a1a' }}>{plan.price}</span>
                  <img src={sarLogo} alt="ر.س" className="h-4 w-4 object-contain opacity-60" />
                </div>
              )}
            </div>
          </div>

          {/* Discount Toggle */}
          {!discountApplied && !showDiscountInput && (
            <button
              onClick={() => setShowDiscountInput(true)}
              className="text-xs font-bold hover:underline text-right block"
              style={{ color: '#e5394b' }}
            >
              لديك كوبون تخفيض ؟
            </button>
          )}

          {showDiscountInput && !discountApplied && (
            <div className="flex items-center gap-2" style={{ animation: 'checkoutSlideUp 0.3s ease-out' }}>
              <Input
                value={discountCode}
                onChange={e => setDiscountCode(e.target.value.toUpperCase())}
                placeholder="ادخل رمز الكوبون"
                dir="ltr"
                className="font-mono flex-1 h-9 rounded-lg text-sm"
                style={{ background: '#fff', border: '1px solid #ddd', color: '#1a1a1a' }}
              />
              <button
                onClick={handleApplyDiscount}
                disabled={checkingDiscount}
                className="px-3.5 h-9 rounded-lg bg-primary text-primary-foreground text-xs font-bold shrink-0 hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {checkingDiscount ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'تطبيق'}
              </button>
            </div>
          )}

          {discountApplied && (
            <div className="flex items-center justify-between p-2 rounded-lg" style={{ background: '#e8f9ee', border: '1px solid #b6e8c9', animation: 'checkoutBounceIn 0.4s ease-out' }}>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-bold" style={{ color: '#e5394b' }}>{discountCode.toUpperCase()}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: '#d1fae5', color: '#16a34a' }}>خصم {discountPercentage}%</span>
              </div>
              <button onClick={handleRemoveDiscount} className="text-[10px] hover:underline" style={{ color: '#ef4444' }}>إزالة</button>
            </div>
          )}
        </div>

        {/* Order Details Button - smaller, pill style */}
        <div className="flex justify-center" style={{ animation: 'checkoutSlideUp 0.5s ease-out' }}>
          <button
            onClick={() => setShowDetailsModal(true)}
            className="px-5 py-1.5 rounded-full text-xs font-display font-medium transition-all hover:shadow-sm active:scale-95"
            style={{ border: '1px solid #d5d5d5', color: '#555', background: '#fff' }}
          >
            تفاصيل الطلب
          </button>
        </div>

        {/* Thin divider full width */}
        <div className="-mx-4">
          <div className="h-px mx-6" style={{ background: 'linear-gradient(90deg, transparent, #d0d0d0 20%, #d0d0d0 80%, transparent)' }} />
        </div>

        {/* Payment Methods */}
        <div className="space-y-2.5" style={{ animation: 'checkoutSlideUp 0.6s ease-out' }}>
          <div className="text-right">
            <div className="flex items-center gap-1.5">
              <CreditCard className="h-4 w-4" style={{ color: '#999' }} />
              <span className="font-display text-sm font-bold" style={{ color: '#333' }}>طريقة الدفع</span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: '#999' }}>{selectedMethodLabel}</p>
          </div>

          {/* 2-column grid - compact */}
          <div className="grid grid-cols-2 gap-2">
            {paymentMethods.map((pm, idx) => {
              const img = PM_IMG[pm.id];
              const isActive = pm.is_enabled && (pm.id === 'bank_transfer' || pm.id === 'tamara' || pm.id === 'paypal' || pm.id === 'tabby');
              const isDisabled = !pm.is_enabled;
              const isSelected = selectedMethod === pm.id;
              const isTabby = pm.id === 'tabby';

              return (
                <div
                  key={pm.id}
                  onClick={() => isActive && setSelectedMethod(pm.id as PaymentMethod)}
                  style={{
                    background: '#fff',
                    border: isSelected ? '2px solid #f97316' : '1.5px solid #e8e8e8',
                    boxShadow: isSelected ? '0 0 0 2px rgba(249,115,22,0.12)' : 'none',
                    transform: isSelected ? 'scale(1.02)' : 'scale(1)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    animation: `checkoutCardIn 0.4s ease-out ${idx * 0.06}s both`,
                  }}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-3 rounded-xl relative ${
                    isTabby ? 'col-span-2' : ''
                  } ${
                    isDisabled ? 'opacity-30 cursor-not-allowed grayscale' : isActive ? 'cursor-pointer' : 'opacity-30 cursor-not-allowed grayscale'
                  }`}
                >
                  <div className="flex items-center justify-center flex-1">
                    {img ? (
                      <img src={img} alt={pm.label} className="h-6 object-contain" />
                    ) : (
                      <span className="text-xs font-display font-bold" style={{ color: '#1a1a1a' }}>{pm.label}</span>
                    )}
                  </div>
                  {isActive && (
                    <div
                      className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        border: isSelected ? '2px solid #f97316' : '1.5px solid #ccc',
                        transition: 'all 0.3s ease',
                      }}
                    >
                      {isSelected && (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ background: '#f97316', animation: 'checkoutDotPop 0.3s ease-out' }}
                        />
                      )}
                    </div>
                  )}
                  {!isActive && !isDisabled && (
                    <span className="absolute top-1 right-1 px-1 py-0.5 rounded-full text-[7px] font-bold" style={{ background: '#eee', color: '#888' }}>قريباً</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tamara Info - RTL aligned */}
          {selectedMethod === 'tamara' && (
            <div className="rounded-xl p-3.5 space-y-2.5 text-right" style={{ background: '#fff', border: '1px solid #e8e8e8', animation: 'checkoutSlideUp 0.3s ease-out' }}>
              <div className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0" style={{ color: '#22c55e' }} />
                <span className="text-xs" style={{ color: '#333' }}>قسم فاتورتك حتي 4 دفعات بدون فوائد!</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0" style={{ color: '#22c55e' }} />
                <span className="text-xs" style={{ color: '#333' }}>ادفع قيمة طلبك كاملة</span>
              </div>
              <div className="pt-2.5 space-y-2" style={{ borderTop: '1px solid #f0f0f0' }}>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ color: '#16a34a', background: '#d1fae5' }}>حلال</span>
                  <span className="text-[11px]" style={{ color: '#999' }}>خدمات مطابقة للشريعة الاسلامية</span>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5 shrink-0" style={{ color: '#999' }} />
                  <span className="text-[11px]" style={{ color: '#999' }}>سجلك الائتماني قد يؤثر على خطط الدفع</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 shrink-0" style={{ color: '#999' }} />
                  <span className="text-[11px]" style={{ color: '#999' }}>خدمات تمارا متاحة للعملاء الاكبر من 18 سنة</span>
                </div>
              </div>
            </div>
          )}

          {selectedMethod === 'tabby' && (
            <div className="rounded-xl p-3.5 space-y-2.5 text-right" style={{ background: '#fff', border: '1px solid #e8e8e8', animation: 'checkoutSlideUp 0.3s ease-out' }}>
              <div className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0" style={{ color: '#22c55e' }} />
                <span className="text-xs" style={{ color: '#333' }}>قسّط فاتورتك على 4 دفعات بدون فوائد!</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0" style={{ color: '#22c55e' }} />
                <span className="text-xs" style={{ color: '#333' }}>استخدم أي بطاقة مدى أو فيزا أو ماستركارد</span>
              </div>
              <div className="pt-2.5 space-y-2" style={{ borderTop: '1px solid #f0f0f0' }}>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: '#999' }} />
                  <span className="text-[11px]" style={{ color: '#999' }}>دفع آمن ومضمون عبر تابي</span>
                </div>
              </div>
            </div>
          )}

          {selectedMethod === 'paypal' && (
            <p className="text-[11px] text-right" style={{ color: '#999' }}>
              سيتم تحويل مبلغ الدفع في PayPal إلى {PAYPAL_CURRENCY} تلقائياً حسب سعر الصرف الثابت.
            </p>
          )}
        </div>

        {/* Bank Transfer Section */}
        {selectedMethod === 'bank_transfer' && (
          <div className="space-y-3" style={{ animation: 'checkoutSlideUp 0.3s ease-out' }}>
            <div className="rounded-xl p-3.5 space-y-2.5" style={{ background: '#fff', border: '1px solid #e8e8e8' }}>
              <p className="font-body text-xs text-right" style={{ color: '#999' }}>
                حوّل المبلغ <span className="font-bold" style={{ color: '#1a1a1a' }}>{finalPrice}</span> <img src={sarLogo} alt="ر.س" className="h-3.5 w-3.5 inline object-contain opacity-60" /> إلى الحساب التالي:
              </p>
              {[
                { label: 'البنك', value: BANK_INFO.bankName, copyable: false },
                { label: 'اسم الحساب', value: BANK_INFO.accountHolder, copyable: true },
                { label: 'IBAN', value: BANK_INFO.iban, copyable: true },
                { label: 'رقم الحساب', value: BANK_INFO.accountNumber, copyable: true },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between p-2 rounded-lg" style={{ background: '#f5f5f5' }}>
                  <div className="text-right">
                    <p className="text-[10px]" style={{ color: '#999' }}>{item.label}</p>
                    <p className="font-mono text-xs" style={{ color: '#1a1a1a' }} dir="ltr">{item.value}</p>
                  </div>
                  {item.copyable && (
                    <button onClick={() => copyToClipboard(item.value, item.label)} className="px-2 py-0.5 rounded-md text-[10px] transition-colors shrink-0 active:scale-95" style={{ background: '#e5e5e5', color: '#555' }}>
                      نسخ
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-xl p-3.5 space-y-2.5" style={{ background: '#fff', border: '1px solid #e8e8e8' }}>
              <h3 className="font-display text-xs font-bold text-right" style={{ color: '#1a1a1a' }}>إيصال التحويل</h3>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/jpg,application/pdf" onChange={handleFileChange} className="hidden" />
              {receiptFile ? (
                <div className="relative">
                  {receiptPreview ? (
                    <img src={receiptPreview} alt="إيصال" className="w-full max-h-[180px] object-contain rounded-lg" style={{ border: '1px solid #e8e8e8' }} />
                  ) : (
                    <div className="w-full py-5 rounded-lg flex flex-col items-center gap-1.5" style={{ border: '1px solid #e8e8e8', background: '#f9f9f9' }}>
                      <span className="text-xl">📄</span>
                      <span className="text-xs" style={{ color: '#1a1a1a' }}>{receiptFile.name}</span>
                    </div>
                  )}
                  <button onClick={() => { setReceiptFile(null); setReceiptPreview(null); }} className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center text-xs">✕</button>
                </div>
              ) : (
                <button onClick={() => fileInputRef.current?.click()} className="w-full py-6 rounded-lg border-2 border-dashed transition-colors flex flex-col items-center gap-1.5 active:scale-[0.98]" style={{ borderColor: '#d0d0d0' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: '#999' }}>
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points="17,8 12,3 7,8" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="text-xs" style={{ color: '#999' }}>اضغط لرفع صورة الإيصال</span>
                  <span className="text-[10px]" style={{ color: '#bbb' }}>JPG, PNG, PDF — حتى 10MB</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-50 p-3" style={{ background: 'rgba(245,245,245,0.97)', borderTop: '1px solid #e0e0e0' }}>
        <div className="max-w-lg mx-auto">
          {selectedMethod === 'bank_transfer' ? (
            <button onClick={handleBankSubmit} disabled={submitting} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-display font-bold text-sm hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]">
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> جاري إرسال الطلب...</> : 'اكمال الدفع'}
            </button>
          ) : selectedMethod === 'paypal' ? (
            <button onClick={handlePayPalCheckout} disabled={submitting} className="w-full py-3 rounded-xl font-display font-bold text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: '#0070ba', color: '#fff' }}>
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> جارٍ التحويل لـ PayPal...</> : <><img src={paymentPaypal} alt="PayPal" className="h-4 object-contain brightness-0 invert" /> إتمام الدفع عبر PayPal</>}
            </button>
          ) : selectedMethod === 'tabby' ? (
            <button onClick={handleTabbyCheckout} disabled={submitting} className="w-full py-3 rounded-xl font-display font-bold text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: '#3bffc1', color: '#1a1a1a' }}>
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> جارٍ التحويل لتابي...</> : <><img src={paymentTabby} alt="تابي" className="h-4 object-contain" /> إتمام الدفع عبر تابي</>}
            </button>
          ) : (
            <button onClick={handleTamaraCheckout} disabled={submitting} className="w-full py-3 rounded-xl font-display font-bold text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: '#d81e5b', color: '#fff' }}>
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> جارٍ التحويل لتمارا...</> : 'اكمال الدفع'}
            </button>
          )}
        </div>
      </div>

      {/* Order Details Sheet - slides up from bottom */}
      {showDetailsModal && (
        <>
          <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm" onClick={() => setShowDetailsModal(false)} style={{ animation: 'fadeIn 0.2s ease-out' }} />
          <div
            className="fixed left-0 right-0 z-[70] rounded-t-2xl"
            dir="rtl"
            style={{
              bottom: 0,
              top: 'auto',
              maxHeight: '70vh',
              background: '#f5f5f5',
              border: '1px solid #e0e0e0',
              borderBottom: 'none',
              animation: 'checkoutSheetUp 0.35s cubic-bezier(0.4,0,0.2,1) forwards',
              boxShadow: '0 -8px 30px rgba(0,0,0,0.15)',
            }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full" style={{ background: '#ccc' }} />
            </div>
            <div className="px-5 pb-6 space-y-3 overflow-y-auto" style={{ maxHeight: 'calc(70vh - 24px)' }}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold" style={{ color: '#1a1a1a' }}>تفاصيل الطلب</h3>
                <button onClick={() => setShowDetailsModal(false)} className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: '#e8e8e8' }}>
                  <X className="h-3.5 w-3.5" style={{ color: '#666' }} />
                </button>
              </div>

              <div className="rounded-xl p-3.5 space-y-3" style={{ background: '#fff', border: '1px solid #e8e8e8' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#999' }}>الباقة</span>
                  <span className="font-display text-sm font-bold" style={{ color: '#1a1a1a' }}>{plan.name}</span>
                </div>
                <div className="h-px" style={{ background: '#f0f0f0' }} />
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#999' }}>المدة</span>
                  <span className="text-xs" style={{ color: '#1a1a1a' }}>{plan.duration_months} {plan.duration_months === 1 ? 'شهر' : plan.duration_months < 11 ? 'أشهر' : 'شهر'}</span>
                </div>
                <div className="h-px" style={{ background: '#f0f0f0' }} />
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#999' }}>عدد الأجهزة</span>
                  <span className="text-xs" style={{ color: '#1a1a1a' }}>{plan.devices} جهاز</span>
                </div>
              </div>

              <div className="rounded-xl p-3.5 space-y-2" style={{ background: '#fff', border: '1px solid #e8e8e8' }}>
                <p className="text-[11px] font-bold" style={{ color: '#555' }}>يشمل الاشتراك:</p>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]" style={{ color: '#666' }}>
                  <span>📡 +14,903 قناة</span>
                  <span>🎬 +63,576 فيلم</span>
                  <span>🍿 +14,793 مسلسل</span>
                  <span>⚡ جودة 4K</span>
                </div>
                <p className="text-[10px]" style={{ color: '#999' }}>📱 جوال • 💻 لابتوب • 📺 تلفزيون • 🖥️ كمبيوتر • 📡 رسيفر</p>
              </div>

              {discountApplied && (
                <div className="rounded-xl p-3.5 space-y-2" style={{ background: '#fff', border: '1px solid #e8e8e8' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs" style={{ color: '#999' }}>السعر الأصلي</span>
                    <span className="text-xs line-through" style={{ color: '#999' }}>{plan.price} <img src={sarLogo} alt="ر.س" className="h-3 w-3 inline object-contain opacity-60" /></span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs" style={{ color: '#22c55e' }}>الخصم ({discountPercentage}%)</span>
                    <span className="text-xs" style={{ color: '#22c55e' }}>-{savedAmount} <img src={sarLogo} alt="ر.س" className="h-3 w-3 inline object-contain opacity-60" /></span>
                  </div>
                </div>
              )}

              <div className="rounded-xl p-3.5 flex items-center justify-between" style={{ background: '#fff', border: '1px solid #e8e8e8' }}>
                <span className="font-display text-sm font-bold" style={{ color: '#1a1a1a' }}>الإجمالي</span>
                <div className="flex items-center gap-1">
                  <span className="font-display text-xl font-bold" style={{ color: '#f97316' }}>{finalPrice}</span>
                  <img src={sarLogo} alt="ر.س" className="h-4 w-4 object-contain opacity-70" />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const CheckoutPage: React.FC = () => (
  <CustomerAuthGate title="تسجيل الدخول" description="سجّل دخولك أو أنشئ حساباً لإتمام الطلب">
    <CheckoutContent />
  </CustomerAuthGate>
);

export default CheckoutPage;
