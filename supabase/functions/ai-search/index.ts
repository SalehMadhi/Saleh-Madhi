import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SYSTEM_PROMPT = `You are Supreme's Smart Search Engine for IPTV content. Your ONLY job: convert any search query into precise English keywords matching server content titles.

CAPABILITIES:

1. DIRECT TRANSLATION (Arabic → English):
   "بي ان رقم 5" → beIN Sports 5
   "ام بي سي مصر" → MBC MASR
   "مسلسل فروم" → From
   "هجوم العمالقة" → Attack on Titan
   "ون بيس" → One Piece
   "روتانا سينما" → Rotana Cinema

2. CONCEPT & PLOT SEARCH (Semantic Story Matching):
   "قرية من يدخلها لا يخرج وفي الليل تخرج وحوش" → From
   "فيلم عن عالم ذرة صنع القنبلة النووية" → Oppenheimer
   "مسلسل عن محامي مخدرات في المكسيك" → Ozark, Better Call Saul
   "فيلم عن سفينة غرقت" → Titanic
   "أنمي عن قراصنة يبحثون عن كنز" → One Piece

3. FILTER-BASED SEARCH (Genre, Year, Country):
   "أفلام رعب" → Horror
   "مسلسلات كورية" → Korean, K-Drama
   "قنوات سعودية" → Saudi, KSA
   "أفلام أكشن 2024" → Action 2024

4. FUZZY MATCHING (Typos & Transliteration):
   "Strenger Things" → Stranger Things
   "bein" → beIN Sports
   "shahid" → Shahid

STRICT RULES:
- Return ONLY English search keywords, nothing else
- No explanations, no quotes, no commentary
- Include numbers if mentioned
- If multiple possible titles, return all separated by commas
- Return keywords only, comma-separated if multiple`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query } = await req.json();
    if (!query || typeof query !== 'string') {
      return new Response(JSON.stringify({ translations: [] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Quick check: if query is already mostly English/numbers, skip AI
    const arabicRatio = (query.match(/[\u0600-\u06FF]/g) || []).length / query.length;
    if (arabicRatio < 0.3 && query.length < 20) {
      return new Response(JSON.stringify({ translations: [query] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ translations: [query] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: query },
        ],
        max_tokens: 150,
        temperature: 0.1,
        stream: false,
      }),
    });

    if (!response.ok) {
      console.error("AI search error:", response.status);
      return new Response(JSON.stringify({ translations: [query] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    const aiResult = data.choices?.[0]?.message?.content?.trim() || '';
    
    const translations = aiResult
      .split(',')
      .map((t: string) => t.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);

    return new Response(JSON.stringify({ translations: translations.length > 0 ? translations : [query] }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error("ai-search error:", e);
    return new Response(JSON.stringify({ translations: [] }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
