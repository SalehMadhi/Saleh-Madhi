/**
 * telegram-daily-matches
 * يرسل رسالة يومية بمباريات اليوم إلى قناة تيليقرام
 * يعمل عبر Cron يومي الساعة 8:00 صباحاً بتوقيت الرياض
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";
const FOOTBALL_API = "https://v3.football.api-sports.io";

const SITE_URL = "https://supr4k.com";
const PRICING_URL = "https://supr4k.com/pricing";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// الدوريات — مرتبة حسب الأولوية
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const LEAGUES = [
  { id: 307, name: "دوري روشن السعودي",    emoji: "🇸🇦", season: 2025 },
  { id: 682, name: "كأس الملك السعودي",     emoji: "🏆", season: 2025 },
  { id: 435, name: "دوري ADNOC الإماراتي", emoji: "🇦🇪", season: 2025 },
  { id: 98,  name: "دوري نجوم قطر",        emoji: "🇶🇦", season: 2025 },
  { id: 17,  name: "دوري أبطال آسيا",      emoji: "🌏", season: 2025 },
  { id: 2,   name: "دوري أبطال أوروبا",    emoji: "⭐", season: 2025 },
  { id: 3,   name: "الدوري الأوروبي",      emoji: "🟠", season: 2025 },
  { id: 39,  name: "الدوري الإنجليزي",     emoji: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", season: 2025 },
  { id: 140, name: "الدوري الإسباني",      emoji: "🇪🇸", season: 2025 },
  { id: 135, name: "الدوري الإيطالي",      emoji: "🇮🇹", season: 2025 },
  { id: 78,  name: "الدوري الألماني",      emoji: "🇩🇪", season: 2025 },
  { id: 61,  name: "الدوري الفرنسي",      emoji: "🇫🇷", season: 2025 },
];

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface Match {
  fixture: { id: number; date: string; status: { short: string } };
  league:  { id: number; round: string };
  teams:   { home: { name: string }; away: { name: string } };
}

interface BroadcastInfo {
  broadcaster: string | null;
  broadcaster_logo: string | null;
  commentator: string | null;
}

interface LeagueGroup {
  name:    string;
  emoji:   string;
  round:   string;
  matches: Array<Match & { broadcast?: BroadcastInfo }>;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function getTodayDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
}

function getTodayArabic(): string {
  return new Date().toLocaleDateString("ar-SA", {
    weekday: "long",
    day:     "numeric",
    month:   "long",
    timeZone: "Asia/Riyadh",
  });
}

function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour:     "2-digit",
    minute:   "2-digit",
    hour12:   false,
    timeZone: "Asia/Riyadh",
  });
}

function esc(text: string): string {
  return text.replace(/([_*[\]()~`>#+\-=|{}.!\\])/g, "\\$1");
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FOOTBALL API
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function fetchLeagueMatches(
  leagueId: number,
  season: number,
  date: string,
  footballKey: string
): Promise<Match[]> {
  try {
    const res = await fetch(
      `${FOOTBALL_API}/fixtures?league=${leagueId}&season=${season}&date=${date}`,
      { headers: { "x-apisports-key": footballKey } }
    );
    if (!res.ok) { await res.text(); return []; }
    const data = await res.json();
    return data.response ?? [];
  } catch {
    return [];
  }
}

async function fetchAllMatches(footballKey: string): Promise<{ groups: LeagueGroup[]; allFixtureIds: number[] }> {
  const date = getTodayDate();
  const groups: LeagueGroup[] = [];
  const allFixtureIds: number[] = [];

  for (const league of LEAGUES) {
    const matches = await fetchLeagueMatches(league.id, league.season, date, footballKey);
    if (matches.length > 0) {
      groups.push({
        name:    league.name,
        emoji:   league.emoji,
        round:   matches[0]?.league?.round ?? "",
        matches,
      });
      for (const m of matches) allFixtureIds.push(m.fixture.id);
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  return { groups, allFixtureIds };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BROADCAST DATA FROM DB
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function fetchBroadcasts(fixtureIds: number[]): Promise<Map<number, BroadcastInfo>> {
  const map = new Map<number, BroadcastInfo>();
  if (fixtureIds.length === 0) return map;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data } = await supabase
      .from("match_broadcasts")
      .select("fixture_id, broadcaster, broadcaster_logo, commentator")
      .in("fixture_id", fixtureIds);

    if (data) {
      for (const row of data) {
        map.set(row.fixture_id, {
          broadcaster: row.broadcaster,
          broadcaster_logo: row.broadcaster_logo,
          commentator: row.commentator,
        });
      }
    }
  } catch (err) {
    console.error("Failed to fetch broadcasts:", err);
  }

  return map;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MESSAGE BUILDER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function buildMessage(groups: LeagueGroup[]): string {
  const lines: string[] = [];

  lines.push(`⚽ *${esc("مباريات اليوم")}*`);
  lines.push(`📅 ${esc(getTodayArabic())}`);
  lines.push("━━━━━━━━━━━━━━━━");

  if (groups.length === 0) {
    lines.push("");
    lines.push(esc("لا توجد مباريات مجدولة اليوم 😔"));
    lines.push("");
    lines.push(`📺 [${esc("شاهد قنواتنا على فليكس برو")}](${SITE_URL})`);
    return lines.join("\n");
  }

  for (const group of groups) {
    lines.push("");
    lines.push(`${group.emoji} *${esc(group.name)}*`);

    if (group.round) {
      const roundClean = group.round.replace("Regular Season - ", "جولة ");
      lines.push(`_${esc(roundClean)}_`);
    }

    for (let i = 0; i < group.matches.length; i++) {
      const match  = group.matches[i];
      const isLast = i === group.matches.length - 1;
      const prefix = isLast ? "└" : "├";
      const time   = toRiyadhTime(match.fixture.date);
      const home   = esc(match.teams.home.name);
      const away   = esc(match.teams.away.name);

      let line = `${prefix} 🕐 ${esc(time)}  ${home} ⚔️ ${away}`;

      // إضافة معلومات البث إن وجدت
      const bc = match.broadcast;
      if (bc?.broadcaster) {
        line += `\n    📺 ${esc(bc.broadcaster)}`;
        if (bc.commentator) {
          line += ` 🎙 ${esc(bc.commentator)}`;
        }
      }

      lines.push(line);
    }
  }

  lines.push("");
  lines.push("━━━━━━━━━━━━━━━━");
  lines.push(`📺 *${esc("شاهدها بجودة 4K على فليكس برو")}*`);
  lines.push(`🔗 [${esc("اشترك الآن — من 39 ريال فقط")}](${PRICING_URL})`);

  return lines.join("\n");
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TELEGRAM SENDER (via Gateway)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function sendToChannel(
  text: string,
  channelId: string,
  lovableApiKey: string,
  telegramApiKey: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${GATEWAY_URL}/sendMessage`, {
      method:  "POST",
      headers: {
        "Authorization": `Bearer ${lovableApiKey}`,
        "X-Connection-Api-Key": telegramApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id:              channelId,
        text,
        parse_mode:           "MarkdownV2",
        link_preview_options: { is_disabled: true },
      }),
    });

    const data = await res.json();

    if (!data.ok) {
      console.error("❌ Telegram error:", data.description);
      return { ok: false, error: data.description };
    }

    console.log("✅ Message sent to", channelId);
    return { ok: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Unknown error";
    console.error("❌ Send failed:", error);
    return { ok: false, error };
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN HANDLER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) {
    return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!TELEGRAM_API_KEY) {
    return new Response(JSON.stringify({ error: "TELEGRAM_API_KEY not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const CHANNEL_ID = Deno.env.get("TELEGRAM_CHANNEL_ID") ?? "@suprksa";
  const FOOTBALL_KEY = Deno.env.get("FOOTBALL_API_KEY") ?? "";

  if (!FOOTBALL_KEY) {
    return new Response(JSON.stringify({ error: "FOOTBALL_API_KEY not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  console.log("🚀 Starting daily matches job...");

  // 1. جلب المباريات
  const { groups, allFixtureIds } = await fetchAllMatches(FOOTBALL_KEY);

  // 2. جلب بيانات البث من قاعدة البيانات
  const broadcasts = await fetchBroadcasts(allFixtureIds);

  // 3. ربط بيانات البث بالمباريات
  for (const group of groups) {
    for (const match of group.matches) {
      const bc = broadcasts.get(match.fixture.id);
      if (bc) (match as any).broadcast = bc;
    }
  }

  const matchCount = groups.reduce((sum, g) => sum + g.matches.length, 0);
  console.log(`📊 Found ${matchCount} matches across ${groups.length} leagues`);

  // 4. بناء الرسالة
  const message = buildMessage(groups);

  // 5. الإرسال
  const result = await sendToChannel(message, CHANNEL_ID, LOVABLE_API_KEY, TELEGRAM_API_KEY);

  const response = {
    success: result.ok,
    matchCount,
    leagueCount: groups.length,
    error: result.error,
  };

  return new Response(JSON.stringify(response), {
    status: result.ok ? 200 : 500,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
