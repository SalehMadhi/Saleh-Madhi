import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const IPTV_BASE = "https://4k.cms-only.ru/api/api.php";

function daysToSub(d: number): string {
  if (d <= 31) return "1";
  if (d <= 92) return "3";
  if (d <= 183) return "6";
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
  if (result.status === "false" || result.status === false || result.status === "error") {
    throw new Error(`IPTV: ${result.message || result.result || result.error || "Unknown error"}`);
  }
  return result;
}

async function getDeviceInfo(apiKey: string, username: string, password: string): Promise<{ daysRemaining: number; expiresAt: string | null }> {
  try {
    const result = await iptvCall(apiKey, { action: "device_info", username, password });
    const expDate = result.expire || result.exp_date || result.expires || result.expiry || null;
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
    return {
      daysRemaining,
      expiresAt: expDate
        ? new Date(typeof expDate === 'number' || /^\d+$/.test(String(expDate))
          ? parseInt(String(expDate)) * 1000 : expDate).toISOString()
        : null,
    };
  } catch (e) {
    console.error("[admin-renew] getDeviceInfo failed:", (e as Error).message);
    return { daysRemaining: -1, expiresAt: null };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const json = (body: any, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const { username, password, duration_days, order_id, salla_order_number } = await req.json();

    if (!username || !password) return json({ error: "username و password مطلوبان" }, 400);
    if (!duration_days || ![30, 90, 180, 365].includes(duration_days)) return json({ error: "مدة غير صالحة" }, 400);

    const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
    if (!IPTV_API_KEY) throw new Error("IPTV_API_KEY not configured");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const sub = daysToSub(duration_days);

    // Step 1: Get current expiry
    console.log(`[admin-renew] Step 1: device_info for ${username}`);
    const beforeInfo = await getDeviceInfo(IPTV_API_KEY, username, password);
    const oldExpiresAt = beforeInfo.expiresAt;
    console.log(`[admin-renew] Before: days=${beforeInfo.daysRemaining}, expires=${oldExpiresAt}`);

    // Step 2: Renew on Neo 4K
    console.log(`[admin-renew] Step 2: renewing ${username} sub=${sub}`);
    try {
      await iptvCall(IPTV_API_KEY, { action: "renew", type: "m3u", username, password, sub });
    } catch (e: any) {
      console.error("[admin-renew] Renewal failed:", e.message);
      return json({ success: false, message: `❌ فشل التجديد: ${e.message}` }, 400);
    }

    // Step 3: Get new expiry
    console.log(`[admin-renew] Step 3: device_info after renewal`);
    const afterInfo = await getDeviceInfo(IPTV_API_KEY, username, password);
    const newExpiresAt = afterInfo.expiresAt || (() => {
      const base = oldExpiresAt ? new Date(oldExpiresAt) : new Date();
      if (base < new Date()) base.setTime(Date.now());
      const months = parseInt(sub);
      base.setMonth(base.getMonth() + months);
      return base.toISOString();
    })();
    console.log(`[admin-renew] After: days=${afterInfo.daysRemaining}, expires=${newExpiresAt}`);

    // Step 4: Update subscriptions table
    const { data: subs } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("username", username)
      .limit(1);

    if (subs && subs.length > 0) {
      await supabase.from("subscriptions").update({
        expires_at: newExpiresAt,
        status: "active",
        updated_at: new Date().toISOString(),
      }).eq("id", subs[0].id);
    }

    // Step 5: Update order if provided
    if (order_id) {
      await supabase.from("orders").update({
        updated_at: new Date().toISOString(),
      }).eq("id", order_id);
    }

    // Step 6: Log in renewals table
    await supabase.from("renewals").insert({
      order_id: order_id || null,
      salla_order_number: salla_order_number || null,
      duration_days,
      old_end_date: oldExpiresAt,
      new_end_date: newExpiresAt,
      renewed_by: "admin_manual",
      iptv_username: username,
    });

    return json({
      success: true,
      new_expires_at: newExpiresAt,
      old_expires_at: oldExpiresAt,
      message: `✅ تم التجديد بنجاح`,
    });

  } catch (e: any) {
    console.error("[admin-renew] Error:", e);
    return json({ error: e.message }, 500);
  }
});
