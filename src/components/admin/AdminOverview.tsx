import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, ShoppingCart, CreditCard, CheckCircle, Users, AlertTriangle } from 'lucide-react';
import { apiFetch, formatDate, statusBadge, type Order, type Stats } from './shared';

export default function AdminOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [credit, setCredit] = useState<string>('...');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [statsData, ordersData] = await Promise.all([
          apiFetch('stats'),
          apiFetch('orders&limit=5'),
        ]);
        setStats(statsData);
        setOrders((ordersData.orders || []).slice(0, 5));
      } catch {}
      setLoading(false);
      apiFetch('credit').then(d => setCredit(d.credit)).catch(() => setCredit('—'));
    };
    load();
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { icon: CreditCard, label: 'رصيد الموزع', value: credit, color: 'text-emerald-400', bg: 'from-emerald-500/10 to-emerald-500/5' },
            { icon: ShoppingCart, label: 'إجمالي الطلبات', value: stats.orders.total, color: 'text-blue-400', bg: 'from-blue-500/10 to-blue-500/5' },
            { icon: CheckCircle, label: 'مكتملة', value: stats.orders.completed, color: 'text-emerald-400', bg: 'from-emerald-500/10 to-emerald-500/5' },
            { icon: Users, label: 'العملاء المسجلين', value: stats.customers_count, color: 'text-primary', bg: 'from-primary/10 to-primary/5' },
            { icon: AlertTriangle, label: 'تنبيهات', value: stats.unresolved_alerts, color: 'text-yellow-400', bg: 'from-yellow-500/10 to-yellow-500/5' },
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

      <Card className="border-border/30 bg-card/80 overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-primary" /> آخر 5 طلبات
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">الطلب</TableHead>
                  <TableHead className="text-right">العميل</TableHead>
                  <TableHead className="text-right">المبلغ</TableHead>
                  <TableHead className="text-right">الحالة</TableHead>
                  <TableHead className="text-right">التاريخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map(order => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono text-xs">{order.order_number || order.salla_order_id}</TableCell>
                    <TableCell>
                      <div className="text-sm">{order.customer_name || '-'}</div>
                      <div className="text-xs text-muted-foreground" dir="ltr">{order.customer_phone}</div>
                    </TableCell>
                    <TableCell>{order.amount} ر.س</TableCell>
                    <TableCell>{statusBadge(order.status)}</TableCell>
                    <TableCell className="text-xs">{formatDate(order.created_at)}</TableCell>
                  </TableRow>
                ))}
                {orders.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">لا توجد طلبات</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
