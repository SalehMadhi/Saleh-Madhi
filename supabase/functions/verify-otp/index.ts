import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function normalizePhone(phone: string): string {
  let p = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
  if (p.startsWith("05")) p = "+966" + p.slice(1);
  if (p.startsWith("966")) p = "+" + p;
  if (!p.startsWith("+")) p = "+966" + p;
  return p;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { phone, code } = await req.json();
    if (!phone || !code) {
      return new Response(JSON.stringify({ error: "البيانات مطلوبة" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const normalizedPhone = normalizePhone(phone);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Find valid OTP
    const { data: otp } = await supabase
      .from("otp_codes")
      .select("*")
      .eq("phone", normalizedPhone)
      .eq("code", code)
      .eq("verified", false)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otp) {
      return new Response(JSON.stringify({ error: "رمز التحقق غير صحيح أو منتهي الصلاحية" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Mark OTP as verified
    await supabase.from("otp_codes").update({ verified: true }).eq("id", otp.id);

    // Fetch subscriptions
    const { data: subscriptions } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("phone", normalizedPhone)
      .order("created_at", { ascending: false });

    return new Response(JSON.stringify({
      success: true,
      phone: normalizedPhone,
      subscriptions: subscriptions?.map(s => ({
        id: s.id,
        username: s.username,
        password: s.password,
        host: s.host,
        m3u_link: s.m3u_link,
        package_name: s.package_name,
        duration_months: s.duration_months,
        status: s.status,
        activated_at: s.activated_at,
        expires_at: s.expires_at,
      })) || [],
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e: any) {
    console.error("[verify-otp] Error:", e);
    return new Response(JSON.stringify({ error: "حدث خطأ، يرجى المحاولة لاحقاً" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
