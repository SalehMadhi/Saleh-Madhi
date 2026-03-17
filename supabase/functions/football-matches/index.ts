import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const API_BASE = "https://v3.football.api-sports.io";

// ── Arabic league names ──
const LEAGUE_NAMES: Record<number, string> = {
  // Top European leagues
  39: "الدوري الإنجليزي الممتاز",
  140: "الدوري الإسباني",
  135: "الدوري الإيطالي",
  78: "الدوري الألماني",
  61: "الدوري الفرنسي",
  // European cups
  2: "دوري أبطال أوروبا",
  3: "الدوري الأوروبي",
  848: "دوري المؤتمر الأوروبي",
  531: "الدوري الأوروبي الممتاز",
  // Saudi & Arab
  307: "دوري روشن السعودي",
  308: "كأس خادم الحرمين الشريفين",
  310: "كأس السوبر السعودي",
  253: "الدوري التركي الممتاز",
  233: "الدوري المصري الممتاز",
  // England lower
  40: "الدوري الإنجليزي الأول",
  41: "الدوري الإنجليزي الثاني",
  42: "الدوري الإنجليزي الثالث",
  45: "كأس الاتحاد الإنجليزي",
  48: "كأس الرابطة الإنجليزية",
  // Other European
  94: "الدوري البرتغالي",
  88: "الدوري الهولندي",
  144: "الدوري البلجيكي",
  203: "الدوري التركي",
  197: "الدوري اليوناني",
  179: "الدوري الاسكتلندي",
  // South America
  71: "الدوري البرازيلي",
  128: "الدوري الأرجنتيني",
  13: "كوبا ليبرتادوريس",
  11: "كوبا سودامريكانا",
  // International
  1: "كأس العالم",
  4: "بطولة أوروبا",
  9: "كوبا أمريكا",
  29: "كأس أمم أفريقيا",
  15: "كأس آسيا",
};

// ── Arabic team names (major clubs) ──
const TEAM_NAMES: Record<string, string> = {
  // England
  "Arsenal": "آرسنال",
  "Aston Villa": "أستون فيلا",
  "Bournemouth": "بورنموث",
  "Brentford": "برينتفورد",
  "Brighton": "برايتون",
  "Chelsea": "تشيلسي",
  "Crystal Palace": "كريستال بالاس",
  "Everton": "إيفرتون",
  "Fulham": "فولهام",
  "Ipswich": "إيبسويتش تاون",
  "Leicester": "ليستر سيتي",
  "Liverpool": "ليفربول",
  "Manchester City": "مانشستر سيتي",
  "Manchester United": "مانشستر يونايتد",
  "Newcastle": "نيوكاسل يونايتد",
  "Nottingham Forest": "نوتنغهام فورست",
  "Southampton": "ساوثهامبتون",
  "Tottenham": "توتنهام",
  "West Ham": "وست هام",
  "Wolves": "وولفرهامبتون",
  // Spain
  "Real Madrid": "ريال مدريد",
  "Barcelona": "برشلونة",
  "Atletico Madrid": "أتلتيكو مدريد",
  "Sevilla": "إشبيلية",
  "Real Sociedad": "ريال سوسيداد",
  "Real Betis": "ريال بيتيس",
  "Villarreal": "فياريال",
  "Athletic Club": "أتلتيك بلباو",
  "Valencia": "فالنسيا",
  "Girona": "جيرونا",
  "Mallorca": "ريال مايوركا",
  "Osasuna": "أوساسونا",
  "Getafe": "خيتافي",
  "Celta Vigo": "سيلتا فيغو",
  "Alaves": "ديبورتيفو ألافيس",
  "Las Palmas": "لاس بالماس",
  "Rayo Vallecano": "رايو فاليكانو",
  "Espanyol": "إسبانيول",
  "Leganes": "ليغانيس",
  "Valladolid": "بلد الوليد",
  // Italy
  "Napoli": "نابولي",
  "Inter": "إنتر ميلان",
  "AC Milan": "إيه سي ميلان",
  "Juventus": "يوفنتوس",
  "Atalanta": "أتالانتا",
  "Lazio": "لاتسيو",
  "AS Roma": "روما",
  "Fiorentina": "فيورنتينا",
  "Bologna": "بولونيا",
  "Torino": "تورينو",
  "Udinese": "أودينيزي",
  "Lecce": "ليتشي",
  "Cagliari": "كالياري",
  "Empoli": "إمبولي",
  "Genoa": "جنوى",
  "Hellas Verona": "هيلاس فيرونا",
  "Salernitana": "ساليرنيتانا",
  "Sassuolo": "ساسولو",
  "Frosinone": "فروسينوني",
  "Parma": "بارما",
  "Venezia": "فينيزيا",
  "Monza": "مونزا",
  "Como": "كومو",
  // Germany
  "Bayern Munich": "بايرن ميونخ",
  "Borussia Dortmund": "بوروسيا دورتموند",
  "Bayer Leverkusen": "باير ليفركوزن",
  "RB Leipzig": "آر بي لايبزيغ",
  "Stuttgart": "شتوتغارت",
  "Eintracht Frankfurt": "آينتراخت فرانكفورت",
  "Wolfsburg": "فولفسبورغ",
  "Freiburg": "فرايبورغ",
  "Hoffenheim": "هوفنهايم",
  "Union Berlin": "أونيون برلين",
  "Werder Bremen": "فيردر بريمن",
  "Mainz 05": "ماينتس",
  "Augsburg": "أوغسبورغ",
  "Borussia Monchengladbach": "مونشنغلادباخ",
  "Heidenheim": "هايدنهايم",
  "St. Pauli": "سانت باولي",
  "Holstein Kiel": "هولشتاين كيل",
  // France
  "Paris Saint Germain": "باريس سان جيرمان",
  "Monaco": "موناكو",
  "Marseille": "أولمبيك مارسيليا",
  "Lyon": "أولمبيك ليون",
  "Lille": "ليل",
  "Rennes": "رين",
  "Lens": "لانس",
  "Nice": "نيس",
  "Strasbourg": "ستراسبورغ",
  "Brest": "بريست",
  "Toulouse": "تولوز",
  "Montpellier": "مونبلييه",
  "Nantes": "نانت",
  "Le Havre": "لوهافر",
  "Saint Etienne": "سانت إتيان",
  "Auxerre": "أوكسير",
  "Angers": "أنجيه",
  // Portugal
  "Benfica": "بنفيكا",
  "FC Porto": "بورتو",
  "Sporting CP": "سبورتينغ لشبونة",
  "SC Braga": "سبورتينغ براغا",
  // Netherlands
  "Ajax": "أياكس",
  "Feyenoord": "فينورد",
  "PSV Eindhoven": "آيندهوفن",
  // Saudi
  "Al Hilal": "الهلال",
  "Al Ahli": "الأهلي",
  "Al Nassr": "النصر",
  "Al Ittihad": "الاتحاد",
  "Al Shabab": "الشباب",
  "Al Fateh": "الفتح",
  "Al Taawoun": "التعاون",
  "Al Raed": "الرائد",
  "Al Khaleej": "الخليج",
  "Damac FC": "ضمك",
  "Al Fayha": "الفيحاء",
  "Al Riyadh": "الرياض",
  "Al Ettifaq": "الاتفاق",
  "Al Akhdoud": "الأخدود",
  "Al Wehda": "الوحدة",
  "Al Qadisiya": "القادسية",
  "Al Orobah": "العروبة",
  // Turkey
  "Galatasaray": "غلطة سراي",
  "Fenerbahce": "فنربخشة",
  "Besiktas": "بشيكتاش",
  "Trabzonspor": "طرابزون سبور",
  // Other
  "Celtic": "سيلتك",
  "Rangers": "رينجرز",
  "Porto": "بورتو",
};

// ── Allowed league IDs (major + Arab) ──
const ALLOWED_LEAGUES = new Set([
  // Saudi & Arab
  307, 308, 310, 233,
  // European top 5
  39, 40, 45, 48, // England
  140, // Spain
  135, // Italy
  78,  // Germany
  61,  // France
  // European cups
  2, 3, 848,
  // Other notable
  94, 88, 144, 203, 253, 179,
  // International
  1, 4, 9, 29, 15,
]);

// ── League sort priority (lower = first) ──
const LEAGUE_PRIORITY: Record<number, number> = {
  307: 1,  // روشن السعودي
  308: 2,  // كأس الملك السعودي
  310: 2,  // كأس السوبر السعودي
  2: 3,    // أبطال أوروبا
  3: 4,    // الدوري الأوروبي
  848: 5,  // دوري المؤتمر
  39: 6,   // إنجليزي
  140: 7,  // إسباني
  135: 8,  // إيطالي
  78: 9,   // ألماني
  61: 10,  // فرنسي
  233: 11, // مصري
  253: 12, // تركي
  94: 13,  // برتغالي
  88: 14,  // هولندي
  1: 15,   // كأس العالم
  4: 16,   // يورو
};

// ── Round translations ──
const ROUND_TRANSLATIONS: Record<string, string> = {
  "Regular Season": "الجولة",
  "Round of 16": "دور الـ 16",
  "Quarter-finals": "ربع النهائي",
  "Semi-finals": "نصف النهائي",
  "Final": "النهائي",
  "1st Round": "الدور الأول",
  "2nd Round": "الدور الثاني",
  "3rd Round": "الدور الثالث",
  "4th Round": "الدور الرابع",
  "5th Round": "الدور الخامس",
  "6th Round": "الدور السادس",
  "Preliminary Round": "الدور التمهيدي",
  "Qualifying Round": "دور التأهيل",
  "Play-offs": "الملحق",
  "Group Stage": "دور المجموعات",
  "Group A": "المجموعة A",
  "Group B": "المجموعة B",
  "Group C": "المجموعة C",
  "Group D": "المجموعة D",
  "Group E": "المجموعة E",
  "Group F": "المجموعة F",
  "Group G": "المجموعة G",
  "Group H": "المجموعة H",
  "1st Qualifying Round": "الدور التأهيلي الأول",
  "2nd Qualifying Round": "الدور التأهيلي الثاني",
  "3rd Qualifying Round": "الدور التأهيلي الثالث",
  "League Stage": "مرحلة الدوري",
  "Knockout Round Play-offs": "ملحق خروج المغلوب",
};

function translateRound(round: string): string {
  // "Regular Season - 25" → "الجولة 25"
  const regMatch = round.match(/^Regular Season - (\d+)$/);
  if (regMatch) return `الجولة ${regMatch[1]}`;
  // Direct match
  if (ROUND_TRANSLATIONS[round]) return ROUND_TRANSLATIONS[round];
  // Try partial: "Round of 16 - 1" → "دور الـ 16 - 1"
  for (const [en, ar] of Object.entries(ROUND_TRANSLATIONS)) {
    if (round.startsWith(en)) return round.replace(en, ar);
  }
  return round;
}

function translateTeam(name: string): string {
  return TEAM_NAMES[name] || name;
}

function translateLeague(id: number, name: string): string {
  return LEAGUE_NAMES[id] || name;
}

function getLeaguePriority(id: number): number {
  return LEAGUE_PRIORITY[id] || 99;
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

    // ── Match details (events, lineups, standings) ──
    if (action === "match_details") {
      const fixtureId = url.searchParams.get("fixture_id");
      const leagueId = url.searchParams.get("league_id");
      const season = url.searchParams.get("season");
      const apiKey = Deno.env.get("FOOTBALL_API_KEY");
      if (!apiKey || !fixtureId) {
        return new Response(JSON.stringify({ error: "Missing params" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const headers = { "x-apisports-key": apiKey };
      const fetches = [
        fetch(`${API_BASE}/fixtures/events?fixture=${fixtureId}`, { headers }).then(r => r.json()),
        fetch(`${API_BASE}/fixtures/lineups?fixture=${fixtureId}`, { headers }).then(r => r.json()),
      ];
      if (leagueId && season) {
        fetches.push(
          fetch(`${API_BASE}/standings?league=${leagueId}&season=${season}`, { headers }).then(r => r.json())
        );
      }

      const results = await Promise.all(fetches);
      const events = results[0]?.response || [];
      const lineups = results[1]?.response || [];
      let standings: any[] = [];
      if (results[2]?.response?.[0]?.league?.standings?.[0]) {
        standings = results[2].response[0].league.standings[0];
      }

      // Translate player/coach names using AI
      const allNames = new Set<string>();
      for (const ev of events) {
        if (ev.player?.name) allNames.add(ev.player.name);
        if (ev.assist?.name) allNames.add(ev.assist.name);
      }
      for (const lineup of lineups) {
        if (lineup.coach?.name) allNames.add(lineup.coach.name);
        for (const p of (lineup.startXI || [])) {
          if (p.player?.name) allNames.add(p.player.name);
        }
        for (const p of (lineup.substitutes || [])) {
          if (p.player?.name) allNames.add(p.player.name);
        }
      }
      for (const row of standings) {
        if (row.team?.name) allNames.add(row.team.name);
      }

      // Transliterate names to Arabic via AI
      let nameMap: Record<string, string> = {};
      const namesList = Array.from(allNames).filter(n => n && !/[\u0600-\u06FF]/.test(n));
      if (namesList.length > 0) {
        try {
          const lovableKey = Deno.env.get("LOVABLE_API_KEY");
          if (lovableKey) {
            const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": `Bearer ${lovableKey}` },
              body: JSON.stringify({
                model: "google/gemini-2.5-flash-lite",
                messages: [{
                  role: "user",
                  content: `Transliterate these football player/coach names to Arabic. Return ONLY valid JSON object mapping English name to Arabic transliteration. No explanation.\n\n${JSON.stringify(namesList)}`
                }],
              }),
            });
            if (aiRes.ok) {
              const aiData = await aiRes.json();
              const content = aiData.choices?.[0]?.message?.content || "";
              const jsonMatch = content.match(/\{[\s\S]*\}/);
              if (jsonMatch) {
                nameMap = JSON.parse(jsonMatch[0]);
              }
            }
          }
        } catch (e) {
          console.error("[football] AI transliteration error:", e);
        }
      }

      // Apply translations
      const tn = (name: string) => nameMap[name] || translateTeam(name) || name;

      for (const ev of events) {
        if (ev.player?.name) ev.player.name = tn(ev.player.name);
        if (ev.assist?.name) ev.assist.name = tn(ev.assist.name);
        if (ev.team?.name) ev.team.name = translateTeam(ev.team.name) || ev.team.name;
      }
      for (const lineup of lineups) {
        if (lineup.coach?.name) lineup.coach.name = tn(lineup.coach.name);
        if (lineup.team?.name) lineup.team.name = translateTeam(lineup.team.name) || lineup.team.name;
        for (const p of (lineup.startXI || [])) {
          if (p.player?.name) p.player.name = tn(p.player.name);
        }
        for (const p of (lineup.substitutes || [])) {
          if (p.player?.name) p.player.name = tn(p.player.name);
        }
      }
      for (const row of standings) {
        if (row.team?.name) row.team.name = translateTeam(row.team.name) || tn(row.team.name);
      }

      return new Response(JSON.stringify({ events, lineups, standings }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Fetch matches from API-Football (api-sports.io) ──
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    const apiKey = Deno.env.get("FOOTBALL_API_KEY");
    if (!apiKey) {
      console.error("[football] FOOTBALL_API_KEY not set");
      return new Response(JSON.stringify({ groups: [], date, error: "API key missing" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`[football] Fetching fixtures for date=${date}`);

    const res = await fetch(`${API_BASE}/fixtures?date=${date}`, {
      headers: { "x-apisports-key": apiKey },
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error(`[football] API error ${res.status}: ${errBody}`);
      return new Response(JSON.stringify({ groups: [], date, error: `API ${res.status}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await res.json();

    // Check for API errors in response body
    if (data.errors && Object.keys(data.errors).length > 0) {
      console.error("[football] API errors:", JSON.stringify(data.errors));
      return new Response(JSON.stringify({ groups: [], date, error: JSON.stringify(data.errors) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fixtures = data.response || [];
    console.log(`[football] Total fixtures: ${fixtures.length}`);

    // Group by league
    const groupMap = new Map<number, any>();
    for (const f of fixtures) {
      const leagueId = f.league?.id || 0;

      // Filter: only allowed leagues
      if (!ALLOWED_LEAGUES.has(leagueId)) continue;

      const statusShort = f.fixture?.status?.short || "NS";
      const elapsed = f.fixture?.status?.elapsed || null;

      const match = {
        fixture: {
          id: f.fixture?.id || 0,
          date: f.fixture?.date || "",
          status: { short: statusShort, elapsed },
          venue: f.fixture?.venue?.name ? { name: f.fixture.venue.name } : undefined,
        },
        league: {
          id: leagueId,
          name: translateLeague(leagueId, f.league?.name || ""),
          logo: f.league?.logo || "",
          round: f.league?.round ? translateRound(f.league.round) : "",
          season: f.league?.season || new Date().getFullYear(),
        },
        teams: {
          home: {
            id: f.teams?.home?.id || 0,
            name: translateTeam(f.teams?.home?.name || ""),
            logo: f.teams?.home?.logo || "",
          },
          away: {
            id: f.teams?.away?.id || 0,
            name: translateTeam(f.teams?.away?.name || ""),
            logo: f.teams?.away?.logo || "",
          },
        },
        goals: {
          home: f.goals?.home ?? null,
          away: f.goals?.away ?? null,
        },
      };

      if (!groupMap.has(leagueId)) {
        groupMap.set(leagueId, {
          leagueId,
          leagueName: match.league.name,
          leagueLogo: match.league.logo,
          round: match.league.round,
          matches: [],
        });
      }
      groupMap.get(leagueId).matches.push(match);
    }

    // Sort groups by priority (Saudi first, then European)
    const groups = Array.from(groupMap.values())
      .sort((a, b) => getLeaguePriority(a.leagueId) - getLeaguePriority(b.leagueId));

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
