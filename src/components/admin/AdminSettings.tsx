import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, CreditCard, Ticket, Trash2, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { apiFetch, type PaymentMethodSetting } from './shared';
import { showBottomToast } from '@/components/ui/BottomToast';

interface DiscountCode {
  id: string;
  code: string;
  percentage: number;
  is_active: boolean;
  created_at: string;
}

export default function AdminSettings() {
  const [methods, setMethods] = useState<PaymentMethodSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  // Discount codes state
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [codesLoading, setCodesLoading] = useState(true);
  const [newCode, setNewCode] = useState('');
  const [newPercentage, setNewPercentage] = useState('');
  const [addingCode, setAddingCode] = useState(false);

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
    fetchCodes();
  }, []);

  const fetchCodes = async () => {
    setCodesLoading(true);
    const { data } = await supabase.from('discount_codes').select('*').order('created_at', { ascending: false });
    setCodes((data as unknown as DiscountCode[]) || []);
    setCodesLoading(false);
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    setToggling(id);
    try {
      await apiFetch('update_payment_method', 'POST', { method_id: id, is_enabled: enabled });
      setMethods(prev => prev.map(m => m.id === id ? { ...m, is_enabled: enabled } : m));
      showBottomToast(enabled ? 'تم التفعيل ✅' : 'تم التعطيل');
    } catch (e: any) { showBottomToast('فشل: ' + e.message); }
    setToggling(null);
  };

  const handleAddCode = async () => {
    const code = newCode.trim().toUpperCase();
    const pct = parseInt(newPercentage);
    if (!code) { showBottomToast('أدخل كود الخصم'); return; }
    if (!pct || pct < 1 || pct > 100) { showBottomToast('أدخل نسبة صحيحة (1-100)'); return; }

    setAddingCode(true);
    const { error } = await supabase.from('discount_codes').insert({ code, percentage: pct } as any);
    if (error) {
      showBottomToast(error.code === '23505' ? 'الكود موجود مسبقاً' : error.message);
    } else {
      showBottomToast('تم إضافة الكود ✅');
      setNewCode('');
      setNewPercentage('');
      fetchCodes();
    }
    setAddingCode(false);
  };

  const handleDeleteCode = async (id: string) => {
    const { error } = await supabase.from('discount_codes').delete().eq('id', id);
    if (error) { showBottomToast(error.message); return; }
    setCodes(prev => prev.filter(c => c.id !== id));
    showBottomToast('تم حذف الكود');
  };

  const handleToggleCode = async (id: string, active: boolean) => {
    const { error } = await supabase.from('discount_codes').update({ is_active: active } as any).eq('id', id);
    if (error) { showBottomToast(error.message); return; }
    setCodes(prev => prev.map(c => c.id === id ? { ...c, is_active: active } : c));
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      {/* Payment Methods */}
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

      {/* Discount Codes */}
      <Card className="border-border/30 bg-card/80">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Ticket className="h-4 w-4 text-primary" /> أكواد الخصم</CardTitle>
          <p className="text-xs text-muted-foreground">إدارة أكواد الخصم للعملاء</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Add new code */}
          <div className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <label className="text-xs text-muted-foreground">الكود</label>
              <Input
                value={newCode}
                onChange={e => setNewCode(e.target.value.toUpperCase())}
                placeholder="مثل: SAVE20"
                dir="ltr"
                className="font-mono"
              />
            </div>
            <div className="w-24 space-y-1">
              <label className="text-xs text-muted-foreground">النسبة %</label>
              <Input
                type="number"
                min={1}
                max={100}
                value={newPercentage}
                onChange={e => setNewPercentage(e.target.value)}
                placeholder="20"
                dir="ltr"
              />
            </div>
            <Button onClick={handleAddCode} disabled={addingCode} size="sm" className="h-9">
              {addingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4 ml-1" /> إضافة</>}
            </Button>
          </div>

          {/* Codes list */}
          {codesLoading ? (
            <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : codes.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-4">لا توجد أكواد خصم</p>
          ) : (
            <div className="space-y-2">
              {codes.map(c => (
                <div key={c.id} className="flex items-center justify-between p-3 rounded-lg border border-border/20 bg-muted/10">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-primary">{c.code}</span>
                    <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold">{c.percentage}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={c.is_active} onCheckedChange={(v) => handleToggleCode(c.id, v)} />
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeleteCode(c.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
