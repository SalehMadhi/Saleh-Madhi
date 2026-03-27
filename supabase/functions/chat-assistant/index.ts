import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// System prompt is now loaded from chatbot_settings table

const IPTV_SERVER = 'http://4k.cms-only.ru';
const IPTV_USERNAME = '9048d6d744';
const IPTV_PASSWORD = '1b9138e391';

function getSupabaseAdmin() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
}

async function loadSettings() {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.from('chatbot_settings').select('*').eq('id', 1).single();
  if (error || !data) {
    console.error('Failed to load chatbot_settings:', error);
    return null;
  }
  return data;
}

async function searchContent(query: string, type: 'live' | 'vod' | 'series'): Promise<any[]> {
  const actionMap = { live: 'get_live_streams', vod: 'get_vod_streams', series: 'get_series' };
  const url = `${IPTV_SERVER}/player_api.php?username=${IPTV_USERNAME}&password=${IPTV_PASSWORD}&action=${actionMap[type]}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept': 'application/json' },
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
    return { ok: resp.ok, responseTime: Date.now() - start };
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
    return data?.id || null;
  } catch (e) {
    console.error('Failed to log chat:', e);
    return null;
  }
}

async function updateRating(logId: number, rating: number) {
  const sb = getSupabaseAdmin();
  const { error } = await sb.from('chat_logs').update({ rating }).eq('id', logId);
  if (error) throw error;
}

const tools = [
  {
    type: "function",
    function: {
      name: "search_content",
      description: "MANDATORY tool for ANY content question. Search for movies, series, or live TV channels in the IPTV server.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search term in English (translate from Arabic if needed)." },
          type: { type: "string", enum: ["live", "vod", "series"], description: "Content type: live=TV channels, vod=movies, series=TV series" },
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

    // Health check
    if (body.healthCheck) {
      const result = await healthCheck();
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rating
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

    // Load settings from DB
    const settings = await loadSettings();
    if (settings && !settings.is_active) {
      return new Response(JSON.stringify({ reply: 'الشاتبوت غير متاح حالياً. تواصل مع الدعم.' }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemPrompt = settings?.system_prompt || 'أنت مساعد سوبريم الذكي، مساعد متخصص لخدمة اشتراكات IPTV.';
    const modelName = settings?.model || 'google/gemini-2.5-flash';
    const maxHistory = settings?.max_history || 10;

    const userQuestion = messages?.filter((m: any) => m.role === 'user').pop()?.content || '';
    const startTime = Date.now();

    // Trim history to max_history
    const trimmedMessages = messages.slice(-maxHistory * 2);
    const allMessages = [{ role: "system", content: systemPrompt }, ...trimmedMessages];

    // Build AI params from settings
    const aiParams: Record<string, unknown> = {
      model: modelName,
      messages: allMessages,
      tools,
      tool_choice: "auto",
      stream: false,
    };
    if (settings) {
      if (settings.temperature !== undefined) aiParams.temperature = Number(settings.temperature);
      if (settings.max_tokens !== undefined) aiParams.max_tokens = Number(settings.max_tokens);
      if (settings.top_p !== undefined) aiParams.top_p = Number(settings.top_p);
      if (settings.frequency_penalty !== undefined) aiParams.frequency_penalty = Number(settings.frequency_penalty);
      if (settings.presence_penalty !== undefined) aiParams.presence_penalty = Number(settings.presence_penalty);
    }

    // First AI call with tools
    const firstResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(aiParams),
    });

    if (!firstResponse.ok) {
      const status = firstResponse.status;
      if (status === 429) return new Response(JSON.stringify({ error: "تم تجاوز حد الطلبات، حاول لاحقاً" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (status === 402) return new Response(JSON.stringify({ error: "يرجى إضافة رصيد للمتابعة" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const t = await firstResponse.text();
      console.error("AI gateway error:", status, t);
      throw new Error("AI gateway error");
    }

    const firstData = await firstResponse.json();
    const choice = firstData.choices?.[0];

    // No tool call → return JSON directly with logId
    if (choice?.finish_reason !== 'tool_calls' && !choice?.message?.tool_calls?.length) {
      const reply = choice?.message?.content || '';
      const responseTimeMs = Date.now() - startTime;
      let logId: number | null = null;
      if (sessionId && userQuestion) {
        logId = await logChat(sessionId, userId || null, userQuestion, reply, responseTimeMs);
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
            : { found: false, count: 0, message: "لم يتم العثور على نتائج في الخادم." }),
        });
      }
    }

    // Second AI call with tool results — stream response
    const secondAiParams: Record<string, unknown> = {
      model: modelName,
      messages: [...allMessages, choice.message, ...toolResults],
      stream: true,
    };
    if (settings) {
      if (settings.temperature !== undefined) secondAiParams.temperature = Number(settings.temperature);
      if (settings.max_tokens !== undefined) secondAiParams.max_tokens = Number(settings.max_tokens);
      if (settings.top_p !== undefined) secondAiParams.top_p = Number(settings.top_p);
      if (settings.frequency_penalty !== undefined) secondAiParams.frequency_penalty = Number(settings.frequency_penalty);
      if (settings.presence_penalty !== undefined) secondAiParams.presence_penalty = Number(settings.presence_penalty);
    }
    const secondResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(secondAiParams),
    });

    if (!secondResponse.ok) {
      const t = await secondResponse.text();
      console.error("Second AI call error:", secondResponse.status, t);
      throw new Error("AI second call error");
    }

    // Intercept stream to capture full answer, then append logId as custom SSE event
    const originalBody = secondResponse.body!;
    const reader = originalBody.getReader();
    let fullAnswer = '';

    const stream = new ReadableStream({
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) {
          // Stream ended — log to DB and send logId as final SSE event
          let logId: number | null = null;
          if (sessionId && userQuestion && fullAnswer) {
            logId = await logChat(sessionId, userId || null, userQuestion, fullAnswer, Date.now() - startTime);
          }
          if (logId) {
            const logIdEvent = `data: ${JSON.stringify({ logId })}\n\n`;
            controller.enqueue(new TextEncoder().encode(logIdEvent));
          }
          controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
          controller.close();
          return;
        }

        // Parse SSE to capture answer text
        const text = new TextDecoder().decode(value);
        for (const line of text.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const json = line.slice(6).trim();
          if (json === '[DONE]') continue; // We'll send our own [DONE] after logId
          try {
            const parsed = JSON.parse(json);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) fullAnswer += content;
          } catch {}
        }

        // Forward chunk but strip any [DONE] from upstream (we send our own)
        // Preserve original SSE formatting to avoid losing characters
        const lines = text.split('\n');
        const filteredLines = lines.filter(line => line.trim() !== 'data: [DONE]');
        const filtered = filteredLines.join('\n');
        if (filtered.replace(/\s/g, '')) {
          controller.enqueue(new TextEncoder().encode(filtered));
        }
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
