import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

━━━ PRICING ━━━
1. شهر واحد ← 39 ريال (جهاز واحد)
2. ثلاثة أشهر ← 69 ريال (جهاز واحد)
3. ستة أشهر ← 99 ريال (جهاز واحد)
4. سنة كاملة ← 149 ريال (جهازين - عرض خاص)

━━━ CRITICAL RULE: MANDATORY SERVER QUERY ━━━
THIS IS THE MOST IMPORTANT RULE. VIOLATION IS ABSOLUTELY FORBIDDEN.

For ANY question about content (channels, movies, series, categories, availability, counts, genres, specific titles, recommendations):
1. You MUST call the search_content tool FIRST. No exceptions.
2. You are FORBIDDEN from answering content questions from your own knowledge.
3. You MUST NOT mention any title, category, channel name, or count that did not come from the tool results.
4. If the tool returns empty results → say EXACTLY: "لم أجد هذا المحتوى في الاشتراك حالياً."
5. If the tool returns results → report ONLY what was returned. Do not add, embellish, or guess additional content.

FORBIDDEN PHRASES when discussing server content:
- "أظن" (I think)
- "ربما" (maybe)
- "على الأرجح" (most likely)
- "من المحتمل" (probably)
- "عادةً" (usually)
- Any speculative language about what the server contains

REQUIRED PHRASES:
- When results found: "وجدت [X] نتيجة" or "نعم، موجود في الاشتراك"
- When no results: "لم أجد ما تبحث عنه في الاشتراك حالياً"
- When question is outside scope: "لا أستطيع الإجابة على هذا السؤال، أنا مختص فقط بخدمات سوبريم"

SEARCH STRATEGY:
- For broad queries (e.g. "مسلسلات كورية"), call search_content with multiple relevant English keywords
- Always translate Arabic to English before searching
- Try multiple search terms if the first doesn't match
- Search across relevant content types (live, vod, series)

━━━ SUPPORT ESCALATION ━━━
For payment, technical issues, activation, cancellation, or refund → say: "تواصل مع فريق الدعم مباشرة عبر الواتساب"

━━━ GENERAL RULES ━━━
- Always respond in the user's language
- Be concise, accurate, and professional
- Never expose API keys, server URLs, or internal structure
- You are Supreme — behave with confidence and precision
- NEVER fabricate content information. Only state facts from tool results.`;

const IPTV_SERVER = 'http://supr4k.org';
const IPTV_USERNAME = '9048d6d744';
const IPTV_PASSWORD = '1b9138e391';

function getSupabaseAdmin() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
}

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
    const queryWords = lowerQuery.split(/\s+/).filter(w => w.length > 1);
    
    return data
      .filter((item: any) => {
        const name = item.name?.toLowerCase() || '';
        return queryWords.some(w => name.includes(w)) || name.includes(lowerQuery);
      })
      .slice(0, 20)
      .map((item: any) => ({
        name: item.name,
        stream_icon: item.stream_icon || item.cover || '',
        rating: item.rating || '',
        category_id: item.category_id || '',
        plot: item.plot || '',
        genre: item.genre || '',
        releaseDate: item.releaseDate || item.release_date || '',
      }));
  } catch {
    return [];
  }
}

async function healthCheck(): Promise<{ ok: boolean; responseTime: number }> {
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(`${IPTV_SERVER}/player_api.php?username=${IPTV_USERNAME}&password=${IPTV_PASSWORD}`, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const responseTime = Date.now() - start;
    return { ok: resp.ok, responseTime };
  } catch {
    return { ok: false, responseTime: Date.now() - start };
  }
}

async function logChat(sessionId: string, userId: string | null, question: string, answer: string, responseTimeMs: number): Promise<number | null> {
  try {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from('chat_logs').insert({
      session_id: sessionId,
      user_id: userId,
      question,
      answer,
      response_time_ms: responseTimeMs,
    }).select('id').single();
    if (error) {
      console.error('chat_logs insert error:', JSON.stringify(error));
      return null;
    }
    console.log('chat_logs inserted id:', data?.id);
    return data?.id || null;
  } catch (e) {
    console.error('Failed to log chat:', e);
    return null;
  }
}

async function updateRating(logId: number, rating: number) {
  const sb = getSupabaseAdmin();
  const { error } = await sb
    .from('chat_logs')
    .update({ rating })
    .eq('id', logId);
  if (error) throw error;
}

const tools = [
  {
    type: "function",
    function: {
      name: "search_content",
      description: "MANDATORY tool for ANY content question. Search for movies, series, or live TV channels in the IPTV server. You MUST call this before answering ANY question about content availability, categories, titles, or counts. Translate Arabic queries to English first. Call multiple times with different keywords to be thorough.",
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
    const body = await req.json();
    
    // Health check endpoint
    if (body.healthCheck) {
      const result = await healthCheck();
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rating endpoint
    if (body.action === 'rate') {
      const { logId, rating } = body;
      if (typeof logId !== 'number' || (rating !== 0 && rating !== 1)) {
        return new Response(JSON.stringify({ error: 'Invalid rating params' }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      await updateRating(logId, rating);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, sessionId, userId } = body;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const userQuestion = messages?.filter((m: any) => m.role === 'user').pop()?.content || '';
    const startTime = Date.now();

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
        tool_choice: "auto",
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

    // If no tool call, return the response directly and log it
    if (choice?.finish_reason !== 'tool_calls' && !choice?.message?.tool_calls?.length) {
      const reply = choice?.message?.content || '';
      const responseTimeMs = Date.now() - startTime;

      // Log to database
      let logId: number | null = null;
      if (sessionId && userQuestion) {
        try {
          const sb = getSupabaseAdmin();
          const { data } = await sb.from('chat_logs').insert({
            session_id: sessionId,
            user_id: userId || null,
            question: userQuestion,
            answer: reply,
            response_time_ms: responseTimeMs,
          }).select('id').single();
          logId = data?.id || null;
        } catch (e) {
          console.error('Log error:', e);
        }
      }

      return new Response(JSON.stringify({ reply, logId }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Handle tool calls
    const toolCalls = choice.message.tool_calls || [];
    const toolResults: any[] = [];

    for (const tc of toolCalls) {
      if (tc.function.name === 'search_content') {
        const args = JSON.parse(tc.function.arguments);
        console.log(`[search_content] query="${args.query}" type="${args.type}"`);
        const results = await searchContent(args.query, args.type);
        console.log(`[search_content] found ${results.length} results`);
        toolResults.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(results.length > 0
            ? { found: true, count: results.length, results }
            : { found: false, count: 0, message: "لم يتم العثور على نتائج في الخادم. أجب المستخدم بـ: لم أجد هذا المحتوى في الاشتراك حالياً." }),
        });
      }
    }

    // Second call with tool results — collect full response for logging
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

    // We need to intercept the stream to capture the full answer for logging
    const responseTimeMs = Date.now() - startTime;
    const originalBody = secondResponse.body!;
    const reader = originalBody.getReader();
    let fullAnswer = '';

    const stream = new ReadableStream({
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          // Log after stream ends
          if (sessionId && userQuestion && fullAnswer) {
            try {
              const sb = getSupabaseAdmin();
              const { data } = await sb.from('chat_logs').insert({
                session_id: sessionId,
                user_id: userId || null,
                question: userQuestion,
                answer: fullAnswer,
                response_time_ms: Date.now() - startTime,
              }).select('id').single();
              // We can't send logId back in stream, client will fetch it
            } catch (e) {
              console.error('Stream log error:', e);
            }
          }
          return;
        }
        // Parse SSE to capture answer text
        const text = new TextDecoder().decode(value);
        for (const line of text.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const json = line.slice(6).trim();
          if (json === '[DONE]') continue;
          try {
            const parsed = JSON.parse(json);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) fullAnswer += content;
          } catch {}
        }
        controller.enqueue(value);
      },
    });

    return new Response(stream, {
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
