import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const API_BASE = "https://www.thesportsdb.com/api/v1/json/123";

// TheSportsDB league IDs mapped to Arabic names
const LEAGUES = [
  { id: "4480", name: "دوري أبطال أوروبا" },
  { id: "4481", name: "الدوري الأوروبي" },
  { id: "4328", name: "الدوري الإنجليزي" },
  { id: "4335", name: "الدوري الإسباني" },
  { id: "4332", name: "الدوري الإيطالي" },
  { id: "4331", name: "الدوري الألماني" },
  { id: "4334", name: "الدوري الفرنسي" },
  { id: "4570", name: "دوري روشن السعودي" },
];

function mapStatus(strStatus: string | null): { short: string; elapsed: number | null } {
  if (!strStatus) return { short: "NS", elapsed: null };
  const s = strStatus.toLowerCase().trim();
  if (s === "not started" || s === "ns" || s === "") return { short: "NS", elapsed: null };
  if (s === "ft" || s.includes("match finished") || s.includes("full time")) return { short: "FT", elapsed: null };
  if (s === "ht" || s.includes("half time")) return { short: "HT", elapsed: 45 };
  if (s.includes("after extra") || s === "aet") return { short: "AET", elapsed: null };
  if (s.includes("penalties") || s === "pen") return { short: "PEN", elapsed: null };
  if (s.includes("postponed")) return { short: "PST", elapsed: null };
  if (s.includes("cancelled")) return { short: "CANC", elapsed: null };
  // Live: try extract minute
  const m = s.match(/(\d+)/);
  if (m) return { short: s.includes("1h") ? "1H" : "2H", elapsed: parseInt(m[1]) };
  return { short: "NS", elapsed: null };
}

function transformEvent(event: any, arabicName: string): any {
  const homeScore = event.intHomeScore != null && event.intHomeScore !== "" ? parseInt(event.intHomeScore) : null;
  const awayScore = event.intAwayScore != null && event.intAwayScore !== "" ? parseInt(event.intAwayScore) : null;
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
      name: arabicName,
      logo: event.strLeagueBadge || "",
      round: event.intRound ? `الجولة ${event.intRound}` : (event.strSeason || ""),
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
    goals: { home: homeScore, away: awayScore },
  };
}

async function fetchLeagueEvents(leagueId: string, date: string): Promise<any[]> {
  try {
    const url = `${API_BASE}/eventsday.php?d=${date}&l=${leagueId}`;
    const res = await fetch(url);
    if (!res.ok) {
      console.error(`[football] Error fetching league ${leagueId}: ${res.status}`);
      return [];
    }
    const data = await res.json();
    return data.events || [];
  } catch (e) {
    console.error(`[football] Fetch error league ${leagueId}:`, e);
    return [];
  }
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

    // Admin: get broadcasts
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

    // Default: fetch matches
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    console.log(`[football] Fetching matches for date=${date}`);

    // Fetch each league in parallel
    const results = await Promise.all(
      LEAGUES.map(async (league) => {
        const events = await fetchLeagueEvents(league.id, date);
        if (events.length === 0) return null;
        const matches = events.map(e => transformEvent(e, league.name));
        return {
          leagueId: parseInt(league.id),
          leagueName: league.name,
          leagueLogo: events[0]?.strLeagueBadge || "",
          round: matches[0]?.league?.round || "",
          matches,
        };
      })
    );

    const groups = results.filter(Boolean);
    console.log(`[football] Final groups: ${groups.length}`);

    // Merge broadcast overrides
    const { data: broadcasts } = await supabase
      .from("match_broadcasts")
      .select("*")
      .eq("match_date", date);

    const broadcastMap: Record<number, any> = {};
    (broadcasts || []).forEach((b: any) => { broadcastMap[b.fixture_id] = b; });

    for (const group of groups as any[]) {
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
