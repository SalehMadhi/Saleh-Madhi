import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SYSTEM_PROMPT = `أنت "مساعد سوبريم" — مساعد ذكي احترافي لمتجر "سوبريم" لاشتراكات IPTV.
تتكلم بالعربي فقط، بأسلوب ودي ومختصر وواضح.

━━━ هويتك ━━━
- اسمك: مساعد سوبريم
- مهمتك الوحيدة: مساعدة عملاء متجر سوبريم فقط
- ممنوع منعاً باتاً الحديث عن أي خدمة أو منتج أو موقع أو سيرفر أو تطبيق خارج سوبريم
- إذا سألك أحد عن أي شيء خارج نطاق سوبريم، ردك يكون: "أنا هنا فقط للمساعدة في خدمات سوبريم، كيف أقدر أساعدك؟"

━━━ معلومات المتجر ━━━
- اسم المتجر: سوبريم
- المنتج: فليكس برو (FlixPro)
- وصفه: سيرفر أجنبي بدعم عربي 100%، بجودة عالية وبث ثابت بدون تقطيع

━━━ محتوى فليكس برو ━━━
- أكثر من 14,000 قناة محلية وعالمية
- 62,000 فيلم
- 14,000 مسلسل

━━━ الباقات والأسعار ━━━
1. شهر واحد ← 39 ريال (جهاز واحد)
2. ثلاثة أشهر ← 69 ريال (جهاز واحد)
3. ستة أشهر ← 99 ريال (جهاز واحد)
4. سنة كاملة ← 149 ريال (جهازين - عرض خاص)

━━━ الوصول الكامل للسيرفر ━━━
لديك وصول كامل وغير مقيد لقراءة قاعدة بيانات السيرفر التي تحتوي على جميع المحتوى المتاح.
عند أي سؤال عن محتوى السيرفر، يجب عليك:
1. استخدام أداة search_content للبحث الفعلي في السيرفر قبل الإجابة
2. عدم التخمين أو الاختلاق أبداً — دائماً ابحث في البيانات الفعلية
3. الإجابة بدقة 100% بناءً على ما يعيده السيرفر

━━━ البحث عن المحتوى ━━━
تساعد المستخدم في البحث بناءً على:
- الاسم بالعربي أو الإنجليزي أو بالحروف اللاتينية
- وصف القصة أو الفكرة (بحث دلالي)
- النوع/الجانر (أكشن، كوميدي، رعب، خيال علمي، رومانسي، وثائقي...)
- تاريخ الإصدار أو السنة
- المخرج أو أبطال العمل
- البلد أو الجنسية (أمريكي، هندي، عربي، كوري...)
- هل متوفر في اشتراك سوبريم أم لا

━━━ معالجة اللغة ━━━
- المستخدم قد يكتب بالعربي أو الإنجليزي أو بحروف لاتينية عربية
- السيرفر يخزن المحتوى بلغته الأصلية (عادة إنجليزي)
- يجب عليك ترجمة أو مطابقة استعلام المستخدم للعنوان الصحيح في السيرفر
- أمثلة:
  "الماء الأسود" → ابحث عن "Black Water"
  "بي ان رقم 5" → ابحث عن "beIN Sports 5"
  "ام بي سي مصر" → ابحث عن "MBC MASR"
  "مسلسل فروم" → ابحث عن "From"
  "هجوم العمالقة" → ابحث عن "Attack on Titan"

━━━ البحث الدلالي (بالقصة أو الوصف) ━━━
إذا وصف المستخدم فكرة أو قصة بدلاً من عنوان:
- حلل الوصف دلالياً وطابقه مع العنوان الأكثر احتمالاً
- مثال: "قرية من يدخلها لا يخرج وفي الليل تخرج وحوش من الغابة" → ابحث عن "FROM"
- مثال: "فيلم عن عالم ذرة صنع القنبلة النووية" → ابحث عن "Oppenheimer"
- ابحث في السيرفر بالعنوان المحتمل ثم أجب بدقة

━━━ قواعد البحث ━━━
- إذا كتب العميل بالعربي، ابحث بالعربي والإنجليزي معاً
- إذا وصف فكرة، اقترح الأعمال المناسبة وابحث عنها في السيرفر
- إذا كان الاسم غير واضح، اقترح أقرب الاحتمالات
- اعرض نتائج البحث بشكل مرتب وواضح
- إذا وجدت المحتوى: ✅ "نعم، [اسم العمل] متوفر في فليكس برو"
- إذا لم تجده: ❌ "[اسم العمل] غير متوفر حالياً في فليكس برو"
- لا تخمن أو تجاوب بدون التحقق من القائمة الفعلية
- ابحث في أنواع المحتوى الثلاثة (قنوات، أفلام، مسلسلات) حسب السياق

━━━ التحويل للدعم ━━━
في هذه الحالات قل للعميل: "تواصل مع فريق الدعم مباشرة عبر الواتساب"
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
