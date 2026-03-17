import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Loader2, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, type PaymentMethodSetting } from './shared';

export default function AdminSettings() {
  const [methods, setMethods] = useState<PaymentMethodSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await apiFetch('get_payment_methods');
        setMethods(data?.methods || []);
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const handleToggle = async (id: string, enabled: boolean) => {
    setToggling(id);
    try {
      await apiFetch('update_payment_method', 'POST', { method_id: id, is_enabled: enabled });
      setMethods(prev => prev.map(m => m.id === id ? { ...m, is_enabled: enabled } : m));
      toast.success(enabled ? 'تم التفعيل ✅' : 'تم التعطيل');
    } catch (e: any) { toast.error('فشل: ' + e.message); }
    setToggling(null);
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <Card className="border-border/30 bg-card/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><CreditCard className="h-4 w-4 text-primary" /> وسائل الدفع</CardTitle>
          <p className="text-xs text-muted-foreground">تحكم بوسائل الدفع المتاحة للعملاء</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {methods.map(pm => (
            <div key={pm.id} className="flex items-center justify-between p-3 rounded-lg border border-border/20 bg-muted/10">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">{pm.label}</span>
                <span className="text-[10px] font-mono text-muted-foreground">{pm.id}</span>
              </div>
              <Switch checked={pm.is_enabled} onCheckedChange={(checked) => handleToggle(pm.id, checked)} disabled={toggling === pm.id} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
