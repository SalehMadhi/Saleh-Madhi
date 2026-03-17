const SITE_URL = "https://supr4k.com";

let IPTV_BASE = "https://neo4kpro.me/api/api.php";
let PACK_ID = "42931";
let DEFAULT_HOST = "http://neo4kpro.me";
let USE_DYNAMIC_HOST = true;

export async function loadIptvSettings(supabase: any) {
  try {
    const { data } = await supabase.from("iptv_settings").select("*").eq("id", 1).single();
    if (data) {
      IPTV_BASE = data.api_url || IPTV_BASE;
      PACK_ID = data.pack_id || PACK_ID;
      DEFAULT_HOST = data.default_host || DEFAULT_HOST;
      USE_DYNAMIC_HOST = data.use_dynamic_host !== false;
    }
  } catch (e) {
    console.error("[iptv-provision] Failed to load IPTV settings:", e);
  }
}

function daysToSub(d: number): string {
  if (d <= 31) return "1";
  if (d <= 92) return "3";
  if (d <= 183) return "6";
  return "12";
}

function monthsToSub(m: number): string {
  return daysToSub(m * 30);
}

export function monthsLabel(months: number): string {
  const map: Record<number, string> = {
    1: "شهر",
    3: "3 أشهر",
    6: "6 أشهر",
    12: "سنة",
  };
  return map[months] || `${months} شهر`;
}

export async function resolveOrderDuration(supabase: any, order: { plan_id?: string | null; duration_months?: number | null }) {
  let duration = Number(order.duration_months) || 0;

  if (order.plan_id) {
    const { data: plan, error } = await supabase
      .from("subscription_plans")
      .select("duration_months")
      .eq("id", order.plan_id)
      .maybeSingle();

    if (error) throw error;
    if (plan?.duration_months) duration = Number(plan.duration_months);
  }

  if ([1, 3, 6, 12].includes(duration)) return duration;
  if (duration <= 1) return 1;
  if (duration <= 3) return 3;
  if (duration <= 6) return 6;
  return 12;
}

function parseM3uUrl(raw: string): { username: string | null; password: string | null; host: string | null } {
  if (!raw) return { username: null, password: null, host: null };
  try {
    const u = new URL(raw.startsWith("http") ? raw : `http:${raw}`);
    return {
      username: u.searchParams.get("username"),
      password: u.searchParams.get("password"),
      host: `${u.protocol}//${u.hostname}${u.port ? ':' + u.port : ''}`,
    };
  } catch {
    const um = raw.match(/[?&]username=([^&]+)/);
    const pm = raw.match(/[?&]password=([^&]+)/);
    return {
      username: um ? decodeURIComponent(um[1]) : null,
      password: pm ? decodeURIComponent(pm[1]) : null,
      host: null,
    };
  }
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
  if (result.status === "false" || result.status === false) throw new Error(`IPTV: ${result.message || result.error}`);
  return result;
}

async function createIptvUser(apiKey: string, opts: { duration_months: number; notes?: string }) {
  const sub = monthsToSub(opts.duration_months);
  console.log(`[IPTV] Create: ${opts.duration_months}m → sub=${sub} pack=${PACK_ID}`);
  const result = await iptvCall(apiKey, { action: "new", type: "m3u", sub, pack: PACK_ID, notes: String(opts.notes || "") });
  const m3uUrl = result.url || "";
  const { username, password, host } = parseM3uUrl(m3uUrl);
  if (!username || !password) {
    throw new Error(`Activation failed: missing IPTV credentials. Response: ${JSON.stringify(result).slice(0, 200)}`);
  }
  const end = new Date();
  end.setMonth(end.getMonth() + parseInt(sub));
  return {
    user_id: result.user_id || null,
    username,
    password,
    m3u_url: m3uUrl,
    host: (USE_DYNAMIC_HOST && host) ? host : DEFAULT_HOST,
    start_date: new Date(),
    end_date: end,
  };
}

async function renewIptvUser(apiKey: string, opts: { username: string; duration_months: number; base_expires_at?: string | null; notes?: string }) {
  const sub = monthsToSub(opts.duration_months);
  console.log(`[IPTV] Renew: ${opts.username} ${opts.duration_months}m → sub=${sub}`);
  const result = await iptvCall(apiKey, { action: "renew", user: opts.username, sub, notes: String(opts.notes || "") });
  const m3uUrl = result.url || "";
  const { host } = parseM3uUrl(m3uUrl);
  const now = new Date();
  const baseDate = opts.base_expires_at && new Date(opts.base_expires_at) > now ? new Date(opts.base_expires_at) : now;
  const end = new Date(baseDate);
  end.setMonth(end.getMonth() + parseInt(sub));
  return {
    m3u_url: m3uUrl,
    host: (USE_DYNAMIC_HOST && host) ? host : DEFAULT_HOST,
    end_date: end,
  };
}

export async function sendKarzounWhatsApp(appkey: string, authkey: string, to: string, message: string) {
  const params = new URLSearchParams();
  params.append("appkey", appkey);
  params.append("authkey", authkey);
  params.append("to", to);
  params.append("message", message);

  const res = await fetch("https://karzoun.app/api/send", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
    signal: AbortSignal.timeout(20000),
  });

  const raw = await res.text();
  console.log("[Karzoun]", res.status, raw.slice(0, 300));

  if (!res.ok) throw new Error(`Karzoun failed [${res.status}]: ${raw.slice(0, 200)}`);

  try {
    const parsed = JSON.parse(raw);
    if (parsed?.status && parsed.status !== "success") throw new Error(`Karzoun failed: ${raw.slice(0, 200)}`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Karzoun failed:")) throw error;
  }
}

export async function provisionOrder(supabase: any, order: any) {
  await loadIptvSettings(supabase);

  if (order.status === "completed" && order.subscription_id) {
    return {
      success: true,
      alreadyCompleted: true,
      isRenewal: order.order_type === "renewal",
      subscriptionId: order.subscription_id,
      username: order.iptv_username || null,
    };
  }

  const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
  if (!IPTV_API_KEY) throw new Error("IPTV_API_KEY not configured");

  const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY") || "";
  const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY") || "";
  const duration = await resolveOrderDuration(supabase, order);
  const isRenewal = order.order_type === "renewal";

  let username = "";
  let password = "";
  let m3uLink = "";
  let host = DEFAULT_HOST;
  let endDate = new Date();
  let iptvUserId: string | null = null;
  let subscriptionId: string | null = null;

  if (isRenewal) {
    let sourceOrder: any = null;
    let targetSubscription: any = null;
    let targetSubscriptionId = order.subscription_id || null;

    if (!targetSubscriptionId && order.parent_order_id) {
      const { data } = await supabase
        .from("orders")
        .select("id, subscription_id, iptv_username, iptv_password, iptv_host, m3u_url")
        .eq("id", order.parent_order_id)
        .maybeSingle();
      sourceOrder = data;
      targetSubscriptionId = data?.subscription_id || null;
    }

    if (targetSubscriptionId) {
      const { data } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("id", targetSubscriptionId)
        .maybeSingle();
      targetSubscription = data;
    }

    username = order.iptv_username || sourceOrder?.iptv_username || targetSubscription?.username || "";
    password = order.iptv_password || sourceOrder?.iptv_password || targetSubscription?.password || "";

    if (!username) throw new Error("Renewal target username not found");

    const renewResult = await renewIptvUser(IPTV_API_KEY, {
      username,
      duration_months: duration,
      base_expires_at: targetSubscription?.expires_at || null,
      notes: [order.order_number, order.customer_name].filter(Boolean).join(" — "),
    });

    m3uLink = renewResult.m3u_url || targetSubscription?.m3u_link || sourceOrder?.m3u_url || `http://neo4kpro.me:80/get.php?username=${username}&password=${password}&type=m3u_plus`;
    host = renewResult.host || targetSubscription?.host || sourceOrder?.iptv_host || DEFAULT_HOST;
    endDate = renewResult.end_date;

    if (targetSubscription?.id) {
      const { error } = await supabase.from("subscriptions").update({
        phone: order.customer_phone,
        username,
        password,
        host,
        m3u_link: m3uLink,
        package_name: order.product_name || targetSubscription.package_name || "الباقة الشاملة",
        duration_months: duration,
        expires_at: endDate.toISOString(),
        status: "active",
        updated_at: new Date().toISOString(),
      }).eq("id", targetSubscription.id);
      if (error) throw error;
      subscriptionId = targetSubscription.id;
    } else {
      const { data: newSub, error } = await supabase.from("subscriptions").insert({
        phone: order.customer_phone,
        username,
        password,
        host,
        m3u_link: m3uLink,
        package_name: order.product_name || "الباقة الشاملة",
        duration_months: duration,
        activated_at: new Date().toISOString(),
        expires_at: endDate.toISOString(),
        status: "active",
      }).select("id").single();
      if (error || !newSub) throw error || new Error("Failed to create renewal subscription record");
      subscriptionId = newSub.id;
    }
  } else {
    const result = await createIptvUser(IPTV_API_KEY, {
      duration_months: duration,
      notes: [order.order_number, order.customer_name].filter(Boolean).join(" — "),
    });

    username = result.username;
    password = result.password;
    m3uLink = result.m3u_url || `http://neo4kpro.me:80/get.php?username=${username}&password=${password}&type=m3u_plus`;
    host = result.host;
    endDate = result.end_date;
    iptvUserId = result.user_id?.toString() || null;

    const { data: newSub, error } = await supabase.from("subscriptions").insert({
      phone: order.customer_phone,
      username,
      password,
      host,
      m3u_link: m3uLink,
      package_name: order.product_name || "الباقة الشاملة",
      duration_months: duration,
      iptv_sub_id: iptvUserId,
      activated_at: new Date().toISOString(),
      expires_at: endDate.toISOString(),
      status: "active",
    }).select("id").single();

    if (error || !newSub) throw error || new Error("Failed to save subscription");
    subscriptionId = newSub.id;
  }

  const { error: updateOrderError } = await supabase.from("orders").update({
    status: "completed",
    duration_months: duration,
    subscription_id: subscriptionId,
    confirmed_at: new Date().toISOString(),
    error_message: null,
    updated_at: new Date().toISOString(),
    iptv_username: username,
    iptv_password: password,
    iptv_host: host,
    m3u_url: m3uLink,
  }).eq("id", order.id);

  if (updateOrderError) throw updateOrderError;

  const whatsappMsg = `✅ تم تفعيل اشتراكك بنجاح!\n\n📋 بيانات الدخول:\n👤 اسم المستخدم: ${username}\n🔑 كلمة المرور: ${password}\n\n🔗 رابط M3U:\n${m3uLink}\n\n🌐 السيرفر: ${host}\n\n⏰ مدة الاشتراك: ${monthsLabel(duration)}\n\n📱 لمتابعة اشتراكك:\n${SITE_URL}/my-account\n\nشكراً لثقتك! 💜`;

  if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY) {
    try {
      await sendKarzounWhatsApp(KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, order.customer_phone, whatsappMsg);
    } catch (e) {
      console.error("[iptv-provision] WhatsApp failed:", e);
    }
  }

  return { success: true, alreadyCompleted: false, isRenewal, subscriptionId, username, duration };
}
