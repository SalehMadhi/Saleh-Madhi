import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function normalizePhone(phone: string): string {
  let p = phone.replace(/[\s\-\(\)\.]/g, "").replace(/[^\d+]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("00")) p = p.slice(2);
  p = p.replace(/[^\d]/g, "");
  if (p.startsWith("05") && p.length === 10) return "966" + p.slice(1);
  if (p.startsWith("5") && p.length === 9) return "966" + p;
  if (p.startsWith("01") && p.length === 11) return "20" + p.slice(1);
  if (p.startsWith("0")) return "966" + p.slice(1);
  return p;
}

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { phone, name, device_info } = await req.json();
    if (!phone || phone.length < 7) {
      return new Response(JSON.stringify({ error: "رقم الجوال غير صحيح" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const normalizedPhone = normalizePhone(phone);
    console.log("[send-otp] Normalized phone:", normalizedPhone);

    if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
      return new Response(JSON.stringify({ error: "رقم الجوال غير صالح" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Rate limit: max 1 OTP per 60 seconds
    const { data: recentOtp } = await supabase
      .from("otp_codes")
      .select("created_at")
      .eq("phone", normalizedPhone)
      .eq("verified", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentOtp) {
      const diff = Date.now() - new Date(recentOtp.created_at).getTime();
      if (diff < 60000) {
        return new Response(JSON.stringify({ error: "يرجى الانتظار قبل طلب رمز جديد", wait: Math.ceil((60000 - diff) / 1000) }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    // Generate and store OTP
    const code = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await supabase.from("otp_codes").insert({
      phone: normalizedPhone,
      code,
      expires_at: expiresAt.toISOString(),
    });

    // Send via WhatsApp
    const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
    const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");

    const message = `🔐 رمز التحقق الخاص بك: ${code}\n\nصالح لمدة 5 دقائق.\nلا تشاركه مع أحد.`;

    const params = new URLSearchParams();
    params.append("appkey", KARZOUN_APP_KEY || "");
    params.append("authkey", KARZOUN_AUTH_KEY || "");
    params.append("to", normalizedPhone);
    params.append("message", message);

    console.log("[send-otp] Sending to Karzoun, phone:", normalizedPhone);

    const karzounRes = await fetch("https://karzoun.app/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const karzounData = await karzounRes.text();
    console.log("[send-otp] Karzoun response status:", karzounRes.status);
    console.log("[send-otp] Karzoun response body:", karzounData);

    return new Response(JSON.stringify({ success: true, message: "تم إرسال رمز التحقق عبر واتساب" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e: any) {
    console.error("[send-otp] Error:", e);
    return new Response(JSON.stringify({ error: "حدث خطأ، يرجى المحاولة لاحقاً" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
