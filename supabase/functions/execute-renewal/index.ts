import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const IPTV_BASE = "https://neo4kpro.me/api/api.php";
const SITE_URL = "https://supr4k.com";

function monthsLabel(months: number): string {
  const map: Record<number, string> = { 1: "شهر", 3: "3 أشهر", 6: "6 أشهر", 12: "سنة" };
  return map[months] || `${months} شهر`;
}

function monthsToDays(m: number): number {
  const map: Record<number, number> = { 1: 30, 3: 90, 6: 180, 12: 365 };
  return map[m] || m * 30;
}

function monthsToSub(m: number): string {
  if (m <= 1) return "1";
  if (m <= 3) return "3";
  if (m <= 6) return "6";
  return "12";
}

async function iptvCall(apiKey: string, params: Record<string, string>): Promise<any> {
  const url = new URL(IPTV_BASE);
  url.searchParams.set("api_key", apiKey);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  console.log("[IPTV→]", url.toString().replace(apiKey, "***"));
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(20000) });
  const text = await res.text();
  console.log("[IPTV←]", text.slice(0, 400));
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error(`IPTV bad JSON: ${text.slice(0, 100)}`); }
  const result = Array.isArray(data) ? data[0] : data;
  if (!result) throw new Error("IPTV empty response");
  if (result.status === "false" || result.status === false || result.status === "error") throw new Error(`IPTV: ${result.message || result.result || result.error || "Unknown error"}`);
  return result;
}

async function getUserInfo(apiKey: string, username: string): Promise<{ daysRemaining: number; expiresAt: string | null }> {
  // Try multiple API actions and parameter names
  const combos = [
    { action: "user", param: "user" },
    { action: "user", param: "username" },
    { action: "info", param: "user" },
    { action: "info", param: "username" },
  ];
  for (const { action, param } of combos) {
    try {
      console.log(`[execute-renewal] Trying getUserInfo action=${action} ${param}=${username}`);
      const result = await iptvCall(apiKey, { action, [param]: username });
      console.log(`[execute-renewal] getUserInfo SUCCESS:`, JSON.stringify(result).slice(0, 400));
      const expDate = result.exp_date || result.expires || result.expiry || null;
      let daysRemaining = 0;
      if (expDate) {
        let expTs: number;
        if (/^\d+$/.test(String(expDate))) {
          expTs = parseInt(String(expDate)) * 1000;
        } else {
          expTs = new Date(expDate).getTime();
        }
        daysRemaining = Math.max(0, Math.ceil((expTs - Date.now()) / 86400000));
      }
      return { daysRemaining, expiresAt: expDate ? new Date(typeof expDate === 'number' || /^\d+$/.test(String(expDate)) ? parseInt(String(expDate)) * 1000 : expDate).toISOString() : null };
    } catch (e) {
      console.warn(`[execute-renewal] getUserInfo action=${action} ${param} failed:`, (e as Error).message);
      continue;
    }
  }
  console.error("[execute-renewal] All getUserInfo combos failed");
  return { daysRemaining: -1, expiresAt: null };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const { order_id } = await req.json();
    if (!order_id) {
      return new Response(JSON.stringify({ error: "order_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Fetch order
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", order_id)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Already processed
    if (order.status === "renewal_completed" || order.status === "completed") {
      return new Response(JSON.stringify({ success: true, already_completed: true, status: "renewal_completed" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (order.status === "renewal_failed") {
      return new Response(JSON.stringify({ success: false, status: "renewal_failed", message: order.error_message || "فشل التمديد" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Only process pending renewal orders
    if (order.status !== "pending" || order.order_type !== "renewal") {
      return new Response(JSON.stringify({ pending: true, status: order.status }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
    if (!IPTV_API_KEY) throw new Error("IPTV_API_KEY not configured");

    // Get username from order or parent
    let username = order.iptv_username;
    let password = order.iptv_password;

    if (!username && order.parent_order_id) {
      const { data: parentOrder } = await supabase.from("orders").select("iptv_username, iptv_password, subscription_id").eq("id", order.parent_order_id).maybeSingle();
      username = parentOrder?.iptv_username;
      password = parentOrder?.iptv_password;

      if (!username && parentOrder?.subscription_id) {
        const { data: sub } = await supabase.from("subscriptions").select("username, password").eq("id", parentOrder.subscription_id).maybeSingle();
        username = sub?.username;
        password = sub?.password;
      }
    }

    if (!username) {
      await supabase.from("orders").update({ status: "renewal_failed", error_message: "لم يتم العثور على اسم المستخدم", updated_at: new Date().toISOString() }).eq("id", order_id);
      // Create admin alert
      await supabase.from("admin_alerts").insert({ type: "order_failed", message: `فشل تمديد الطلب ${order.order_number}: لم يتم العثور على اسم المستخدم` });
      return new Response(JSON.stringify({ success: false, status: "renewal_failed", message: "لم يتم العثور على اسم المستخدم" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const duration = order.duration_months || 1;
    const expectedDays = monthsToDays(duration);
    const sub = monthsToSub(duration);

    // Step 1: Get current remaining days
    console.log(`[execute-renewal] Step 1: Getting current info for ${username}`);
    const beforeInfo = await getUserInfo(IPTV_API_KEY, username);
    const daysBefore = beforeInfo.daysRemaining;
    console.log(`[execute-renewal] Days before: ${daysBefore}`);

    // Step 2: Send renewal command — try both 'user' and 'username' params
    console.log(`[execute-renewal] Step 2: Renewing ${username} for ${duration}m (sub=${sub})`);
    let renewResult: any;
    let renewSuccess = false;
    for (const paramName of ["user", "username"]) {
      try {
        console.log(`[execute-renewal] Trying renew with ${paramName}=${username}`);
        renewResult = await iptvCall(IPTV_API_KEY, { action: "renew", [paramName]: username, sub, pack: "42931", type: "m3u", notes: `${order.order_number || ""} — تمديد` });
        console.log(`[execute-renewal] Renew SUCCESS with ${paramName}:`, JSON.stringify(renewResult).slice(0, 400));
        renewSuccess = true;
        break;
      } catch (e: any) {
        console.warn(`[execute-renewal] Renew with ${paramName} failed:`, e.message);
        continue;
      }
    }
    if (!renewSuccess) {
      const errMsg = "فشل التمديد: الـ API لا يقبل المستخدم";
      console.error("[execute-renewal] All renew attempts failed");
      await supabase.from("orders").update({ status: "renewal_failed", error_message: errMsg, updated_at: new Date().toISOString() }).eq("id", order_id);
      await supabase.from("admin_alerts").insert({ type: "order_failed", message: `فشل تمديد الطلب ${order.order_number}: ${errMsg}`, details: { order_id, username } });
      return new Response(JSON.stringify({ success: false, status: "renewal_failed", message: errMsg }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Step 3: Get new remaining days
    console.log(`[execute-renewal] Step 3: Getting new info for ${username}`);
    const afterInfo = await getUserInfo(IPTV_API_KEY, username);
    const daysAfter = afterInfo.daysRemaining;
    console.log(`[execute-renewal] Days after: ${daysAfter}, expected increase: ${expectedDays}`);

    // Step 4: Verify
    let verified = true;
    let verificationMessage = "";
    if (daysBefore >= 0 && daysAfter >= 0) {
      const diff = daysAfter - daysBefore;
      // Allow 5-day tolerance
      if (diff < expectedDays - 5) {
        verified = false;
        verificationMessage = `الفرق ${diff} يوم بدلاً من ${expectedDays} يوم المتوقعة`;
      }
    }
    // If we couldn't get info before/after, trust the renewal API response
    if (daysBefore < 0 || daysAfter < 0) {
      verified = true;
      verificationMessage = "تم التمديد (لم يتم التحقق من الأيام)";
    }

    const m3uUrl = renewResult.url || order.m3u_url || `http://neo4kpro.me:80/get.php?username=${username}&password=${password}&type=m3u_plus`;
    
    // Parse host from m3u
    let host = order.iptv_host || "http://neo4kpro.me";
    try {
      const u = new URL(m3uUrl.startsWith("http") ? m3uUrl : `http:${m3uUrl}`);
      host = `${u.protocol}//${u.hostname}${u.port ? ':' + u.port : ''}`;
    } catch {}

    // Calculate new expiry
    const newExpiresAt = afterInfo.expiresAt || (() => {
      const base = beforeInfo.expiresAt ? new Date(beforeInfo.expiresAt) : new Date();
      if (base < new Date()) base.setTime(Date.now());
      base.setMonth(base.getMonth() + duration);
      return base.toISOString();
    })();

    if (verified) {
      // SUCCESS
      const newStatus = "renewal_completed";

      // Update order
      await supabase.from("orders").update({
        status: newStatus,
        confirmed_at: new Date().toISOString(),
        error_message: null,
        updated_at: new Date().toISOString(),
        iptv_username: username,
        iptv_password: password,
        iptv_host: host,
        m3u_url: m3uUrl,
      }).eq("id", order_id);

      // Update subscription
      if (order.subscription_id) {
        await supabase.from("subscriptions").update({
          expires_at: newExpiresAt,
          host,
          m3u_link: m3uUrl,
          status: "active",
          updated_at: new Date().toISOString(),
        }).eq("id", order.subscription_id);
      }

      // Send WhatsApp
      const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY") || "";
      const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY") || "";
      if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY) {
        const expiryDate = new Date(newExpiresAt).toLocaleDateString("ar-SA");
        const msg = `عزيزي العميل،\n✅ تم تمديد اشتراكك بنجاح\n\nرقم الطلب: #${order.order_number}\nالمدة المضافة: ${monthsLabel(duration)}\nتاريخ الانتهاء الجديد: ${expiryDate}\n\nشكراً لثقتك بفليكس برو 🎬\n${SITE_URL}`;
        try {
          const params = new URLSearchParams();
          params.append("appkey", KARZOUN_APP_KEY);
          params.append("authkey", KARZOUN_AUTH_KEY);
          params.append("to", order.customer_phone);
          params.append("message", msg);
          await fetch("https://karzoun.app/api/send", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: params.toString(),
            signal: AbortSignal.timeout(20000),
          });
        } catch (e) {
          console.error("[execute-renewal] WhatsApp failed:", e);
        }
      }

      return new Response(JSON.stringify({
        success: true,
        status: "renewal_completed",
        new_expires_at: newExpiresAt,
        duration_label: monthsLabel(duration),
        order_number: order.order_number,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    } else {
      // FAILED VERIFICATION
      await supabase.from("orders").update({
        status: "renewal_failed",
        error_message: verificationMessage,
        updated_at: new Date().toISOString(),
      }).eq("id", order_id);

      await supabase.from("admin_alerts").insert({
        type: "order_failed",
        message: `فشل التحقق من تمديد الطلب ${order.order_number}: ${verificationMessage}`,
        details: { order_id, username, daysBefore, daysAfter, expectedDays },
      });

      return new Response(JSON.stringify({
        success: false,
        status: "renewal_failed",
        message: verificationMessage,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

  } catch (e: any) {
    console.error("[execute-renewal] Error:", e);
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
