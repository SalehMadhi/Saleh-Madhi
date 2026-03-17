import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// football-data.org API (free tier)
const API_BASE = "https://api.football-data.org/v4";

// Competition codes for football-data.org free tier
const COMPETITIONS: Record<string, string> = {
  CL: "دوري أبطال أوروبا",
  PL: "الدوري الإنجليزي",
  PD: "الدوري الإسباني",
  SA: "الدوري الإيطالي",
  BL1: "الدوري الألماني",
  FL1: "الدوري الفرنسي",
  EC: "بطولة أوروبا",
  WC: "كأس العالم",
  ELC: "الدوري الأوروبي",
};

// Map football-data.org status to short codes
function mapStatus(status: string): { short: string; elapsed: number | null } {
  switch (status) {
    case "IN_PLAY": return { short: "2H", elapsed: 60 };
    case "PAUSED": return { short: "HT", elapsed: 45 };
    case "HALFTIME": return { short: "HT", elapsed: 45 };
    case "EXTRA_TIME": return { short: "ET", elapsed: 90 };
    case "PENALTY_SHOOTOUT": return { short: "P", elapsed: 120 };
    case "FINISHED": return { short: "FT", elapsed: null };
    case "SUSPENDED": return { short: "SUSP", elapsed: null };
    case "POSTPONED": return { short: "PST", elapsed: null };
    case "CANCELLED": return { short: "CANC", elapsed: null };
    case "AWARDED": return { short: "AW", elapsed: null };
    default: return { short: "NS", elapsed: null }; // SCHEDULED, TIMED
  }
}

// Transform football-data.org match to our format
function transformMatch(match: any): any {
  const status = mapStatus(match.status);
  return {
    fixture: {
      id: match.id,
      date: match.utcDate,
      status,
      venue: match.venue ? { name: match.venue } : undefined,
    },
    league: {
      id: match.competition?.id || 0,
      name: COMPETITIONS[match.competition?.code] || match.competition?.name || "",
      logo: match.competition?.emblem || "",
      round: match.matchday ? `الجولة ${match.matchday}` : (match.stage || ""),
    },
    teams: {
      home: {
        id: match.homeTeam?.id || 0,
        name: match.homeTeam?.shortName || match.homeTeam?.name || "",
        logo: match.homeTeam?.crest || "",
      },
      away: {
        id: match.awayTeam?.id || 0,
        name: match.awayTeam?.shortName || match.awayTeam?.name || "",
        logo: match.awayTeam?.crest || "",
      },
    },
    goals: {
      home: match.score?.fullTime?.home ?? null,
      away: match.score?.fullTime?.away ?? null,
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const API_KEY = Deno.env.get("FOOTBALL_API_KEY");
  if (!API_KEY) {
    return new Response(JSON.stringify({ error: "API key not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    // Admin: save broadcast info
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

    // Admin: get all broadcasts for a date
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

    // Default: fetch matches for a date
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    console.log(`[football] Fetching matches for date=${date}`);

    // football-data.org /matches endpoint with dateFrom and dateTo
    const apiUrl = `${API_BASE}/matches?dateFrom=${date}&dateTo=${date}`;
    console.log(`[football] API URL: ${apiUrl}`);

    const res = await fetch(apiUrl, {
      headers: { "X-Auth-Token": API_KEY },
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[football] API error ${res.status}: ${errorText}`);
      // Return empty if API fails
      return new Response(JSON.stringify({ groups: [], date }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await res.json();
    const allMatches = data.matches || [];
    console.log(`[football] Total matches from API: ${allMatches.length}`);

    // Group matches by competition
    const groupMap = new Map<number, any>();
    for (const match of allMatches) {
      const compId = match.competition?.id;
      if (!compId) continue;

      const transformed = transformMatch(match);

      if (!groupMap.has(compId)) {
        groupMap.set(compId, {
          leagueId: compId,
          leagueName: COMPETITIONS[match.competition?.code] || match.competition?.name || "",
          leagueLogo: match.competition?.emblem || "",
          round: transformed.league.round,
          matches: [],
        });
      }
      groupMap.get(compId).matches.push(transformed);
    }

    const groups = Array.from(groupMap.values());
    console.log(`[football] Final groups: ${groups.length}`);

    // Fetch broadcast overrides
    const { data: broadcasts } = await supabase
      .from("match_broadcasts")
      .select("*")
      .eq("match_date", date);

    const broadcastMap: Record<number, any> = {};
    (broadcasts || []).forEach((b: any) => {
      broadcastMap[b.fixture_id] = b;
    });

    // Merge broadcast info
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
