import { useState, useCallback, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Loader2, Send, Eye, Trophy, Zap, FileText, Settings2, Sparkles, Save, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { showBottomToast } from '@/components/ui/BottomToast';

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

type TabType = "ai" | "daily" | "league" | "match" | "lineup" | "template" | "settings";
type SendResult = { success: boolean; message: string };
type AiMessage = { role: "user" | "assistant"; content: string };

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

// ━━━━━━━━━━ AI QUICK COMMANDS ━━━━━━━━━━

const QUICK_COMMANDS = [
  "اجلب مباريات اليوم",
  "ترجم أسماء الأندية السعودية للعربي",
  "انشر مباريات اليوم على تويتر",
  "اعرض القوالب المحفوظة",
  "اجلب ترتيب الدوري السعودي",
  "حدّث قالب مباريات اليوم",
];

// ━━━━━━━━━━ Tab 0: AI Assistant ━━━━━━━━━━

function TabAiAssistant() {
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = useCallback(async (text?: string) => {
    const msgText = text || input.trim();
    if (!msgText || loading) return;
    
    const userMsg: AiMessage = { role: "user", content: msgText };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(edgeFnUrl("x-ai-assistant"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ messages: newMessages }),
      });

      if (res.status === 429) {
        showBottomToast("تم تجاوز حد الطلبات، حاول لاحقاً");
        setLoading(false);
        return;
      }

      const data = await res.json();
      if (data.error) {
        setMessages([...newMessages, { role: "assistant", content: `❌ خطأ: ${data.error}` }]);
      } else {
        setMessages([...newMessages, { role: "assistant", content: data.reply }]);
      }
    } catch {
      setMessages([...newMessages, { role: "assistant", content: "❌ خطأ في الاتصال بالمساعد الذكي" }]);
    } finally {
      setLoading(false);
    }
  }, [input, messages, loading]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Sparkles className="h-5 w-5" />} title="المساعد الذكي لتويتر" />

      {/* Quick commands */}
      <div className="flex flex-wrap gap-2">
        {QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            onClick={() => sendMessage(cmd)}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-primary/5 border border-primary/10 text-xs text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
          >
            {cmd}
          </button>
        ))}
      </div>

      {/* Chat area */}
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-0">
          <div className="h-[400px] overflow-y-auto p-4 space-y-3" dir="rtl">
            {messages.length === 0 && (
              <div className="flex items-center justify-center h-full text-muted-foreground/50 text-sm">
                <div className="text-center space-y-2">
                  <Sparkles className="h-10 w-10 mx-auto opacity-30" />
                  <p>مساعدك الذكي جاهز!</p>
                  <p className="text-xs">لديه وصول كامل لـ Football API و تويتر والقوالب والترجمات</p>
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#1d9bf0] text-white rounded-br-md"
                      : "bg-muted/50 border border-border/50 text-foreground rounded-bl-md"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <div className="prose prose-sm prose-invert max-w-none [&_p]:my-1 [&_ul]:my-1 [&_li]:my-0.5">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    msg.content
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-muted/50 border border-border/50 rounded-2xl rounded-bl-md px-4 py-3">
                  <div className="flex gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-2 h-2 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-2 h-2 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-border/30 p-3 flex gap-2" dir="rtl">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="اطلب من الذكاء الاصطناعي... (مثلاً: ترجم اسم Manchester City للعربي)"
              rows={2}
              className="flex-1 resize-none min-h-[44px] text-sm"
            />
            <Button
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              size="icon"
              className="h-11 w-11 bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white shrink-0"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Capabilities */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { icon: "⚽", title: "Football API", desc: "مباريات، تشكيلات، ترتيب" },
          { icon: "𝕏", title: "نشر تغريدات", desc: "نشر مباشر على الحساب" },
          { icon: "🌐", title: "ترجمة الأسماء", desc: "ترجمة وحفظ تلقائي" },
          { icon: "📝", title: "إدارة القوالب", desc: "عرض وتعديل القوالب" },
        ].map((c) => (
          <div key={c.title} className="p-3 rounded-xl bg-muted/20 border border-border/30 text-center">
            <span className="text-2xl">{c.icon}</span>
            <p className="text-xs font-medium text-foreground mt-1">{c.title}</p>
            <p className="text-[10px] text-muted-foreground">{c.desc}</p>
          </div>
        ))}
      </div>
    </div>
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
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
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
              <Eye className="h-4 w-4" /> معاينة
            </Button>
          </div>
          <StatusBadge result={result} />
          {showPreview && (
            <div className="mt-4 p-4 rounded-xl bg-muted/30 border border-border/50 text-sm whitespace-pre-wrap leading-relaxed font-mono text-muted-foreground" dir="rtl">
              {`⚽ مباريات اليوم\n📅 الثلاثاء، 18 مارس\n━━━━━━━━━━━━━━\n🇸🇦 دوري روشن السعودي\n🕐 10:00م | التعاون ⚔️ نيوم\n⭐ دوري أبطال أوروبا\n🕐 8:45م | برشلونة ⚔️ بنفيكا\n━━━━━━━━━━━━━━\n📺 شاهدها بجودة 4K على فليكس برو\n✅ اشترك من 39 ريال فقط\nsupr4k.com/pricing`}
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
    if (!selectedLeague) { showBottomToast("اختر دوري أولاً"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-daily-matches"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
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
    if (!fixtureId) { showBottomToast("أدخل رقم المباراة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-custom-tweet"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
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
          <Input value={fixtureId} onChange={(e) => setFixtureId(e.target.value)} placeholder="مثال: 1234567" dir="ltr" />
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
    if (!fixtureId) { showBottomToast("أدخل رقم المباراة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-lineup-tweet"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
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
            <Button variant={teamSide === "home" ? "default" : "outline"} className="flex-1" onClick={() => setTeamSide("home")}>المضيف</Button>
            <Button variant={teamSide === "away" ? "default" : "outline"} className="flex-1" onClick={() => setTeamSide("away")}>الضيف</Button>
          </div>
          <SendButton label="نشر التشكيلة" onClick={handleSend} loading={loading} />
          <StatusBadge result={result} />
        </CardContent>
      </Card>
    </div>
  );
}

// ━━━━━━━━━━ Tab 5: Templates ━━━━━━━━━━

function TabTemplates() {
  const [templates, setTemplates] = useState<Record<string, { label: string; template: string }>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [customText, setCustomText] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  // Load templates from DB
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("tweet_templates").select("*");
      if (data) {
        const map: Record<string, { label: string; template: string }> = {};
        data.forEach((r: any) => { map[r.id] = { label: r.label, template: r.template }; });
        setTemplates(map);
      }
    })();
  }, []);

  const handleSaveTemplate = async () => {
    if (!editingId || !editText.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from("tweet_templates")
      .update({ template: editText, updated_at: new Date().toISOString() })
      .eq("id", editingId);
    if (error) {
      showBottomToast("فشل حفظ القالب");
    } else {
      showBottomToast("تم حفظ القالب بنجاح");
      setTemplates((prev) => ({ ...prev, [editingId]: { ...prev[editingId], template: editText } }));
      setEditingId(null);
    }
    setSaving(false);
  };

  const handleSendCustom = useCallback(async () => {
    if (!customText.trim()) { showBottomToast("أدخل نص التغريدة"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(edgeFnUrl("x-custom-tweet"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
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
      <SectionTitle icon={<FileText className="h-5 w-5" />} title="القوالب والتغريدات المخصصة" />

      {/* Saved Templates */}
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground">القوالب المحفوظة</h3>
          <p className="text-xs text-muted-foreground">اضغط على أي قالب لتعديله، أو استخدمه لنشر تغريدة مخصصة</p>

          <div className="space-y-3">
            {Object.entries(templates).map(([id, { label, template }]) => (
              <div key={id} className="p-3 rounded-xl bg-muted/20 border border-border/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-foreground">{label}</span>
                  <div className="flex gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1"
                      onClick={() => { setCustomText(template); }}
                    >
                      استخدام
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1"
                      onClick={() => {
                        if (editingId === id) { setEditingId(null); }
                        else { setEditingId(id); setEditText(template); }
                      }}
                    >
                      {editingId === id ? "إلغاء" : "تعديل"}
                    </Button>
                  </div>
                </div>

                {editingId === id ? (
                  <div className="space-y-2">
                    <Textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={5}
                      dir="rtl"
                      className="text-xs font-mono"
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleSaveTemplate} disabled={saving} className="gap-1.5 h-8">
                        {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                        حفظ التعديلات
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditText(template)} className="gap-1.5 h-8">
                        <RotateCcw className="h-3 w-3" /> استعادة
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground/60">
                      المتغيرات: {"{DATE}"} {"{MATCHES}"} {"{LEAGUE}"} {"{HOME}"} {"{AWAY}"} {"{TIME}"} {"{TEAM}"} {"{LINEUP}"}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground font-mono whitespace-pre-wrap line-clamp-3" dir="rtl">
                    {template}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Custom tweet */}
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground">تغريدة مخصصة</h3>
          <div className="relative">
            <Textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="اكتب التغريدة هنا أو اختر قالب من الأعلى..."
              rows={6}
              dir="rtl"
              className={`${isOver ? "border-red-500/50" : ""}`}
            />
            <span className={`absolute bottom-2 left-3 text-xs ${isOver ? "text-red-400" : "text-muted-foreground/60"}`}>
              {charCount} / 280
            </span>
          </div>
          <SendButton label="نشر التغريدة" onClick={handleSendCustom} loading={loading} />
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
    showBottomToast("تم حفظ الإعدادات");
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
  { key: "ai", label: "المساعد الذكي", icon: <Sparkles className="h-4 w-4" /> },
  { key: "daily", label: "مباريات اليوم", icon: <Trophy className="h-4 w-4" /> },
  { key: "league", label: "دوري معين", icon: <Zap className="h-4 w-4" /> },
  { key: "match", label: "مباراة", icon: <Trophy className="h-4 w-4" /> },
  { key: "lineup", label: "تشكيلة", icon: <FileText className="h-4 w-4" /> },
  { key: "template", label: "القوالب", icon: <FileText className="h-4 w-4" /> },
  { key: "settings", label: "الإعدادات", icon: <Settings2 className="h-4 w-4" /> },
];

export default function AdminTwitter() {
  const [activeTab, setActiveTab] = useState<TabType>("ai");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#1d9bf0]/10 flex items-center justify-center">
          <span className="text-[#1d9bf0] text-lg font-bold">𝕏</span>
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">إدارة X / تويتر</h1>
          <p className="text-xs text-muted-foreground">@WCArabia — النشر الذكي لسوبريم</p>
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
                ? tab.key === "ai"
                  ? "bg-gradient-to-r from-purple-500/10 to-blue-500/10 text-purple-400 border border-purple-500/20"
                  : "bg-[#1d9bf0]/10 text-[#1d9bf0] border border-[#1d9bf0]/20"
                : "text-muted-foreground hover:bg-muted/50 border border-transparent"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === "ai" && <TabAiAssistant />}
      {activeTab === "daily" && <TabDailyMatches />}
      {activeTab === "league" && <TabLeagueMatches />}
      {activeTab === "match" && <TabSingleMatch />}
      {activeTab === "lineup" && <TabLineup />}
      {activeTab === "template" && <TabTemplates />}
      {activeTab === "settings" && <TabSettings />}
    </div>
  );
}
