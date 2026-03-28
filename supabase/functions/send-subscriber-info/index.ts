import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { sendKarzounWhatsApp } from "../_shared/iptv-provision.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { phone, name, username, password } = await req.json();

    if (!phone || !username || !password) {
      return new Response(JSON.stringify({ error: "missing fields" }), { status: 400, headers: corsHeaders });
    }

    const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
    const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");

    if (!KARZOUN_APP_KEY || !KARZOUN_AUTH_KEY) {
      return new Response(JSON.stringify({ error: "Karzoun not configured" }), { status: 500, headers: corsHeaders });
    }

    const displayName = name || phone;
    const host = "http://supr4k.org";

    const message = `مرحباً ${displayName} 👋\n\nهذه بيانات اشتراكك في سوبريم:\n\n👤 اليوزر: ${username}\n🔑 الباسورد: ${password}\n\n📺 رابط الهوست:\n${host}\n\n🌐 صفحتك بالموقع:\nhttps://supr4k.com/my-account\n\nأي استفسار أو مشكلة، كلمني مباشرة وأنا حاضر 👌`;

    await sendKarzounWhatsApp(KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, phone, message);

    return new Response(JSON.stringify({ success: true }), { headers: corsHeaders });
  } catch (e: any) {
    console.error("[send-subscriber-info]", e);
    return new Response(JSON.stringify({ error: e.message || "Unknown error" }), { status: 500, headers: corsHeaders });
  }
});
