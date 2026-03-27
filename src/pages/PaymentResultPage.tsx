import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import logoIcon from '@/assets/logo-icon-transparent.png';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

type ResultType = 'success' | 'failure' | 'cancel';

interface PaymentResultPageProps {
  type: ResultType;
}

const PaymentResultPage: React.FC<PaymentResultPageProps> = ({ type }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('order_id');
  const method = searchParams.get('method');
  const paypalRef = searchParams.get('ref');
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const pollCount = useRef(0);

  // Cancel/cleanup awaiting_payment orders on cancel or failure
  useEffect(() => {
    if ((type === 'cancel' || type === 'failure') && orderId && method !== 'paypal') {
      fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=cancel_awaiting_order&order_id=${orderId}`, {
        method: 'POST',
        headers: {
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json',
        },
      }).catch(() => {});
    }
  }, [type, orderId, method]);

  // For non-PayPal success: fetch order by ID
  useEffect(() => {
    if (type === 'success' && orderId && method !== 'paypal') {
      fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=order_status&order_id=${orderId}`, {
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      })
        .then(r => r.json())
        .then(data => {
          if (data.order?.order_number) setOrderNumber(data.order.order_number);
        })
        .catch(() => {});
    }
  }, [type, orderId, method]);

  // For PayPal: poll for order creation by ref (IPN creates it async)
  useEffect(() => {
    if (type !== 'success' || method !== 'paypal' || !paypalRef) return;

    setPolling(true);
    pollCount.current = 0;

    const interval = setInterval(async () => {
      pollCount.current++;
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=paypal_order_status&ref=${encodeURIComponent(paypalRef)}`, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        });
        const data = await res.json();
        if (data.order?.order_number) {
          setOrderNumber(data.order.order_number);
          setPolling(false);
          clearInterval(interval);
        }
      } catch {}

      // Stop polling after 2 minutes (24 * 5s)
      if (pollCount.current >= 24) {
        setPolling(false);
        clearInterval(interval);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [type, method, paypalRef]);

  // For Tabby: trigger capture as fallback on success page
  useEffect(() => {
    if (type !== 'success' || method !== 'tabby' || !orderId) return;

    const captureTabby = async () => {
      try {
        await fetch(`${SUPABASE_URL}/functions/v1/tabby-capture-payment`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({ order_id: orderId }),
        });
      } catch {}

      // Then fetch the order number
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/orders-api?action=order_status&order_id=${orderId}`, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        });
        const data = await res.json();
        if (data.order?.order_number) setOrderNumber(data.order.order_number);
      } catch {}
    };

    captureTabby();
  }, [type, method, orderId]);

  const isPaypalPending = type === 'success' && method === 'paypal' && !orderNumber;

  const config = {
    success: {
      icon: isPaypalPending ? '⏳' : '✅',
      title: isPaypalPending ? 'جارٍ تأكيد الدفع...' : 'تم إرسال طلبك بنجاح!',
      subtitle: isPaypalPending
        ? 'يتم التحقق من الدفع عبر PayPal، يرجى الانتظار لحظات...'
        : method === 'paypal'
          ? 'تم تأكيد الدفع عبر PayPal وتفعيل اشتراكك بنجاح.'
          : method === 'tabby'
            ? 'تم تأكيد الدفع عبر تابي وجارٍ تفعيل اشتراكك.'
            : 'جارٍ تأكيد الدفع عبر تمارا، سيتم تفعيل اشتراكك خلال لحظات.',
      color: 'text-success',
      bgColor: isPaypalPending ? 'bg-warning/15' : 'bg-success/15',
    },
    failure: {
      icon: '❌',
      title: 'لم تكتمل عملية الدفع',
      subtitle: 'لم يتم اعتماد طلبك. يرجى المحاولة مجدداً أو اختيار التحويل البنكي.',
      color: 'text-destructive',
      bgColor: 'bg-destructive/15',
    },
    cancel: {
      icon: '↩️',
      title: 'تم إلغاء العملية',
      subtitle: 'لم يتم خصم أي مبلغ. يمكنك العودة واختيار طريقة دفع أخرى.',
      color: 'text-muted-foreground',
      bgColor: 'bg-muted/30',
    },
  }[type];

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4" dir="rtl">
      <div className="max-w-md w-full text-center space-y-6">
        <div className={`w-24 h-24 rounded-full ${config.bgColor} flex items-center justify-center mx-auto`}>
          {isPaypalPending ? (
            <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          ) : (
            <span className="text-5xl">{config.icon}</span>
          )}
        </div>

        <h1 className="font-display text-2xl font-bold text-foreground">{config.title}</h1>
        <p className="font-body text-sm text-muted-foreground leading-relaxed">{config.subtitle}</p>

        {type === 'success' && orderNumber && (
          <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-2">
            <p className="font-body text-sm text-muted-foreground">رقم الطلب</p>
            <p className="font-mono text-2xl font-bold text-primary">{orderNumber}</p>
          </div>
        )}

        {type === 'success' && (
          <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3 text-right">
            {[
              { icon: '⏳', text: 'جارٍ تأكيد الدفع وتفعيل الاشتراك تلقائياً' },
              { icon: '📱', text: 'ستصلك رسالة واتساب ببيانات الاشتراك عند التفعيل' },
              { icon: '👤', text: 'يمكنك متابعة حالة طلبك من صفحة حسابي' },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className="text-lg shrink-0 mt-0.5">{item.icon}</span>
                <p className="font-body text-sm text-muted-foreground leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3 pt-2">
          {type === 'success' ? (
            <button
              onClick={() => navigate('/my-account')}
              className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-bold text-base hover:bg-primary/90 transition-all"
            >
              عرض حسابي
            </button>
          ) : (
            <button
              onClick={() => navigate('/')}
              className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-bold text-base hover:bg-primary/90 transition-all"
            >
              العودة لصفحة الباقات
            </button>
          )}
          <button
            onClick={() => navigate('/')}
            className="w-full py-3 rounded-xl bg-card border border-border/50 text-foreground font-display font-medium text-sm hover:bg-muted transition-all"
          >
            العودة للصفحة الرئيسية
          </button>
        </div>

        <div className="pt-4 flex items-center justify-center gap-2 opacity-40">
          <img src={logoIcon} alt="" className="h-6 w-6" />
          <span className="font-display text-xs text-muted-foreground">فليكس برو — متجر سوبريم</span>
        </div>
      </div>
    </div>
  );
};

export default PaymentResultPage;
