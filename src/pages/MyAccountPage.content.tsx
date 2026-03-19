import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Copy, Loader2, ChevronDown, MessageCircle, Tv } from "lucide-react";
import { useCustomer } from "@/contexts/CustomerContext";
import logoIcon from "@/assets/logo-icon-transparent.png";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

function formatDate(d: string | null) {
  if (!d) return "—";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "—";
  return `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}/${dt.getFullYear()}`;
}

function extractHost(url: string | null) {
  if (!url) return "";
  try { const u = new URL(url); return `${u.protocol}//${u.host}`; }
  catch { const m = url.match(/^(https?:\/\/[^/]+)/); return m ? m[1] : ""; }
}

interface Order {
  id: string;
  order_number: string;
  plan_name: string;
  status: "pending" | "completed" | "completed_manual" | "cancelled";
  iptv_username: string | null;
  iptv_password: string | null;
  m3u_url: string | null;
  host: string | null;
  subscription_start: string | null;
  subscription_end: string | null;
  days_remaining: number | null;
  is_expired: boolean;
  amount: number;
  order_type: "new" | "renewal";
  created_at: string;
  duration_months: number;
  devices: number;
}

/* ── Live Countdown Component ── */
function LiveCountdown({ endDate, isExpired }: { endDate: string; isExpired: boolean }) {
  const [t, setT] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [flash, setFlash] = useState(false);
  const prev = useRef(-1);

  useEffect(() => {
    const calc = () => {
      const diff = new Date(endDate).getTime() - Date.now();
      if (diff <= 0) { setT({ days: 0, hours: 0, minutes: 0, seconds: 0 }); return; }
      const s = Math.floor((diff % 60000) / 1000);
      if (s !== prev.current) { prev.current = s; setFlash(true); setTimeout(() => setFlash(false), 300); }
      setT({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: s,
      });
    };
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [endDate]);

  if (isExpired) {
    return (
      <div className="rounded-xl bg-destructive/10 border border-destructive/30 p-4 text-center">
        <span className="text-destructive font-bold text-base">الاشتراك انتهى</span>
      </div>
    );
  }

  const color = t.days <= 1 ? "text-destructive" : t.days <= 7 ? "text-amber-500" : "text-emerald-500";
  const borderColor = t.days <= 1 ? "border-destructive/30" : t.days <= 7 ? "border-amber-500/30" : "border-emerald-500/30";
  const bgColor = t.days <= 1 ? "bg-destructive/5" : t.days <= 7 ? "bg-amber-500/5" : "bg-emerald-500/5";

  const units = [
    { val: t.days, label: "يوم" },
    { val: t.hours, label: "ساعة" },
    { val: t.minutes, label: "دقيقة" },
    { val: t.seconds, label: "ثانية" },
  ];

  return (
    <div className={`rounded-xl ${bgColor} border ${borderColor} p-4`}>
      <p className="text-xs text-muted-foreground text-center mb-3">الوقت المتبقي على انتهاء الاشتراك</p>
      <div className="grid grid-cols-4 gap-2">
        {units.map(({ val, label }, i) => (
          <div key={label} className="text-center">
            <div
              className={`${color} font-mono text-2xl font-bold transition-all duration-300 ${i === 3 && flash ? "scale-110 opacity-80" : ""}`}
            >
              {String(val).padStart(2, "0")}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Copy Field Component ── */
function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(`تم نسخ ${label}`);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/20">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className="font-mono text-sm truncate" dir="ltr">{value}</p>
      </div>
      <button
        onClick={copy}
        className="shrink-0 mr-2 px-3 py-1.5 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium transition-colors flex items-center gap-1"
      >
        <Copy className="h-3 w-3" />
        {copied ? "تم ✓" : "نسخ"}
      </button>
    </div>
  );
}

/* ── Order Card ── */
function OrderCard({ order, onExtend }: { order: Order; onExtend: (o: Order) => void }) {
  const [expanded, setExpanded] = useState(order.status === "completed" || order.status === "completed_manual");
  const navigate = useNavigate();
  const host = extractHost(order.m3u_url);

  const statusConfig: Record<string, { label: string; icon: string; colorClass: string }> = {
    completed: { label: "مفعّل", icon: "✅", colorClass: "text-emerald-500" },
    completed_manual: { label: "مفعّل", icon: "✅", colorClass: "text-emerald-500" },
    cancelled: { label: "ملغي", icon: "❌", colorClass: "text-destructive" },
    pending: { label: "قيد المراجعة", icon: "⏳", colorClass: "text-amber-500" },
  };

  const st = statusConfig[order.status] || statusConfig.pending;

  return (
    <div className="rounded-xl border border-border/30 bg-card/80 overflow-hidden">
      {/* Header - clickable */}
      <button
        onClick={() => setExpanded(!expanded)}
        className={`w-full p-4 flex items-center gap-3 text-right transition-colors ${expanded ? "bg-muted/30" : ""}`}
      >
        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-lg" style={{
          background: (order.status === "completed" || order.status === "completed_manual") ? "#0a2a0a" : order.status === "cancelled" ? "#2a0a0a" : "#2a1e0a",
        }}>
          {st.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm truncate">{order.plan_name}</span>
            {order.order_type === "renewal" && (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-primary/10 text-primary font-medium">تجديد</span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={`text-xs font-medium ${st.colorClass}`}>{st.label}</span>
            <span className="text-[10px] text-muted-foreground">طلب #{order.order_number}</span>
            <span className="text-[10px] text-muted-foreground">{order.amount} ﷼</span>
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="p-4 border-t border-border/20 space-y-3">
          {/* Subscription credentials: User → Password → Host → M3U */}
          {(order.status === "completed" || order.status === "completed_manual") && order.iptv_username && (
            <div className="space-y-2">
              <CopyField label="اسم المستخدم (Username)" value={order.iptv_username} />
              <CopyField label="كلمة المرور (Password)" value={order.iptv_password || ""} />
              {host && <CopyField label="الخادم (Host)" value={host} />}
              <CopyField label="الهوست الرسمي فليكس" value="http://supr4k.org" />
              {order.m3u_url && <CopyField label="رابط M3U" value={order.m3u_url} />}
            </div>
          )}

          {/* Dates - DD/MM/YYYY Gregorian */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "تاريخ البدء", value: formatDate(order.subscription_start) },
              { label: "تاريخ الانتهاء", value: formatDate(order.subscription_end) },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-lg bg-muted/20 border border-border/10 p-3">
                <div className="text-[11px] text-muted-foreground mb-1">{label}</div>
                <div className="text-sm font-medium">{value}</div>
              </div>
            ))}
          </div>

          {/* Live countdown */}
          {order.subscription_end && (order.status === "completed" || order.status === "completed_manual") && (
            <LiveCountdown endDate={order.subscription_end} isExpired={order.is_expired} />
          )}

          {/* Extend/Renew button - always show for active completed orders */}
          {(order.status === "completed" || order.status === "completed_manual") && order.is_expired && (
            <button
              onClick={() => onExtend(order)}
              className="w-full rounded-xl bg-gradient-to-l from-primary to-primary/80 text-primary-foreground py-3.5 text-[15px] font-bold transition-opacity hover:opacity-90"
            >
              تجديد الاشتراك
            </button>
          )}
          {(order.status === "completed" || order.status === "completed_manual") && !order.is_expired && (
            <div className="space-y-2">
              {order.iptv_username && host && (
                <button
                  onClick={() => navigate(`/player?server=${encodeURIComponent(host)}&username=${encodeURIComponent(order.iptv_username!)}&password=${encodeURIComponent(order.iptv_password || '')}`)}
                  className="w-full rounded-xl bg-primary/10 border border-primary/30 text-primary py-3.5 text-[15px] font-bold transition-colors hover:bg-primary/20 flex items-center justify-center gap-2"
                >
                  <Tv className="h-5 w-5" />
                  تشغيل الاشتراك
                </button>
              )}
              <button
                onClick={() => onExtend(order)}
                className="w-full rounded-xl border border-primary/30 text-primary py-3.5 text-[15px] font-bold transition-colors hover:bg-primary/10"
              >
                تمديد الاشتراك
              </button>
            </div>
          )}

          {/* Devices */}
          <div className="text-center text-xs text-muted-foreground">
            {order.devices > 1 ? `${order.devices} أجهزة` : "جهاز واحد"}
          </div>

          {/* Status messages */}
          {order.status === "pending" && (
            <div className="rounded-lg bg-amber-500/5 border border-amber-500/20 p-3 text-center">
              <p className="text-sm font-medium text-amber-500">تم استلام طلبك بنجاح</p>
              <p className="text-xs text-muted-foreground mt-1">سنتواصل معك قريباً لتفعيل حسابك</p>
            </div>
          )}

          {order.status === "cancelled" && (
            <div className="rounded-lg bg-destructive/5 border border-destructive/20 p-3 text-center">
              <p className="text-sm font-medium text-destructive">تعذر قبول هذا الطلب</p>
              <button
                onClick={() => onExtend(order)}
                className="mt-2 text-xs text-primary hover:underline"
              >
                اشتراك جديد
              </button>
            </div>
          )}

          <p className="text-[10px] text-muted-foreground text-center">
            {new Date(order.created_at).toLocaleString("ar-SA")}
          </p>
        </div>
      )}
    </div>
  );
}

/* ── Main Page ── */
export default function MyAccountContent() {
  const navigate = useNavigate();
  const { customer, logout } = useCustomer();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!customer?.phone) return;
    const fetchOrders = async () => {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/orders-api?action=my_orders&phone=${encodeURIComponent(customer.phone)}`
        );
        const data = await res.json();
        setOrders(data.orders || []);
      } catch {
        toast.error("تعذر تحميل الطلبات");
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [customer?.phone]);

  const handleExtend = (order: Order) => {
    navigate(`/renew?order_id=${order.id}`);
  };

  const activeOrder = orders.find(o => (o.status === "completed" || o.status === "completed_manual") && !o.is_expired);
  const pendingOrders = orders.filter(o => o.status === "pending");
  const hasActive = !!activeOrder;

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      {/* ── Navbar ── */}
      <header className="fixed top-0 left-0 right-0 z-[100] bg-card/80 backdrop-blur-md border-b border-border/30">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => setSidebarOpen(true)} className="w-9 h-9 rounded-lg flex items-center justify-center text-foreground/80 hover:text-foreground hover:bg-muted/50 transition-colors">
            <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 5H17M3 10H17M3 15H17" /></svg>
          </button>
          <div className="flex items-center gap-2.5 flex-1">
            <img src={logoIcon} alt="سوبريم" className="h-9 w-9 object-contain" />
            <div>
              <h1 className="font-display text-base font-bold text-foreground leading-tight">سوبريم</h1>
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
            <img src={logoIcon} alt="سوبريم" className="w-9 h-9 object-contain" />
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">سوبريم</h2>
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
            { icon: "📺", label: "المشغّل", path: "/player" },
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
        {/* Header */}
        <div className="mt-7 mb-6">
          <p className="text-sm text-muted-foreground">مرحباً بك</p>
          <h2 className="text-xl font-bold font-display mt-1">{customer?.name || "حسابي"}</h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl bg-card border border-border/30 p-8 text-center">
            <div className="text-5xl mb-4">📺</div>
            <p className="font-bold text-lg mb-2">لا يوجد اشتراك فعّال</p>
            <p className="text-sm text-muted-foreground mb-6">اشترك الآن واستمتع بآلاف القنوات</p>
            <button
              onClick={() => navigate("/")}
              className="w-full rounded-xl bg-gradient-to-l from-primary to-primary/80 text-primary-foreground py-3.5 text-[15px] font-bold transition-opacity hover:opacity-90"
            >
              اشترك الآن
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pending orders section */}
            {pendingOrders.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-amber-500 flex items-center gap-2">
                  ⏳ طلبات قيد المراجعة
                </p>
                {pendingOrders.map(o => (
                  <OrderCard key={o.id} order={o} onExtend={handleExtend} />
                ))}
              </div>
            )}

            {/* All other orders */}
            {orders.filter(o => o.status !== "pending").length > 0 && (
              <div className="space-y-3">
                {pendingOrders.length > 0 && (
                  <p className="text-sm font-semibold text-muted-foreground mt-4">سجل الاشتراكات</p>
                )}
                {orders
                  .filter(o => o.status !== "pending")
                  .map(o => (
                    <OrderCard key={o.id} order={o} onExtend={handleExtend} />
                  ))}
              </div>
            )}

            {/* New subscription CTA */}
            {!hasActive && pendingOrders.length === 0 && orders.length > 0 && (
              <button
                onClick={() => navigate("/")}
                className="w-full rounded-xl bg-gradient-to-l from-primary to-primary/80 text-primary-foreground py-4 text-base font-bold transition-opacity hover:opacity-90 mt-2"
              >
                اشتراك جديد
              </button>
            )}
          </div>
        )}

        {/* WhatsApp contact */}
        <a
          href="https://wa.me/966506936877"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-sm font-medium transition-colors hover:bg-emerald-500/20"
        >
          <MessageCircle className="h-4 w-4" />
          تواصل معنا
        </a>
      </div>
    </div>
  );
}
