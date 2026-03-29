import { useState, useCallback, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Loader2, Send, Eye, Trophy, Zap, FileText, Settings2, Sparkles, Save, RotateCcw, MessageCircle, Bell, Megaphone, Star, Clock, Trash2, Plus, Pencil, List } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { showBottomToast } from '@/components/ui/BottomToast';

const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

type TabType = "ai" | "send" | "auto" | "templates" | "settings";
type SendResult = { success: boolean; message: string };
type AiMessage = { role: "user" | "assistant"; content: string };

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

// ━━━━━━━━━━ AI Instructions Manager ━━━━━━━━━━

interface AiInstruction {
  id: string;
  instruction: string;
  is_active: boolean;
  created_at: string;
}

function AiInstructionsPanel() {
  const [instructions, setInstructions] = useState<AiInstruction[]>([]);
  const [loading, setLoading] = useState(true);
  const [newInstruction, setNewInstruction] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchInstructions = useCallback(async () => {
    const { data } = await supabase
      .from('telegram_ai_instructions')
      .select('*')
      .order('created_at', { ascending: false });
    setInstructions((data as any[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchInstructions(); }, [fetchInstructions]);

  const addInstruction = async () => {
    if (!newInstruction.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('telegram_ai_instructions').insert({ instruction: newInstruction.trim() } as any);
    if (error) showBottomToast("فشل الإضافة");
    else { showBottomToast("تمت إضافة الأمر"); setNewInstruction(""); fetchInstructions(); }
    setSaving(false);
  };

  const updateInstruction = async (id: string) => {
    if (!editText.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('telegram_ai_instructions').update({ instruction: editText.trim(), updated_at: new Date().toISOString() } as any).eq('id', id);
    if (error) showBottomToast("فشل التحديث");
    else { showBottomToast("تم التحديث"); setEditingId(null); fetchInstructions(); }
    setSaving(false);
  };

  const toggleActive = async (id: string, current: boolean) => {
    await supabase.from('telegram_ai_instructions').update({ is_active: !current } as any).eq('id', id);
    fetchInstructions();
  };

  const deleteInstruction = async (id: string) => {
    const { error } = await supabase.from('telegram_ai_instructions').delete().eq('id', id);
    if (error) showBottomToast("فشل الحذف");
    else { showBottomToast("تم حذف الأمر"); fetchInstructions(); }
  };

  if (loading) return <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;

  return (
    <Card className="border-border/50 bg-card/80">
      <CardContent className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <List className="h-4 w-4" style={{ color: TELEGRAM_COLOR }} />
          <h3 className="text-sm font-bold text-foreground">أوامر وتعليمات المساعد</h3>
        </div>
        <p className="text-xs text-muted-foreground">أضف أوامر ثابتة يطبقها المساعد الذكي على كل الردود (مثلاً: "اكتب أسماء الأندية بالعربي")</p>

        {/* Add new */}
        <div className="flex gap-2">
          <Textarea
            value={newInstruction}
            onChange={(e) => setNewInstruction(e.target.value)}
            placeholder="أضف أمر جديد... مثلاً: اجعل أسماء الأندية مترجمة للعربي دائماً"
            rows={2}
            dir="rtl"
            className="flex-1 text-sm"
          />
          <Button onClick={addInstruction} disabled={saving || !newInstruction.trim()} size="sm" className="h-auto gap-1.5 text-white shrink-0" style={{ backgroundColor: TELEGRAM_COLOR }}>
            <Plus className="h-3.5 w-3.5" />
            إضافة
          </Button>
        </div>

        {/* List */}
        {instructions.length === 0 ? (
          <p className="text-xs text-muted-foreground/50 text-center py-4">لا توجد أوامر مضافة بعد</p>
        ) : (
          <div className="space-y-2">
            {instructions.map((inst) => (
              <div key={inst.id} className={`p-3 rounded-xl border transition-all ${inst.is_active ? 'bg-muted/20 border-border/30' : 'bg-muted/5 border-border/10 opacity-60'}`}>
                {editingId === inst.id ? (
                  <div className="space-y-2">
                    <Textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={2} dir="rtl" className="text-sm" />
                    <div className="flex gap-2">
                      <Button size="sm" className="h-7 text-xs gap-1" onClick={() => updateInstruction(inst.id)} disabled={saving}>
                        <Save className="h-3 w-3" /> حفظ
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditingId(null)}>إلغاء</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    <p className="text-sm text-foreground flex-1" dir="rtl">{inst.instruction}</p>
                    <div className="flex items-center gap-1 shrink-0">
                      <Switch checked={inst.is_active} onCheckedChange={() => toggleActive(inst.id, inst.is_active)} />
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingId(inst.id); setEditText(inst.instruction); }}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteInstruction(inst.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ━━━━━━━━━━ AI Assistant ━━━━━━━━━━

const TG_QUICK_COMMANDS = [
  "أرسل مباريات اليوم على تيليجرام",
  "اكتب رسالة تسويقية لفليكس برو",
  "اكتب تذكير لمباراة الهلال والنصر",
  "اقترح رسالة أسبوعية جذابة",
  "ترجم أسماء الأندية للعربي",
];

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
      // Fetch active AI instructions to include as context
      const { data: instructionsData } = await supabase
        .from('telegram_ai_instructions')
        .select('instruction')
        .eq('is_active', true);
      
      const activeInstructions = (instructionsData as any[])?.map((i: any) => i.instruction) || [];

      const res = await fetch(edgeFnUrl("x-ai-assistant"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
        body: JSON.stringify({
          messages: newMessages,
          platform: "telegram",
          instructions: activeInstructions,
        }),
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
      <SectionTitle icon={<Sparkles className="h-5 w-5" />} title="المساعد الذكي لتيليجرام" />

      {/* AI Instructions Panel */}
      <AiInstructionsPanel />

      {/* Quick commands */}
      <div className="flex flex-wrap gap-2">
        {TG_QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            onClick={() => sendMessage(cmd)}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border text-xs hover:bg-muted/50 transition-colors disabled:opacity-50"
            style={{ borderColor: `${TELEGRAM_COLOR}20`, color: TELEGRAM_COLOR, backgroundColor: `${TELEGRAM_COLOR}05` }}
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
                  <p>المساعد الذكي لتيليجرام جاهز!</p>
                  <p className="text-xs">يستطيع كتابة رسائل، تسويق، تذكيرات، وإرسالها مباشرة</p>
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "text-white rounded-br-md"
                      : "bg-muted/50 border border-border/50 text-foreground rounded-bl-md"
                  }`}
                  style={msg.role === "user" ? { backgroundColor: TELEGRAM_COLOR } : {}}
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
                    <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: `${TELEGRAM_COLOR}80`, animationDelay: "0ms" }} />
                    <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: `${TELEGRAM_COLOR}80`, animationDelay: "150ms" }} />
                    <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: `${TELEGRAM_COLOR}80`, animationDelay: "300ms" }} />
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
              placeholder="اطلب من الذكاء الاصطناعي... (مثلاً: اكتب رسالة تسويقية لعرض الشهر)"
              rows={2}
              className="flex-1 resize-none min-h-[44px] text-sm"
            />
            <Button
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              size="icon"
              className="h-11 w-11 text-white shrink-0"
              style={{ backgroundColor: TELEGRAM_COLOR }}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Capabilities */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { icon: "⚽", title: "مباريات اليوم", desc: "جلب وإرسال المباريات" },
          { icon: "✈️", title: "إرسال لتيليجرام", desc: "إرسال مباشر للقناة" },
          { icon: "📝", title: "كتابة المحتوى", desc: "رسائل تسويقية وتذكيرات" },
          { icon: "🌐", title: "ترجمة الأسماء", desc: "ترجمة وحفظ تلقائي" },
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

// ━━━━━━━━━━ Tab: Send Message ━━━━━━━━━━

function TabSendMessage() {
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const handleSend = useCallback(async () => {
    if (!messageText.trim()) { showBottomToast("أدخل نص الرسالة"); return; }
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

// ━━━━━━━━━━ Tab: Auto Messages ━━━━━━━━━━

interface AutoMessage {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  enabled: boolean;
  schedule: string;
  template: string;
}

const DEFAULT_AUTO_MESSAGES: AutoMessage[] = [
  {
    id: "daily_matches",
    label: "جدول مباريات اليوم",
    description: "إرسال جدول مباريات اليوم تلقائياً كل يوم",
    icon: <Trophy className="h-4 w-4" />,
    enabled: true,
    schedule: "08:00",
    template: `⚽ <b>مباريات اليوم</b>
📅 {DATE}
━━━━━━━━━━━━━━
{MATCHES}
━━━━━━━━━━━━━━
📺 شاهدها بجودة 4K على فليكس برو
✅ <a href="https://supr4k.com/pricing">اشترك من 39 ريال فقط</a>`,
  },
  {
    id: "match_reminder",
    label: "تذكير قبل المباراة بساعة",
    description: "تذكير تلقائي قبل كل مباراة بساعة من الجدول اليومي",
    icon: <Bell className="h-4 w-4" />,
    enabled: false,
    schedule: "قبل المباراة بـ 60 دقيقة",
    template: `⚽ تذكير | <b>{HOME} vs {AWAY}</b>
🕐 باقي ساعة واحدة فقط!
🏆 {LEAGUE}
📺 شاهدها على فليكس برو
🔗 <a href="https://supr4k.com">supr4k.com</a>`,
  },
  {
    id: "daily_promo",
    label: "رسالة تسويقية يومية / أسبوعية",
    description: "رسالة تسويقية تُرسل يومياً أو أسبوعياً",
    icon: <Megaphone className="h-4 w-4" />,
    enabled: false,
    schedule: "10:00",
    template: `📺 <b>فليكس برو — عرض الأسبوع</b>

اشترك الآن واحصل على شهر بـ 39 ريال فقط
✅ 14,000 قناة
✅ جودة 4K
✅ بدون تقطيع
✅ دعم عربي 100%

🔗 <a href="https://supr4k.com/pricing">اشترك الآن</a>`,
  },
  {
    id: "highlight_match",
    label: "مباراة اليوم الأبرز",
    description: "إبراز أهم مباراة في اليوم مع تفاصيلها",
    icon: <Star className="h-4 w-4" />,
    enabled: false,
    schedule: "12:00",
    template: `🔥 <b>مباراة اليوم الأبرز</b>

⚔️ {HOME} ضد {AWAY}
🏆 {LEAGUE}
🕐 {TIME} بتوقيت الرياض
📺 {BROADCASTER}

شاهدها بجودة 4K بدون تقطيع على فليكس برو
👉 <a href="https://supr4k.com/pricing">اشترك الآن</a>`,
  },
];

function TabAutoMessages() {
  const [autoMessages, setAutoMessages] = useState<AutoMessage[]>(DEFAULT_AUTO_MESSAGES);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTemplate, setEditTemplate] = useState("");
  const [editSchedule, setEditSchedule] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [result, setResult] = useState<SendResult | null>(null);
  const [saving, setSaving] = useState(false);

  // Load templates from database and merge with defaults
  useEffect(() => {
    const loadTemplates = async () => {
      const { data } = await supabase
        .from('telegram_templates')
        .select('id, label, template')
        .order('sort_order', { ascending: true });
      
      if (data && data.length > 0) {
        setAutoMessages(prev => prev.map(msg => {
          const dbTemplate = (data as any[]).find((t: any) => t.id === msg.id);
          if (dbTemplate) {
            return { ...msg, template: dbTemplate.template, label: dbTemplate.label };
          }
          return msg;
        }));
      }
    };
    loadTemplates();
  }, []);

  const toggleEnabled = (id: string) => {
    setAutoMessages(prev => prev.map(m => m.id === id ? { ...m, enabled: !m.enabled } : m));
    const msg = autoMessages.find(m => m.id === id);
    showBottomToast(msg?.enabled ? `تم إيقاف "${msg.label}"` : `تم تفعيل "${msg?.label}"`);
  };

  const startEdit = (msg: AutoMessage) => {
    setEditingId(msg.id);
    setEditTemplate(msg.template);
    setEditSchedule(msg.schedule);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    setSaving(true);
    
    // Save to database
    const { error } = await supabase
      .from('telegram_templates')
      .update({ 
        template: editTemplate, 
        updated_at: new Date().toISOString() 
      } as any)
      .eq('id', editingId);
    
    if (error) {
      // Try upsert if row doesn't exist
      const msg = autoMessages.find(m => m.id === editingId);
      const { error: upsertError } = await supabase
        .from('telegram_templates')
        .upsert({ 
          id: editingId, 
          label: msg?.label || editingId,
          template: editTemplate, 
          category: 'auto',
          sort_order: 0,
          updated_at: new Date().toISOString() 
        } as any, { onConflict: 'id' });
      
      if (upsertError) {
        showBottomToast("فشل حفظ القالب في قاعدة البيانات");
        setSaving(false);
        return;
      }
    }
    
    // Update local state
    setAutoMessages(prev => prev.map(m => m.id === editingId ? { ...m, template: editTemplate, schedule: editSchedule } : m));
    showBottomToast("تم حفظ القالب بنجاح ✅");
    setEditingId(null);
    setSaving(false);
  };

  const sendNow = async (msg: AutoMessage) => {
    setSendingId(msg.id); setResult(null);
    try {
      let action = "send_custom";
      let text = msg.template;

      if (msg.id === "daily_matches") {
        // Use the dedicated daily matches action
        const res = await fetch(edgeFnUrl("telegram-daily-matches"), {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
        });
        const data = await res.json();
        setResult({
          success: data.success !== false,
          message: data.success !== false ? `تم إرسال مباريات اليوم (${data.matchCount || 0} مباراة)` : `فشل: ${data.error}`,
        });
        setSendingId(null);
        return;
      }

      // For other types, send the template as custom message
      const res = await fetch(edgeFnUrl("telegram-daily-matches"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
        body: JSON.stringify({ action, text }),
      });
      const data = await res.json();
      setResult({
        success: data.success !== false,
        message: data.success !== false ? "تم الإرسال بنجاح ✈️" : `فشل: ${data.error}`,
      });
    } catch { setResult({ success: false, message: "خطأ في الاتصال" }); }
    finally { setSendingId(null); }
  };

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Clock className="h-5 w-5" />} title="الرسائل التلقائية" />
      <p className="text-sm text-muted-foreground -mt-2">قم بتفعيل أو إيقاف الرسائل التلقائية وتعديل قوالبها</p>

      {autoMessages.map((msg) => (
        <Card key={msg.id} className={`border-border/50 transition-all ${msg.enabled ? "bg-card/80" : "bg-card/40 opacity-80"}`}>
          <CardContent className="p-5 space-y-3">
            {/* Header with switch */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${TELEGRAM_COLOR}15`, color: TELEGRAM_COLOR }}>
                  {msg.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-foreground">{msg.label}</h3>
                  <p className="text-xs text-muted-foreground">{msg.description}</p>
                </div>
              </div>
              <Switch checked={msg.enabled} onCheckedChange={() => toggleEnabled(msg.id)} />
            </div>

            {/* Schedule info */}
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>الموعد: {msg.schedule}</span>
            </div>

            {/* Template preview or edit */}
            {editingId === msg.id ? (
              <div className="space-y-3 pt-2 border-t border-border/30">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">الموعد</label>
                  {msg.id === "match_reminder" ? (
                    <Input value={editSchedule} onChange={(e) => setEditSchedule(e.target.value)} className="text-xs" dir="rtl" />
                  ) : (
                    <Input type="time" value={editSchedule} onChange={(e) => setEditSchedule(e.target.value)} className="w-40 text-xs" dir="ltr" />
                  )}
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">القالب</label>
                  <Textarea value={editTemplate} onChange={(e) => setEditTemplate(e.target.value)} rows={8} dir="rtl" className="text-xs font-mono" />
                </div>
                <p className="text-[10px] text-muted-foreground/60">
                  المتغيرات المتاحة: {"{DATE}"} {"{MATCHES}"} {"{HOME}"} {"{AWAY}"} {"{LEAGUE}"} {"{TIME}"} {"{BROADCASTER}"}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEdit} className="gap-1.5 h-8" disabled={saving}>
                    {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                    {saving ? "جاري الحفظ..." : "حفظ"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="h-8">
                    إلغاء
                  </Button>
                </div>
              </div>
            ) : (
              <div className="pt-2 border-t border-border/30">
                <p className="text-xs text-muted-foreground font-mono whitespace-pre-wrap line-clamp-4 bg-muted/10 rounded-lg p-3" dir="rtl">
                  {msg.template}
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs gap-1.5"
                onClick={() => editingId === msg.id ? setEditingId(null) : startEdit(msg)}
              >
                <FileText className="h-3 w-3" />
                {editingId === msg.id ? "إغلاق" : "تعديل القالب"}
              </Button>
              <Button
                size="sm"
                className="h-8 text-xs gap-1.5 text-white"
                style={{ backgroundColor: TELEGRAM_COLOR }}
                onClick={() => sendNow(msg)}
                disabled={sendingId === msg.id}
              >
                {sendingId === msg.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                إرسال الآن
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <StatusBadge result={result} />
    </div>
  );
}

// ━━━━━━━━━━ Tab: Templates ━━━━━━━━━━

function TabTemplates() {
  const [templates, setTemplates] = useState<{ id: string; label: string; template: string }[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [customText, setCustomText] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const fetchTemplates = useCallback(async () => {
    const { data } = await supabase
      .from('telegram_templates' as any)
      .select('id, label, template')
      .order('sort_order', { ascending: true });
    setTemplates((data as any[]) || []);
    setLoadingTemplates(false);
  }, []);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const handleSaveTemplate = async () => {
    if (!editingId || !editText.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from('telegram_templates' as any)
      .update({ template: editText, label: editLabel, updated_at: new Date().toISOString() } as any)
      .eq('id', editingId);
    if (error) {
      showBottomToast("فشل حفظ القالب");
    } else {
      showBottomToast("تم حفظ القالب بنجاح");
      setEditingId(null);
      fetchTemplates();
    }
    setSaving(false);
  };

  const handleSendCustom = useCallback(async () => {
    if (!customText.trim()) { showBottomToast("أدخل نص الرسالة"); return; }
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

  if (loadingTemplates) return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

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
                        else { setEditingId(t.id); setEditText(t.template); setEditLabel(t.label); }
                      }}
                    >
                      {editingId === t.id ? "إلغاء" : "تعديل"}
                    </Button>
                  </div>
                </div>

                {editingId === t.id ? (
                  <div className="space-y-2">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">اسم القالب</label>
                      <Input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} dir="rtl" className="text-xs" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">محتوى القالب</label>
                      <Textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={5} dir="rtl" className="text-xs font-mono" />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleSaveTemplate} disabled={saving} className="gap-1.5 h-8">
                        {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                        حفظ التعديلات
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setEditText(t.template); setEditLabel(t.label); }} className="gap-1.5 h-8">
                        <RotateCcw className="h-3 w-3" /> استعادة
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground/60">
                      المتغيرات: {"{DATE}"} {"{MATCHES}"} {"{LEAGUE}"} {"{HOME}"} {"{AWAY}"} {"{TIME}"} {"{BROADCASTER}"}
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
    showBottomToast("تم حفظ الإعدادات");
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
  { key: "ai", label: "المساعد الذكي", icon: <Sparkles className="h-4 w-4" /> },
  { key: "send", label: "إرسال رسالة", icon: <MessageCircle className="h-4 w-4" /> },
  { key: "auto", label: "رسائل تلقائية", icon: <Clock className="h-4 w-4" /> },
  { key: "templates", label: "القوالب", icon: <FileText className="h-4 w-4" /> },
  { key: "settings", label: "الإعدادات", icon: <Settings2 className="h-4 w-4" /> },
];

export default function AdminTelegram() {
  const [activeTab, setActiveTab] = useState<TabType>("ai");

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
      {activeTab === "ai" && <TabAiAssistant />}
      {activeTab === "send" && <TabSendMessage />}
      {activeTab === "auto" && <TabAutoMessages />}
      {activeTab === "templates" && <TabTemplates />}
      {activeTab === "settings" && <TabSettings />}
    </div>
  );
}
