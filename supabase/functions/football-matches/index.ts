import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const API_BASE = "https://v3.football.api-sports.io";

// Calculate current football season dynamically
// Football seasons span two years (e.g. 2025-2026 season starts ~Aug 2025)
// API uses the start year, so for dates Aug+ use current year, before Aug use previous year
function getCurrentSeason(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  return month >= 6 ? year : year - 1; // July onwards = new season
}

const LEAGUES = [
  { id: 307, name: "دوري روشن السعودي" },
  { id: 435, name: "دوري ADNOC الإماراتي" },
  { id: 98, name: "دوري نجوم قطر" },
  { id: 17, name: "دوري أبطال آسيا للنخبة" },
  { id: 2, name: "دوري أبطال أوروبا" },
  { id: 3, name: "الدوري الأوروبي" },
  { id: 39, name: "الدوري الإنجليزي" },
  { id: 140, name: "الدوري الإسباني" },
  { id: 135, name: "الدوري الإيطالي" },
  { id: 78, name: "الدوري الألماني" },
  { id: 61, name: "الدوري الفرنسي" },
];

async function fetchLeagueMatches(apiKey: string, leagueId: number, season: number, date: string) {
  try {
    // Try with season first, then without if empty
    const url = `${API_BASE}/fixtures?league=${leagueId}&season=${season}&date=${date}&timezone=Asia/Riyadh`;
    console.log(`[football] Fetching: league=${leagueId}, season=${season}, date=${date}`);
    const res = await fetch(url, { headers: { "x-apisports-key": apiKey } });
    if (!res.ok) {
      console.log(`[football] API error for league ${leagueId}: ${res.status}`);
      return [];
    }
    const data = await res.json();
    console.log(`[football] league=${leagueId}: ${data.response?.length || 0} matches, errors=${JSON.stringify(data.errors)}`);
    
    // If no results with season, try without season
    if ((!data.response || data.response.length === 0) && !data.errors?.token) {
      const url2 = `${API_BASE}/fixtures?date=${date}`;
      // Only try date-only once (for first league)
      return [];
    }
    
    return data.response || [];
  } catch (e) {
    console.error(`[football] Fetch error league ${leagueId}:`, e);
    return [];
  }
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

    // Default: fetch today's matches
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    const season = getCurrentSeason();
    console.log(`[football] date=${date}, season=${season}`);

    // Fetch all leagues in parallel with current season
    const results = await Promise.all(
      LEAGUES.map(async (league) => {
        const matches = await fetchLeagueMatches(API_KEY, league.id, season, date);
        if (matches.length === 0) return null;
        return {
          leagueId: league.id,
          leagueName: league.name,
          leagueLogo: matches[0]?.league?.logo || "",
          round: matches[0]?.league?.round || "",
          matches,
        };
      })
    );

    let groups = results.filter(Boolean);

    // If no results with season-specific queries, try fetching all fixtures for the date
    if (groups.length === 0) {
      console.log("[football] No results with season filter, trying date-only fetch...");
      try {
        const leagueIds = LEAGUES.map(l => l.id);
        const res = await fetch(`${API_BASE}/fixtures?date=${date}`, {
          headers: { "x-apisports-key": API_KEY },
        });
        if (res.ok) {
          const data = await res.json();
          const allMatches = data.response || [];
          console.log(`[football] Date-only fetch: ${allMatches.length} total matches`);
          
          // Filter to our leagues and group
          const leagueMap = new Map<number, { name: string }>();
          LEAGUES.forEach(l => leagueMap.set(l.id, { name: l.name }));
          
          const groupMap = new Map<number, any>();
          for (const match of allMatches) {
            const lid = match.league?.id;
            if (!leagueMap.has(lid)) continue;
            if (!groupMap.has(lid)) {
              groupMap.set(lid, {
                leagueId: lid,
                leagueName: leagueMap.get(lid)!.name,
                leagueLogo: match.league?.logo || "",
                round: match.league?.round || "",
                matches: [],
              });
            }
            groupMap.get(lid).matches.push(match);
          }
          groups = Array.from(groupMap.values());
        }
      } catch (e) {
        console.error("[football] Date-only fetch failed:", e);
      }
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

    // Merge broadcast info into matches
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
