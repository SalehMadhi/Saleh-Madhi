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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const phone = typeof body.phone === "string" ? body.phone : "";
    const code = typeof body.code === "string" ? body.code : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const mode = body.mode === "register" ? "register" : "login";
    const deviceInfo = typeof body.device_info === "object" && body.device_info ? body.device_info : {};

    if (!phone || !code) {
      return new Response(JSON.stringify({ error: "البيانات مطلوبة" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "register" && name.length < 2) {
      return new Response(JSON.stringify({ error: "يرجى إدخال الاسم بشكل صحيح" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalizedPhone = normalizePhone(phone);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Find valid OTP
    const { data: otp, error: otpError } = await supabase
      .from("otp_codes")
      .select("*")
      .eq("phone", normalizedPhone)
      .eq("code", code)
      .eq("verified", false)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (otpError) throw otpError;

    if (!otp) {
      return new Response(JSON.stringify({ error: "رمز التحقق غير صحيح أو منتهي الصلاحية" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      null;

    const detectedCountry = req.headers.get("cf-ipcountry") ||
      req.headers.get("x-vercel-ip-country") ||
      req.headers.get("x-country") ||
      (typeof deviceInfo.country === "string" ? deviceInfo.country : null) ||
      null;

    const detectedCity = req.headers.get("x-vercel-ip-city") ||
      req.headers.get("x-city") ||
      (typeof deviceInfo.city === "string" ? deviceInfo.city : null) ||
      null;

    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      device_type: typeof deviceInfo.device_type === "string" ? deviceInfo.device_type : null,
      device_os: typeof deviceInfo.device_os === "string" ? deviceInfo.device_os : null,
      user_agent: typeof deviceInfo.user_agent === "string" ? deviceInfo.user_agent.slice(0, 500) : null,
      ip_address: clientIp,
      city: detectedCity,
      country: detectedCountry,
    };

    let customer: any = null;

    if (mode === "register") {
      const customerData = {
        ...updateData,
        phone: normalizedPhone,
        name,
      };

      const { error: upsertError } = await supabase
        .from("customers")
        .upsert(customerData, { onConflict: "phone" });

      if (upsertError) throw upsertError;
    } else {
      const { data: existingCustomer, error: existingError } = await supabase
        .from("customers")
        .select("id")
        .eq("phone", normalizedPhone)
        .maybeSingle();

      if (existingError) throw existingError;

      if (!existingCustomer) {
        return new Response(JSON.stringify({ error: "أنت لست مسجلاً" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: updateError } = await supabase
        .from("customers")
        .update(updateData)
        .eq("phone", normalizedPhone);

      if (updateError) throw updateError;
    }

    // Mark OTP as verified only after successful account handling
    const { error: otpUpdateError } = await supabase
      .from("otp_codes")
      .update({ verified: true })
      .eq("id", otp.id);

    if (otpUpdateError) throw otpUpdateError;

    const { data: customerData, error: customerError } = await supabase
      .from("customers")
      .select("*")
      .eq("phone", normalizedPhone)
      .maybeSingle();

    if (customerError) throw customerError;
    customer = customerData;

    const { data: subscriptions, error: subscriptionsError } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("phone", normalizedPhone)
      .order("created_at", { ascending: false });

    if (subscriptionsError) throw subscriptionsError;

    return new Response(JSON.stringify({
      success: true,
      phone: normalizedPhone,
      customer: customer
        ? { id: customer.id, name: customer.name, phone: customer.phone }
        : null,
      subscriptions: subscriptions?.map((s) => ({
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
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[verify-otp] Error:", e);
    return new Response(JSON.stringify({ error: "حدث خطأ، يرجى المحاولة لاحقاً" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
