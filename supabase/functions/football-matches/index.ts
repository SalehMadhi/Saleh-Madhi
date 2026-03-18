import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const API_BASE = "https://v3.football.api-sports.io";

// ── Arabic league names ──
const LEAGUE_NAMES: Record<number, string> = {
  307: "دوري روشن السعودي",
  504: "كأس الملك السعودي",
  301: "دوري ADNOC الإماراتي",
  305: "دوري نجوم قطر",
  17: "دوري أبطال آسيا للنخبة",
  2: "دوري أبطال أوروبا",
  3: "الدوري الأوروبي",
  39: "الدوري الإنجليزي الممتاز",
  140: "الدوري الإسباني",
  135: "الدوري الإيطالي",
  78: "الدوري الألماني",
  61: "الدوري الفرنسي",
  848: "دوري المؤتمر الأوروبي",
  531: "الدوري الأوروبي الممتاز",
  253: "الدوري التركي الممتاز",
  233: "الدوري المصري الممتاز",
  40: "الدوري الإنجليزي الأول",
  41: "الدوري الإنجليزي الثاني",
  42: "الدوري الإنجليزي الثالث",
  45: "كأس الاتحاد الإنجليزي",
  48: "كأس الرابطة الإنجليزية",
  94: "الدوري البرتغالي",
  88: "الدوري الهولندي",
  144: "الدوري البلجيكي",
  203: "الدوري التركي",
  197: "الدوري اليوناني",
  179: "الدوري الاسكتلندي",
  71: "الدوري البرازيلي",
  128: "الدوري الأرجنتيني",
  13: "كوبا ليبرتادوريس",
  11: "كوبا سودامريكانا",
  1: "كأس العالم",
  4: "بطولة أوروبا",
  9: "كوبا أمريكا",
  29: "كأس أمم أفريقيا",
  15: "كأس آسيا",
};

// ── Arabic team names ──
const TEAM_NAMES: Record<string, string> = {
  "Arsenal": "آرسنال", "Aston Villa": "أستون فيلا", "Bournemouth": "بورنموث",
  "Brentford": "برينتفورد", "Brighton": "برايتون", "Chelsea": "تشيلسي",
  "Crystal Palace": "كريستال بالاس", "Everton": "إيفرتون", "Fulham": "فولهام",
  "Ipswich": "إيبسويتش تاون", "Leicester": "ليستر سيتي", "Liverpool": "ليفربول",
  "Manchester City": "مانشستر سيتي", "Manchester United": "مانشستر يونايتد",
  "Newcastle": "نيوكاسل يونايتد", "Nottingham Forest": "نوتنغهام فورست",
  "Southampton": "ساوثهامبتون", "Tottenham": "توتنهام", "West Ham": "وست هام",
  "Wolves": "وولفرهامبتون",
  "Real Madrid": "ريال مدريد", "Barcelona": "برشلونة", "Atletico Madrid": "أتلتيكو مدريد",
  "Sevilla": "إشبيلية", "Real Sociedad": "ريال سوسيداد", "Real Betis": "ريال بيتيس",
  "Villarreal": "فياريال", "Athletic Club": "أتلتيك بلباو", "Valencia": "فالنسيا",
  "Girona": "جيرونا", "Mallorca": "ريال مايوركا", "Osasuna": "أوساسونا",
  "Getafe": "خيتافي", "Celta Vigo": "سيلتا فيغو", "Alaves": "ديبورتيفو ألافيس",
  "Las Palmas": "لاس بالماس", "Rayo Vallecano": "رايو فاليكانو", "Espanyol": "إسبانيول",
  "Leganes": "ليغانيس", "Valladolid": "بلد الوليد",
  "Napoli": "نابولي", "Inter": "إنتر ميلان", "AC Milan": "إيه سي ميلان",
  "Juventus": "يوفنتوس", "Atalanta": "أتالانتا", "Lazio": "لاتسيو",
  "AS Roma": "روما", "Fiorentina": "فيورنتينا", "Bologna": "بولونيا",
  "Torino": "تورينو", "Udinese": "أودينيزي", "Lecce": "ليتشي",
  "Cagliari": "كالياري", "Empoli": "إمبولي", "Genoa": "جنوى",
  "Hellas Verona": "هيلاس فيرونا", "Salernitana": "ساليرنيتانا", "Sassuolo": "ساسولو",
  "Frosinone": "فروسينوني", "Parma": "بارما", "Venezia": "فينيزيا",
  "Monza": "مونزا", "Como": "كومو",
  "Bayern Munich": "بايرن ميونخ", "Borussia Dortmund": "بوروسيا دورتموند",
  "Bayer Leverkusen": "باير ليفركوزن", "RB Leipzig": "آر بي لايبزيغ",
  "Stuttgart": "شتوتغارت", "Eintracht Frankfurt": "آينتراخت فرانكفورت",
  "Wolfsburg": "فولفسبورغ", "Freiburg": "فرايبورغ", "Hoffenheim": "هوفنهايم",
  "Union Berlin": "أونيون برلين", "Werder Bremen": "فيردر بريمن",
  "Mainz 05": "ماينتس", "Augsburg": "أوغسبورغ",
  "Borussia Monchengladbach": "مونشنغلادباخ", "Heidenheim": "هايدنهايم",
  "St. Pauli": "سانت باولي", "Holstein Kiel": "هولشتاين كيل",
  "Paris Saint Germain": "باريس سان جيرمان", "Monaco": "موناكو",
  "Marseille": "أولمبيك مارسيليا", "Lyon": "أولمبيك ليون", "Lille": "ليل",
  "Rennes": "رين", "Lens": "لانس", "Nice": "نيس", "Strasbourg": "ستراسبورغ",
  "Brest": "بريست", "Toulouse": "تولوز", "Montpellier": "مونبلييه",
  "Nantes": "نانت", "Le Havre": "لوهافر", "Saint Etienne": "سانت إتيان",
  "Auxerre": "أوكسير", "Angers": "أنجيه",
  "Benfica": "بنفيكا", "FC Porto": "بورتو", "Sporting CP": "سبورتينغ لشبونة",
  "SC Braga": "سبورتينغ براغا",
  "Ajax": "أياكس", "Feyenoord": "فينورد", "PSV Eindhoven": "آيندهوفن",
  "Al Hilal": "الهلال", "Al-Hilal Saudi FC": "الهلال", "Al Ahli": "الأهلي", "Al-Ahli Jeddah": "الأهلي",
  "Al Nassr": "النصر", "Al-Nassr FC": "النصر",
  "Al Ittihad": "الاتحاد", "Al-Ittihad FC": "الاتحاد", "Al Shabab": "الشباب", "Al Fateh": "الفتح",
  "Al Taawoun": "التعاون", "Al Raed": "الرائد", "Al Khaleej": "الخليج",
  "Damac FC": "ضمك", "Al Fayha": "الفيحاء", "Al Riyadh": "الرياض",
  "Al Ettifaq": "الاتفاق", "Al Akhdoud": "الأخدود", "Al Wehda": "الوحدة",
  "Al Qadisiya": "القادسية", "Al Orobah": "العروبة", "Al Kholood": "الخلود",
  "Al Duhail": "الدحيل", "Al Sadd": "السد", "Al Rayyan": "الريان", "Al Gharafa": "الغرافة",
  "Al Arabi": "العربي", "Al Wakrah": "الوكرة", "Al Sailiya": "السيلية", "Qatar SC": "نادي قطر",
  "Al Shamal": "الشمال", "Umm Salal": "أم صلال", "Al Ahli Doha": "الأهلي الدوحة",
  "Al Ain": "العين", "Al Wahda": "الوحدة", "Shabab Al Ahli": "شباب الأهلي",
  "Al Jazira": "الجزيرة", "Sharjah FC": "الشارقة", "Bani Yas": "بني ياس",
  "Ajman Club": "عجمان", "Al Wasl": "الوصل", "Emirates Club": "الإمارات",
  "Hatta": "حتا", "Khor Fakkan": "خورفكان", "Al Dhafra": "الظفرة",
  "Galatasaray": "غلطة سراي", "Fenerbahce": "فنربخشة", "Besiktas": "بشيكتاش",
  "Trabzonspor": "طرابزون سبور",
  "Celtic": "سيلتك", "Rangers": "رينجرز", "Porto": "بورتو",
};

const ALLOWED_LEAGUES = new Set([
  307, 504, 301, 305, 17,
  39, 40, 45, 48, 140, 135, 78, 61,
  2, 3, 848,
  94, 88, 144, 203, 253, 179, 233,
  1, 4, 9, 29, 15,
]);

const LEAGUE_PRIORITY: Record<number, number> = {
  307: 1, 504: 2, 301: 3, 305: 4, 17: 5,
  2: 6, 3: 7, 848: 8,
  39: 9, 140: 10, 135: 11, 78: 12, 61: 13,
  233: 14, 253: 15, 94: 16, 88: 17, 1: 18, 4: 19,
};

const ROUND_TRANSLATIONS: Record<string, string> = {
  "Regular Season": "الجولة",
  "Round of 16": "دور الـ 16",
  "Quarter-finals": "ربع النهائي",
  "Semi-finals": "نصف النهائي",
  "Final": "النهائي",
  "1st Round": "الدور الأول", "2nd Round": "الدور الثاني",
  "3rd Round": "الدور الثالث", "4th Round": "الدور الرابع",
  "5th Round": "الدور الخامس", "6th Round": "الدور السادس",
  "Preliminary Round": "الدور التمهيدي",
  "Qualifying Round": "دور التأهيل",
  "Play-offs": "الملحق",
  "Group Stage": "دور المجموعات",
  "Group A": "المجموعة A", "Group B": "المجموعة B",
  "Group C": "المجموعة C", "Group D": "المجموعة D",
  "Group E": "المجموعة E", "Group F": "المجموعة F",
  "Group G": "المجموعة G", "Group H": "المجموعة H",
  "1st Qualifying Round": "الدور التأهيلي الأول",
  "2nd Qualifying Round": "الدور التأهيلي الثاني",
  "3rd Qualifying Round": "الدور التأهيلي الثالث",
  "League Stage": "مرحلة الدوري",
  "Knockout Round Play-offs": "ملحق خروج المغلوب",
};

function translateRound(round: string): string {
  const regMatch = round.match(/^Regular Season - (\d+)$/);
  if (regMatch) return `الجولة ${regMatch[1]}`;
  if (ROUND_TRANSLATIONS[round]) return ROUND_TRANSLATIONS[round];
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

// ── Cached AI transliteration with DB persistence ──
async function transliterateNames(
  names: string[],
  supabase: any
): Promise<Record<string, string>> {
  if (names.length === 0) return {};

  // 1. Check DB cache first
  const { data: cached } = await supabase
    .from("name_translations")
    .select("original_name, arabic_name")
    .in("original_name", names);

  const result: Record<string, string> = {};
  const cachedSet = new Set<string>();
  for (const row of (cached || [])) {
    result[row.original_name] = row.arabic_name;
    cachedSet.add(row.original_name);
  }

  // 2. Find uncached names
  const uncached = names.filter(n => !cachedSet.has(n));
  if (uncached.length === 0) return result;

  // 3. Call AI for uncached names
  try {
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableKey) return result;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${lovableKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [{
          role: "user",
          content: `Transliterate these football player/coach names to Arabic. Return ONLY valid JSON object mapping English name to Arabic transliteration. No explanation.\n\n${JSON.stringify(uncached)}`
        }],
      }),
    });

    if (aiRes.ok) {
      const aiData = await aiRes.json();
      const content = aiData.choices?.[0]?.message?.content || "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const aiMap = JSON.parse(jsonMatch[0]);
        // Save to DB cache (fire and forget)
        const rows = Object.entries(aiMap).map(([original_name, arabic_name]) => ({
          original_name,
          arabic_name: arabic_name as string,
        }));
        if (rows.length > 0) {
          supabase
            .from("name_translations")
            .upsert(rows, { onConflict: "original_name", ignoreDuplicates: true })
            .then(() => {})
            .catch(() => {});
        }
        Object.assign(result, aiMap);
      }
    }
  } catch (e) {
    console.error("[football] AI transliteration error:", e);
  }

  return result;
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

    // Debug: lookup leagues by country
    if (action === "lookup_leagues") {
      const country = url.searchParams.get("country");
      const search = url.searchParams.get("search");
      const apiKey = Deno.env.get("FOOTBALL_API_KEY");
      let apiUrl = `${API_BASE}/leagues`;
      if (country) apiUrl += `?country=${encodeURIComponent(country)}`;
      else if (search) apiUrl += `?search=${encodeURIComponent(search)}`;
      const res = await fetch(apiUrl, {
        headers: { "x-apisports-key": apiKey! },
      });
      const data = await res.json();
      // Return only id + name for brevity
      const summary = (data.response || []).map((r: any) => ({
        id: r.league?.id,
        name: r.league?.name,
        type: r.league?.type,
        country: r.country?.name,
        currentSeason: r.seasons?.find((s: any) => s.current)?.year,
      }));
      return new Response(JSON.stringify({ results: summary }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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

      // Collect all names for translation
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

      // Transliterate using cached DB + AI
      const namesList = Array.from(allNames).filter(n => n && !/[\u0600-\u06FF]/.test(n));
      const nameMap = await transliterateNames(namesList, supabase);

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

    // ── Fetch matches from API-Football ──
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    const apiKey = Deno.env.get("FOOTBALL_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ groups: [], date, error: "API key missing" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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
    if (data.errors && Object.keys(data.errors).length > 0) {
      return new Response(JSON.stringify({ groups: [], date, error: JSON.stringify(data.errors) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fixtures = data.response || [];
    const groupMap = new Map<number, any>();
    for (const f of fixtures) {
      const leagueId = f.league?.id || 0;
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
          home: { id: f.teams?.home?.id || 0, name: translateTeam(f.teams?.home?.name || ""), logo: f.teams?.home?.logo || "" },
          away: { id: f.teams?.away?.id || 0, name: translateTeam(f.teams?.away?.name || ""), logo: f.teams?.away?.logo || "" },
        },
        goals: { home: f.goals?.home ?? null, away: f.goals?.away ?? null },
      };

      if (!groupMap.has(leagueId)) {
        groupMap.set(leagueId, {
          leagueId, leagueName: match.league.name, leagueLogo: match.league.logo,
          round: match.league.round, matches: [],
        });
      }
      groupMap.get(leagueId).matches.push(match);
    }

    const groups = Array.from(groupMap.values())
      .sort((a, b) => getLeaguePriority(a.leagueId) - getLeaguePriority(b.leagueId));

    // Merge broadcast overrides
    const { data: broadcasts } = await supabase
      .from("match_broadcasts").select("*").eq("match_date", date);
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
