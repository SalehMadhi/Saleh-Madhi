/**
 * x-lineup-tweet Edge Function
 * نشر تشكيلة مباراة على X
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const X_API_URL = "https://api.x.com/2/tweets";
const FOOTBALL_API = "https://v3.football.api-sports.io";
const SITE_URL = "https://supr4k.com/pricing";

const ARABIC_NAMES: Record<string, string> = {
  "Al Hilal": "الهلال", "Al Nassr": "النصر", "Al Ittihad": "الاتحاد", "Al Ahli": "الأهلي",
  "Al Shabab": "الشباب", "Al Fateh": "الفتح", "Al Qadsiah": "القادسية", "Al Wehda": "الوحدة",
  "Al Hazm": "الحزم", "Al Taawoun": "التعاون", "Al Khaleej": "الخليج", "Al Ettifaq": "الاتفاق",
  "Al Faisaly": "الفيصلي", "Al Riyadh": "الرياض", "Al Akhdood": "الأخدود", "Abha": "أبها",
  "Damac": "ضمك", "Al Kholood": "الخلود", "Al Orobah": "العروبة", "Neom": "نيوم",
  "Real Madrid": "ريال مدريد", "Barcelona": "برشلونة", "Manchester City": "مانشستر سيتي",
  "Manchester United": "مانشستر يونايتد", "Liverpool": "ليفربول", "Chelsea": "تشيلسي",
  "Arsenal": "أرسنال", "Tottenham": "توتنهام", "Bayern Munich": "بايرن ميونخ",
  "PSG": "باريس سان جيرمان", "Juventus": "يوفنتوس", "AC Milan": "ميلان", "Inter Milan": "إنتر ميلان",
  "Saudi Pro League": "دوري روشن السعودي", "UEFA Champions League": "دوري أبطال أوروبا",
  "Premier League": "الدوري الإنجليزي", "La Liga": "الدوري الإسباني",
  "Serie A": "الدوري الإيطالي", "Bundesliga": "الدوري الألماني", "Ligue 1": "الدوري الفرنسي",
};

const POSITION_NAMES: Record<string, string> = {
  "G": "حارس", "GK": "حارس", "D": "مدافع", "CB": "مدافع وسط", "LB": "مدافع أيسر", "RB": "مدافع أيمن",
  "M": "وسط", "CM": "وسط", "CDM": "وسط دفاعي", "CAM": "وسط هجومي",
  "LM": "جناح أيسر", "RM": "جناح أيمن", "LW": "جناح أيسر", "RW": "جناح أيمن",
  "F": "مهاجم", "CF": "مهاجم وسط", "ST": "مهاجم", "FW": "مهاجم",
};

function t(name: string): string { return ARABIC_NAMES[name] ?? name; }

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

async function postTweet(text: string): Promise<{ id: string } | null> {
  const oauthHeader = await buildOAuthHeader("POST", X_API_URL);
  const res = await fetch(X_API_URL, {
    method: "POST",
    headers: { Authorization: oauthHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const data = await res.json();
  if (!res.ok) { console.error("❌ X API error:", JSON.stringify(data)); return null; }
  console.log("✅ Tweet posted:", data.data?.id);
  return data.data;
}

// ━━━━━━━ HANDLER ━━━━━━━

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { fixtureId, teamSide } = await req.json();
    if (!fixtureId) throw new Error("Missing fixtureId");

    const footballKey = Deno.env.get("FOOTBALL_API_KEY") ?? "";
    
    // Fetch lineups
    const [fixtureRes, lineupsRes] = await Promise.all([
      fetch(`${FOOTBALL_API}/fixtures?id=${fixtureId}`, { headers: { "x-apisports-key": footballKey } }),
      fetch(`${FOOTBALL_API}/fixtures/lineups?fixture=${fixtureId}`, { headers: { "x-apisports-key": footballKey } }),
    ]);

    if (!fixtureRes.ok || !lineupsRes.ok) {
      return new Response(JSON.stringify({ success: false, error: "Failed to fetch data" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fixtureData = await fixtureRes.json();
    const lineupsData = await lineupsRes.json();
    
    const match = fixtureData.response?.[0];
    if (!match) throw new Error("Match not found");

    const lineups = lineupsData.response;
    if (!lineups || lineups.length === 0) throw new Error("Lineups not available yet");

    const side = teamSide === "away" ? 1 : 0;
    const lineup = lineups[side];
    if (!lineup) throw new Error("Lineup not found for selected team");

    const teamName = t(lineup.team.name);
    const league = t(match.league.name);
    const formation = lineup.formation;

    // Build lineup text grouped by position
    const players = lineup.startXI.map((p: any) => p.player.name);
    const playersList = players.join("\n");

    const tweetText = [
      `📋 تشكيلة ${teamName}`,
      `${league}`,
      ``,
      `📐 ${formation}`,
      `━━━━━━━━━━━━━━`,
      playersList,
      `━━━━━━━━━━━━━━`,
      ``,
      `📺 تابع المباراة على فليكس برو`,
      SITE_URL,
    ].join("\n");

    const result = await postTweet(tweetText);
    if (!result) {
      return new Response(JSON.stringify({ success: false, error: "Failed to post tweet" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, tweetsPosted: 1 }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("❌ Error:", err);
    return new Response(JSON.stringify({ success: false, error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
