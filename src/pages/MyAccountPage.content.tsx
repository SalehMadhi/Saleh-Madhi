import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Copy, User, Key, Globe, Link2, Clock, Shield, ArrowRight, Loader2, Phone } from "lucide-react";
import { useCustomer } from "@/contexts/CustomerContext";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface Subscription {
  id: string;
  username: string;
  password: string;
  host: string;
  m3u_link: string;
  package_name: string;
  duration_months: number;
  status: string;
  activated_at: string;
  expires_at: string;
}

export default function MyAccountContent() {
  const { customer, logout } = useCustomer();
  const [loading, setLoading] = useState(true);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);

  // Auto-fetch subscriptions on mount using verified session
  useEffect(() => {
    if (!customer) return;
    
    const fetchSubs = async () => {
      try {
        // Send a new OTP-less fetch - we already verified, just get data
        const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-otp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: customer.phone, code: "session", name: customer.name }),
        });
        // If session fetch fails, we still show empty
        if (res.ok) {
          const data = await res.json();
          setSubscriptions(data.subscriptions || []);
        }
      } catch {
        // Silently fail - user can still see the page
      } finally {
        setLoading(false);
      }
    };
    
    fetchSubs();
  }, [customer]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`تم نسخ ${label}`);
  };

  const getStatusBadge = (status: string, expiresAt: string) => {
    const expired = new Date(expiresAt) < new Date();
    if (expired || status === "expired") return <Badge variant="destructive">منتهي</Badge>;
    if (status === "active") return <Badge className="bg-emerald-600 hover:bg-emerald-700">نشط</Badge>;
    if (status === "pending") return <Badge variant="secondary">قيد الانتظار</Badge>;
    return <Badge variant="destructive">فشل</Badge>;
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });
  };

  const daysRemaining = (expiresAt: string) => {
    const diff = new Date(expiresAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2">
            <img src="/logo-icon-transparent.png" alt="Logo" className="h-8 w-8" />
            <span className="font-bold text-lg">Supreme Stream</span>
          </a>
          <Button variant="ghost" size="sm" onClick={logout}>
            تسجيل خروج
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold">مرحباً {customer?.name} 👋</h1>
            <p className="text-muted-foreground">إليك تفاصيل اشتراكاتك</p>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : subscriptions.length === 0 ? (
            <Card className="border-border/50 bg-card/80 text-center py-12">
              <CardContent>
                <p className="text-muted-foreground text-lg">لا توجد اشتراكات حالياً</p>
                <Button className="mt-4" asChild><a href="/">اشترك الآن</a></Button>
              </CardContent>
            </Card>
          ) : (
            subscriptions.map((sub) => (
              <Card key={sub.id} className="border-border/50 bg-card/80 backdrop-blur-sm overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{sub.package_name}</CardTitle>
                    {getStatusBadge(sub.status, sub.expires_at)}
                  </div>
                  {sub.expires_at && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>ينتهي: {formatDate(sub.expires_at)} ({daysRemaining(sub.expires_at)} يوم متبقي)</span>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { icon: User, label: "اسم المستخدم", value: sub.username },
                    { icon: Key, label: "كلمة المرور", value: sub.password },
                    { icon: Globe, label: "السيرفر", value: sub.host },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border/30">
                      <div className="flex items-center gap-3">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-xs text-muted-foreground">{label}</p>
                          <p className="font-mono text-sm" dir="ltr">{value}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => copyToClipboard(value, label)}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}

                  {sub.m3u_link && (
                    <div className="p-3 rounded-lg bg-muted/50 border border-border/30">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <Link2 className="h-4 w-4 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">رابط M3U</span>
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => copyToClipboard(sub.m3u_link, "رابط M3U")}>
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <p className="font-mono text-xs break-all text-muted-foreground" dir="ltr">{sub.m3u_link}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}

          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="text-center py-6">
              <p className="text-sm text-muted-foreground mb-3">هل تريد تجديد أو ترقية اشتراكك؟</p>
              <Button asChild><a href="/">تصفح الباقات</a></Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
