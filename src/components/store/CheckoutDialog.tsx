import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { type Variant } from './ProductData';
import CountryPhoneInput from '@/components/CountryPhoneInput';

interface CheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variant: Variant | null;
}

const CheckoutDialog: React.FC<CheckoutDialogProps> = ({ open, onOpenChange, variant }) => {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [countryCode, setCountryCode] = useState('+966');

  if (!variant) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = `طلب جديد — ${variant.label}%0A` +
      `السعر: ${variant.price} ر.س%0A` +
      `الاسم: ${name}%0A` +
      `رقم العميل: ${whatsapp}`;
    window.open(`https://wa.me/966506936877?text=${message}`, '_blank');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-right">إتمام الطلب</DialogTitle>
        </DialogHeader>

        <div className="p-4 rounded-lg bg-muted/50 border border-border mb-4">
          <div className="flex items-center justify-between mb-1">
            <span className="font-display text-sm font-bold text-foreground">{variant.label}</span>
            {variant.badge && (
              <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-display">
                {variant.badge}
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-1">
            <span className="font-display text-2xl font-bold text-primary">{variant.price}</span>
            <span className="font-body text-sm text-muted-foreground">ر.س</span>
          </div>
          <p className="font-body text-xs text-muted-foreground mt-1">
            {variant.duration} — {variant.devices}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
            <label className="font-display text-sm text-foreground mb-1.5 block">رقم الواتساب / رقم العميل</label>
            <CountryPhoneInput
              phone={whatsapp}
              onPhoneChange={setWhatsapp}
              countryCode={countryCode}
              onCountryCodeChange={setCountryCode}
              placeholder="رقم الواتس"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-lg bg-success text-success-foreground font-display font-bold text-lg hover:bg-success/90 transition-all flex items-center justify-center gap-2"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
            </svg>
            إرسال الطلب عبر واتساب
          </button>
        </form>

        <p className="font-body text-xs text-muted-foreground text-center mt-2">
          سيتم إرسال تفاصيل طلبك عبر واتساب وسنتواصل معك لإتمام الدفع والتفعيل
        </p>
      </DialogContent>
    </Dialog>
  );
};

export default CheckoutDialog;
