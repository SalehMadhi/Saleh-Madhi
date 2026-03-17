import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const API_BASE = "https://www.thesportsdb.com/api/v1/json/123";

// Arabic names for known leagues
const LEAGUE_NAMES: Record<string, string> = {
  "4480": "دوري أبطال أوروبا",
  "4481": "الدوري الأوروبي",
  "4328": "الدوري الإنجليزي",
  "4335": "الدوري الإسباني",
  "4332": "الدوري الإيطالي",
  "4331": "الدوري الألماني",
  "4334": "الدوري الفرنسي",
  "4570": "دوري روشن السعودي",
  "4396": "الدوري الإنجليزي الأول",
  "4397": "الدوري الإنجليزي الثاني",
  "4482": "دوري المؤتمر الأوروبي",
  "4344": "الدوري البرتغالي",
  "4337": "الدوري الهولندي",
  "4336": "الدوري البلجيكي",
  "4338": "الدوري التركي",
  "4339": "الدوري اليوناني",
  "4346": "الدوري الاسكتلندي",
  "4356": "الدوري الأسترالي",
};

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
  const m = s.match(/(\d+)/);
  if (m) return { short: s.includes("1h") ? "1H" : "2H", elapsed: parseInt(m[1]) };
  return { short: "NS", elapsed: null };
}

function transformEvent(event: any): any {
  const homeScore = event.intHomeScore != null && event.intHomeScore !== "" ? parseInt(event.intHomeScore) : null;
  const awayScore = event.intAwayScore != null && event.intAwayScore !== "" ? parseInt(event.intAwayScore) : null;
  const leagueId = event.idLeague || "0";
  const arabicName = LEAGUE_NAMES[leagueId] || event.strLeague || "";

  return {
    fixture: {
      id: parseInt(event.idEvent) || 0,
      date: event.strTimestamp || `${event.dateEvent}T${event.strTime || "00:00:00"}+00:00`,
      status: mapStatus(event.strStatus),
      venue: event.strVenue ? { name: event.strVenue } : undefined,
    },
    league: {
      id: parseInt(leagueId),
      name: arabicName,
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
    goals: { home: homeScore, away: awayScore },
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

    // Fetch matches for a date using generic Soccer filter
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    console.log(`[football] Fetching matches for date=${date}`);

    const apiUrl = `${API_BASE}/eventsday.php?d=${date}&s=Soccer`;
    const res = await fetch(apiUrl);
    
    if (!res.ok) {
      console.error(`[football] API error ${res.status}`);
      return new Response(JSON.stringify({ groups: [], date }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data2 = await res.json();
    const events = data2.events || [];
    console.log(`[football] Total events: ${events.length}`);

    // Group by league
    const groupMap = new Map<string, any>();
    for (const event of events) {
      const leagueId = event.idLeague || "0";
      const transformed = transformEvent(event);

      if (!groupMap.has(leagueId)) {
        groupMap.set(leagueId, {
          leagueId: parseInt(leagueId),
          leagueName: transformed.league.name,
          leagueLogo: event.strLeagueBadge || "",
          round: transformed.league.round,
          matches: [],
        });
      }
      groupMap.get(leagueId).matches.push(transformed);
    }

    const groups = Array.from(groupMap.values());
    console.log(`[football] Final groups: ${groups.length}`);

    // Merge broadcast overrides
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
