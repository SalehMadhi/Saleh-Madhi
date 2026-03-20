import { useState, useCallback, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Loader2, Send, Eye, Trophy, Zap, FileText, Settings2, Sparkles, Save, RotateCcw, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";

const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const LEAGUES = [
  { id: 307, name: "🇸🇦 دوري روشن السعودي" },
  { id: 682, name: "🏆 كأس الملك السعودي" },
  { id: 435, name: "🇦🇪 دوري ADNOC الإماراتي" },
  { id: 98, name: "🇶🇦 دوري نجوم قطر" },
  { id: 17, name: "⭐ دوري أبطال آسيا" },
  { id: 2, name: "⭐ دوري أبطال أوروبا" },
  { id: 3, name: "🟠 الدوري الأوروبي" },
  { id: 39, name: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 الدوري الإنجليزي" },
  { id: 140, name: "🇪🇸 الدوري الإسباني" },
  { id: 135, name: "🇮🇹 الدوري الإيطالي" },
  { id: 78, name: "🇩🇪 الدوري الألماني" },
  { id: 61, name: "🇫🇷 الدوري الفرنسي" },
];

type TabType = "send" | "daily" | "templates" | "settings";
type SendResult = { success: boolean; message: string };

const edgeFnUrl = (name: string) => `https://${PROJECT_ID}.supabase.co/functions/v1/${name}`;

const TELEGRAM_COLOR = "#0088cc";

// ━━━━━━━━━━ Shared UI ━━━━━━━━━━

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${TELEGRAM_COLOR}15` }}>
        <span style={{ color: TELEGRAM_COLOR }}>{icon}</span>
      </div>
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
    </div>
  );
}

function StatusBadge({ result }: { result: SendResult | null }) {
  if (!result) return null;
  return (
    <div className={`mt-4 p-3 rounded-xl text-sm font-medium ${result.success ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"}`}>
      {result.success ? "✅" : "❌"} {result.message}
    </div>
  );
}

function TGSendButton({ label, onClick, loading }: { label: string; onClick: () => void; loading: boolean }) {
  return (
    <Button onClick={onClick} disabled={loading} className="gap-2 h-11 px-6 text-white" style={{ backgroundColor: TELEGRAM_COLOR }}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      {loading ? "جاري الإرسال..." : label}
    </Button>
  );
}

// ━━━━━━━━━━ Tab: Send Message ━━━━━━━━━━

function TabSendMessage() {
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const handleSend = useCallback(async () => {
    if (!messageText.trim()) { toast.error("أدخل نص الرسالة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("telegram-daily-matches"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ action: "send_custom", text: messageText }),
      });
      const data = await res.json();
      setResult({
        success: data.success !== false,
        message: data.success !== false ? "تم إرسال الرسالة بنجاح ✈️" : `فشل: ${data.error}`,
      });
      if (data.success !== false) setMessageText("");
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, [messageText]);

  return (
    <div className="space-y-4">
      <SectionTitle icon={<MessageCircle className="h-5 w-5" />} title="إرسال رسالة مخصصة" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <p className="text-sm text-muted-foreground">أرسل رسالة مخصصة إلى قناة تيليجرام @suprksa</p>
          <Textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="اكتب الرسالة هنا... (يدعم HTML: <b>عريض</b> <i>مائل</i> <a href=''>رابط</a>)"
            rows={6}
            dir="rtl"
          />
          <div className="flex items-center gap-3">
            <TGSendButton label="إرسال إلى تيليجرام" onClick={handleSend} loading={loading} />
          </div>
          <StatusBadge result={result} />
        </CardContent>
      </Card>

      {/* Quick formatting tips */}
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">تنسيق الرسائل (HTML)</h3>
          <div className="grid grid-cols-2 gap-2 text-xs" dir="ltr">
            {[
              { code: "<b>Bold</b>", result: "عريض" },
              { code: "<i>Italic</i>", result: "مائل" },
              { code: "<code>Code</code>", result: "كود" },
              { code: '<a href="url">Link</a>', result: "رابط" },
            ].map((f) => (
              <div key={f.code} className="p-2 rounded-lg bg-muted/20 border border-border/30">
                <code className="text-[10px] text-muted-foreground">{f.code}</code>
                <p className="text-xs text-foreground mt-0.5" dir="rtl">{f.result}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab: Daily Matches ━━━━━━━━━━

function TabDailyMatches() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const handleSend = useCallback(async () => {
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("telegram-daily-matches"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
      });
      const data = await res.json();
      setResult({
        success: data.success !== false,
        message: data.success !== false
          ? `تم إرسال مباريات اليوم بنجاح (${data.matchCount || 0} مباراة)`
          : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, []);

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Trophy className="h-5 w-5" />} title="مباريات اليوم — تيليجرام" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <p className="text-sm text-muted-foreground">ينشر تلقائياً جميع مباريات اليوم من 12 دوري على قناة تيليجرام كرسالة HTML منسقة بالعربي.</p>
          <div className="flex items-center gap-3 flex-wrap">
            <TGSendButton label="إرسال مباريات اليوم" onClick={handleSend} loading={loading} />
            <Button variant="outline" size="sm" onClick={() => setShowPreview(!showPreview)} className="gap-2">
              <Eye className="h-4 w-4" /> معاينة
            </Button>
          </div>
          <StatusBadge result={result} />
          {showPreview && (
            <div className="mt-4 p-4 rounded-xl bg-muted/30 border border-border/50 text-sm whitespace-pre-wrap leading-relaxed font-mono text-muted-foreground" dir="rtl">
              {`⚽ مباريات اليوم\n📅 الثلاثاء، 18 مارس\n━━━━━━━━━━━━━━\n🇸🇦 دوري روشن السعودي\n🕐 10:00م | التعاون ⚔️ نيوم\n⭐ دوري أبطال أوروبا\n🕐 8:45م | برشلونة ⚔️ بنفيكا\n━━━━━━━━━━━━━━\n📺 شاهدها بجودة 4K على فليكس برو\n✅ اشترك من 39 ريال فقط`}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab: Templates ━━━━━━━━━━

function TabTemplates() {
  const [templates, setTemplates] = useState<{ id: string; label: string; template: string }[]>([
    {
      id: "tg_daily",
      label: "قالب مباريات اليوم",
      template: `⚽ <b>مباريات اليوم</b>\n📅 {DATE}\n━━━━━━━━━━━━━━\n{MATCHES}\n━━━━━━━━━━━━━━\n📺 شاهدها بجودة 4K على فليكس برو\n✅ <a href="https://supr4k.com/pricing">اشترك من 39 ريال فقط</a>`,
    },
    {
      id: "tg_promo",
      label: "قالب إعلاني",
      template: `🎉 <b>عرض خاص من فليكس برو!</b>\n\n📺 أكثر من 14,000 قناة بجودة 4K\n⚽ جميع المباريات بدون تقطيع\n🎬 أحدث الأفلام والمسلسلات\n\n💰 اشترك الآن من 39 ر.س فقط\n👇 <a href="https://supr4k.com/pricing">اضغط هنا للاشتراك</a>`,
    },
    {
      id: "tg_match_alert",
      label: "قالب تنبيه مباراة",
      template: `🔴 <b>مباراة الآن!</b>\n\n⚔️ {HOME} ضد {AWAY}\n🏆 {LEAGUE}\n🕐 {TIME}\n\n📺 شاهدها على فليكس برو\n👉 <a href="https://supr4k.com/pricing">اشترك الآن</a>`,
    },
  ]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [customText, setCustomText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const handleSaveTemplate = () => {
    if (!editingId || !editText.trim()) return;
    setTemplates(prev => prev.map(t => t.id === editingId ? { ...t, template: editText } : t));
    toast.success("تم حفظ القالب بنجاح");
    setEditingId(null);
  };

  const handleSendCustom = useCallback(async () => {
    if (!customText.trim()) { toast.error("أدخل نص الرسالة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("telegram-daily-matches"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ action: "send_custom", text: customText }),
      });
      const data = await res.json();
      setResult({
        success: data.success !== false,
        message: data.success !== false ? "تم الإرسال بنجاح ✈️" : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, [customText]);

  return (
    <div className="space-y-4">
      <SectionTitle icon={<FileText className="h-5 w-5" />} title="القوالب والرسائل المخصصة" />

      {/* Saved Templates */}
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground">القوالب المحفوظة</h3>
          <p className="text-xs text-muted-foreground">اضغط على أي قالب لتعديله أو استخدامه لإرسال رسالة</p>

          <div className="space-y-3">
            {templates.map((t) => (
              <div key={t.id} className="p-3 rounded-xl bg-muted/20 border border-border/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-foreground">{t.label}</span>
                  <div className="flex gap-1.5">
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setCustomText(t.template)}>
                      استخدام
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                      onClick={() => {
                        if (editingId === t.id) setEditingId(null);
                        else { setEditingId(t.id); setEditText(t.template); }
                      }}
                    >
                      {editingId === t.id ? "إلغاء" : "تعديل"}
                    </Button>
                  </div>
                </div>

                {editingId === t.id ? (
                  <div className="space-y-2">
                    <Textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={5} dir="rtl" className="text-xs font-mono" />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleSaveTemplate} className="gap-1.5 h-8">
                        <Save className="h-3 w-3" /> حفظ التعديلات
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditText(t.template)} className="gap-1.5 h-8">
                        <RotateCcw className="h-3 w-3" /> استعادة
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground/60">
                      المتغيرات: {"{DATE}"} {"{MATCHES}"} {"{LEAGUE}"} {"{HOME}"} {"{AWAY}"} {"{TIME}"}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground font-mono whitespace-pre-wrap line-clamp-3" dir="rtl">
                    {t.template}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Custom message */}
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground">رسالة مخصصة</h3>
          <Textarea
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="اكتب الرسالة هنا أو اختر قالب من الأعلى..."
            rows={6}
            dir="rtl"
          />
          <TGSendButton label="إرسال الرسالة" onClick={handleSendCustom} loading={loading} />
          <StatusBadge result={result} />
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab: Settings ━━━━━━━━━━

function TabSettings() {
  const [autoPost, setAutoPost] = useState(true);
  const [postTime, setPostTime] = useState("08:00");
  const [channelId, setChannelId] = useState("@suprksa");
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    toast.success("تم حفظ الإعدادات");
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Settings2 className="h-5 w-5" />} title="إعدادات تيليجرام" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">الإرسال التلقائي اليومي</p>
              <p className="text-xs text-muted-foreground">يرسل مباريات اليوم تلقائياً كل يوم</p>
            </div>
            <Switch checked={autoPost} onCheckedChange={setAutoPost} />
          </div>
          <div>
            <label className="text-sm text-muted-foreground">وقت الإرسال اليومي (بتوقيت الرياض)</label>
            <Input type="time" value={postTime} onChange={(e) => setPostTime(e.target.value)} className="mt-1 w-40" dir="ltr" />
          </div>
          <div>
            <label className="text-sm text-muted-foreground">معرف القناة</label>
            <Input value={channelId} onChange={(e) => setChannelId(e.target.value)} className="mt-1 w-60" dir="ltr" placeholder="@suprksa" />
          </div>
          <Button onClick={handleSave} variant="outline" className="gap-2">
            {saved ? "✅ تم الحفظ" : "💾 حفظ الإعدادات"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5">
          <p className="text-sm text-muted-foreground mb-2">معلومات البوت المرتبط</p>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: `${TELEGRAM_COLOR}15` }}>
              <span style={{ color: TELEGRAM_COLOR }} className="text-lg">✈️</span>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">@supr4kbot</p>
              <p className="text-xs text-emerald-400">متصل ويعمل ✅</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5">
          <p className="text-sm text-muted-foreground mb-2">القناة المرتبطة</p>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: `${TELEGRAM_COLOR}15` }}>
              <span style={{ color: TELEGRAM_COLOR }} className="text-lg">📢</span>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">@suprksa</p>
              <p className="text-xs text-muted-foreground">قناة سوبريم الرسمية</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ MAIN ━━━━━━━━━━

const TABS: { key: TabType; label: string; icon: React.ReactNode }[] = [
  { key: "send", label: "إرسال رسالة", icon: <MessageCircle className="h-4 w-4" /> },
  { key: "daily", label: "مباريات اليوم", icon: <Trophy className="h-4 w-4" /> },
  { key: "templates", label: "القوالب", icon: <FileText className="h-4 w-4" /> },
  { key: "settings", label: "الإعدادات", icon: <Settings2 className="h-4 w-4" /> },
];

export default function AdminTelegram() {
  const [activeTab, setActiveTab] = useState<TabType>("send");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${TELEGRAM_COLOR}15` }}>
          <span style={{ color: TELEGRAM_COLOR }} className="text-lg">✈️</span>
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">إدارة تيليجرام</h1>
          <p className="text-xs text-muted-foreground">@suprksa — الإرسال الذكي لسوبريم</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 flex-wrap pb-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              activeTab === tab.key
                ? "text-[#0088cc] border border-[#0088cc]/20"
                : "text-muted-foreground hover:bg-muted/50 border border-transparent"
            }`}
            style={activeTab === tab.key ? { backgroundColor: `${TELEGRAM_COLOR}10` } : {}}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === "send" && <TabSendMessage />}
      {activeTab === "daily" && <TabDailyMatches />}
      {activeTab === "templates" && <TabTemplates />}
      {activeTab === "settings" && <TabSettings />}
    </div>
  );
}
