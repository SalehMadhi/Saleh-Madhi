/**
 * telegram-daily-matches Edge Function
 * يرسل مباريات اليوم تلقائياً إلى قناة تيليقرام @suprksa
 * يستخدم Lovable Telegram connector gateway
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";
const FOOTBALL_API = "https://v3.football.api-sports.io";

// ━━━━━━━━━━ Arabic Names ━━━━━━━━━━

const ARABIC_NAMES: Record<string, string> = {
  "Al Hilal": "الهلال", "Al Nassr": "النصر", "Al Ittihad": "الاتحاد", "Al Ahli": "الأهلي",
  "Al Shabab": "الشباب", "Al Fateh": "الفتح", "Al Qadsiah": "القادسية", "Al Wehda": "الوحدة",
  "Al Hazm": "الحزم", "Al Taawoun": "التعاون", "Al Khaleej": "الخليج", "Al Ettifaq": "الاتفاق",
  "Al Faisaly": "الفيصلي", "Al Riyadh": "الرياض", "Al Akhdood": "الأخدود", "Abha": "أبها",
  "Damac": "ضمك", "Al Kholood": "الخلود", "Al Orobah": "العروبة", "Neom": "نيوم", "Al Najma": "النجمة",
  "Real Madrid": "ريال مدريد", "Barcelona": "برشلونة", "Manchester City": "مانشستر سيتي",
  "Manchester United": "مانشستر يونايتد", "Liverpool": "ليفربول", "Chelsea": "تشيلسي",
  "Arsenal": "أرسنال", "Tottenham": "توتنهام", "Bayern Munich": "بايرن ميونخ",
  "Borussia Dortmund": "بوروسيا دورتموند", "PSG": "باريس سان جيرمان",
  "Juventus": "يوفنتوس", "AC Milan": "ميلان", "Inter Milan": "إنتر ميلان",
  "Atletico Madrid": "أتلتيكو مدريد", "Benfica": "بنفيكا", "Porto": "بورتو", "Ajax": "أياكس",
};

function translateName(name: string): string {
  return ARABIC_NAMES[name] ?? name;
}

// ━━━━━━━━━━ CONFIG ━━━━━━━━━━

const LEAGUES = [
  { id: 307, name: "دوري روشن السعودي", emoji: "🇸🇦", season: 2025 },
  { id: 682, name: "كأس الملك السعودي", emoji: "🏆", season: 2025 },
  { id: 435, name: "دوري ADNOC الإماراتي", emoji: "🇦🇪", season: 2025 },
  { id: 98, name: "دوري نجوم قطر", emoji: "🇶🇦", season: 2025 },
  { id: 17, name: "دوري أبطال آسيا", emoji: "⭐", season: 2025 },
  { id: 2, name: "دوري أبطال أوروبا", emoji: "⭐", season: 2025 },
  { id: 3, name: "الدوري الأوروبي", emoji: "🟠", season: 2025 },
  { id: 39, name: "الدوري الإنجليزي", emoji: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", season: 2025 },
  { id: 140, name: "الدوري الإسباني", emoji: "🇪🇸", season: 2025 },
  { id: 135, name: "الدوري الإيطالي", emoji: "🇮🇹", season: 2025 },
  { id: 78, name: "الدوري الألماني", emoji: "🇩🇪", season: 2025 },
  { id: 61, name: "الدوري الفرنسي", emoji: "🇫🇷", season: 2025 },
];

const SITE_PRICING_URL = "https://supr4k.com/pricing";

// ━━━━━━━━━━ TYPES ━━━━━━━━━━

interface Match {
  fixture: { date: string; status: { short: string } };
  teams: { home: { name: string }; away: { name: string } };
}

interface LeagueGroup {
  name: string;
  emoji: string;
  matches: Match[];
}

// ━━━━━━━━━━ HELPERS ━━━━━━━━━━

function getTodayDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
}

function getTodayArabic(): string {
  return new Date().toLocaleDateString("ar-SA", {
    weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Riyadh",
  });
}

function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Riyadh",
  });
}

// ━━━━━━━━━━ FOOTBALL API ━━━━━━━━━━

async function fetchLeagueMatches(leagueId: number, season: number, date: string): Promise<Match[]> {
  const footballKey = Deno.env.get("FOOTBALL_API_KEY") ?? "";
  try {
    const res = await fetch(`${FOOTBALL_API}/fixtures?league=${leagueId}&season=${season}&date=${date}`, {
      headers: { "x-apisports-key": footballKey },
    });
    if (!res.ok) { await res.text(); return []; }
    const data = await res.json();
    return data.response ?? [];
  } catch { return []; }
}

async function fetchAllMatches(): Promise<LeagueGroup[]> {
  const date = getTodayDate();
  const groups: LeagueGroup[] = [];

  for (const league of LEAGUES) {
    const matches = await fetchLeagueMatches(league.id, league.season, date);
    if (matches.length > 0) {
      groups.push({ name: league.name, emoji: league.emoji, matches });
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return groups;
}

// ━━━━━━━━━━ MESSAGE BUILDER ━━━━━━━━━━

function buildTelegramMessage(groups: LeagueGroup[]): string {
  const lines: string[] = [];

  lines.push("⚽ <b>مباريات اليوم</b>");
  lines.push(`📅 ${getTodayArabic()}`);
  lines.push("━━━━━━━━━━━━━━");

  if (groups.length === 0) {
    lines.push("");
    lines.push("لا توجد مباريات مجدولة اليوم 😔");
    lines.push("");
    lines.push(`📺 <b>فليكس برو</b> — أكثر من 14,000 قناة بجودة 4K`);
    lines.push(`🔗 <a href="${SITE_PRICING_URL}">اشترك الآن</a>`);
    return lines.join("\n");
  }

  for (const group of groups) {
    lines.push("");
    lines.push(`${group.emoji} <b>${group.name}</b>`);
    for (const match of group.matches) {
      const time = toRiyadhTime(match.fixture.date);
      const home = translateName(match.teams.home.name);
      const away = translateName(match.teams.away.name);
      lines.push(`🕐 ${time}م  |  ${home} ⚔️ ${away}`);
    }
  }

  lines.push("");
  lines.push("━━━━━━━━━━━━━━");
  lines.push(`📺 شاهدها بجودة 4K على <b>فليكس برو</b>`);
  lines.push("✅ أكثر من 14,000 قناة بدون تقطيع");
  lines.push(`🔗 <a href="${SITE_PRICING_URL}">اشترك الآن من 39 ريال فقط</a>`);

  return lines.join("\n");
}

// ━━━━━━━━━━ TELEGRAM SENDER ━━━━━━━━━━

async function sendTelegramMessage(text: string): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!TELEGRAM_API_KEY) throw new Error("TELEGRAM_API_KEY is not configured");

  const chatId = Deno.env.get("TELEGRAM_CHANNEL_ID") ?? "@suprksa";

  const response = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    console.error("❌ Telegram API error:", JSON.stringify(data));
    return { ok: false, error: `Telegram API failed [${response.status}]: ${JSON.stringify(data)}` };
  }

  console.log("✅ Telegram message sent, id:", data.result?.message_id);
  return { ok: true, messageId: data.result?.message_id };
}

// ━━━━━━━━━━ HANDLER ━━━━━━━━━━

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Check for custom action
    let body: any = {};
    try { body = await req.json(); } catch { /* no body = daily matches */ }

    const action = body?.action;

    // ━━ Custom message ━━
    if (action === "send_custom" && body?.text) {
      console.log("📨 Sending custom Telegram message...");
      const result = await sendTelegramMessage(body.text);
      if (!result.ok) {
        return new Response(JSON.stringify({ success: false, error: result.error }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ success: true, messageId: result.messageId }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ━━ Default: Daily matches ━━
    console.log("🚀 Starting Telegram daily matches...");

    const groups = await fetchAllMatches();
    const matchCount = groups.reduce((sum, g) => sum + g.matches.length, 0);
    console.log(`📊 Found ${matchCount} matches in ${groups.length} leagues`);

    const message = buildTelegramMessage(groups);
    const result = await sendTelegramMessage(message);

    if (!result.ok) {
      return new Response(JSON.stringify({ success: false, error: result.error }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      matchCount,
      leagueCount: groups.length,
      messageId: result.messageId,
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("❌ Error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
