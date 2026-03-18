/**
 * x-daily-matches Edge Function
 * نشر مباريات اليوم تلقائياً على حساب X
 * يعمل يومياً الساعة 8:00 صباحاً بتوقيت الرياض
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ━━━━━━━━━━ CONFIG ━━━━━━━━━━

const X_API_URL = "https://api.x.com/2/tweets";
const FOOTBALL_API = "https://v3.football.api-sports.io";

const LEAGUES = [
  { id: 307, name: "دوري روشن السعودي", emoji: "🇸🇦", season: 2025 },
  { id: 682, name: "كأس الملك السعودي", emoji: "🏆", season: 2025 },
  { id: 2, name: "دوري أبطال أوروبا", emoji: "⭐", season: 2025 },
  { id: 3, name: "الدوري الأوروبي", emoji: "🟠", season: 2025 },
  { id: 39, name: "الدوري الإنجليزي", emoji: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", season: 2025 },
  { id: 140, name: "الدوري الإسباني", emoji: "🇪🇸", season: 2025 },
  { id: 135, name: "الدوري الإيطالي", emoji: "🇮🇹", season: 2025 },
  { id: 78, name: "الدوري الألماني", emoji: "🇩🇪", season: 2025 },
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
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Riyadh",
  });
}

function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Riyadh",
  });
}

// ━━━━━━━━━━ OAuth 1.0a ━━━━━━━━━━

function percentEncode(str: string): string {
  return encodeURIComponent(str)
    .replace(/!/g, "%21")
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/\*/g, "%2A");
}

async function hmacSha1(key: string, data: string): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

async function buildOAuthHeader(method: string, url: string): Promise<string> {
  const apiKey = Deno.env.get("X_API_KEY") ?? "";
  const apiSecret = Deno.env.get("X_API_SECRET") ?? "";
  const accessToken = Deno.env.get("X_ACCESS_TOKEN") ?? "";
  const accessTokenSecret = Deno.env.get("X_ACCESS_TOKEN_SECRET") ?? "";

  const oauthParams: Record<string, string> = {
    oauth_consumer_key: apiKey,
    oauth_nonce: Math.random().toString(36).substring(2),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: accessToken,
    oauth_version: "1.0",
  };

  // IMPORTANT: Do NOT include POST body params in signature for JSON requests
  const sortedParams = Object.keys(oauthParams)
    .sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(oauthParams[k])}`)
    .join("&");

  const baseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(sortedParams),
  ].join("&");

  const signingKey = `${percentEncode(apiSecret)}&${percentEncode(accessTokenSecret)}`;
  const signature = await hmacSha1(signingKey, baseString);
  oauthParams["oauth_signature"] = signature;

  return (
    "OAuth " +
    Object.keys(oauthParams)
      .sort()
      .map((k) => `${percentEncode(k)}="${percentEncode(oauthParams[k])}"`)
      .join(", ")
  );
}

// ━━━━━━━━━━ FOOTBALL API ━━━━━━━━━━

async function fetchLeagueMatches(leagueId: number, season: number, date: string): Promise<Match[]> {
  const footballKey = Deno.env.get("FOOTBALL_API_KEY") ?? "";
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

// ━━━━━━━━━━ TWEET BUILDER ━━━━━━━━━━

function buildTweets(groups: LeagueGroup[]): string[] {
  const tweets: string[] = [];
  const header = [`⚽ مباريات اليوم`, `📅 ${getTodayArabic()}`, `━━━━━━━━━━━━━━`].join("\n");

  if (groups.length === 0) {
    tweets.push(
      [header, "", "لا توجد مباريات مجدولة اليوم 😔", "", `📺 فليكس برو — أكثر من 14,000 قناة بجودة 4K`, SITE_PRICING_URL].join("\n")
    );
    return tweets;
  }

  let currentTweet = header + "\n";

  for (const group of groups) {
    const leagueBlock: string[] = [];
    leagueBlock.push(`\n${group.emoji} ${group.name}`);
    for (const match of group.matches) {
      const time = toRiyadhTime(match.fixture.date);
      leagueBlock.push(`🕐 ${time}م | ${match.teams.home.name} ⚔️ ${match.teams.away.name}`);
    }
    const blockText = leagueBlock.join("\n");

    if ((currentTweet + blockText).length > 270) {
      tweets.push(currentTweet.trim());
      currentTweet = blockText + "\n";
    } else {
      currentTweet += blockText + "\n";
    }
  }

  if (currentTweet.trim()) tweets.push(currentTweet.trim());

  tweets.push(
    [`📺 شاهدها بجودة 4K على فليكس برو`, `✅ أكثر من 14,000 قناة بدون تقطيع`, `🔗 اشترك الآن من 39 ريال فقط`, SITE_PRICING_URL].join("\n")
  );

  return tweets;
}

// ━━━━━━━━━━ X API POSTER ━━━━━━━━━━

async function postTweet(text: string, replyToId?: string): Promise<{ id: string } | null> {
  try {
    const bodyJson: Record<string, unknown> = { text };
    if (replyToId) bodyJson.reply = { in_reply_to_tweet_id: replyToId };

    const oauthHeader = await buildOAuthHeader("POST", X_API_URL);

    const res = await fetch(X_API_URL, {
      method: "POST",
      headers: {
        Authorization: oauthHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyJson),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error("❌ X API error:", JSON.stringify(data));
      return null;
    }
    console.log("✅ Tweet posted:", data.data?.id);
    return data.data;
  } catch (err) {
    console.error("❌ Post failed:", err);
    return null;
  }
}

// ━━━━━━━━━━ MAIN ━━━━━━━━━━

async function runDailyMatchesJob() {
  console.log("🚀 Starting X daily matches job...");

  const groups = await fetchAllMatches();
  const matchCount = groups.reduce((sum, g) => sum + g.matches.length, 0);
  console.log(`📊 Found ${matchCount} matches`);

  const tweets = buildTweets(groups);
  console.log(`📝 Built ${tweets.length} tweets`);

  let lastTweetId: string | undefined;
  let tweetsPosted = 0;

  for (const tweet of tweets) {
    const result = await postTweet(tweet, lastTweetId);
    if (!result) {
      return { success: false, tweetsPosted, matchCount, error: "Failed to post tweet" };
    }
    lastTweetId = result.id;
    tweetsPosted++;
    await new Promise((r) => setTimeout(r, 1000));
  }

  return { success: true, tweetsPosted, matchCount };
}

// ━━━━━━━━━━ HANDLER ━━━━━━━━━━

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const result = await runDailyMatchesJob();
    return new Response(JSON.stringify(result), {
      status: result.success ? 200 : 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("❌ Job error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
