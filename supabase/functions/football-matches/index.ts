import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const API_BASE = "https://api.football-data.org/v4";

// ── Arabic league names ──
const LEAGUE_NAMES: Record<number, string> = {
  2021: "الدوري الإنجليزي الممتاز",
  2014: "الدوري الإسباني",
  2019: "الدوري الإيطالي",
  2002: "الدوري الألماني",
  2015: "الدوري الفرنسي",
  2001: "دوري أبطال أوروبا",
  2016: "الدوري الإنجليزي الأول",
  2017: "الدوري البرتغالي",
  2003: "الدوري الهولندي",
  2013: "الدوري البرازيلي",
  2000: "كأس العالم",
  2018: "بطولة أوروبا",
  2152: "كوبا أمريكا",
};

// ── Arabic team names (major clubs) ──
const TEAM_NAMES: Record<string, string> = {
  // England
  "Arsenal FC": "آرسنال",
  "Aston Villa FC": "أستون فيلا",
  "AFC Bournemouth": "بورنموث",
  "Brentford FC": "برينتفورد",
  "Brighton & Hove Albion FC": "برايتون",
  "Chelsea FC": "تشيلسي",
  "Crystal Palace FC": "كريستال بالاس",
  "Everton FC": "إيفرتون",
  "Fulham FC": "فولهام",
  "Ipswich Town FC": "إيبسويتش تاون",
  "Leicester City FC": "ليستر سيتي",
  "Liverpool FC": "ليفربول",
  "Manchester City FC": "مانشستر سيتي",
  "Manchester United FC": "مانشستر يونايتد",
  "Newcastle United FC": "نيوكاسل يونايتد",
  "Nottingham Forest FC": "نوتنغهام فورست",
  "Southampton FC": "ساوثهامبتون",
  "Tottenham Hotspur FC": "توتنهام",
  "West Ham United FC": "وست هام",
  "Wolverhampton Wanderers FC": "وولفرهامبتون",
  // Spain
  "Real Madrid CF": "ريال مدريد",
  "FC Barcelona": "برشلونة",
  "Club Atlético de Madrid": "أتلتيكو مدريد",
  "Sevilla FC": "إشبيلية",
  "Real Sociedad de Fútbol": "ريال سوسيداد",
  "Real Betis Balompié": "ريال بيتيس",
  "Villarreal CF": "فياريال",
  "Athletic Club": "أتلتيك بلباو",
  "Valencia CF": "فالنسيا",
  "Girona FC": "جيرونا",
  "RCD Mallorca": "ريال مايوركا",
  "CA Osasuna": "أوساسونا",
  "Getafe CF": "خيتافي",
  "RC Celta de Vigo": "سيلتا فيغو",
  "Deportivo Alavés": "ديبورتيفو ألافيس",
  "UD Las Palmas": "لاس بالماس",
  "Rayo Vallecano de Madrid": "رايو فاليكانو",
  "RCD Espanyol de Barcelona": "إسبانيول",
  "CD Leganés": "ليغانيس",
  "Real Valladolid CF": "بلد الوليد",
  // Italy
  "SSC Napoli": "نابولي",
  "FC Internazionale Milano": "إنتر ميلان",
  "AC Milan": "إيه سي ميلان",
  "Juventus FC": "يوفنتوس",
  "Atalanta BC": "أتالانتا",
  "SS Lazio": "لاتسيو",
  "AS Roma": "روما",
  "ACF Fiorentina": "فيورنتينا",
  "Bologna FC 1909": "بولونيا",
  "Torino FC": "تورينو",
  "Udinese Calcio": "أودينيزي",
  "US Lecce": "ليتشي",
  "Cagliari Calcio": "كالياري",
  "Empoli FC": "إمبولي",
  "Genoa CFC": "جنوى",
  "Hellas Verona FC": "هيلاس فيرونا",
  "US Salernitana 1919": "ساليرنيتانا",
  "US Sassuolo Calcio": "ساسولو",
  "Frosinone Calcio": "فروسينوني",
  "Parma Calcio 1913": "بارما",
  "Venezia FC": "فينيزيا",
  "AC Monza": "مونزا",
  "Como 1907": "كومو",
  // Germany
  "FC Bayern München": "بايرن ميونخ",
  "Borussia Dortmund": "بوروسيا دورتموند",
  "Bayer 04 Leverkusen": "باير ليفركوزن",
  "RB Leipzig": "آر بي لايبزيغ",
  "VfB Stuttgart": "شتوتغارت",
  "Eintracht Frankfurt": "آينتراخت فرانكفورت",
  "VfL Wolfsburg": "فولفسبورغ",
  "SC Freiburg": "فرايبورغ",
  "TSG 1899 Hoffenheim": "هوفنهايم",
  "1. FC Union Berlin": "أونيون برلين",
  "SV Werder Bremen": "فيردر بريمن",
  "1. FSV Mainz 05": "ماينتس",
  "FC Augsburg": "أوغسبورغ",
  "Borussia Mönchengladbach": "مونشنغلادباخ",
  "1. FC Heidenheim 1846": "هايدنهايم",
  "FC St. Pauli 1910": "سانت باولي",
  "Holstein Kiel": "هولشتاين كيل",
  "SV Darmstadt 98": "دارمشتات",
  "1. FC Köln": "كولن",
  // France
  "Paris Saint-Germain FC": "باريس سان جيرمان",
  "AS Monaco FC": "موناكو",
  "Olympique de Marseille": "أولمبيك مارسيليا",
  "Olympique Lyonnais": "أولمبيك ليون",
  "LOSC Lille": "ليل",
  "Stade Rennais FC 1901": "رين",
  "RC Lens": "لانس",
  "OGC Nice": "نيس",
  "RC Strasbourg Alsace": "ستراسبورغ",
  "Stade Brestois 29": "بريست",
  "Toulouse FC": "تولوز",
  "Montpellier HSC": "مونبلييه",
  "FC Nantes": "نانت",
  "Le Havre AC": "لوهافر",
  "AS Saint-Étienne": "سانت إتيان",
  "AJ Auxerre": "أوكسير",
  "Angers SCO": "أنجيه",
  // Portugal
  "SL Benfica": "بنفيكا",
  "FC Porto": "بورتو",
  "Sporting Clube de Portugal": "سبورتينغ لشبونة",
  "SC Braga": "سبورتينغ براغا",
  // Netherlands
  "AFC Ajax": "أياكس",
  "Feyenoord Rotterdam": "فينورد",
  "PSV": "آيندهوفن",
  // Other notable
  "Celtic FC": "سيلتك",
  "Rangers FC": "رينجرز",
  "Galatasaray SK": "غلطة سراي",
  "Fenerbahçe SK": "فنربخشة",
  "Beşiktaş JK": "بشيكتاش",
};

// ── Status mapping ──
function mapStatus(status: string): { short: string; elapsed: number | null } {
  switch (status) {
    case "SCHEDULED":
    case "TIMED":
      return { short: "NS", elapsed: null };
    case "IN_PLAY":
      return { short: "2H", elapsed: null };
    case "PAUSED":
      return { short: "HT", elapsed: 45 };
    case "FINISHED":
      return { short: "FT", elapsed: null };
    case "POSTPONED":
      return { short: "PST", elapsed: null };
    case "CANCELLED":
    case "SUSPENDED":
      return { short: "CANC", elapsed: null };
    case "AWARDED":
      return { short: "FT", elapsed: null };
    case "LIVE":
      return { short: "1H", elapsed: null };
    default:
      return { short: "NS", elapsed: null };
  }
}

function translateTeam(name: string): string {
  return TEAM_NAMES[name] || name;
}

function transformMatch(m: any): any {
  const compId = m.competition?.id || 0;
  const leagueName = LEAGUE_NAMES[compId] || m.competition?.name || "";
  const statusInfo = mapStatus(m.status || "SCHEDULED");

  return {
    fixture: {
      id: m.id || 0,
      date: m.utcDate || "",
      status: statusInfo,
      venue: m.venue ? { name: m.venue } : undefined,
    },
    league: {
      id: compId,
      name: leagueName,
      logo: m.competition?.emblem || "",
      round: m.matchday ? `الجولة ${m.matchday}` : (m.stage ? m.stage.replace(/_/g, " ") : ""),
    },
    teams: {
      home: {
        id: m.homeTeam?.id || 0,
        name: translateTeam(m.homeTeam?.name || ""),
        logo: m.homeTeam?.crest || "",
      },
      away: {
        id: m.awayTeam?.id || 0,
        name: translateTeam(m.awayTeam?.name || ""),
        logo: m.awayTeam?.crest || "",
      },
    },
    goals: {
      home: m.score?.fullTime?.home ?? null,
      away: m.score?.fullTime?.away ?? null,
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    // Admin broadcast save
    if (req.method === "POST" && action === "save_broadcast") {
      const body = await req.json();
      const { fixture_id, league_id, broadcaster, broadcaster_logo, commentator, match_date } = body;
      const { error } = await supabase
        .from("match_broadcasts")
        .upsert(
          { fixture_id, league_id, broadcaster, broadcaster_logo, commentator, match_date },
          { onConflict: "fixture_id" }
        );
      if (error) throw error;
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Admin broadcast read
    if (action === "get_broadcasts") {
      const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("match_broadcasts")
        .select("*")
        .eq("match_date", date);
      if (error) throw error;
      return new Response(JSON.stringify({ broadcasts: data || [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Fetch matches from football-data.org ──
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    const apiKey = Deno.env.get("FOOTBALL_API_KEY");
    if (!apiKey) {
      console.error("[football] FOOTBALL_API_KEY not set");
      return new Response(JSON.stringify({ groups: [], date, error: "API key missing" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`[football] Fetching matches for date=${date}`);

    const res = await fetch(`${API_BASE}/matches?date=${date}`, {
      headers: { "X-Auth-Token": apiKey },
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error(`[football] API error ${res.status}: ${errBody}`);
      return new Response(JSON.stringify({ groups: [], date, error: `API ${res.status}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await res.json();
    const matches = data.matches || [];
    console.log(`[football] Total matches: ${matches.length}`);

    // Group by competition
    const groupMap = new Map<number, any>();
    for (const m of matches) {
      const transformed = transformMatch(m);
      const compId = transformed.league.id;

      if (!groupMap.has(compId)) {
        groupMap.set(compId, {
          leagueId: compId,
          leagueName: transformed.league.name,
          leagueLogo: transformed.league.logo,
          round: transformed.league.round,
          matches: [],
        });
      }
      groupMap.get(compId).matches.push(transformed);
    }

    const groups = Array.from(groupMap.values());

    // Merge broadcast overrides from DB
    const { data: broadcasts } = await supabase
      .from("match_broadcasts")
      .select("*")
      .eq("match_date", date);

    const broadcastMap: Record<number, any> = {};
    (broadcasts || []).forEach((b: any) => { broadcastMap[b.fixture_id] = b; });

    for (const group of groups) {
      for (const match of group.matches) {
        const bc = broadcastMap[match.fixture.id];
        if (bc) {
          match.broadcaster = bc.broadcaster;
          match.broadcasterLogo = bc.broadcaster_logo;
          match.commentator = bc.commentator;
        }
      }
    }

    console.log(`[football] Final groups: ${groups.length}`);
    return new Response(JSON.stringify({ groups, date }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[football-matches] Error:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
