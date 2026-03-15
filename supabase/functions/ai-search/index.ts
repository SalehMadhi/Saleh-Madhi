import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SYSTEM_PROMPT = `أنت محرك بحث ذكي لمحتوى IPTV. مهمتك الوحيدة: تحويل استعلام البحث العربي إلى كلمات بحث إنجليزية دقيقة.

قواعد صارمة:
- أعد فقط كلمات البحث الإنجليزية المكافئة
- لا تضف أي شرح أو تعليق
- إذا ذُكر رقم، أدرجه في النتيجة
- أمثلة:
  "بي ان رقم 5" → "beIN Sports 5"
  "ام بي سي مصر" → "MBC MASR"
  "مسلسل فروم" → "From"
  "شاهد" → "Shahid"
  "الجزيرة" → "Al Jazeera"
  "قنوات سعودية" → "Saudi, KSA"
  "أفلام رعب" → "Horror"
  "قناة الكاس" → "Alkass"
  "أبل تي في" → "Apple TV"
  "نتفلكس" → "Netflix"
  "روتانا سينما" → "Rotana Cinema"
  "فيلم أوبنهايمر" → "Oppenheimer"
  "مسلسل بريكنق باد" → "Breaking Bad"
  "ون بيس" → "One Piece"
  "ناروتو" → "Naruto"
  "هجوم العمالقة" → "Attack on Titan"

أعد كلمات البحث فقط، مفصولة بفاصلة إن كانت متعددة. لا تُضف علامات اقتباس.`;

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
    if (arabicRatio < 0.3) {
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
        max_tokens: 100,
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
    
    // Split by comma and clean up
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
