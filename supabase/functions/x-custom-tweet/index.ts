/**
 * x-custom-tweet Edge Function
 * نشر تغريدة مخصصة أو تغريدة مباراة معينة على X
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const X_API_URL = "https://api.x.com/2/tweets";
const FOOTBALL_API = "https://v3.football.api-sports.io";
const SITE_URL = "https://supr4k.com/pricing";

// ━━━━━━━ Arabic Names ━━━━━━━

const ARABIC_NAMES: Record<string, string> = {
  // Leagues
  "Saudi Pro League": "دوري روشن السعودي",
  "King Cup": "كأس الملك السعودي",
  "UAE Pro League": "دوري ADNOC الإماراتي",
  "Qatar Stars League": "دوري نجوم قطر",
  "AFC Champions League Elite": "دوري أبطال آسيا للنخبة",
  "UEFA Champions League": "دوري أبطال أوروبا",
  "UEFA Europa League": "الدوري الأوروبي",
  "Premier League": "الدوري الإنجليزي الممتاز",
  "La Liga": "الدوري الإسباني",
  "Serie A": "الدوري الإيطالي",
  "Bundesliga": "الدوري الألماني",
  "Ligue 1": "الدوري الفرنسي",
  // Saudi clubs
  "Al Hilal": "الهلال", "Al Nassr": "النصر", "Al Ittihad": "الاتحاد", "Al Ahli": "الأهلي",
  "Al Shabab": "الشباب", "Al Fateh": "الفتح", "Al Qadsiah": "القادسية", "Al Wehda": "الوحدة",
  "Al Hazm": "الحزم", "Al Taawoun": "التعاون", "Al Khaleej": "الخليج", "Al Ettifaq": "الاتفاق",
  "Al Faisaly": "الفيصلي", "Al Riyadh": "الرياض", "Al Akhdood": "الأخدود", "Abha": "أبها",
  "Damac": "ضمك", "Al Kholood": "الخلود", "Al Orobah": "العروبة", "Neom": "نيوم", "Al Najma": "النجمة",
  // European clubs
  "Real Madrid": "ريال مدريد", "Barcelona": "برشلونة", "Manchester City": "مانشستر سيتي",
  "Manchester United": "مانشستر يونايتد", "Liverpool": "ليفربول", "Chelsea": "تشيلسي",
  "Arsenal": "أرسنال", "Tottenham": "توتنهام", "Bayern Munich": "بايرن ميونخ",
  "Borussia Dortmund": "بوروسيا دورتموند", "PSG": "باريس سان جيرمان",
  "Juventus": "يوفنتوس", "AC Milan": "ميلان", "Inter Milan": "إنتر ميلان",
  "Atletico Madrid": "أتلتيكو مدريد", "Benfica": "بنفيكا", "Porto": "بورتو", "Ajax": "أياكس",
};

function t(name: string): string {
  return ARABIC_NAMES[name] ?? name;
}

function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Riyadh",
  });
}

// ━━━━━━━ OAuth 1.0a ━━━━━━━

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(/!/g, "%21").replace(/'/g, "%27")
    .replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\*/g, "%2A");
}

async function hmacSha1(key: string, data: string): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

async function buildOAuthHeader(method: string, url: string): Promise<string> {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: Deno.env.get("X_API_KEY") ?? "",
    oauth_nonce: Math.random().toString(36).substring(2),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: Deno.env.get("X_ACCESS_TOKEN") ?? "",
    oauth_version: "1.0",
  };
  const sortedParams = Object.keys(oauthParams).sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(oauthParams[k])}`).join("&");
  const baseString = [method.toUpperCase(), percentEncode(url), percentEncode(sortedParams)].join("&");
  const signingKey = `${percentEncode(Deno.env.get("X_API_SECRET") ?? "")}&${percentEncode(Deno.env.get("X_ACCESS_TOKEN_SECRET") ?? "")}`;
  oauthParams["oauth_signature"] = await hmacSha1(signingKey, baseString);
  return "OAuth " + Object.keys(oauthParams).sort()
    .map((k) => `${percentEncode(k)}="${percentEncode(oauthParams[k])}"`).join(", ");
}

async function postTweet(text: string, replyToId?: string): Promise<{ id: string } | null> {
  const bodyJson: Record<string, unknown> = { text };
  if (replyToId) bodyJson.reply = { in_reply_to_tweet_id: replyToId };
  const oauthHeader = await buildOAuthHeader("POST", X_API_URL);
  const res = await fetch(X_API_URL, {
    method: "POST",
    headers: { Authorization: oauthHeader, "Content-Type": "application/json" },
    body: JSON.stringify(bodyJson),
  });
  const data = await res.json();
  if (!res.ok) { console.error("❌ X API error:", JSON.stringify(data)); return null; }
  console.log("✅ Tweet posted:", data.data?.id);
  return data.data;
}

// ━━━━━━━ Handlers ━━━━━━━

async function handleCustomTweet(text: string) {
  // Split into tweets if > 280
  const tweets: string[] = [];
  if (text.length <= 280) {
    tweets.push(text);
  } else {
    let remaining = text;
    while (remaining.length > 0) {
      if (remaining.length <= 280) { tweets.push(remaining); break; }
      let splitAt = remaining.lastIndexOf("\n", 280);
      if (splitAt < 100) splitAt = 280;
      tweets.push(remaining.substring(0, splitAt).trim());
      remaining = remaining.substring(splitAt).trim();
    }
  }

  let lastId: string | undefined;
  let posted = 0;
  for (const tw of tweets) {
    const result = await postTweet(tw, lastId);
    if (!result) return { success: false, error: "Failed to post tweet", tweetsPosted: posted };
    lastId = result.id;
    posted++;
    if (tweets.length > 1) await new Promise(r => setTimeout(r, 1000));
  }
  return { success: true, tweetsPosted: posted };
}

async function handleSingleMatch(fixtureId: string) {
  const footballKey = Deno.env.get("FOOTBALL_API_KEY") ?? "";
  const res = await fetch(`${FOOTBALL_API}/fixtures?id=${fixtureId}`, {
    headers: { "x-apisports-key": footballKey },
  });
  if (!res.ok) { await res.text(); return { success: false, error: "Failed to fetch match" }; }
  const data = await res.json();
  const match = data.response?.[0];
  if (!match) return { success: false, error: "Match not found" };

  const home = t(match.teams.home.name);
  const away = t(match.teams.away.name);
  const league = t(match.league.name);
  const time = toRiyadhTime(match.fixture.date);

  const tweetText = [
    `⚽ مباراة اليوم`,
    ``,
    `${league}`,
    ``,
    `${home} ⚔️ ${away}`,
    `🕐 ${time}م بتوقيت الرياض`,
    ``,
    `📺 شاهدها بجودة 4K على فليكس برو`,
    SITE_URL,
  ].join("\n");

  const result = await postTweet(tweetText);
  return result ? { success: true, tweetsPosted: 1 } : { success: false, error: "Failed to post" };
}

// ━━━━━━━ HANDLER ━━━━━━━

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json();
    const { type, text, fixtureId } = body;

    let result;
    if (type === "custom" && text) {
      result = await handleCustomTweet(text);
    } else if (type === "single_match" && fixtureId) {
      result = await handleSingleMatch(String(fixtureId));
    } else {
      return new Response(JSON.stringify({ error: "Invalid request type" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(result), {
      status: result.success ? 200 : 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("❌ Error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
