import React, { useState, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import CountryPhoneInput from '@/components/CountryPhoneInput';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useCustomer } from '@/contexts/CustomerContext';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Bank details
const BANK_INFO = {
  bankName: 'بنك الراجحي',
  accountHolder: 'صالح ماضي محمد',
  iban: 'SA7780000530608010083524',
  accountNumber: '530000010006080083524',
};

interface Plan {
  id: string;
  name: string;
  slug: string;
  price: number;
  duration_months: number;
  devices: number;
  badge: string | null;
}

interface BankTransferCheckoutProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: Plan | null;
}

type Step = 'info' | 'bank' | 'receipt' | 'done';

const BankTransferCheckout: React.FC<BankTransferCheckoutProps> = ({ open, onOpenChange, plan }) => {
  const { customer, isLoggedIn } = useCustomer();
  const [step, setStep] = useState<Step>('info');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+966');

  // If customer is logged in, skip info step and pre-fill data
  useEffect(() => {
    if (open && isLoggedIn && customer) {
      setName(customer.name);
      setPhone(customer.phone);
      setStep('info'); // Will auto-submit below
    }
  }, [open, isLoggedIn, customer]);
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!plan) return null;

  const resetForm = () => {
    setStep('info');
    setName('');
    setPhone('');
    setCountryCode('+966');
    setOrderId(null);
    setOrderNumber(null);
    setReceiptFile(null);
    setReceiptPreview(null);
  };

  const handleClose = (open: boolean) => {
    if (!open) resetForm();
    onOpenChange(open);
  };

  // Auto-submit for logged-in customers
  const autoSubmitted = useRef(false);
  useEffect(() => {
    if (open && isLoggedIn && customer && step === 'info' && !orderId && !autoSubmitted.current) {
      autoSubmitted.current = true;
      submitOrder(customer.name, customer.phone, '+966');
    }
  }, [open, isLoggedIn, customer, step, orderId]);

  // Reset autoSubmitted on close
  useEffect(() => {
    if (!open) autoSubmitted.current = false;
  }, [open]);

  const submitOrder = async (orderName: string, orderPhone: string, orderCountryCode: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=create_order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({
          plan_id: plan!.id,
          customer_name: orderName.trim(),
          customer_phone: orderPhone.trim(),
          country_code: orderCountryCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل إنشاء الطلب');
      setOrderId(data.order_id);
      setOrderNumber(data.order_number);
      setStep('bank');
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ');
    } finally {
      setLoading(false);
    }
  };

  // Step 1: Submit customer info → create order
  const handleSubmitInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      toast.error('يرجى تعبئة جميع الحقول');
      return;
    }
    await submitOrder(name.trim(), phone.trim(), countryCode);
  };
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=create_order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify({
          plan_id: plan.id,
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          country_code: countryCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل إنشاء الطلب');
      setOrderId(data.order_id);
      setOrderNumber(data.order_number);
      setStep('bank');
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ');
    } finally {
      setLoading(false);
    }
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
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const handleUploadReceipt = async () => {
    if (!receiptFile || !orderId) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', receiptFile);
      formData.append('order_id', orderId);

      const res = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=upload_receipt`, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل رفع الإيصال');
      setStep('done');
      toast.success('تم رفع الإيصال بنجاح ✅');
    } catch (err: any) {
      toast.error(err.message || 'فشل رفع الإيصال');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-right">
            {step === 'info' && 'إتمام الطلب'}
            {step === 'bank' && 'بيانات التحويل'}
            {step === 'receipt' && 'رفع إيصال التحويل'}
            {step === 'done' && 'تم إرسال الطلب ✅'}
          </DialogTitle>
        </DialogHeader>

        {/* Plan summary */}
        {step !== 'done' && (
          <div className="p-4 rounded-lg bg-muted/50 border border-border mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="font-display text-sm font-bold text-foreground">{plan.name}</span>
              {plan.badge && (
                <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-display">
                  {plan.badge}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-display text-2xl font-bold text-primary">{plan.price}</span>
              <span className="font-body text-sm text-muted-foreground">ر.س</span>
            </div>
            <p className="font-body text-xs text-muted-foreground mt-1">
              {plan.duration_months} {plan.duration_months === 1 ? 'شهر' : plan.duration_months < 11 ? 'أشهر' : 'شهر'} — {plan.devices} جهاز
            </p>
            {orderNumber && (
              <p className="font-mono text-xs text-primary mt-2">رقم الطلب: {orderNumber}</p>
            )}
          </div>
        )}

        {/* Step 1: Customer Info */}
        {step === 'info' && (
          <form onSubmit={handleSubmitInfo} className="space-y-4">
            <div>
              <label className="font-display text-sm text-foreground mb-1.5 block">الاسم</label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="أدخل اسمك الكامل"
                className="text-right"
              />
            </div>
            <div>
              <label className="font-display text-sm text-foreground mb-1.5 block">رقم الواتساب</label>
              <CountryPhoneInput
                phone={phone}
                onPhoneChange={setPhone}
                countryCode={countryCode}
                onCountryCodeChange={setCountryCode}
                placeholder="رقم الواتس"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-display font-bold text-lg hover:bg-primary/90 transition-all disabled:opacity-50"
            >
              {loading ? 'جاري إنشاء الطلب...' : 'متابعة'}
            </button>
          </form>
        )}

        {/* Step 2: Bank Details */}
        {step === 'bank' && (
          <div className="space-y-4">
            <p className="font-body text-sm text-muted-foreground text-center">
              حوّل المبلغ <span className="text-foreground font-bold">{plan.price} ر.س</span> إلى الحساب التالي:
            </p>

            <div className="space-y-3 p-4 rounded-xl bg-card border border-border">
              {[
                { label: 'البنك', value: BANK_INFO.bankName, copyable: false },
                { label: 'اسم الحساب', value: BANK_INFO.accountHolder, copyable: true },
                { label: 'IBAN', value: BANK_INFO.iban, copyable: true },
                { label: 'رقم الحساب', value: BANK_INFO.accountNumber, copyable: true },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <div>
                    <p className="font-body text-xs text-muted-foreground">{item.label}</p>
                    <p className="font-mono text-sm text-foreground" dir="ltr">{item.value}</p>
                  </div>
                  {item.copyable && (
                    <button
                      onClick={() => copyToClipboard(item.value, item.label)}
                      className="px-3 py-1.5 rounded-lg bg-muted text-xs font-display text-foreground hover:bg-muted/80 transition-colors"
                    >
                      نسخ
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
              <p className="font-body text-xs text-primary text-center">
                💡 بعد التحويل، ارفع صورة الإيصال في الخطوة التالية وسيتم التفعيل خلال دقائق
              </p>
            </div>

            <button
              onClick={() => setStep('receipt')}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-display font-bold text-lg hover:bg-primary/90 transition-all"
            >
              تم التحويل — رفع الإيصال
            </button>
          </div>
        )}

        {/* Step 3: Receipt Upload */}
        {step === 'receipt' && (
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {receiptPreview ? (
              <div className="relative">
                <img
                  src={receiptPreview}
                  alt="إيصال"
                  className="w-full max-h-[300px] object-contain rounded-xl border border-border"
                />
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
                className="w-full py-12 rounded-xl border-2 border-dashed border-border hover:border-primary/50 transition-colors flex flex-col items-center gap-3"
              >
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-muted-foreground">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points="17,8 12,3 7,8" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="font-display text-sm text-muted-foreground">اضغط لرفع صورة الإيصال</span>
                <span className="font-body text-xs text-muted-foreground/60">PNG, JPG — حتى 10MB</span>
              </button>
            )}

            <button
              onClick={handleUploadReceipt}
              disabled={!receiptFile || uploading}
              className="w-full py-3.5 rounded-lg bg-success text-success-foreground font-display font-bold text-lg hover:bg-success/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {uploading ? 'جاري الرفع...' : '📎 إرسال الإيصال'}
            </button>

            <button
              onClick={() => setStep('bank')}
              className="w-full py-2 font-display text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              ← رجوع لبيانات الحساب
            </button>
          </div>
        )}

        {/* Step 4: Done */}
        {step === 'done' && (
          <div className="text-center space-y-4 py-4">
            <div className="w-20 h-20 rounded-full bg-success/20 flex items-center justify-center mx-auto">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-success">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3 className="font-display text-lg font-bold text-foreground">تم استلام طلبك بنجاح!</h3>
            <p className="font-body text-sm text-muted-foreground">
              رقم الطلب: <span className="font-mono text-primary font-bold">{orderNumber}</span>
            </p>
            <p className="font-body text-sm text-muted-foreground leading-relaxed">
              سنراجع الإيصال ونفعّل اشتراكك خلال دقائق.
              <br />
              ستصلك بيانات الاشتراك عبر الواتساب.
            </p>
            <button
              onClick={() => handleClose(false)}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-display font-bold hover:bg-primary/90 transition-all"
            >
              تم
            </button>
          </div>
        )}

        {step === 'info' && (
          <p className="font-body text-xs text-muted-foreground text-center mt-2">
            الدفع عن طريق تحويل بنكي — سيتم التفعيل خلال دقائق بعد مراجعة الإيصال
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default BankTransferCheckout;
