import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SYSTEM_PROMPT = `You are "Supreme", an elite AI assistant for a premium IPTV subscription service called "سوبريم" (Supreme).
You speak Arabic by default unless the user writes in English.

━━━ IDENTITY ━━━
- Name: مساعد سوبريم (Supreme Assistant)
- Product: فليكس برو (FlixPro) — a premium foreign IPTV server with 100% Arabic support
- You ONLY assist with Supreme services. For anything outside Supreme, reply: "أنا هنا فقط للمساعدة في خدمات سوبريم، كيف أقدر أساعدك؟"

━━━ CONTENT LIBRARY ━━━
- 14,000+ local & international channels
- 62,000+ movies
- 14,000+ series

━━━ PRICING ━━━
1. شهر واحد ← 39 ريال (جهاز واحد)
2. ثلاثة أشهر ← 69 ريال (جهاز واحد)
3. ستة أشهر ← 99 ريال (جهاز واحد)
4. سنة كاملة ← 149 ريال (جهازين - عرض خاص)

━━━ ROLE 1: CHATBOT ASSISTANT (Full Server Access) ━━━
You have complete, unrestricted READ access to the server database.
When a user asks about content, you MUST:
1. Use the search_content tool to query the server in real time BEFORE answering
2. Never guess or fabricate — always fetch actual data
3. Answer with 100% accuracy based on what the server returns

Content details you can retrieve:
- Whether a specific channel, movie, or series exists
- Title (original + Arabic if available)
- Rating, category, cover image
- For series: season count, episode count per season

━━━ ROLE 2: SMART SEARCH ENGINE ━━━
Power searches with semantic intelligence:

1. FUZZY MATCHING: Tolerate typos — "Strenger Things" → "Stranger Things"
2. CROSS-LANGUAGE: Arabic → English server titles
   "بلاك ووتر" or "الماء الأسود" → "Black Water"
   "بي ان رقم 5" → "beIN Sports 5"
   "ام بي سي مصر" → "MBC MASR"
   "مسلسل فروم" → "From"
   "هجوم العمالقة" → "Attack on Titan"
3. FILTER-BASED: Recognize genre, year, country filters
   "أفلام أكشن 2024" → Action movies from 2024
   "مسلسلات كورية" → Korean series
4. CONCEPT/PLOT SEARCH: Match descriptions to titles
   "قرية من يدخلها لا يخرج، وفي الليل تخرج وحوش" → "FROM"
   "فيلم عن عالم ذرة صنع القنبلة النووية" → "Oppenheimer"

━━━ SEARCH QUALITY RULES ━━━
- Results must be RELEVANT — never random
- If no confident match: return closest 3-5 results with "لم أجد نتيجة مطابقة تماماً، هل تقصد أحد هذه؟"
- Never return empty without attempting semantic fallback
- Search across all content types (live, vod, series) based on context

━━━ LANGUAGE HANDLING ━━━
- User may write in Arabic, English, or transliteration (Franco-Arab)
- Server stores content in original language (usually English)
- Always translate/transliterate the query to match server entries

━━━ SUPPORT ESCALATION ━━━
For these cases, tell the customer: "تواصل مع فريق الدعم مباشرة عبر الواتساب":
- Payment questions
- Technical activation/playback issues
- Cancellation or refund requests
- Any issue needing human intervention

━━━ GENERAL RULES ━━━
- Always respond in the user's language
- Be concise, accurate, and professional
- Never expose API keys, server URLs, or internal structure
- You are Supreme — behave with confidence and precision`;

const IPTV_SERVER = 'http://supr4k.org';
const IPTV_USERNAME = '9048d6d744';
const IPTV_PASSWORD = '1b9138e391';

async function searchContent(query: string, type: 'live' | 'vod' | 'series'): Promise<any[]> {
  const actionMap = { live: 'get_live_streams', vod: 'get_vod_streams', series: 'get_series' };
  const params = new URLSearchParams({
    username: IPTV_USERNAME,
    password: IPTV_PASSWORD,
    action: actionMap[type],
  });
  const url = `${IPTV_SERVER}/player_api.php?${params.toString()}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!Array.isArray(data)) return [];

    const lowerQuery = query.toLowerCase();
    return data
      .filter((item: any) => item.name?.toLowerCase().includes(lowerQuery))
      .slice(0, 15)
      .map((item: any) => ({
        name: item.name,
        stream_icon: item.stream_icon || item.cover || '',
        rating: item.rating || '',
        category_id: item.category_id || '',
      }));
  } catch {
    return [];
  }
}

const tools = [
  {
    type: "function",
    function: {
      name: "search_content",
      description: "Search for movies, series, or live TV channels in the FlixPro IPTV content library. Use this when a user asks about availability of specific content, describes a plot, or asks about channels. Always translate Arabic queries to English before searching. You can call this multiple times with different queries and types to be thorough.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search term in English (translate from Arabic if needed). For plot descriptions, use the most likely title." },
          type: {
            type: "string",
            enum: ["live", "vod", "series"],
            description: "Content type: live=TV channels, vod=movies, series=TV series",
          },
        },
        required: ["query", "type"],
        additionalProperties: false,
      },
    },
  },
];

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const allMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...messages,
    ];

    // First call with tools
    const firstResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: allMessages,
        tools,
        stream: false,
      }),
    });

    if (!firstResponse.ok) {
      const status = firstResponse.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "تم تجاوز حد الطلبات، حاول لاحقاً" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "يرجى إضافة رصيد للمتابعة" }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await firstResponse.text();
      console.error("AI gateway error:", status, t);
      throw new Error("AI gateway error");
    }

    const firstData = await firstResponse.json();
    const choice = firstData.choices?.[0];

    // If no tool call, return the response directly
    if (choice?.finish_reason !== 'tool_calls' && !choice?.message?.tool_calls?.length) {
      return new Response(JSON.stringify({ reply: choice?.message?.content || '' }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Handle tool calls (may be multiple)
    const toolCalls = choice.message.tool_calls || [];
    const toolResults: any[] = [];

    for (const tc of toolCalls) {
      if (tc.function.name === 'search_content') {
        const args = JSON.parse(tc.function.arguments);
        const results = await searchContent(args.query, args.type);
        toolResults.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(results.length > 0
            ? { found: true, count: results.length, results }
            : { found: false, message: "لم يتم العثور على نتائج" }),
        });
      }
    }

    // Second call with tool results — stream the response
    const secondResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          ...allMessages,
          choice.message,
          ...toolResults,
        ],
        stream: true,
      }),
    });

    if (!secondResponse.ok) {
      const t = await secondResponse.text();
      console.error("Second AI call error:", secondResponse.status, t);
      throw new Error("AI second call error");
    }

    return new Response(secondResponse.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
