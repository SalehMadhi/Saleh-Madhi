import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Users, Activity, TrendingUp, AlertTriangle, PieChart, Monitor, Globe, MapPin } from 'lucide-react';
import { apiFetch, SimpleBarChart, type Stats } from './shared';

type Section = 'summary' | 'orders' | 'devices' | 'countries' | 'cities' | 'registrations';

export default function AdminReports() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadedSections, setLoadedSections] = useState<Set<Section>>(new Set());
  const [activeSection, setActiveSection] = useState<Section | null>(null);

  const loadStats = async () => {
    if (stats) return;
    setLoading(true);
    try {
      const data = await apiFetch('stats');
      setStats(data);
    } catch {}
    setLoading(false);
  };

  const handleSection = (section: Section) => {
    if (!stats) loadStats().then(() => { setActiveSection(section); setLoadedSections(prev => new Set(prev).add(section)); });
    else { setActiveSection(section); setLoadedSections(prev => new Set(prev).add(section)); }
  };

  const sections: { id: Section; label: string; icon: any }[] = [
    { id: 'summary', label: 'ملخص عام', icon: PieChart },
    { id: 'orders', label: 'توزيع الطلبات', icon: TrendingUp },
    { id: 'devices', label: 'أنواع الأجهزة', icon: Monitor },
    { id: 'countries', label: 'التوزيع الجغرافي (دول)', icon: Globe },
    { id: 'cities', label: 'التوزيع الجغرافي (مدن)', icon: MapPin },
    { id: 'registrations', label: 'التسجيلات اليومية', icon: Activity },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {sections.map(s => (
          <Button key={s.id} variant={activeSection === s.id ? 'default' : 'outline'} size="sm" className="gap-2" onClick={() => handleSection(s.id)}>
            <s.icon className="h-4 w-4" /> {s.label}
          </Button>
        ))}
      </div>

      {loading && <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}

      {!loading && !activeSection && (
        <Card className="border-border/30 bg-card/80 text-center py-12">
          <CardContent><PieChart className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" /><p className="text-muted-foreground">اضغط على أي قسم لعرض التقرير</p></CardContent>
        </Card>
      )}

      {stats && activeSection === 'summary' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: Users, label: 'العملاء', value: stats.customers_count, color: 'text-blue-400', bg: 'from-blue-500/10 to-blue-500/5' },
            { icon: Activity, label: 'اشتراكات نشطة', value: stats.subscriptions.active, color: 'text-emerald-400', bg: 'from-emerald-500/10 to-emerald-500/5' },
            { icon: TrendingUp, label: 'مكتملة', value: stats.orders.completed, color: 'text-primary', bg: 'from-primary/10 to-primary/5' },
            { icon: AlertTriangle, label: 'فاشلة', value: stats.orders.failed, color: 'text-yellow-400', bg: 'from-yellow-500/10 to-yellow-500/5' },
          ].map(({ icon: Icon, label, value, color, bg }) => (
            <Card key={label} className="border-border/30 bg-gradient-to-br overflow-hidden relative">
              <div className={`absolute inset-0 bg-gradient-to-br ${bg}`} />
              <CardContent className="p-4 text-center relative">
                <Icon className={`h-5 w-5 mx-auto mb-2 ${color}`} />
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-muted-foreground mt-1">{label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {stats && activeSection === 'orders' && (
        <Card className="border-border/30 bg-card/80">
          <CardHeader className="pb-3"><CardTitle className="text-base">توزيع حالات الطلبات</CardTitle></CardHeader>
          <CardContent>
            <SimpleBarChart data={[
              { label: 'مكتمل', value: stats.orders.completed },
              { label: 'بإنتظار', value: stats.orders.pending },
              { label: 'فاشل', value: stats.orders.failed },
            ]} color="bg-primary" />
          </CardContent>
        </Card>
      )}

      {stats?.analytics?.devices && activeSection === 'devices' && (
        <Card className="border-border/30 bg-card/80">
          <CardHeader className="pb-3"><CardTitle className="text-base">أنواع الأجهزة</CardTitle></CardHeader>
          <CardContent><SimpleBarChart data={Object.entries(stats.analytics.devices).map(([l, v]) => ({ label: l, value: v }))} color="bg-blue-500" /></CardContent>
        </Card>
      )}

      {stats?.analytics?.countries && activeSection === 'countries' && (
        <Card className="border-border/30 bg-card/80">
          <CardHeader className="pb-3"><CardTitle className="text-base">الدول</CardTitle></CardHeader>
          <CardContent><SimpleBarChart data={Object.entries(stats.analytics.countries).map(([l, v]) => ({ label: l, value: v }))} color="bg-emerald-500" /></CardContent>
        </Card>
      )}

      {stats?.analytics?.cities && activeSection === 'cities' && (
        <Card className="border-border/30 bg-card/80">
          <CardHeader className="pb-3"><CardTitle className="text-base">المدن</CardTitle></CardHeader>
          <CardContent><SimpleBarChart data={Object.entries(stats.analytics.cities).map(([l, v]) => ({ label: l, value: v }))} color="bg-yellow-500" /></CardContent>
        </Card>
      )}

      {stats?.analytics?.daily_registrations && activeSection === 'registrations' && (
        <Card className="border-border/30 bg-card/80">
          <CardHeader className="pb-3"><CardTitle className="text-base">التسجيلات اليومية</CardTitle></CardHeader>
          <CardContent>
            <SimpleBarChart data={Object.entries(stats.analytics.daily_registrations).sort((a, b) => a[0].localeCompare(b[0])).slice(-14).map(([l, v]) => ({ label: l.slice(5), value: v }))} color="bg-primary" maxBars={14} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
