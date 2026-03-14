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
    const { phone, code, name, device_info } = await req.json();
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

    // Get client IP from headers
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || 
                     req.headers.get("cf-connecting-ip") || 
                     req.headers.get("x-real-ip") || null;

    // Build customer upsert data
    const customerData: Record<string, any> = {
      phone: normalizedPhone,
      updated_at: new Date().toISOString(),
    };

    if (name) customerData.name = name;
    if (device_info?.device_type) customerData.device_type = device_info.device_type;
    if (device_info?.device_os) customerData.device_os = device_info.device_os;
    if (device_info?.user_agent) customerData.user_agent = device_info.user_agent?.slice(0, 500);
    if (clientIp) customerData.ip_address = clientIp;

    // Upsert customer - only update name if provided (new registration)
    if (name) {
      await supabase.from("customers").upsert(customerData, { onConflict: "phone" });
    } else {
      // Login only - update device info but not name
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .eq("phone", normalizedPhone)
        .maybeSingle();
      
      if (existing) {
        // Update device info on login
        const updateData: Record<string, any> = { updated_at: new Date().toISOString() };
        if (device_info?.device_type) updateData.device_type = device_info.device_type;
        if (device_info?.device_os) updateData.device_os = device_info.device_os;
        if (device_info?.user_agent) updateData.user_agent = device_info.user_agent?.slice(0, 500);
        if (clientIp) updateData.ip_address = clientIp;
        
        await supabase.from("customers").update(updateData).eq("phone", normalizedPhone);
      }
    }

    // Check if customer exists
    const { data: customer } = await supabase
      .from("customers")
      .select("*")
      .eq("phone", normalizedPhone)
      .maybeSingle();

    // Fetch subscriptions
    const { data: subscriptions } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("phone", normalizedPhone)
      .order("created_at", { ascending: false });

    return new Response(JSON.stringify({
      success: true,
      phone: normalizedPhone,
      customer: customer ? { id: customer.id, name: customer.name, phone: customer.phone } : null,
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
