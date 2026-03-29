import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import logoIcon from '@/assets/logo-icon-transparent.png';
import sarLogo from '@/assets/sar-logo.png';
import paymentMada from '@/assets/payment-mada.png';
import paymentVisa from '@/assets/payment-visa.png';
import paymentApplePay from '@/assets/payment-applepay.png';
import paymentTabby from '@/assets/payment-tabby.png';
import paymentTamara from '@/assets/payment-tamara.png';
import { showBottomToast } from '@/components/ui/BottomToast';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const RENEWAL_PLANS = [
  { id: 'renew_1m', months: 1, label: 'شهر واحد', price: 39 },
  { id: 'renew_3m', months: 3, label: '3 أشهر', price: 79 },
  { id: 'renew_6m', months: 6, label: '6 أشهر', price: 99 },
  { id: 'renew_12m', months: 12, label: 'سنة كاملة', price: 149 },
];

const PM_IMG: Record<string, any> = {
  mada: paymentMada,
  visa: paymentVisa,
  apple_pay: paymentApplePay,
  tabby: paymentTabby,
  tamara: paymentTamara,
};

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
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState('renew_3m');
  const [selectedMethod, setSelectedMethod] = useState<string>('tamara');
  const [discountCode, setDiscountCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [discountApplied, setDiscountApplied] = useState(false);
  const [applyingDiscount, setApplyingDiscount] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!orderId) { showBottomToast('لم يتم تحديد الطلب'); navigate('/'); return; }

    const load = async () => {
      try {
        const [orderRes, pmRes] = await Promise.all([
          fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=get_order&order_id=${orderId}`, {
            headers: { apikey: ANON_KEY },
          }),
          supabase.from('payment_methods_settings' as any).select('*').eq('is_enabled', true).order('sort_order'),
        ]);

        const orderData = await orderRes.json();
        if (!orderRes.ok || !orderData.order) { showBottomToast('الطلب غير موجود'); navigate('/'); return; }

        setOriginalOrder(orderData.order);

        // Filter out bank_transfer
        const pmData = ((pmRes.data || []) as unknown as PaymentMethodSetting[]).filter(pm => pm.id !== 'bank_transfer');
        setPaymentMethods(pmData);

        // Default to tamara if available
        const tamara = pmData.find(pm => pm.id === 'tamara');
        if (tamara) setSelectedMethod('tamara');
        else if (pmData.length > 0) setSelectedMethod(pmData[0].id);
      } catch {
        showBottomToast('فشل تحميل البيانات');
        navigate('/');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [orderId, navigate]);

  const selectedPlan = RENEWAL_PLANS.find(p => p.id === selectedPlanId);
  const originalPrice = selectedPlan?.price || 0;
  const discountAmount = discountApplied ? Math.round(originalPrice * discountPercent / 100) : 0;
  const finalPrice = originalPrice - discountAmount;

  const isExpired = originalOrder?.subscription_end
    ? new Date(originalOrder.subscription_end).getTime() < Date.now()
    : false;

  const handleApplyDiscount = async () => {
    if (!discountCode.trim()) { showBottomToast('أدخل كود الخصم'); return; }
    setApplyingDiscount(true);
    try {
      const { data, error } = await supabase
        .from('discount_codes')
        .select('percentage, is_active')
        .eq('code', discountCode.trim().toUpperCase())
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        showBottomToast('كود الخصم غير صالح');
        setDiscountApplied(false);
        setDiscountPercent(0);
      } else {
        setDiscountPercent(data.percentage);
        setDiscountApplied(true);
        showBottomToast(`تم تطبيق خصم ${data.percentage}%`);
      }
    } catch {
      showBottomToast('فشل التحقق من الكود');
    } finally {
      setApplyingDiscount(false);
    }
  };

  const handleTamaraCheckout = async () => {
    if (!selectedPlan) { showBottomToast('يرجى اختيار المدة'); return; }
    setSubmitting(true);
    try {
      const { data: dbPlans } = await supabase
        .from('subscription_plans')
        .select('id, duration_months')
        .eq('duration_months', selectedPlan.months)
        .eq('is_active', true)
        .limit(1);

      const dbPlan = dbPlans?.[0];
      if (!dbPlan) { showBottomToast('الباقة غير متوفرة'); setSubmitting(false); return; }

      const res = await fetch(`${SUPABASE_URL}/functions/v1/tamara-create-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: ANON_KEY },
        body: JSON.stringify({
          plan_id: dbPlan.id,
          customer_name: originalOrder.customer_name || '',
          customer_phone: originalOrder.customer_phone || '',
          order_type: 'renewal',
          parent_order_id: orderId,
          override_amount: finalPrice,
          discount_code: discountApplied ? discountCode.trim().toUpperCase() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkout_url) throw new Error(data.error || 'فشل إنشاء جلسة الدفع');
      window.location.href = data.checkout_url;
    } catch (err: any) {
      showBottomToast(err.message || 'حدث خطأ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTabbyCheckout = async () => {
    if (!selectedPlan) { showBottomToast('يرجى اختيار المدة'); return; }
    setSubmitting(true);
    try {
      const { data: dbPlans } = await supabase
        .from('subscription_plans')
        .select('id, duration_months')
        .eq('duration_months', selectedPlan.months)
        .eq('is_active', true)
        .limit(1);

      const dbPlan = dbPlans?.[0];
      if (!dbPlan) { showBottomToast('الباقة غير متوفرة'); setSubmitting(false); return; }

      const res = await fetch(`${SUPABASE_URL}/functions/v1/tabby-create-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: ANON_KEY },
        body: JSON.stringify({
          plan_id: dbPlan.id,
          customer_name: originalOrder.customer_name || '',
          customer_phone: originalOrder.customer_phone || '',
          order_type: 'renewal',
          parent_order_id: orderId,
          override_amount: finalPrice,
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
      showBottomToast(err.message || 'حدث خطأ');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (!originalOrder) return null;

  const pageTitle = isExpired ? 'تجديد الاشتراك' : 'تمديد الاشتراك';

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-sm border-b border-border/50">
        <div className="flex items-center gap-3 px-4 py-3 max-w-lg mx-auto">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
          <div className="flex items-center gap-2 flex-1">
            <img src={logoIcon} alt="سوبريم" className="h-8 w-8 object-contain cursor-pointer" onClick={() => navigate('/')} />
            <span className="font-display text-base font-bold text-foreground">{pageTitle}</span>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5 pb-32">
        {/* Current Subscription */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-foreground">بيانات الاشتراك الحالي</h3>
          <div className="grid grid-cols-2 gap-3">
            {originalOrder.iptv_username && (
              <div className="p-2.5 rounded-lg bg-muted/30">
                <span className="text-[10px] text-muted-foreground block">اسم المستخدم</span>
                <span className="font-mono text-xs" dir="ltr">{originalOrder.iptv_username}</span>
              </div>
            )}
            {originalOrder.subscription_end && (
              <div className="p-2.5 rounded-lg bg-muted/30">
                <span className="text-[10px] text-muted-foreground block">تاريخ الانتهاء</span>
                <span className="text-xs">{new Date(originalOrder.subscription_end).toLocaleDateString('ar-SA')}</span>
              </div>
            )}
          </div>
          {isExpired && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-2 text-center">
              <span className="text-destructive text-xs font-bold">الاشتراك منتهي</span>
            </div>
          )}
        </div>

        {/* Duration Selection */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-foreground">اختر مدة {isExpired ? 'التجديد' : 'التمديد'}</h3>
          <div className="grid grid-cols-2 gap-3">
            {RENEWAL_PLANS.map(plan => (
              <div
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className={`rounded-xl border-2 p-3.5 cursor-pointer transition-all text-center ${
                  selectedPlanId === plan.id
                    ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                    : 'border-border/50 hover:border-primary/40'
                }`}
              >
                <p className="font-display text-sm font-bold">{plan.label}</p>
                <div className="flex items-center justify-center gap-1 mt-1.5">
                  <span className="font-display text-lg font-bold text-primary">{plan.price}</span>
                  <img src={sarLogo} alt="ر.س" className="h-3.5 w-3.5 object-contain opacity-70" style={{ filter: 'brightness(0) invert(1)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Discount Code */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-foreground">كود الخصم</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={discountCode}
              onChange={e => { setDiscountCode(e.target.value); setDiscountApplied(false); setDiscountPercent(0); }}
              placeholder="أدخل كود الخصم"
              className="flex-1 px-3 py-2.5 rounded-lg border border-border/50 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              dir="ltr"
            />
            <button
              onClick={handleApplyDiscount}
              disabled={applyingDiscount}
              className="px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-all disabled:opacity-50"
            >
              {applyingDiscount ? '...' : 'تطبيق'}
            </button>
          </div>
          {discountApplied && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2 text-center">
              <span className="text-emerald-500 text-xs font-bold">✅ خصم {discountPercent}% مطبّق</span>
            </div>
          )}
        </div>

        {/* Price Summary */}
        {selectedPlan && (
          <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">المبلغ</span>
              <div className="flex items-center gap-1">
                <span className="text-sm">{originalPrice}</span>
                <img src={sarLogo} alt="ر.س" className="h-3 w-3 object-contain opacity-70" style={{ filter: 'brightness(0) invert(1)' }} />
              </div>
            </div>
            {discountApplied && discountAmount > 0 && (
              <div className="flex justify-between items-center text-emerald-500">
                <span className="text-sm">الخصم ({discountPercent}%)</span>
                <span className="text-sm">- {discountAmount}</span>
              </div>
            )}
            <div className="border-t border-border/30 pt-2 flex justify-between items-center">
              <span className="text-sm font-bold">الإجمالي</span>
              <div className="flex items-center gap-1">
                <span className="text-lg font-bold text-primary">{finalPrice}</span>
                <img src={sarLogo} alt="ر.س" className="h-4 w-4 object-contain" style={{ filter: 'brightness(0) invert(1)' }} />
              </div>
            </div>
          </div>
        )}

        {/* Payment Methods */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-foreground">اختر وسيلة الدفع</h3>
          <div className="grid grid-cols-3 gap-2">
            {paymentMethods.map(pm => {
              const img = PM_IMG[pm.id];
              const isActive = pm.id === 'tamara' || pm.id === 'tabby';
              return (
                <div
                  key={pm.id}
                  onClick={() => isActive && setSelectedMethod(pm.id)}
                  className={`relative rounded-xl border-2 p-3 text-center transition-all ${
                    isActive
                      ? selectedMethod === pm.id
                        ? 'border-primary bg-primary/10 cursor-pointer ring-2 ring-primary/30'
                        : 'border-border/50 bg-card cursor-pointer hover:border-primary/40'
                      : 'border-border/30 bg-muted/20 opacity-40 cursor-not-allowed grayscale'
                  }`}
                >
                  {img ? (
                    <img src={img} alt={pm.label} className="h-7 mx-auto mb-1 object-contain" />
                  ) : (
                    <span className="text-xl block mb-1">💳</span>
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

          {/* Tamara info */}
          {selectedMethod === 'tamara' && (
            <div className="rounded-xl bg-[#d81e5b]/5 border border-[#d81e5b]/20 p-3 space-y-1.5 text-right">
              <p className="text-xs font-bold text-[#d81e5b]">ادفع عبر تمارا</p>
              <p className="text-[11px] text-muted-foreground">اشترِ الآن وادفع لاحقاً على 3 دفعات بدون فوائد</p>
            </div>
          )}

          {/* Tabby info */}
          {selectedMethod === 'tabby' && (
            <div className="rounded-xl bg-[#3bffc1]/10 border border-[#3bffc1]/30 p-3 space-y-1.5 text-right">
              <p className="text-xs font-bold" style={{ color: '#2d8a6e' }}>ادفع عبر تابي</p>
              <p className="text-[11px] text-muted-foreground">قسّط على 4 دفعات بدون فوائد — استخدم أي بطاقة</p>
            </div>
          )}
        </div>
      </div>

      {/* Sticky Submit */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-sm border-t border-border/50 p-4">
        <div className="max-w-lg mx-auto">
          {selectedMethod === 'tabby' ? (
            <button
              onClick={handleTabbyCheckout}
              disabled={submitting || !selectedPlan}
              className="w-full py-4 rounded-xl font-display font-bold text-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: '#3bffc1', color: '#1a1a1a' }}
            >
              {submitting ? (
                <><div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" /> جارٍ التحويل لتابي...</>
              ) : (
                <><img src={paymentTabby} alt="" className="h-5 object-contain" /> إتمام {isExpired ? 'التجديد' : 'التمديد'} — {finalPrice} ر.س</>
              )}
            </button>
          ) : (
            <button
              onClick={handleTamaraCheckout}
              disabled={submitting || !selectedPlan || selectedMethod !== 'tamara'}
              className="w-full py-4 rounded-xl bg-[#d81e5b] text-white font-display font-bold text-lg hover:bg-[#c01a52] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> جارٍ التحويل لتمارا...</>
              ) : (
                <><img src={paymentTamara} alt="" className="h-5 object-contain brightness-0 invert" /> إتمام {isExpired ? 'التجديد' : 'التمديد'} — {finalPrice} ر.س</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default RenewPage;
