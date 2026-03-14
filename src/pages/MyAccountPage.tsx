import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Copy, User, Key, Globe, Link2, Clock, Shield, ArrowRight, Loader2, Phone } from "lucide-react";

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

function normalizePhone(phone: string): string {
  let p = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
  if (p.startsWith("05")) p = "+966" + p.slice(1);
  if (p.startsWith("966")) p = "+" + p;
  if (!p.startsWith("+")) p = "+966" + p;
  return p;
}

export default function MyAccountPage() {
  const [step, setStep] = useState<"phone" | "otp" | "account">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!phone || phone.length < 9) {
      toast.error("يرجى إدخال رقم جوال صحيح");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.wait) setCooldown(data.wait);
        throw new Error(data.error);
      }
      toast.success("تم إرسال رمز التحقق عبر واتساب ✅");
      setStep("otp");
      setCooldown(60);
    } catch (e: any) {
      toast.error(e.message || "حدث خطأ");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length !== 6) {
      toast.error("يرجى إدخال رمز التحقق المكون من 6 أرقام");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSubscriptions(data.subscriptions || []);
      setStep("account");
      toast.success("تم تسجيل الدخول بنجاح ✅");
    } catch (e: any) {
      toast.error(e.message || "رمز التحقق غير صحيح");
    } finally {
      setLoading(false);
    }
  };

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
          {step === "account" && (
            <Button variant="ghost" size="sm" onClick={() => { setStep("phone"); setSubscriptions([]); setOtp(""); }}>
              تسجيل خروج
            </Button>
          )}
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* Phone Step */}
        {step === "phone" && (
          <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <Phone className="h-8 w-8 text-primary" />
              </div>
              <CardTitle className="text-2xl">حسابي</CardTitle>
              <p className="text-muted-foreground mt-2">أدخل رقم جوالك المسجل للوصول لبيانات اشتراكك</p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">رقم الجوال</label>
                <Input
                  type="tel"
                  placeholder="05XXXXXXXX"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="text-center text-lg tracking-wider"
                  dir="ltr"
                  maxLength={15}
                />
              </div>
              <Button className="w-full" size="lg" onClick={handleSendOtp} disabled={loading}>
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>إرسال رمز التحقق <ArrowRight className="h-4 w-4 mr-2" /></>}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* OTP Step */}
        {step === "otp" && (
          <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <Shield className="h-8 w-8 text-primary" />
              </div>
              <CardTitle className="text-2xl">رمز التحقق</CardTitle>
              <p className="text-muted-foreground mt-2">أدخل الرمز المرسل عبر واتساب إلى {normalizePhone(phone)}</p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="000000"
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="text-center text-2xl tracking-[0.5em] font-mono"
                  dir="ltr"
                  maxLength={6}
                />
              </div>
              <Button className="w-full" size="lg" onClick={handleVerifyOtp} disabled={loading}>
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : "تحقق"}
              </Button>
              <div className="text-center">
                <Button variant="link" size="sm" disabled={cooldown > 0} onClick={handleSendOtp}>
                  {cooldown > 0 ? `إعادة الإرسال (${cooldown}ث)` : "إعادة إرسال الرمز"}
                </Button>
              </div>
              <Button variant="ghost" size="sm" className="w-full" onClick={() => setStep("phone")}>
                تغيير الرقم
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Account Step */}
        {step === "account" && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold">مرحباً بك 👋</h1>
              <p className="text-muted-foreground">إليك تفاصيل اشتراكاتك</p>
            </div>

            {subscriptions.length === 0 ? (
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
                    {/* Credentials */}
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

                    {/* M3U Link */}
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

            {/* Renew CTA */}
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="text-center py-6">
                <p className="text-sm text-muted-foreground mb-3">هل تريد تجديد أو ترقية اشتراكك؟</p>
                <Button asChild><a href="/">تصفح الباقات</a></Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
