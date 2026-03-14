import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { RefreshCw, AlertTriangle, CheckCircle, XCircle, Clock, CreditCard, Users, ShoppingCart, Loader2, Shield } from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface Order {
  id: string;
  salla_order_id: string;
  customer_phone: string;
  customer_name: string;
  product_name: string;
  amount: number;
  duration_months: number;
  status: string;
  error_message: string | null;
  retry_count: number;
  created_at: string;
}

interface Stats {
  orders: { total: number; completed: number; pending: number; failed: number };
  subscriptions: { total: number; active: number };
  unresolved_alerts: number;
}

interface Alert {
  id: string;
  type: string;
  message: string;
  resolved: boolean;
  created_at: string;
}

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [secret, setSecret] = useState("");
  const [tab, setTab] = useState<"overview" | "orders" | "alerts">("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [credit, setCredit] = useState<string>("...");
  const [orders, setOrders] = useState<Order[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState<string | null>(null);

  // Get admin secret from URL hash
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      setSecret(hash);
      setAuthenticated(true);
    }
  }, []);

  const apiFetch = useCallback(async (action: string, method = "GET", body?: any) => {
    const url = `${SUPABASE_URL}/functions/v1/admin-api?action=${action}`;
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-admin-secret": secret,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) throw new Error("Unauthorized");
    return res.json();
  }, [secret]);

  const loadData = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    try {
      const [statsData, creditData, ordersData, alertsData] = await Promise.all([
        apiFetch("stats"),
        apiFetch("credit"),
        apiFetch("orders"),
        apiFetch("alerts"),
      ]);
      setStats(statsData);
      setCredit(creditData.credit);
      setOrders(ordersData.orders || []);
      setAlerts(alertsData.alerts || []);
    } catch (e: any) {
      toast.error("فشل تحميل البيانات");
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, [authenticated, apiFetch]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRetry = async (orderId: string) => {
    setRetrying(orderId);
    try {
      await apiFetch("retry", "POST", { order_id: orderId });
      toast.success("تم إعادة المحاولة ✅");
      await loadData();
    } catch {
      toast.error("فشلت إعادة المحاولة");
    } finally {
      setRetrying(null);
    }
  };

  const handleLogin = () => {
    if (!secret) { toast.error("أدخل المفتاح السري"); return; }
    setAuthenticated(true);
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString("ar-SA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  const statusBadge = (status: string) => {
    const map: Record<string, { class: string; label: string }> = {
      completed: { class: "bg-emerald-600", label: "مكتمل" },
      pending: { class: "bg-yellow-600", label: "معلق" },
      failed: { class: "bg-red-600", label: "فشل" },
      retrying: { class: "bg-blue-600", label: "إعادة محاولة" },
    };
    const s = map[status] || { class: "bg-muted", label: status };
    return <Badge className={s.class}>{s.label}</Badge>;
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Card className="w-full max-w-sm border-border/50 bg-card/80">
          <CardHeader className="text-center">
            <Shield className="h-12 w-12 mx-auto text-primary mb-2" />
            <CardTitle>لوحة التحكم</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input type="password" placeholder="المفتاح السري" value={secret} onChange={e => setSecret(e.target.value)} dir="ltr" />
            <Button className="w-full" onClick={handleLogin}>دخول</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      <div className="border-b border-border/50 bg-card/50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="font-bold text-lg">🛡️ لوحة التحكم</h1>
          <Button variant="ghost" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 space-y-6">
        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: CreditCard, label: "الرصيد", value: credit, color: "text-emerald-400" },
              { icon: ShoppingCart, label: "الطلبات", value: stats.orders.total, color: "text-blue-400" },
              { icon: Users, label: "اشتراكات نشطة", value: stats.subscriptions.active, color: "text-primary" },
              { icon: AlertTriangle, label: "تنبيهات", value: stats.unresolved_alerts, color: "text-yellow-400" },
            ].map(({ icon: Icon, label, value, color }) => (
              <Card key={label} className="border-border/50 bg-card/80">
                <CardContent className="p-4 text-center">
                  <Icon className={`h-6 w-6 mx-auto mb-2 ${color}`} />
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Mini status row */}
        {stats && (
          <div className="flex gap-3 text-sm">
            <span className="flex items-center gap-1"><CheckCircle className="h-4 w-4 text-emerald-400" /> {stats.orders.completed} مكتمل</span>
            <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-yellow-400" /> {stats.orders.pending} معلق</span>
            <span className="flex items-center gap-1"><XCircle className="h-4 w-4 text-red-400" /> {stats.orders.failed} فاشل</span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2">
          {(["overview", "orders", "alerts"] as const).map(t => (
            <Button key={t} variant={tab === t ? "default" : "outline"} size="sm" onClick={() => setTab(t)}>
              {t === "overview" ? "نظرة عامة" : t === "orders" ? "الطلبات" : "التنبيهات"}
            </Button>
          ))}
        </div>

        {/* Orders Table */}
        {(tab === "overview" || tab === "orders") && (
          <Card className="border-border/50 bg-card/80 overflow-hidden">
            <CardHeader><CardTitle className="text-base">الطلبات الأخيرة</CardTitle></CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">الطلب</TableHead>
                      <TableHead className="text-right">العميل</TableHead>
                      <TableHead className="text-right">المبلغ</TableHead>
                      <TableHead className="text-right">المدة</TableHead>
                      <TableHead className="text-right">الحالة</TableHead>
                      <TableHead className="text-right">التاريخ</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.slice(0, tab === "orders" ? 100 : 10).map(order => (
                      <TableRow key={order.id}>
                        <TableCell className="font-mono text-xs">{order.salla_order_id}</TableCell>
                        <TableCell>
                          <div className="text-sm">{order.customer_name || "-"}</div>
                          <div className="text-xs text-muted-foreground" dir="ltr">{order.customer_phone}</div>
                        </TableCell>
                        <TableCell>{order.amount} ر.س</TableCell>
                        <TableCell>{order.duration_months} شهر</TableCell>
                        <TableCell>{statusBadge(order.status)}</TableCell>
                        <TableCell className="text-xs">{formatDate(order.created_at)}</TableCell>
                        <TableCell>
                          {(order.status === "failed" || order.status === "pending") && (
                            <Button size="sm" variant="outline" disabled={retrying === order.id} onClick={() => handleRetry(order.id)}>
                              {retrying === order.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {orders.length === 0 && (
                      <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">لا توجد طلبات</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Alerts */}
        {tab === "alerts" && (
          <div className="space-y-3">
            {alerts.length === 0 ? (
              <Card className="border-border/50 bg-card/80 text-center py-8">
                <CardContent><p className="text-muted-foreground">لا توجد تنبيهات 🎉</p></CardContent>
              </Card>
            ) : alerts.map(alert => (
              <Card key={alert.id} className={`border-border/50 ${alert.resolved ? "bg-card/50 opacity-60" : "bg-card/80 border-yellow-600/30"}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-yellow-400" />
                        <Badge variant="outline" className="text-xs">{alert.type}</Badge>
                        <span className="text-xs text-muted-foreground">{formatDate(alert.created_at)}</span>
                      </div>
                      <p className="text-sm">{alert.message}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
