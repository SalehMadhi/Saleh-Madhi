import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Copy, User, Key, Globe, Link2, Clock, Phone, ShoppingCart, Eye, FileText } from "lucide-react";
import { useCustomer } from "@/contexts/CustomerContext";
import { supabase } from "@/integrations/supabase/client";
import logoIcon from "@/assets/logo-icon-transparent.png";

interface Order {
  id: string;
  salla_order_id: string;
  product_name: string | null;
  amount: number | null;
  duration_months: number;
  status: string;
  created_at: string;
}

export default function MyAccountContent() {
  const { customer, subscriptions, logout } = useCustomer();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);

  // Fetch orders for this customer
  useEffect(() => {
    if (!customer?.phone) return;
    const fetchOrders = async () => {
      try {
        const { data } = await supabase
          .from("orders")
          .select("id, salla_order_id, product_name, amount, duration_months, status, created_at")
          .eq("customer_phone", customer.phone)
          .order("created_at", { ascending: false });
        if (data) setOrders(data);
      } catch {}
    };
    fetchOrders();
  }, [customer?.phone]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`تم نسخ ${label}`);
  };

  const getStatusBadge = (status: string, expiresAt?: string) => {
    const expired = expiresAt && new Date(expiresAt) < new Date();
    if (expired || status === "expired") return <Badge variant="destructive">منتهي</Badge>;
    if (status === "active" || status === "completed") return <Badge className="bg-emerald-600 hover:bg-emerald-700">{status === "completed" ? "مكتمل" : "نشط"}</Badge>;
    if (status === "pending") return <Badge variant="secondary">قيد الانتظار</Badge>;
    if (status === "cancelled") return <Badge variant="outline">ملغي</Badge>;
    return <Badge variant="destructive">فشل</Badge>;
  };

  const formatDate = (date: string) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });
  };

  const daysRemaining = (expiresAt: string) => {
    if (!expiresAt) return 0;
    const diff = new Date(expiresAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  const hasActiveSubscription = subscriptions.some(
    (s) => s.status === "active" && (!s.expires_at || new Date(s.expires_at) > new Date())
  );

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      {/* ── Navbar ── */}
      <header className="fixed top-0 left-0 right-0 z-[100] bg-card/80 backdrop-blur-md border-b border-border/30">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => setSidebarOpen(true)} className="w-9 h-9 rounded-lg flex items-center justify-center text-foreground/80 hover:text-foreground hover:bg-muted/50 transition-colors">
            <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 5H17M3 10H17M3 15H17" /></svg>
          </button>
          <div className="flex items-center gap-2.5 flex-1">
            <img src={logoIcon} alt="فليكس برو" className="h-9 w-9 object-contain" />
            <div>
              <h1 className="font-display text-base font-bold text-foreground leading-tight">فليكس برو</h1>
              <p className="font-body text-[10px] text-muted-foreground/70 leading-none">حسابي</p>
            </div>
          </div>
          <button onClick={() => { logout(); navigate('/'); }} className="px-3 py-1.5 rounded-lg bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted font-body text-xs transition-all">
            تسجيل خروج
          </button>
        </div>
        <div className="h-[1px] bg-gradient-to-l from-transparent via-primary/30 to-transparent" />
      </header>

      {/* ── Sidebar Overlay ── */}
      {sidebarOpen && <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-[110]" onClick={() => setSidebarOpen(false)} />}

      {/* ── Sidebar ── */}
      <aside className={`fixed top-0 right-0 h-full z-[120] bg-card border-l border-border/50 flex flex-col transition-transform duration-300 w-72 ${sidebarOpen ? "translate-x-0" : "translate-x-full"}`}>
        <div className="p-4 border-b border-border/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <img src={logoIcon} alt="فليكس برو" className="w-9 h-9 object-contain" />
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">فليكس برو</h2>
              <p className="font-body text-[10px] text-muted-foreground">متجر سوبريم</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4L12 12M12 4L4 12" /></svg>
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {[
            { icon: "📦", label: "الشاشة الرئيسية", path: "/" },
            { icon: "🎁", label: "تجربة مجانية", path: "/free-trial" },
            { icon: "🚀", label: "اختبار السرعة", path: "/speed" },
            { icon: "📺", label: "القنوات", path: "/channels" },
            { icon: "🎬", label: "الأفلام", path: "/movies" },
            { icon: "🍿", label: "المسلسلات", path: "/series" },
            { icon: "❓", label: "الأسئلة الشائعة", path: "/faq" },
          ].map((item) => (
            <button key={item.path} onClick={() => { navigate(item.path); setSidebarOpen(false); }} className="w-full flex items-center gap-3 px-5 py-3 font-display text-[15px] text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-all">
              <span className="text-lg w-6 text-center">{item.icon}</span>
              <span className="flex-1 text-right">{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* ── Main Content ── */}
      <div className="pt-[72px] pb-8 px-4 max-w-lg mx-auto">
        {/* Profile card */}
        <div className="mt-6 mb-6 text-center">
          <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center mx-auto mb-3">
            <User className="h-9 w-9 text-primary" />
          </div>
          <h2 className="text-xl font-bold font-display">{customer?.name}</h2>
          <div className="flex items-center justify-center gap-2 text-muted-foreground text-sm mt-1">
            <Phone className="h-3.5 w-3.5" />
            <span dir="ltr" className="font-mono">{customer?.phone}</span>
          </div>
          {hasActiveSubscription ? (
            <Badge className="bg-emerald-600 hover:bg-emerald-700 mt-2">مشترك نشط</Badge>
          ) : (
            <Badge variant="secondary" className="mt-2">غير مشترك</Badge>
          )}
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button onClick={() => navigate("/my-account")} className="flex flex-col items-center gap-2 p-4 rounded-xl bg-card border border-border/30 hover:border-primary/30 hover:bg-primary/5 transition-all">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><Eye className="h-5 w-5 text-primary" /></div>
            <span className="text-xs font-medium text-muted-foreground">مشاهدة الاشتراك</span>
          </button>
          <button onClick={() => navigate("/free-trial")} className="flex flex-col items-center gap-2 p-4 rounded-xl bg-card border border-border/30 hover:border-primary/30 hover:bg-primary/5 transition-all">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><ShoppingCart className="h-5 w-5 text-primary" /></div>
            <span className="text-xs font-medium text-muted-foreground">طلب تجربة</span>
          </button>
        </div>

        {/* Orders section */}
        {orders.length > 0 && (
          <div className="mb-6 space-y-3">
            <p className="text-sm font-medium text-muted-foreground px-1 flex items-center gap-2">
              <FileText className="h-4 w-4" /> طلباتك ({orders.length})
            </p>
            {orders.map((order) => (
              <Card key={order.id} className="border-border/50 bg-card/80">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs text-muted-foreground">#{order.salla_order_id}</span>
                    {getStatusBadge(order.status)}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    {order.product_name && (
                      <div>
                        <span className="text-xs text-muted-foreground block">المنتج</span>
                        <span className="text-xs">{order.product_name}</span>
                      </div>
                    )}
                    {order.amount != null && (
                      <div>
                        <span className="text-xs text-muted-foreground block">المبلغ</span>
                        <span className="text-xs">{order.amount} ر.س</span>
                      </div>
                    )}
                    <div>
                      <span className="text-xs text-muted-foreground block">المدة</span>
                      <span className="text-xs">{order.duration_months} شهر</span>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground block">التاريخ</span>
                      <span className="text-xs">{formatDate(order.created_at)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Subscriptions */}
        {subscriptions.length === 0 ? (
          <Card className="border-border/50 bg-card/80 text-center overflow-hidden">
            <CardContent className="py-10">
              <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="h-7 w-7 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-lg mb-1">لا توجد اشتراكات</p>
              <p className="text-muted-foreground/60 text-sm mb-5">اشترك الآن واستمتع بأفضل المحتوى</p>
              <Button onClick={() => navigate("/")} className="px-8">اشترك الآن</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <p className="text-sm font-medium text-muted-foreground px-1">اشتراكاتك ({subscriptions.length})</p>
            {subscriptions.map((sub) => (
              <Card key={sub.id} className="border-border/50 bg-card/80 overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{sub.package_name || "اشتراك"}</CardTitle>
                    {getStatusBadge(sub.status, sub.expires_at)}
                  </div>
                  {sub.expires_at && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span>ينتهي: {formatDate(sub.expires_at)} ({daysRemaining(sub.expires_at)} يوم)</span>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {[
                    { icon: User, label: "اسم المستخدم", value: sub.username },
                    { icon: Key, label: "كلمة المرور", value: sub.password },
                    { icon: Globe, label: "السيرفر", value: sub.host },
                  ].filter(item => item.value).map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30 border border-border/20">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] text-muted-foreground">{label}</p>
                          <p className="font-mono text-sm truncate" dir="ltr">{value}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => copyToClipboard(value, label)}>
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  {sub.m3u_link && (
                    <div className="p-2.5 rounded-lg bg-muted/30 border border-border/20">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <Link2 className="h-4 w-4 text-muted-foreground" />
                          <span className="text-[10px] text-muted-foreground">رابط M3U</span>
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => copyToClipboard(sub.m3u_link, "رابط M3U")}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <p className="font-mono text-[11px] break-all text-muted-foreground/80" dir="ltr">{sub.m3u_link}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Renewal CTA */}
        {subscriptions.length > 0 && (
          <Card className="border-primary/20 bg-primary/5 mt-6">
            <CardContent className="text-center py-5">
              <p className="text-sm text-muted-foreground mb-3">هل تريد تجديد أو ترقية اشتراكك؟</p>
              <Button onClick={() => navigate("/")}>تصفح الباقات</Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}