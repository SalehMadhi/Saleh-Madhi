import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import PhoneInput from '@/components/PhoneInput';
import { normalizePhone } from '@/utils/normalizePhone';
import { toast } from '@/hooks/use-toast';
import { Zap, Copy, CheckCircle, RotateCcw, Loader2 } from 'lucide-react';

interface Bouquet {
  id: string;
  name: string;
  nameAr: string;
}

interface RegistrationResult {
  username: string;
  password: string;
  m3u_url: string;
  host: string;
  order_number: string;
}

const QuickRegisterForm: React.FC = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('SA');
  const [sallaOrderId, setSallaOrderId] = useState('');
  const [duration, setDuration] = useState('1');
  const [bouquet, setBouquet] = useState('');
  const [bouquets, setBouquets] = useState<Bouquet[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingBouquets, setLoadingBouquets] = useState(false);
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    const fetchBouquets = async () => {
      setLoadingBouquets(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const res = await supabase.functions.invoke('admin-api?action=iptv_bouquets', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.data?.bouquets) {
          setBouquets(res.data.bouquets);
          if (res.data.bouquets.length > 0) {
            setBouquet(res.data.bouquets[0].id);
          }
        }
      } catch (e) {
        console.error('Failed to fetch bouquets:', e);
      } finally {
        setLoadingBouquets(false);
      }
    };
    fetchBouquets();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !sallaOrderId.trim()) {
      toast({ title: 'خطأ', description: 'يرجى ملء جميع الحقول المطلوبة', variant: 'destructive' });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('غير مصرح');

      const phoneResult = normalizePhone(phone, countryCode);
      if (!phoneResult.valid || !phoneResult.normalized) {
        toast({ title: 'خطأ', description: phoneResult.error || 'الرقم غير صحيح', variant: 'destructive' });
        setLoading(false);
        return;
      }
      const fullPhone = phoneResult.normalized;
      const res = await supabase.functions.invoke('admin-api?action=quick_register', {
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: {
          name: name.trim(),
          phone: fullPhone,
          salla_order_id: sallaOrderId.trim(),
          duration_months: parseInt(duration),
          bouquet: bouquet || undefined,
        },
      });

      if (res.error) throw new Error('حدث خطأ في الاتصال بالخادم');
      if (res.data?.error) throw new Error(res.data.error);

      setResult(res.data);
      toast({ title: '✅ تم الإنشاء بنجاح!', description: `تم إنشاء اشتراك جديد - ${res.data.order_number}` });
    } catch (err: any) {
      const msg = err.message || 'فشل في إنشاء الاشتراك';
      const translated = translateError(msg);
      toast({ title: 'خطأ', description: translated, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const translateError = (msg: string): string => {
    if (msg.includes('non-2xx') || msg.includes('Edge Function')) return 'حدث خطأ في الخادم، يرجى المحاولة لاحقاً';
    if (msg.includes('dns') || msg.includes('DNS') || msg.includes('lookup')) return 'تعذر الاتصال بسيرفر IPTV، يرجى المحاولة لاحقاً';
    if (msg.includes('timeout') || msg.includes('Timeout')) return 'انتهت مهلة الاتصال، يرجى المحاولة مرة أخرى';
    if (msg.includes('Unauthorized') || msg.includes('unauthorized')) return 'غير مصرح، يرجى تسجيل الدخول مرة أخرى';
    if (msg.includes('Forbidden')) return 'ليس لديك صلاحية لهذا الإجراء';
    if (msg.includes('IPTV_API_KEY')) return 'مفتاح IPTV غير مُعد، تواصل مع المسؤول';
    if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return 'خطأ في الاتصال بالإنترنت';
    return msg;
  };

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast({ title: 'خطأ', description: 'فشل في النسخ', variant: 'destructive' });
    }
  };

  const resetForm = () => {
    setName('');
    setPhone('');
    setSallaOrderId('');
    setDuration('1');
    setResult(null);
  };

  return (
    <div className="flex items-start justify-center p-3 pt-4">
      <Card className="w-full max-w-md border-border">
        <CardHeader className="text-center pb-4">
          <CardTitle className="flex items-center justify-center gap-2 text-xl text-foreground">
            <Zap className="w-6 h-6 text-primary" />
            تسجيل سريع
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-foreground">اسم المشترك</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="أدخل اسم المشترك" required className="text-right" />
              </div>
              <div className="space-y-2">
                <Label className="text-foreground">رقم الجوال</Label>
                <PhoneInput value={phone} country={countryCode} onChange={(val, c) => { setPhone(val); setCountryCode(c); }} />
              </div>
              <div className="space-y-2">
                <Label className="text-foreground">رقم الطلب (سلة)</Label>
                <Input value={sallaOrderId} onChange={(e) => setSallaOrderId(e.target.value)} placeholder="أدخل رقم الطلب" required className="text-right" />
              </div>
              <div className="space-y-2">
                <Label className="text-foreground">مدة الاشتراك</Label>
                <Select value={duration} onValueChange={setDuration}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">شهر واحد</SelectItem>
                    <SelectItem value="3">3 أشهر</SelectItem>
                    <SelectItem value="6">6 أشهر</SelectItem>
                    <SelectItem value="12">سنة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {bouquets.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-foreground">المنطقة</Label>
                  <Select value={bouquet} onValueChange={setBouquet}>
                    <SelectTrigger><SelectValue placeholder={loadingBouquets ? 'جاري التحميل...' : 'اختر المنطقة'} /></SelectTrigger>
                    <SelectContent>
                      {bouquets.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.nameAr}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (<><Loader2 className="w-4 h-4 animate-spin" />جاري الإنشاء...</>) : (<><Zap className="w-4 h-4" />إنشاء اشتراك</>)}
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-2 text-emerald-400 mb-4">
                <CheckCircle className="w-6 h-6" />
                <span className="text-lg font-semibold">تم الإنشاء بنجاح!</span>
              </div>
              <div className="text-sm text-muted-foreground text-center mb-2">رقم الطلب: {result.order_number}</div>
              <div className="space-y-3 bg-secondary/50 rounded-lg p-4">
                <CredentialRow label="اسم المستخدم" value={result.username} field="username" copiedField={copiedField} onCopy={copyToClipboard} />
                <CredentialRow label="كلمة المرور" value={result.password} field="password" copiedField={copiedField} onCopy={copyToClipboard} />
                <CredentialRow label="السيرفر" value={result.host} field="host" copiedField={copiedField} onCopy={copyToClipboard} />
                <div>
                  <span className="text-xs text-muted-foreground">رابط M3U</span>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="text-xs bg-background rounded px-2 py-1 flex-1 overflow-hidden text-ellipsis text-foreground" dir="ltr">{result.m3u_url}</code>
                    <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => copyToClipboard(result.m3u_url, 'm3u')}>
                      {copiedField === 'm3u' ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                </div>
              </div>
              <Button onClick={resetForm} variant="outline" className="w-full">
                <RotateCcw className="w-4 h-4" />
                تسجيل آخر
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const CredentialRow: React.FC<{
  label: string; value: string; field: string; copiedField: string | null;
  onCopy: (text: string, field: string) => void;
}> = ({ label, value, field, copiedField, onCopy }) => (
  <div className="flex items-center justify-between">
    <div>
      <span className="text-xs text-muted-foreground">{label}</span>
      <p className="font-mono text-sm text-foreground" dir="ltr">{value}</p>
    </div>
    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onCopy(value, field)}>
      {copiedField === field ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
    </Button>
  </div>
);

export default QuickRegisterForm;
