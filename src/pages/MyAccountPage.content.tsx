import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Loader2, ChevronDown, MessageCircle, Tv, LogOut, User } from "lucide-react";
import { useCustomer } from "@/contexts/CustomerContext";
import { showBottomToast } from "@/components/ui/BottomToast";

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

interface OrderHistory {
  order_number: string;
  order_type: string;
  created_at: string;
  amount: number;
  status: string;
  subscription_start: string | null;
  subscription_end: string | null;
}

interface Order {
  id: string;
  order_number: string;
  plan_name: string;
  status: string;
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
  history?: OrderHistory[];
}

/* ── Progress Bar Component ── */
function SubscriptionProgressBar({ order }: { order: Order }) {
  const start = order.subscription_start ? new Date(order.subscription_start).getTime() : null;
  const end = order.subscription_end ? new Date(order.subscription_end).getTime() : null;
  if (!start || !end) return null;

  const now = Date.now();
  const totalDays = Math.max(1, (end - start) / 86400000);
  const remaining = Math.max(0, (end - now) / 86400000);
  const remainingInt = Math.floor(remaining);
  const percentage = Math.min(100, Math.max(0, (remaining / totalDays) * 100));
  const isExpired = remainingInt <= 0;

  let barColor: string;
  let textColor: string;
  let label: string;

  if (isExpired) {
    barColor = "rgba(255,59,92,0.4)";
    textColor = "#ff3b5c";
    label = "منتهي";
  } else if (remainingInt <= 7) {
    barColor = "#ffb800";
    textColor = "#ffb800";
    label = remainingInt === 1 ? "يوم واحد متبقي" : remainingInt === 2 ? "يومان متبقيان" : `${remainingInt} أيام متبقية`;
  } else {
    barColor = "linear-gradient(to left, hsl(var(--primary)), #ec4899)";
    textColor = "#00d084";
    label = `${remainingInt} يوم متبقي`;
  }

  return (
    <div className="mb-2">
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="text-[11px] font-bold" style={{ color: textColor }}>{label}</span>
        <span className="text-[10px] text-muted-foreground">
          {isExpired ? `انتهى: ${formatDate(order.subscription_end)}` : `ينتهي: ${formatDate(order.subscription_end)}`}
        </span>
      </div>
      <div className="w-full h-[5px] rounded-full bg-muted/30 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: isExpired ? "100%" : `${percentage}%`,
            background: barColor,
          }}
        />
      </div>
    </div>
  );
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
      <div className="rounded-lg bg-destructive/10 border border-destructive/30 p-3 text-center">
        <span className="text-destructive font-bold text-sm">الاشتراك انتهى</span>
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
    <div className={`rounded-lg ${bgColor} border ${borderColor} p-3`}>
      <p className="text-[10px] text-muted-foreground text-center mb-2">الوقت المتبقي</p>
      <div className="grid grid-cols-4 gap-1.5">
        {units.map(({ val, label }, i) => (
          <div key={label} className="text-center">
            <div className={`${color} font-mono text-xl font-bold transition-all duration-300 ${i === 3 && flash ? "scale-110 opacity-80" : ""}`}>
              {String(val).padStart(2, "0")}
            </div>
            <div className="text-[9px] text-muted-foreground mt-0.5">{label}</div>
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
    showBottomToast(`✓ تم نسخ ${label}`);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30 border border-border/20">
      <div className="min-w-0 flex-1">
        <p className="text-[9px] text-muted-foreground">{label}</p>
        <p className="font-mono text-xs truncate" dir="ltr">{value}</p>
      </div>
      <button
        onClick={copy}
        className="shrink-0 mr-2 px-2.5 py-1 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-medium transition-colors flex items-center gap-1"
      >
        <Copy className="h-3 w-3" />
        {copied ? "تم ✓" : "نسخ"}
      </button>
    </div>
  );
}

/* ── Order Card ── */
function OrderCard({ order, onExtend }: { order: Order; onExtend: (o: Order) => void }) {
  const isActiveStatus = (s: string) => ["completed", "completed_manual", "renewal_completed"].includes(s);
  const [expanded, setExpanded] = useState(isActiveStatus(order.status));

  const host = order.host || extractHost(order.m3u_url);

  const statusConfig: Record<string, { label: string; icon: string; colorClass: string }> = {
    completed: { label: "مفعّل", icon: "✅", colorClass: "text-emerald-500" },
    completed_manual: { label: "مفعّل", icon: "✅", colorClass: "text-emerald-500" },
    renewal_completed: { label: "تمديد مكتمل", icon: "🔄", colorClass: "text-teal-500" },
    renewal_failed: { label: "فشل التمديد", icon: "⚠️", colorClass: "text-rose-500" },
    cancelled: { label: "ملغي", icon: "❌", colorClass: "text-destructive" },
    pending: { label: "قيد المراجعة", icon: "⏳", colorClass: "text-amber-500" },
  };

  const st = statusConfig[order.status] || statusConfig.pending;

  return (
    <div className="rounded-xl border border-border/30 bg-card/80 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className={`w-full p-3 flex items-center gap-2.5 text-right transition-colors ${expanded ? "bg-muted/30" : ""}`}
      >
        <div className="w-9 h-9 rounded-lg flex items-center justify-center text-base" style={{
          background: (order.status === "completed" || order.status === "completed_manual") ? "#0a2a0a" : order.status === "cancelled" ? "#2a0a0a" : "#2a1e0a",
        }}>
          {st.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-sm truncate">{order.plan_name}</span>
            {order.order_type === "renewal" && (
              <span className="px-1.5 py-0.5 rounded text-[9px] bg-primary/10 text-primary font-medium">تجديد</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className={`text-[11px] font-medium ${st.colorClass}`}>{st.label}</span>
            <span className="text-[10px] text-muted-foreground">#{order.order_number}</span>
            <span className="text-[10px] text-muted-foreground">{order.amount} ﷼</span>
          </div>
        </div>
        <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="p-3 border-t border-border/20 space-y-2.5">
          {/* Progress Bar */}
          {(order.status === "completed" || order.status === "completed_manual" || order.status === "renewal_completed") && order.subscription_end && (
            <SubscriptionProgressBar order={order} />
          )}

          {(order.status === "completed" || order.status === "completed_manual" || order.status === "renewal_completed") && order.iptv_username && (
            <div className="space-y-1.5">
              <CopyField label="اسم المستخدم (Username)" value={order.iptv_username} />
              <CopyField label="كلمة المرور (Password)" value={order.iptv_password || ""} />
              {host && <CopyField label="MyHost" value={host} />}
              {order.m3u_url && <CopyField label="رابط M3U" value={order.m3u_url} />}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: "تاريخ البدء", value: formatDate(order.subscription_start) },
              { label: "تاريخ الانتهاء", value: formatDate(order.subscription_end) },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-lg bg-muted/20 border border-border/10 p-2.5">
                <div className="text-[10px] text-muted-foreground mb-0.5">{label}</div>
                <div className="text-xs font-medium">{value}</div>
              </div>
            ))}
          </div>

          {order.subscription_end && (order.status === "completed" || order.status === "completed_manual" || order.status === "renewal_completed") && (
            <LiveCountdown endDate={order.subscription_end} isExpired={order.is_expired} />
          )}

          {(order.status === "completed" || order.status === "completed_manual" || order.status === "renewal_completed") && order.is_expired && (
            <button
              onClick={() => onExtend(order)}
              className="w-full rounded-lg bg-gradient-to-l from-primary to-primary/80 text-primary-foreground py-2.5 text-sm font-bold transition-opacity hover:opacity-90"
            >
              تجديد الاشتراك
            </button>
          )}
          {(order.status === "completed" || order.status === "completed_manual" || order.status === "renewal_completed") && !order.is_expired && (
            <button
              onClick={() => onExtend(order)}
              className="w-full rounded-lg border border-primary/30 text-primary py-2.5 text-sm font-bold transition-colors hover:bg-primary/10"
            >
              تمديد الاشتراك
            </button>
          )}

          <div className="text-center text-[11px] text-muted-foreground">
            {order.devices > 1 ? `${order.devices} أجهزة` : "جهاز واحد"}
          </div>

          {order.status === "pending" && (
            <div className="rounded-lg bg-amber-500/5 border border-amber-500/20 p-2.5 text-center">
              <p className="text-xs font-medium text-amber-500">تم استلام طلبك بنجاح</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">سنتواصل معك قريباً</p>
            </div>
          )}

          {order.status === "cancelled" && (
            <div className="rounded-lg bg-destructive/5 border border-destructive/20 p-2.5 text-center">
              <p className="text-xs font-medium text-destructive">تعذر قبول هذا الطلب</p>
              <button onClick={() => onExtend(order)} className="mt-1 text-[11px] text-primary hover:underline">
                اشتراك جديد
              </button>
            </div>
          )}

          {/* Subscription History Timeline */}
          {order.history && order.history.length > 1 && (
            <div className="rounded-lg border border-border/20 bg-muted/10 p-2.5">
              <p className="text-[10px] font-semibold text-muted-foreground mb-2 text-center">سجل الاشتراك</p>
              <div className="space-y-1.5">
                {order.history.map((h, i) => (
                  <div key={h.order_number} className="flex items-center gap-2 text-[11px]">
                    <span>{h.order_type === "renewal" || i < order.history!.length - 1 ? "🔄" : "🆕"}</span>
                    <span className="text-muted-foreground">
                      {h.order_type === "renewal" || i < order.history!.length - 1 ? "تجديد" : "اشتراك جديد"}
                    </span>
                    <span className="font-mono text-[10px] text-primary">#{h.order_number}</span>
                    <span className="text-muted-foreground mr-auto">{formatDate(h.created_at)}</span>
                    {h.amount > 0 && <span className="text-[10px] text-muted-foreground">{h.amount}﷼</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-[9px] text-muted-foreground text-center">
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
  const [contactOpen, setContactOpen] = useState(false);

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
        showBottomToast("تعذر تحميل الطلبات");
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [customer?.phone]);

  const handleExtend = (order: Order) => {
    navigate(`/renew?order_id=${order.id}`);
  };

  const isActiveStatus = (s: string) => ["completed", "completed_manual", "renewal_completed"].includes(s);
  const activeOrders = orders.filter(o => isActiveStatus(o.status) && !o.is_expired);
  const pendingOrders = orders.filter(o => o.status === "pending");
  const hasActive = activeOrders.length > 0;

  // Stats calculations
  const totalSubscriptions = orders.filter(o => isActiveStatus(o.status)).length;
  const maxDaysRemaining = activeOrders.reduce((max, o) => Math.max(max, o.days_remaining || 0), 0);
  const activeCount = activeOrders.length;

  // Avatar initial
  const customerName = customer?.name || "";
  const avatarInitial = customerName.trim().charAt(0) || null;

  return (
    <div className="pt-16 pb-8 px-4 max-w-lg mx-auto" dir="rtl">
      {/* Header with Avatar */}
      <div className="mt-5 mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-gradient-to-bl from-primary to-pink-500 flex items-center justify-center shrink-0">
            {avatarInitial ? (
              <span className="text-white font-bold text-lg leading-none">{avatarInitial}</span>
            ) : (
              <User className="h-5 w-5 text-white" />
            )}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">مرحباً بك</p>
            <h2 className="text-lg font-bold font-display mt-0.5">{customerName || "حسابي"}</h2>
          </div>
        </div>
        <button
          onClick={() => { logout(); navigate('/'); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted text-xs transition-all"
        >
          <LogOut className="h-3.5 w-3.5" />
          خروج
        </button>
      </div>

      {/* Stats Boxes */}
      <div className="grid grid-cols-3 gap-2 mb-5">
        {[
          { label: "اشتراكاتي", value: totalSubscriptions, icon: "📦" },
          { label: "يوم متبقي", value: maxDaysRemaining, icon: "⏳" },
          { label: "فعال", value: activeCount, icon: "✅" },
        ].map(({ label, value, icon }) => (
          <div key={label} className="rounded-xl bg-card border border-border/30 p-3 text-center">
            <span className="text-base">{icon}</span>
            <p className={`text-xl font-black mt-1 ${value > 0 ? "bg-gradient-to-l from-primary to-pink-500 bg-clip-text text-transparent" : "text-muted-foreground/50"}`}>
              {value}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions - Conditional */}
      <div className="mb-5">
        {hasActive ? (
          /* Subscriber: single full-width contact button */
          <div className="relative">
            <button
              onClick={() => setContactOpen(!contactOpen)}
              className="w-full flex items-center gap-2 p-3 rounded-xl bg-card border border-border/30 hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all text-right"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                <MessageCircle className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground leading-tight">تواصل معنا</p>
                <p className="text-[9px] text-muted-foreground">دعم فني عبر واتساب</p>
              </div>
              <ChevronDown className={`h-3 w-3 text-muted-foreground transition-transform ${contactOpen ? "rotate-180" : ""}`} />
            </button>

            {contactOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 z-10 rounded-lg bg-card border border-border/30 shadow-lg overflow-hidden">
                <a href="https://wa.me/966506936877" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted/50 transition-colors"
                  onClick={() => setContactOpen(false)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-emerald-500 shrink-0">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                    <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                  </svg>
                  <span className="text-xs font-medium">واتساب</span>
                </a>
                <a href="https://instagram.com/FLIXPRO.KSA" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted/50 transition-colors border-t border-border/20"
                  onClick={() => setContactOpen(false)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-pink-400 shrink-0">
                    <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.5"/>
                    <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5"/>
                    <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
                  </svg>
                  <span className="text-xs font-medium">إنستغرام</span>
                </a>
              </div>
            )}
          </div>
        ) : (
          /* Guest: two buttons + subscribe banner */
          <>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div className="relative">
                <button
                  onClick={() => setContactOpen(!contactOpen)}
                  className="w-full flex items-center gap-2 p-3 rounded-xl bg-card border border-border/30 hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all text-right"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                    <MessageCircle className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground leading-tight">تواصل معنا</p>
                    <p className="text-[9px] text-muted-foreground">دعم فني</p>
                  </div>
                </button>

                {contactOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 z-10 rounded-lg bg-card border border-border/30 shadow-lg overflow-hidden">
                    <a href="https://wa.me/966506936877" target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted/50 transition-colors"
                      onClick={() => setContactOpen(false)}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-emerald-500 shrink-0">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                        <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                      </svg>
                      <span className="text-xs font-medium">واتساب</span>
                    </a>
                    <a href="https://instagram.com/FLIXPRO.KSA" target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted/50 transition-colors border-t border-border/20"
                      onClick={() => setContactOpen(false)}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-pink-400 shrink-0">
                        <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.5"/>
                        <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5"/>
                        <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
                      </svg>
                      <span className="text-xs font-medium">إنستغرام</span>
                    </a>
                  </div>
                )}
              </div>

              <button
                onClick={() => navigate('/channels')}
                className="flex items-center gap-2 p-3 rounded-xl bg-card border border-border/30 hover:border-primary/30 hover:bg-primary/5 transition-all text-right"
              >
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Tv className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground leading-tight">تصفح المحتوى</p>
                  <p className="text-[9px] text-muted-foreground">قبل الاشتراك</p>
                </div>
              </button>
            </div>

            {/* No subscription banner */}
            {orders.length === 0 && !loading && (
              <div className="rounded-xl bg-card border border-border/30 p-5 text-center">
                <div className="text-3xl mb-2">📺</div>
                <p className="font-bold text-sm mb-1">لا يوجد اشتراك نشط</p>
                <p className="text-xs text-muted-foreground mb-3">اشترك الآن واستمتع بآلاف القنوات والمحتوى بجودة 4K</p>
                <button
                  onClick={() => navigate("/pricing")}
                  className="w-full rounded-lg bg-gradient-to-l from-primary to-primary/80 text-primary-foreground py-3 text-sm font-bold transition-opacity hover:opacity-90"
                >
                  اشترك الآن
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-3">
          {pendingOrders.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-amber-500 flex items-center gap-1.5">
                ⏳ طلبات قيد المراجعة
              </p>
              {pendingOrders.map(o => (
                <OrderCard key={o.id} order={o} onExtend={handleExtend} />
              ))}
            </div>
          )}

          {orders.filter(o => o.status !== "pending").length > 0 && (
            <div className="space-y-2">
              {pendingOrders.length > 0 && (
                <p className="text-xs font-semibold text-muted-foreground mt-3">سجل الاشتراكات</p>
              )}
              {orders
                .filter(o => o.status !== "pending")
                .map(o => (
                  <OrderCard key={o.id} order={o} onExtend={handleExtend} />
                ))}
            </div>
          )}

          {!hasActive && pendingOrders.length === 0 && orders.length > 0 && (
            <button
              onClick={() => navigate("/pricing")}
              className="w-full rounded-lg bg-gradient-to-l from-primary to-primary/80 text-primary-foreground py-3 text-sm font-bold transition-opacity hover:opacity-90 mt-2"
            >
              اشتراك جديد
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
