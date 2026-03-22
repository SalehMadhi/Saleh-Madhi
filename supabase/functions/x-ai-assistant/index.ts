/**
 * x-ai-assistant Edge Function
 * مساعد ذكي لإدارة تويتر مع وصول كامل لـ Football API و X API
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FOOTBALL_API = "https://v3.football.api-sports.io";
const X_API_URL = "https://api.x.com/2/tweets";
const AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const TELEGRAM_GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

// ━━━━━━━━━━ SUPABASE ━━━━━━━━━━

function getSupabase() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );
}

// ━━━━━━━━━━ FOOTBALL API HELPERS ━━━━━━━━━━

async function fetchFootballData(endpoint: string, params: Record<string, string>): Promise<any> {
  const key = Deno.env.get("FOOTBALL_API_KEY") ?? "";
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${FOOTBALL_API}/${endpoint}?${qs}`, {
    headers: { "x-apisports-key": key },
  });
  if (!res.ok) return { error: `Football API ${res.status}` };
  const data = await res.json();
  return data.response ?? [];
}

function getTodayDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
}

async function getTodayMatches(leagueId?: number): Promise<any[]> {
  const date = getTodayDate();
  const params: Record<string, string> = { date };
  if (leagueId) {
    params.league = String(leagueId);
    params.season = "2025";
  }
  return await fetchFootballData("fixtures", params);
}

async function getMatchDetails(fixtureId: number): Promise<any> {
  const data = await fetchFootballData("fixtures", { id: String(fixtureId) });
  return Array.isArray(data) && data.length > 0 ? data[0] : null;
}

async function getLineups(fixtureId: number): Promise<any[]> {
  return await fetchFootballData("fixtures/lineups", { fixture: String(fixtureId) });
}

async function getStandings(leagueId: number): Promise<any[]> {
  return await fetchFootballData("standings", { league: String(leagueId), season: "2025" });
}

// ━━━━━━━━━━ NAME TRANSLATIONS ━━━━━━━━━━

async function getTranslations(): Promise<Record<string, string>> {
  const sb = getSupabase();
  const { data } = await sb.from("name_translations").select("original_name, arabic_name");
  const map: Record<string, string> = {};
  if (data) data.forEach((r: any) => { map[r.original_name] = r.arabic_name; });
  return map;
}

async function saveTranslation(original: string, arabic: string) {
  const sb = getSupabase();
  await sb.from("name_translations").upsert({ original_name: original, arabic_name: arabic }, { onConflict: "original_name" });
}

// ━━━━━━━━━━ TEMPLATES ━━━━━━━━━━

async function getTemplates(): Promise<Record<string, string>> {
  const sb = getSupabase();
  const { data } = await sb.from("tweet_templates").select("id, template");
  const map: Record<string, string> = {};
  if (data) data.forEach((r: any) => { map[r.id] = r.template; });
  return map;
}

async function updateTemplate(id: string, template: string) {
  const sb = getSupabase();
  await sb.from("tweet_templates").update({ template, updated_at: new Date().toISOString() }).eq("id", id);
}

// ━━━━━━━━━━ TELEGRAM API ━━━━━━━━━━

async function sendTelegramMessage(text: string): Promise<{ success: boolean; messageId?: number; error?: string }> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!LOVABLE_API_KEY || !TELEGRAM_API_KEY) return { success: false, error: "Telegram keys not configured" };

  const chatId = Deno.env.get("TELEGRAM_CHANNEL_ID") ?? "@suprksa";
  const response = await fetch(`${TELEGRAM_GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  const data = await response.json();
  if (!response.ok) return { success: false, error: `Telegram API [${response.status}]: ${JSON.stringify(data)}` };
  return { success: true, messageId: data.result?.message_id };
}

// ━━━━━━━━━━ X API (OAuth 1.0a) ━━━━━━━━━━

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(/!/g, "%21").replace(/'/g, "%27")
    .replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\*/g, "%2A");
}

async function hmacSha1(key: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const ck = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", ck, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

async function postTweet(text: string, replyToId?: string): Promise<{ success: boolean; tweetId?: string; error?: string }> {
  try {
    const oauthParams: Record<string, string> = {
      oauth_consumer_key: Deno.env.get("X_API_KEY") ?? "",
      oauth_nonce: Math.random().toString(36).substring(2),
      oauth_signature_method: "HMAC-SHA1",
      oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
      oauth_token: Deno.env.get("X_ACCESS_TOKEN") ?? "",
      oauth_version: "1.0",
    };
    const sorted = Object.keys(oauthParams).sort()
      .map(k => `${percentEncode(k)}=${percentEncode(oauthParams[k])}`).join("&");
    const base = ["POST", percentEncode(X_API_URL), percentEncode(sorted)].join("&");
    const sigKey = `${percentEncode(Deno.env.get("X_API_SECRET") ?? "")}&${percentEncode(Deno.env.get("X_ACCESS_TOKEN_SECRET") ?? "")}`;
    oauthParams["oauth_signature"] = await hmacSha1(sigKey, base);
    const auth = "OAuth " + Object.keys(oauthParams).sort()
      .map(k => `${percentEncode(k)}="${percentEncode(oauthParams[k])}"`).join(", ");

    const body: Record<string, unknown> = { text };
    if (replyToId) body.reply = { in_reply_to_tweet_id: replyToId };

    const res = await fetch(X_API_URL, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await res.json();
    if (!res.ok) return { success: false, error: JSON.stringify(d) };
    return { success: true, tweetId: d.data?.id };
  } catch (e) {
    return { success: false, error: String(e) };
  }
}

// ━━━━━━━━━━ AI TOOLS DEFINITION ━━━━━━━━━━

const AI_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_today_matches",
      description: "جلب مباريات اليوم من Football API. يمكن تحديد دوري معين.",
      parameters: {
        type: "object",
        properties: {
          leagueId: { type: "number", description: "رقم الدوري (اختياري)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_match_details",
      description: "جلب تفاصيل مباراة معينة بواسطة Fixture ID",
      parameters: {
        type: "object",
        properties: { fixtureId: { type: "number", description: "رقم المباراة" } },
        required: ["fixtureId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_lineups",
      description: "جلب تشكيلة مباراة معينة",
      parameters: {
        type: "object",
        properties: { fixtureId: { type: "number", description: "رقم المباراة" } },
        required: ["fixtureId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_standings",
      description: "جلب ترتيب دوري معين",
      parameters: {
        type: "object",
        properties: { leagueId: { type: "number", description: "رقم الدوري" } },
        required: ["leagueId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "translate_name",
      description: "ترجمة اسم من الإنجليزية إلى العربية وحفظه في قاعدة البيانات",
      parameters: {
        type: "object",
        properties: {
          original: { type: "string", description: "الاسم بالإنجليزية" },
          arabic: { type: "string", description: "الاسم بالعربية" },
        },
        required: ["original", "arabic"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_all_translations",
      description: "جلب جميع الترجمات المحفوظة للأسماء",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "post_tweet",
      description: "نشر تغريدة على حساب X",
      parameters: {
        type: "object",
        properties: {
          text: { type: "string", description: "نص التغريدة (280 حرف كحد أقصى)" },
          replyToId: { type: "string", description: "رقم التغريدة للرد عليها (اختياري)" },
        },
        required: ["text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_templates",
      description: "جلب جميع قوالب التغريدات المحفوظة",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "update_template",
      description: "تحديث قالب تغريدة معين",
      parameters: {
        type: "object",
        properties: {
          templateId: { type: "string", description: "معرف القالب (daily_matches, single_match, lineup, promotion, league_matches)" },
          template: { type: "string", description: "نص القالب الجديد" },
        },
        required: ["templateId", "template"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "send_telegram_message",
      description: "إرسال رسالة إلى قناة تيليجرام @suprksa. يدعم تنسيق HTML.",
      parameters: {
        type: "object",
        properties: {
          text: { type: "string", description: "نص الرسالة بتنسيق HTML" },
        },
        required: ["text"],
      },
    },
  },
];

// ━━━━━━━━━━ TOOL EXECUTOR ━━━━━━━━━━

async function executeTool(name: string, args: any): Promise<string> {
  try {
    switch (name) {
      case "get_today_matches": {
        const matches = await getTodayMatches(args.leagueId);
        if (!Array.isArray(matches) || matches.length === 0) return JSON.stringify({ message: "لا توجد مباريات اليوم", matches: [] });
        const summary = matches.map((m: any) => ({
          fixtureId: m.fixture?.id,
          date: m.fixture?.date,
          status: m.fixture?.status?.long,
          home: m.teams?.home?.name,
          away: m.teams?.away?.name,
          score: m.goals ? `${m.goals.home ?? 0}-${m.goals.away ?? 0}` : null,
          league: m.league?.name,
        }));
        return JSON.stringify({ count: summary.length, matches: summary });
      }
      case "get_match_details": {
        const match = await getMatchDetails(args.fixtureId);
        if (!match) return JSON.stringify({ error: "لم يتم العثور على المباراة" });
        return JSON.stringify({
          fixtureId: match.fixture?.id,
          date: match.fixture?.date,
          status: match.fixture?.status?.long,
          home: match.teams?.home?.name,
          away: match.teams?.away?.name,
          score: match.goals ? `${match.goals.home}-${match.goals.away}` : null,
          league: match.league?.name,
          venue: match.fixture?.venue?.name,
        });
      }
      case "get_lineups": {
        const lineups = await getLineups(args.fixtureId);
        if (!Array.isArray(lineups) || lineups.length === 0) return JSON.stringify({ error: "لا توجد تشكيلة متاحة بعد" });
        const result = lineups.map((l: any) => ({
          team: l.team?.name,
          formation: l.formation,
          startXI: l.startXI?.map((p: any) => `${p.player?.number}. ${p.player?.name}`),
          substitutes: l.substitutes?.slice(0, 7).map((p: any) => p.player?.name),
        }));
        return JSON.stringify(result);
      }
      case "get_standings": {
        const standings = await getStandings(args.leagueId);
        return JSON.stringify(standings);
      }
      case "translate_name": {
        await saveTranslation(args.original, args.arabic);
        return JSON.stringify({ success: true, message: `تم حفظ: ${args.original} → ${args.arabic}` });
      }
      case "get_all_translations": {
        const translations = await getTranslations();
        return JSON.stringify(translations);
      }
      case "post_tweet": {
        const result = await postTweet(args.text, args.replyToId);
        return JSON.stringify(result);
      }
      case "get_templates": {
        const templates = await getTemplates();
        return JSON.stringify(templates);
      }
      case "update_template": {
        await updateTemplate(args.templateId, args.template);
        return JSON.stringify({ success: true, message: `تم تحديث القالب: ${args.templateId}` });
      }
      case "send_telegram_message": {
        const result = await sendTelegramMessage(args.text);
        return JSON.stringify(result);
      }
      default:
        return JSON.stringify({ error: `أداة غير معروفة: ${name}` });
    }
  } catch (e) {
    return JSON.stringify({ error: String(e) });
  }
}

// ━━━━━━━━━━ SYSTEM PROMPT ━━━━━━━━━━

const SYSTEM_PROMPT = `أنت مساعد ذكي متخصص في إدارة حساب تويتر/X الخاص بـ "فليكس برو" (Supreme IPTV).

لديك وصول كامل إلى:
1. **Football API** — جلب مباريات اليوم، تفاصيل المباريات، التشكيلات، ترتيب الدوريات
2. **X/Twitter API** — نشر تغريدات مباشرة على الحساب @WCArabia
3. **قوالب التغريدات** — عرض وتعديل القوالب المحفوظة
4. **ترجمات الأسماء** — ترجمة أسماء الأندية واللاعبين من الإنجليزية للعربية وحفظها

الدوريات المتاحة:
- 307: دوري روشن السعودي | 682: كأس الملك السعودي
- 435: دوري ADNOC الإماراتي | 98: دوري نجوم قطر
- 17: دوري أبطال آسيا | 2: دوري أبطال أوروبا | 3: الدوري الأوروبي
- 39: الدوري الإنجليزي | 140: الدوري الإسباني | 135: الدوري الإيطالي
- 78: الدوري الألماني | 61: الدوري الفرنسي

القوالب المتاحة: daily_matches, single_match, lineup, promotion, league_matches
المتغيرات: {DATE}, {MATCHES}, {LEAGUE}, {HOME}, {AWAY}, {TIME}, {TEAM}, {LINEUP}

قواعد مهمة:
- اكتب دائماً بالعربية
- عند نشر تغريدة، تأكد أنها لا تتجاوز 280 حرف
- عند الترجمة، احفظ الترجمة في قاعدة البيانات تلقائياً
- عند طلب مباريات، اجلبها فعلياً من API ولا تخمن
- كن مختصراً ومفيداً
- رابط الموقع: https://supr4k.com/pricing`;

// ━━━━━━━━━━ MAIN HANDLER ━━━━━━━━━━

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages, command, platform, instructions } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    // Build system prompt with custom instructions
    let systemPrompt = SYSTEM_PROMPT;
    if (platform === "telegram") {
      systemPrompt = systemPrompt.replace("حساب تويتر/X", "قناة تيليجرام").replace("@WCArabia", "@suprksa");
      systemPrompt += "\n\n📱 المنصة الحالية: تيليجرام — يدعم HTML (b, i, a, code, pre). الرسائل ليس لها حد أحرف كتويتر.";
      systemPrompt += "\n⚡ عند طلب إرسال رسالة لتيليجرام، استخدم أداة send_telegram_message مباشرة. لا تستخدم post_tweet.";
    }
    if (Array.isArray(instructions) && instructions.length > 0) {
      systemPrompt += "\n\n━━━ تعليمات المشرف (طبّقها على كل ردودك) ━━━\n" + instructions.map((inst: string, i: number) => `${i + 1}. ${inst}`).join("\n");
    }

    // Build conversation
    const chatMessages = [
      { role: "system", content: systemPrompt },
      ...(messages || [{ role: "user", content: command }]),
    ];

    // Initial AI call
    let aiResponse = await fetch(AI_GATEWAY, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: chatMessages,
        tools: AI_TOOLS,
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errText);
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "تم تجاوز حد الطلبات، حاول لاحقاً" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error(`AI error: ${aiResponse.status}`);
    }

    let aiData = await aiResponse.json();
    let assistantMsg = aiData.choices?.[0]?.message;

    // Tool calling loop (max 5 iterations)
    let iterations = 0;
    while (assistantMsg?.tool_calls && iterations < 5) {
      iterations++;
      chatMessages.push(assistantMsg);

      // Execute all tool calls
      for (const tc of assistantMsg.tool_calls) {
        const toolName = tc.function.name;
        const toolArgs = JSON.parse(tc.function.arguments || "{}");
        console.log(`🔧 Tool call: ${toolName}`, JSON.stringify(toolArgs));
        const toolResult = await executeTool(toolName, toolArgs);
        chatMessages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: toolResult,
        });
      }

      // Call AI again with tool results
      aiResponse = await fetch(AI_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: chatMessages,
          tools: AI_TOOLS,
        }),
      });

      if (!aiResponse.ok) throw new Error(`AI error: ${aiResponse.status}`);
      aiData = await aiResponse.json();
      assistantMsg = aiData.choices?.[0]?.message;
    }

    const reply = assistantMsg?.content || "لم أتمكن من معالجة طلبك.";
    
    return new Response(JSON.stringify({ reply, toolCalls: iterations }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("❌ AI assistant error:", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
