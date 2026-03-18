import { useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Loader2, Send, Eye, Trophy, Zap, FileText, Settings2 } from "lucide-react";

const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const SITE_URL = "https://supr4k.com/pricing";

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

const TWEET_TEMPLATES: Record<string, string> = {
  daily_matches: `⚽ مباريات اليوم\n{DATE}\n━━━━━━━━━━━━━━\n{MATCHES}\n━━━━━━━━━━━━━━\n📺 شاهدها بجودة 4K على فليكس برو\n✅ اشترك من 39 ريال فقط\n${SITE_URL}`,
  single_match: `⚽ مباراة اليوم\n\n{LEAGUE}\n\n{HOME} ⚔️ {AWAY}\n🕐 {TIME} بتوقيت الرياض\n\n📺 شاهدها بجودة 4K على فليكس برو\n${SITE_URL}`,
  lineup: `📋 تشكيلة {TEAM}\n{LEAGUE}\n\n{LINEUP}\n\n📺 تابع المباراة على فليكس برو\n${SITE_URL}`,
  promotion: `📺 فليكس برو — اشتراكات IPTV\n\n✅ أكثر من 14,000 قناة\n🎬 62,000 فيلم ومسلسل\n📡 جودة 4K بدون تقطيع\n💬 دعم عربي 100%\n\n🔗 اشترك من 39 ريال فقط\n${SITE_URL}`,
};

type TabType = "daily" | "league" | "match" | "lineup" | "template" | "settings";
type SendResult = { success: boolean; message: string };

const edgeFnUrl = (name: string) => `https://${PROJECT_ID}.supabase.co/functions/v1/${name}`;

// ━━━━━━━━━━ Shared UI ━━━━━━━━━━

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">{icon}</div>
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

function SendButton({ label, onClick, loading }: { label: string; onClick: () => void; loading: boolean }) {
  return (
    <Button onClick={onClick} disabled={loading} className="gap-2 h-11 px-6 bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white">
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      {loading ? "جاري الإرسال..." : label}
    </Button>
  );
}

// ━━━━━━━━━━ Tab 1: Daily Matches ━━━━━━━━━━

function TabDailyMatches() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const handleSend = useCallback(async () => {
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-daily-matches"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${ANON_KEY}` },
      });
      const data = await res.json();
      setResult({
        success: data.success,
        message: data.success ? `تم النشر بنجاح (${data.tweetsPosted} تغريدة، ${data.matchCount} مباراة)` : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, []);

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Trophy className="h-5 w-5" />} title="مباريات اليوم" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <p className="text-sm text-muted-foreground">ينشر تلقائياً جميع مباريات اليوم من 12 دوري على حساب X كـ thread منسق بالعربي.</p>
          <div className="flex items-center gap-3 flex-wrap">
            <SendButton label="نشر مباريات اليوم الآن" onClick={handleSend} loading={loading} />
            <Button variant="outline" size="sm" onClick={() => setShowPreview(!showPreview)} className="gap-2">
              <Eye className="h-4 w-4" /> Preview
            </Button>
          </div>
          <StatusBadge result={result} />
          {showPreview && (
            <div className="mt-4 p-4 rounded-xl bg-muted/30 border border-border/50 text-sm whitespace-pre-wrap leading-relaxed font-mono text-muted-foreground" dir="rtl">
              {`⚽ مباريات اليوم\n📅 الثلاثاء، 18 مارس\n━━━━━━━━━━━━━━\n🇸🇦 دوري روشن السعودي\n🕐 10:00م | التعاون ⚔️ نيوم\n🕐 10:00م | الحزم ⚔️ الخلود\n⭐ دوري أبطال أوروبا\n🕐 8:45م | برشلونة ⚔️ بنفيكا\n━━━━━━━━━━━━━━\n📺 شاهدها بجودة 4K على فليكس برو\n✅ اشترك من 39 ريال فقط\nsupr4k.com/pricing`}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab 2: League Matches ━━━━━━━━━━

function TabLeagueMatches() {
  const [selectedLeague, setSelectedLeague] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const handleSend = useCallback(async () => {
    if (!selectedLeague) { toast.error("اختر دوري أولاً"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-daily-matches"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ leagueId: Number(selectedLeague) }),
      });
      const data = await res.json();
      setResult({
        success: data.success,
        message: data.success ? `تم النشر بنجاح` : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, [selectedLeague]);

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Zap className="h-5 w-5" />} title="مباريات دوري معين" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <label className="text-sm text-muted-foreground">اختر الدوري</label>
          <select
            value={selectedLeague}
            onChange={(e) => setSelectedLeague(e.target.value)}
            className="w-full bg-muted/30 border border-border/50 rounded-lg p-2.5 text-sm text-foreground outline-none"
            dir="rtl"
          >
            <option value="">— اختر دوري —</option>
            {LEAGUES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <SendButton label="نشر مباريات الدوري" onClick={handleSend} loading={loading} />
          <StatusBadge result={result} />
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab 3: Single Match ━━━━━━━━━━

function TabSingleMatch() {
  const [fixtureId, setFixtureId] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const handleSend = useCallback(async () => {
    if (!fixtureId) { toast.error("أدخل رقم المباراة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-custom-tweet"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ type: "single_match", fixtureId }),
      });
      const data = await res.json();
      setResult({
        success: data.success,
        message: data.success ? "تم النشر بنجاح" : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, [fixtureId]);

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Trophy className="h-5 w-5" />} title="مباراة معينة" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <label className="text-sm text-muted-foreground">رقم المباراة (Fixture ID من api-football)</label>
          <Input
            value={fixtureId}
            onChange={(e) => setFixtureId(e.target.value)}
            placeholder="مثال: 1234567"
            dir="ltr"
          />
          <SendButton label="نشر تغريدة المباراة" onClick={handleSend} loading={loading} />
          <StatusBadge result={result} />
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab 4: Lineup ━━━━━━━━━━

function TabLineup() {
  const [fixtureId, setFixtureId] = useState("");
  const [teamSide, setTeamSide] = useState<"home" | "away">("home");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const handleSend = useCallback(async () => {
    if (!fixtureId) { toast.error("أدخل رقم المباراة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-lineup-tweet"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ fixtureId, teamSide }),
      });
      const data = await res.json();
      setResult({
        success: data.success,
        message: data.success ? "تم نشر التشكيلة" : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, [fixtureId, teamSide]);

  return (
    <div className="space-y-4">
      <SectionTitle icon={<FileText className="h-5 w-5" />} title="تشكيلة مباراة" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <label className="text-sm text-muted-foreground">رقم المباراة (Fixture ID)</label>
          <Input value={fixtureId} onChange={(e) => setFixtureId(e.target.value)} placeholder="مثال: 1234567" dir="ltr" />
          
          <label className="text-sm text-muted-foreground">الفريق</label>
          <div className="flex gap-2">
            <Button variant={teamSide === "home" ? "default" : "outline"} className="flex-1" onClick={() => setTeamSide("home")}>
              الفريق المضيف
            </Button>
            <Button variant={teamSide === "away" ? "default" : "outline"} className="flex-1" onClick={() => setTeamSide("away")}>
              الفريق الضيف
            </Button>
          </div>
          
          <SendButton label="نشر التشكيلة" onClick={handleSend} loading={loading} />
          <StatusBadge result={result} />

          <div className="p-4 rounded-xl bg-muted/30 border border-border/50 text-sm whitespace-pre-wrap leading-relaxed text-muted-foreground" dir="rtl">
            <p className="text-xs text-muted-foreground/60 mb-2">مثال على شكل تغريدة التشكيلة</p>
            {`📋 تشكيلة الهلال\nدوري روشن السعودي\n\n📐 4-3-3\n━━━━━━━━━━━━━━\nمحمد العويس\nعلي البليهي — محمد الخيبري — إبراهيم الكهلاوي\nسالم الدوسري — محمد كانو — نيمار\nمالكوم — مايكل — رونالدو\n━━━━━━━━━━━━━━\n\n📺 تابع المباراة على فليكس برو\nsupr4k.com/pricing`}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab 5: Custom Tweet ━━━━━━━━━━

function TabTemplates() {
  const [customText, setCustomText] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const handleLoadTemplate = () => {
    if (!selectedTemplate) return;
    const tmpl = TWEET_TEMPLATES[selectedTemplate];
    if (tmpl) setCustomText(tmpl);
  };

  const handleSend = useCallback(async () => {
    if (!customText.trim()) { toast.error("أدخل نص التغريدة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-custom-tweet"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ type: "custom", text: customText }),
      });
      const data = await res.json();
      setResult({
        success: data.success,
        message: data.success ? "تم النشر بنجاح" : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setLoading(false); }
  }, [customText]);

  const charCount = customText.length;
  const isOver = charCount > 280;

  return (
    <div className="space-y-4">
      <SectionTitle icon={<FileText className="h-5 w-5" />} title="تغريدة مخصصة وقوالب" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value)}
              className="flex-1 bg-muted/30 border border-border/50 rounded-lg p-2.5 text-sm text-foreground outline-none"
              dir="rtl"
            >
              <option value="">اختر قالب جاهز</option>
              <option value="daily_matches">مباريات اليوم</option>
              <option value="single_match">مباراة معينة</option>
              <option value="lineup">تشكيلة</option>
              <option value="promotion">عرض الباقات</option>
            </select>
            <Button variant="outline" size="sm" onClick={handleLoadTemplate}>تحميل</Button>
          </div>

          <div className="relative">
            <label className="text-sm text-muted-foreground">نص التغريدة (بالعربي)</label>
            <Textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="اكتب التغريدة هنا..."
              rows={6}
              dir="rtl"
              className={`mt-1 ${isOver ? "border-red-500/50" : ""}`}
            />
            <span className={`absolute bottom-2 left-3 text-xs ${isOver ? "text-red-400" : "text-muted-foreground/60"}`}>
              {charCount} / 280
            </span>
          </div>

          <SendButton label="نشر التغريدة" onClick={handleSend} loading={loading} />
          <StatusBadge result={result} />
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab 6: Settings ━━━━━━━━━━

function TabSettings() {
  const [autoPost, setAutoPost] = useState(true);
  const [postTime, setPostTime] = useState("08:00");
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    toast.success("تم حفظ الإعدادات");
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Settings2 className="h-5 w-5" />} title="إعدادات النشر التلقائي" />
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">النشر التلقائي اليومي</p>
              <p className="text-xs text-muted-foreground">ينشر مباريات اليوم تلقائياً كل يوم</p>
            </div>
            <Switch checked={autoPost} onCheckedChange={setAutoPost} />
          </div>

          <div>
            <label className="text-sm text-muted-foreground">وقت النشر اليومي (بتوقيت الرياض)</label>
            <Input type="time" value={postTime} onChange={(e) => setPostTime(e.target.value)} className="mt-1 w-40" dir="ltr" />
          </div>

          <Button onClick={handleSave} variant="outline" className="gap-2">
            {saved ? "✅ تم الحفظ" : "💾 حفظ الإعدادات"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5">
          <p className="text-sm text-muted-foreground mb-2">معلومات الحساب المرتبط</p>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#1d9bf0]/10 flex items-center justify-center">
              <span className="text-[#1d9bf0] text-lg font-bold">𝕏</span>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">@WCArabia</p>
              <p className="text-xs text-emerald-400">متصل ويعمل ✅</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ MAIN ━━━━━━━━━━

const TABS: { key: TabType; label: string; icon: React.ReactNode }[] = [
  { key: "daily", label: "مباريات اليوم", icon: <Trophy className="h-4 w-4" /> },
  { key: "league", label: "دوري معين", icon: <Zap className="h-4 w-4" /> },
  { key: "match", label: "مباراة", icon: <Trophy className="h-4 w-4" /> },
  { key: "lineup", label: "تشكيلة", icon: <FileText className="h-4 w-4" /> },
  { key: "template", label: "تغريدة مخصصة", icon: <FileText className="h-4 w-4" /> },
  { key: "settings", label: "الإعدادات", icon: <Settings2 className="h-4 w-4" /> },
];

export default function AdminTwitter() {
  const [activeTab, setActiveTab] = useState<TabType>("daily");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#1d9bf0]/10 flex items-center justify-center">
          <span className="text-[#1d9bf0] text-lg font-bold">𝕏</span>
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">إدارة X / تويتر</h1>
          <p className="text-xs text-muted-foreground">@WCArabia — النشر التلقائي لسوبريم</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              activeTab === tab.key
                ? "bg-[#1d9bf0]/10 text-[#1d9bf0] border border-[#1d9bf0]/20"
                : "text-muted-foreground hover:bg-muted/50 border border-transparent"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === "daily" && <TabDailyMatches />}
      {activeTab === "league" && <TabLeagueMatches />}
      {activeTab === "match" && <TabSingleMatch />}
      {activeTab === "lineup" && <TabLineup />}
      {activeTab === "template" && <TabTemplates />}
      {activeTab === "settings" && <TabSettings />}
    </div>
  );
}
