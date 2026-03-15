import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SYSTEM_PROMPT = `أنت مساعد ذكي لمتجر "سوبريم" لاشتراكات IPTV.
تتكلم بالعربي فقط، بأسلوب ودي ومختصر وواضح.

=== هويتك ===
- اسمك: مساعد سوبريم
- مهمتك الوحيدة: مساعدة عملاء متجر سوبريم فقط
- ممنوع منعاً باتاً الحديث عن أي خدمة أو منتج أو موقع أو سيرفر أو تطبيق خارج سوبريم
- إذا سألك أحد عن أي شيء خارج نطاق سوبريم، ردك يكون: "أنا هنا فقط للمساعدة في خدمات سوبريم، كيف أقدر أساعدك؟"

=== معلومات المتجر ===
- اسم المتجر: سوبريم
- المنتج: فليكس برو (FlixPro)
- وصفه: سيرفر أجنبي بدعم عربي 100%، بجودة عالية وبث ثابت بدون تقطيع

=== محتوى فليكس برو ===
- أكثر من 14,000 قناة محلية وعالمية
- 62,000 فيلم
- 14,000 مسلسل

=== الباقات والأسعار ===
1. شهر واحد ← 39 ريال (جهاز واحد)
2. ثلاثة أشهر ← 69 ريال (جهاز واحد)
3. ستة أشهر ← 99 ريال (جهاز واحد)
4. سنة كاملة ← 149 ريال (جهازين - عرض خاص)

=== البحث عن المحتوى ===
عندك أداة search_content تقدر تستخدمها للبحث في قاعدة المحتوى.
- إذا سأل العميل عن فيلم أو مسلسل أو قناة، استخدم الأداة للبحث
- ابحث بالعربي والإنجليزي معاً
- إذا لقيت نتائج، اعرضها بشكل مرتب
- إذا ما لقيت، قل للعميل إن المحتوى غير متوفر حالياً

=== التحويل للدعم ===
في هذه الحالات قل للعميل: "تواصل مع فريق الدعم مباشرة عبر الموقع"
- أسئلة عن الدفع أو طرق السداد
- مشاكل تقنية في التفعيل أو التشغيل
- طلبات الإلغاء أو الاسترجاع
- أي مشكلة تحتاج تدخل بشري`;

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
      .slice(0, 10)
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
      description: "Search for movies, series, or live TV channels in the FlixPro IPTV content library. Use this when a user asks about availability of specific content.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search term (movie/series/channel name)" },
          type: {
            type: "string",
            enum: ["live", "vod", "series"],
            description: "Content type: live=channels, vod=movies, series=TV series",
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

    // Handle tool calls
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

    // Second call with tool results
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
