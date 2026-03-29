import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { showBottomToast } from '@/components/ui/BottomToast';
import {
  Settings, Bot, Target, MessageSquare, BarChart3,
  Loader2, Save, X, Plus, RefreshCw, ThumbsUp, ThumbsDown, Clock, Zap
} from 'lucide-react';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface ChatbotSettingsData {
  model: string;
  system_prompt: string;
  temperature: number;
  max_tokens: number;
  top_p: number;
  frequency_penalty: number;
  presence_penalty: number;
  max_history: number;
  welcome_message: string;
  suggestions: string[];
  error_message: string;
  is_active: boolean;
  daily_token_limit: number;
  per_user_limit: number;
  updated_at?: string;
  updated_by?: string;
}

interface Stats {
  tokens_today: number;
  daily_token_limit: number;
  token_usage_percent: number;
  total_messages: number;
  positive_ratings: number;
  negative_ratings: number;
  avg_response_time: number;
}

// Available Lovable AI models
const AVAILABLE_MODELS = [
  { value: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash — سريع ومتوازن (مُوصى)' },
  { value: 'google/gemini-2.5-pro', label: 'Gemini 2.5 Pro — الأدق والأقوى' },
  { value: 'google/gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite — الأسرع والأرخص' },
  { value: 'openai/gpt-5-mini', label: 'GPT-5 Mini — توازن قوي' },
  { value: 'openai/gpt-5', label: 'GPT-5 — الأقوى (مكلف)' },
];

interface Props {
  getToken: () => Promise<string>;
}

export default function ChatbotSettings({ getToken }: Props) {
  const [settings, setSettings] = useState<ChatbotSettingsData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newSuggestion, setNewSuggestion] = useState('');

  const apiFetch = useCallback(async (action: string, method = 'GET', body?: any) => {
    const token = await getToken();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-api?action=${action}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || 'Request failed');
    }
    return res.json();
  }, [getToken]);

  useEffect(() => {
    Promise.all([
      apiFetch('chatbot_settings'),
      apiFetch('chatbot_stats'),
    ]).then(([settingsRes, statsRes]) => {
      if (settingsRes.success) setSettings(settingsRes.settings);
      if (statsRes.success) setStats(statsRes.stats);
    }).catch((e) => {
      showBottomToast('فشل تحميل الإعدادات: ' + e.message);
    }).finally(() => setLoading(false));
  }, [apiFetch]);

  function update<K extends keyof ChatbotSettingsData>(key: K, value: ChatbotSettingsData[K]) {
    setSettings((prev) => prev ? { ...prev, [key]: value } : prev);
  }

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await apiFetch('chatbot_settings', 'POST', settings);
      if (res.success) showBottomToast('تم حفظ الإعدادات بنجاح ✓');
      else showBottomToast(res.error || 'فشل الحفظ');
    } catch (e: any) {
      showBottomToast('خطأ في الاتصال: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  function addSuggestion() {
    if (!newSuggestion.trim() || !settings) return;
    update('suggestions', [...settings.suggestions, newSuggestion.trim()]);
    setNewSuggestion('');
  }

  function removeSuggestion(idx: number) {
    if (!settings) return;
    update('suggestions', settings.suggestions.filter((_, i) => i !== idx));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="flex items-center justify-center py-20 text-destructive">
        فشل تحميل الإعدادات. أعد المحاولة.
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Settings className="h-5 w-5 text-primary" />
            إعدادات الشاتبوت
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            آخر تعديل: {settings.updated_at ? new Date(settings.updated_at).toLocaleString('ar') : '—'}
            {settings.updated_by && ` بواسطة ${settings.updated_by}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-sm font-semibold ${settings.is_active ? 'text-emerald-400' : 'text-destructive'}`}>
            {settings.is_active ? 'مفعّل' : 'موقوف'}
          </span>
          <Switch checked={settings.is_active} onCheckedChange={(v) => update('is_active', v)} />
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="border-border/30">
            <CardContent className="p-4 text-center">
              <MessageSquare className="h-5 w-5 mx-auto mb-2 text-primary" />
              <p className="text-2xl font-bold">{stats.total_messages.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-1">إجمالي الرسائل</p>
            </CardContent>
          </Card>
          <Card className="border-border/30">
            <CardContent className="p-4 text-center">
              <ThumbsUp className="h-5 w-5 mx-auto mb-2 text-emerald-400" />
              <p className="text-2xl font-bold">{stats.positive_ratings}</p>
              <p className="text-xs text-muted-foreground mt-1">تقييم إيجابي</p>
            </CardContent>
          </Card>
          <Card className="border-border/30">
            <CardContent className="p-4 text-center">
              <ThumbsDown className="h-5 w-5 mx-auto mb-2 text-red-400" />
              <p className="text-2xl font-bold">{stats.negative_ratings}</p>
              <p className="text-xs text-muted-foreground mt-1">تقييم سلبي</p>
            </CardContent>
          </Card>
          <Card className="border-border/30">
            <CardContent className="p-4 text-center">
              <Clock className="h-5 w-5 mx-auto mb-2 text-yellow-400" />
              <p className="text-2xl font-bold">{stats.avg_response_time}<span className="text-xs text-muted-foreground mr-1">ms</span></p>
              <p className="text-xs text-muted-foreground mt-1">متوسط زمن الاستجابة</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Section 1: Basics */}
        <Card className="border-border/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-primary">
              <Bot className="h-4 w-4" />
              القسم الأول — الأساسيات
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">النموذج (Model)</Label>
              <Select value={settings.model} onValueChange={(v) => update('model', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AVAILABLE_MODELS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                درجة الحرارة (Temperature): <span className="text-primary font-bold">{settings.temperature}</span>
              </Label>
              <Slider
                min={0} max={1} step={0.05}
                value={[settings.temperature]}
                onValueChange={([v]) => update('temperature', v)}
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>0 صارم</span><span>0.3 مُوصى</span><span>1 مبدع</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                الحد الأقصى للرد (Max Tokens): <span className="text-primary font-bold">{settings.max_tokens}</span>
              </Label>
              <Slider
                min={100} max={4000} step={50}
                value={[settings.max_tokens]}
                onValueChange={([v]) => update('max_tokens', v)}
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>100</span><span>800 مُوصى</span><span>4000</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Quality */}
        <Card className="border-border/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-primary">
              <Target className="h-4 w-4" />
              القسم الثاني — تحسين الجودة
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                Top P: <span className="text-primary font-bold">{settings.top_p}</span>
              </Label>
              <Slider min={0.1} max={1} step={0.05} value={[settings.top_p]} onValueChange={([v]) => update('top_p', v)} />
              <p className="text-[10px] text-muted-foreground">تنوع الكلمات — 1.0 مُوصى</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                Frequency Penalty: <span className="text-primary font-bold">{settings.frequency_penalty}</span>
              </Label>
              <Slider min={0} max={2} step={0.1} value={[settings.frequency_penalty]} onValueChange={([v]) => update('frequency_penalty', v)} />
              <p className="text-[10px] text-muted-foreground">يقلل تكرار الكلمات — 0.3 مُوصى</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                Presence Penalty: <span className="text-primary font-bold">{settings.presence_penalty}</span>
              </Label>
              <Slider min={0} max={2} step={0.1} value={[settings.presence_penalty]} onValueChange={([v]) => update('presence_penalty', v)} />
              <p className="text-[10px] text-muted-foreground">يشجع تنويع المواضيع — 0.1 مُوصى</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                عدد الرسائل السابقة في الذاكرة: <span className="text-primary font-bold">{settings.max_history}</span>
              </Label>
              <Slider min={1} max={20} step={1} value={[settings.max_history]} onValueChange={([v]) => update('max_history', v)} />
            </div>
          </CardContent>
        </Card>

        {/* Section: System Prompt (full width) */}
        <Card className="border-border/30 lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-primary">
              <Zap className="h-4 w-4" />
              System Prompt — شخصية البوت وقواعده
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label className="text-xs text-muted-foreground">
              النص الكامل ({settings.system_prompt.length} حرف)
            </Label>
            <Textarea
              value={settings.system_prompt}
              onChange={(e) => update('system_prompt', e.target.value)}
              className="min-h-[300px] font-mono text-xs leading-relaxed"
            />
            <p className="text-[10px] text-muted-foreground">
              ⚠️ تعديل هذا النص يغير سلوك البوت مباشرة. كن دقيقاً في الصياغة.
            </p>
          </CardContent>
        </Card>

        {/* Section 3: Behavior */}
        <Card className="border-border/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-primary">
              <MessageSquare className="h-4 w-4" />
              القسم الثالث — التحكم في السلوك
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">رسالة الترحيب</Label>
              <Textarea
                value={settings.welcome_message}
                onChange={(e) => update('welcome_message', e.target.value)}
                className="min-h-[80px] text-xs"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">رسالة الخطأ</Label>
              <Input
                value={settings.error_message}
                onChange={(e) => update('error_message', e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">الأسئلة المقترحة (الأزرار السريعة)</Label>
              <div className="space-y-2">
                {settings.suggestions.map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="flex-1 bg-muted/30 rounded-md px-3 py-2 text-xs">{s}</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeSuggestion(i)}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="اكتب سؤالاً مقترحاً..."
                  value={newSuggestion}
                  onChange={(e) => setNewSuggestion(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addSuggestion()}
                  className="text-xs flex-1"
                />
                <Button size="sm" onClick={addSuggestion} className="gap-1">
                  <Plus className="h-3 w-3" /> إضافة
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 4: Monitoring */}
        <Card className="border-border/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-primary">
              <BarChart3 className="h-4 w-4" />
              القسم الرابع — المراقبة والتكاليف
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">الحد الأقصى للتوكنز يومياً</Label>
              <Input
                type="number" min={1000} max={1000000} step={1000}
                value={settings.daily_token_limit}
                onChange={(e) => update('daily_token_limit', parseInt(e.target.value) || 100000)}
                className="text-xs"
              />
              <p className="text-[10px] text-muted-foreground">100,000 توكن ≈ ~75 دولار شهرياً</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">الحد الأقصى لرسائل كل مستخدم يومياً</Label>
              <Input
                type="number" min={1} max={500}
                value={settings.per_user_limit}
                onChange={(e) => update('per_user_limit', parseInt(e.target.value) || 50)}
                className="text-xs"
              />
              <p className="text-[10px] text-muted-foreground">50 رسالة = استخدام طبيعي يومي</p>
            </div>

            {stats && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">استهلاك اليوم</Label>
                <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(stats.token_usage_percent, 100)}%`,
                      background: stats.token_usage_percent > 80 ? '#f44336' : stats.token_usage_percent > 50 ? '#ff9800' : '#4caf50',
                    }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>{stats.tokens_today.toLocaleString()} توكن</span>
                  <span>{stats.token_usage_percent}%</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Save */}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => window.location.reload()}>
          إلغاء التغييرات
        </Button>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'جاري الحفظ...' : 'حفظ جميع الإعدادات'}
        </Button>
      </div>
    </div>
  );
}
