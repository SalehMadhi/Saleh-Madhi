import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Bell, AlertTriangle, CheckCircle } from 'lucide-react';
import { apiFetch, formatDate, alertTypeLabel, type Alert } from './shared';
import { showBottomToast } from '@/components/ui/BottomToast';

export default function AdminAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await apiFetch('alerts');
        setAlerts(data.alerts || []);
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const handleResolve = async (id: string) => {
    try {
      await apiFetch('resolve_alert', 'POST', { alert_id: id });
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, resolved: true } : a));
      showBottomToast('تم حل التنبيه ✅');
    } catch { showBottomToast('فشل'); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  if (alerts.length === 0) {
    return <Card className="border-border/30 bg-card/80 text-center py-12"><CardContent><Bell className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" /><p className="text-muted-foreground">لا توجد تنبيهات 🎉</p></CardContent></Card>;
  }

  return (
    <div className="space-y-3">
      {alerts.map(alert => (
        <Card key={alert.id} className={`border-border/30 ${alert.resolved ? 'bg-card/50 opacity-60' : 'bg-card/80 border-yellow-600/20'}`}>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${alert.resolved ? 'text-muted-foreground' : 'text-yellow-400'}`} />
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {alertTypeLabel(alert.type)}
                  {alert.resolved && <Badge variant="secondary" className="text-xs">تم الحل</Badge>}
                  <span className="text-xs text-muted-foreground">{formatDate(alert.created_at)}</span>
                </div>
                <p className="text-sm">{alert.message}</p>
                {alert.details && typeof alert.details === 'object' && (
                  <div className="mt-2 p-2 rounded bg-muted/20 text-xs font-mono space-y-0.5">
                    {Object.entries(alert.details).map(([k, v]) => <div key={k}><span className="text-muted-foreground">{k}:</span> {String(v).slice(0, 200)}</div>)}
                  </div>
                )}
              </div>
              {!alert.resolved && (
                <Button variant="outline" size="sm" onClick={() => handleResolve(alert.id)} className="shrink-0 gap-1"><CheckCircle className="h-3 w-3" /> حل</Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
