import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import logoIcon from '@/assets/logo-icon-transparent.png';

const OrderSuccessPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderNumber = searchParams.get('order_number') || '—';

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4" dir="rtl">
      <div className="max-w-md w-full text-center space-y-6">
        {/* Success Icon */}
        <div className="w-24 h-24 rounded-full bg-success/15 flex items-center justify-center mx-auto">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-success">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* Title */}
        <h1 className="font-display text-2xl font-bold text-foreground">تم الطلب بنجاح! 🎉</h1>

        {/* Order Number */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-2">
          <p className="font-body text-sm text-muted-foreground">رقم الطلب</p>
          <p className="font-mono text-2xl font-bold text-primary">{orderNumber}</p>
        </div>

        {/* Info */}
        <div className="rounded-2xl bg-card border border-border/50 p-5 space-y-3 text-right">
          {[
            { icon: '⏳', text: 'سيتم مراجعة طلبك والتحقق من الإيصال قريباً' },
            { icon: '📱', text: 'ستصلك رسالة واتساب ببيانات الاشتراك عند التفعيل' },
            { icon: '👤', text: 'يمكنك متابعة حالة طلبك من صفحة حسابي' },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="text-lg shrink-0 mt-0.5">{item.icon}</span>
              <p className="font-body text-sm text-muted-foreground leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="space-y-3 pt-2">
          <button
            onClick={() => navigate('/my-account')}
            className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-bold text-base hover:bg-primary/90 transition-all"
          >
            عرض حسابي
          </button>
          <button
            onClick={() => navigate('/')}
            className="w-full py-3 rounded-xl bg-card border border-border/50 text-foreground font-display font-medium text-sm hover:bg-muted transition-all"
          >
            العودة للصفحة الرئيسية
          </button>
        </div>

        {/* Logo */}
        <div className="pt-4 flex items-center justify-center gap-2 opacity-40">
          <img src={logoIcon} alt="" className="h-6 w-6" />
          <span className="font-display text-xs text-muted-foreground">فليكس برو — متجر سوبريم</span>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccessPage;
