import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// TheSportsDB free API (key=3 for dev, 123 is listed in docs)
const API_BASE = "https://www.thesportsdb.com/api/v1/json/123";

// League IDs in TheSportsDB for our target leagues
const LEAGUES: { tsdbId: string; name: string }[] = [
  { tsdbId: "4480", name: "دوري أبطال أوروبا" },
  { tsdbId: "4328", name: "الدوري الإنجليزي" },
  { tsdbId: "4335", name: "الدوري الإسباني" },
  { tsdbId: "4332", name: "الدوري الإيطالي" },
  { tsdbId: "4331", name: "الدوري الألماني" },
  { tsdbId: "4334", name: "الدوري الفرنسي" },
  { tsdbId: "4481", name: "الدوري الأوروبي" },
];

// Map TheSportsDB status to our format
function mapStatus(strStatus: string | null): { short: string; elapsed: number | null } {
  if (!strStatus) return { short: "NS", elapsed: null };
  const s = strStatus.toLowerCase();
  if (s.includes("not started") || s === "ns") return { short: "NS", elapsed: null };
  if (s === "ft" || s.includes("match finished") || s.includes("full time")) return { short: "FT", elapsed: null };
  if (s === "ht" || s.includes("half time")) return { short: "HT", elapsed: 45 };
  if (s.includes("after extra time") || s === "aet") return { short: "AET", elapsed: null };
  if (s.includes("penalties") || s === "pen") return { short: "PEN", elapsed: null };
  if (s.includes("postponed")) return { short: "PST", elapsed: null };
  if (s.includes("cancelled")) return { short: "CANC", elapsed: null };
  // Try to extract minute for live matches
  const minuteMatch = s.match(/(\d+)/);
  if (minuteMatch) return { short: "2H", elapsed: parseInt(minuteMatch[1]) };
  return { short: "NS", elapsed: null };
}

function transformEvent(event: any): any {
  const homeScore = event.intHomeScore !== null && event.intHomeScore !== "" ? parseInt(event.intHomeScore) : null;
  const awayScore = event.intAwayScore !== null && event.intAwayScore !== "" ? parseInt(event.intAwayScore) : null;
  const status = mapStatus(event.strStatus);

  return {
    fixture: {
      id: parseInt(event.idEvent) || 0,
      date: event.strTimestamp || `${event.dateEvent}T${event.strTime || "00:00:00"}+00:00`,
      status,
      venue: event.strVenue ? { name: event.strVenue } : undefined,
    },
    league: {
      id: parseInt(event.idLeague) || 0,
      name: event.strLeague || "",
      logo: event.strLeagueBadge || "",
      round: event.intRound ? `الجولة ${event.intRound}` : "",
    },
    teams: {
      home: {
        id: parseInt(event.idHomeTeam) || 0,
        name: event.strHomeTeam || "",
        logo: event.strHomeTeamBadge || "",
      },
      away: {
        id: parseInt(event.idAwayTeam) || 0,
        name: event.strAwayTeam || "",
        logo: event.strAwayTeamBadge || "",
      },
    },
    goals: {
      home: homeScore,
      away: awayScore,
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

    // TheSportsDB: fetch events for the day filtered by Soccer
    const apiUrl = `${API_BASE}/eventsday.php?d=${date}&s=Soccer`;
    console.log(`[football] API URL: ${apiUrl}`);

    const res = await fetch(apiUrl);
    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[football] API error ${res.status}: ${errorText}`);
      return new Response(JSON.stringify({ groups: [], date }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await res.json();
    const events = data.events || [];
    console.log(`[football] Total events from API: ${events.length}`);

    // Group by league
    const groupMap = new Map<string, any>();
    for (const event of events) {
      const leagueId = event.idLeague;
      const transformed = transformEvent(event);

      if (!groupMap.has(leagueId)) {
        groupMap.set(leagueId, {
          leagueId: parseInt(leagueId) || 0,
          leagueName: event.strLeague || "",
          leagueLogo: event.strLeagueBadge || "",
          round: transformed.league.round,
          matches: [],
        });
      }
      groupMap.get(leagueId).matches.push(transformed);
    }

    // Sort: prioritize our known leagues first
    const knownIds = new Set(LEAGUES.map(l => l.tsdbId));
    const groups = Array.from(groupMap.values()).sort((a, b) => {
      const aKnown = knownIds.has(String(a.leagueId));
      const bKnown = knownIds.has(String(b.leagueId));
      if (aKnown && !bKnown) return -1;
      if (!aKnown && bKnown) return 1;
      return 0;
    });

    // Override league names with Arabic for known leagues
    const nameMap = new Map(LEAGUES.map(l => [l.tsdbId, l.name]));
    for (const group of groups) {
      const arabicName = nameMap.get(String(group.leagueId));
      if (arabicName) group.leagueName = arabicName;
    }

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
