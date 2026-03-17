import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/* ═══ Neo4K Pro IPTV Helpers ═══ */
let IPTV_BASE = "https://neo4kpro.me/api/api.php";
let PACK_ID = "42931";
let DEFAULT_HOST = "http://neo4kpro.me";
let USE_DYNAMIC_HOST = true;

async function loadIptvSettings(supabase: ReturnType<typeof createClient>) {
  try {
    const { data } = await supabase.from("iptv_settings").select("*").eq("id", 1).single();
    if (data) {
      IPTV_BASE = data.api_url || IPTV_BASE;
      PACK_ID = data.pack_id || PACK_ID;
      DEFAULT_HOST = data.default_host || DEFAULT_HOST;
      USE_DYNAMIC_HOST = data.use_dynamic_host !== false;
    }
  } catch (e) {
    console.error("[admin-api] Failed to load IPTV settings:", e);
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

function monthsLabel(months: number): string {
  const map: Record<number, string> = {
    1: "شهر",
    3: "3 أشهر",
    6: "6 أشهر",
    12: "سنة",
  };
  return map[months] || `${months} شهر`;
}

async function resolveOrderDuration(supabase: ReturnType<typeof createClient>, order: { plan_id?: string | null; duration_months?: number | null }) {
  let duration = Number(order.duration_months) || 0;

  if (order.plan_id) {
    const { data: plan, error } = await supabase
      .from("subscription_plans")
      .select("duration_months")
      .eq("id", order.plan_id)
      .maybeSingle();

    if (error) throw error;
    if (plan?.duration_months) {
      duration = Number(plan.duration_months);
    }
  }

  if ([1, 3, 6, 12].includes(duration)) {
    return duration;
  }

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
  const r = Array.isArray(data) ? data[0] : data;
  if (!r) throw new Error("IPTV empty response");
  if (r.status === "false" || r.status === false) throw new Error(`IPTV: ${r.message || r.error}`);
  return r;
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
  console.log(`[IPTV] ${username} expires ${end.toISOString().split("T")[0]}`);
  return { user_id: result.user_id || null, username, password, m3u_url: m3uUrl, host: (USE_DYNAMIC_HOST && host) ? host : DEFAULT_HOST, start_date: new Date(), end_date: end };
}

async function renewIptvUser(apiKey: string, opts: { username: string; duration_months: number; notes?: string }) {
  const sub = monthsToSub(opts.duration_months);
  console.log(`[IPTV] Renew: ${opts.username} ${opts.duration_months}m → sub=${sub}`);
  const result = await iptvCall(apiKey, { action: "renew", user: opts.username, sub, notes: String(opts.notes || "") });
  const m3uUrl = result.url || "";
  const { host } = parseM3uUrl(m3uUrl);
  const end = new Date();
  end.setMonth(end.getMonth() + parseInt(sub));
  return { m3u_url: m3uUrl, host: (USE_DYNAMIC_HOST && host) ? host : DEFAULT_HOST, end_date: end };
}

async function sendKarzounWhatsApp(appkey: string, authkey: string, to: string, message: string) {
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

  if (!res.ok) {
    throw new Error(`Karzoun failed [${res.status}]: ${raw.slice(0, 200)}`);
  }

  try {
    const parsed = JSON.parse(raw);
    if (parsed?.status && parsed.status !== "success") {
      throw new Error(`Karzoun failed: ${raw.slice(0, 200)}`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Karzoun failed:")) {
      throw error;
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // Load IPTV settings from DB
  await loadIptvSettings(supabase);

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  // report_error is a public endpoint (no auth needed) for frontend error monitoring
  if (action === "report_error") {
    try {
      const body = await req.json();
      const { type, message, details } = body;
      if (!type || !message) {
        return new Response(JSON.stringify({ error: "type and message required" }), { status: 400, headers: corsHeaders });
      }
      await supabase.from("admin_alerts").insert({
        type: String(type).slice(0, 50),
        message: String(message).slice(0, 500),
        details: details || null,
      });
      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    } catch (e: any) {
      return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: corsHeaders });
    }
  }

  // All other actions require admin auth
  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
  }

  const token = authHeader.replace("Bearer ", "");
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
  }

  const { data: roleData } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .single();

  if (!roleData) {
    return new Response(JSON.stringify({ error: "Forbidden: admin role required" }), { status: 403, headers: corsHeaders });
  }

  try {
    switch (action) {
      case "orders": {
        const status = url.searchParams.get("status");
        let query = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(200);
        if (status) query = query.eq("status", status);
        const { data, error } = await query;
        if (error) throw error;

        // Enrich completed orders with subscription data
        const subIds = [...new Set((data || []).map((o: any) => o.subscription_id).filter(Boolean))];
        let subsMap: Record<string, any> = {};
        if (subIds.length > 0) {
          const { data: subs } = await supabase
            .from("subscriptions")
            .select("id, username, password, m3u_link, host, activated_at, expires_at, status")
            .in("id", subIds);
          if (subs) subs.forEach((s: any) => { subsMap[s.id] = s; });
        }

        const enriched = (data || []).map((o: any) => {
          const sub = o.subscription_id ? subsMap[o.subscription_id] : null;
          return {
            ...o,
            iptv_username: o.iptv_username || sub?.username || null,
            iptv_password: o.iptv_password || sub?.password || null,
            m3u_url: o.m3u_url || sub?.m3u_link || null,
            iptv_host: o.iptv_host || sub?.host || null,
            subscription_start: sub?.activated_at || null,
            subscription_end: sub?.expires_at || null,
          };
        });

        return new Response(JSON.stringify({ orders: enriched }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "subscriptions": {
        const { data, error } = await supabase.from("subscriptions").select("*").order("created_at", { ascending: false }).limit(200);
        if (error) throw error;
        return new Response(JSON.stringify({ subscriptions: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "customers": {
        const { data: customersList, error: custError } = await supabase
          .from("customers")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(500);
        if (custError) throw custError;

        const { data: subs, error: subsError } = await supabase
          .from("subscriptions")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1000);
        if (subsError) throw subsError;

        const subsByPhone: Record<string, any[]> = {};
        for (const sub of subs || []) {
          if (!subsByPhone[sub.phone]) subsByPhone[sub.phone] = [];
          subsByPhone[sub.phone].push(sub);
        }

        const customers = (customersList || []).map(c => ({
          id: c.id,
          customer_id: c.customer_id || null,
          name: c.name,
          phone: c.phone,
          device_type: c.device_type || null,
          device_os: c.device_os || null,
          city: c.city || null,
          country: c.country || null,
          ip_address: c.ip_address || null,
          user_agent: c.user_agent || null,
          created_at: c.created_at,
          updated_at: c.updated_at,
          subscriptions: subsByPhone[c.phone] || [],
          total_subs: (subsByPhone[c.phone] || []).length,
          active_subs: (subsByPhone[c.phone] || []).filter((s: any) => s.status === "active").length,
        }));

        const existingPhones = new Set((customersList || []).map(c => c.phone));
        for (const phone of Object.keys(subsByPhone)) {
          if (!existingPhones.has(phone)) {
            customers.push({
              id: null,
              customer_id: null,
              name: null,
              phone,
              device_type: null,
              device_os: null,
              city: null,
              country: null,
              ip_address: null,
              user_agent: null,
              created_at: subsByPhone[phone][0]?.created_at || null,
              updated_at: null,
              subscriptions: subsByPhone[phone],
              total_subs: subsByPhone[phone].length,
              active_subs: subsByPhone[phone].filter((s: any) => s.status === "active").length,
            });
          }
        }

        return new Response(JSON.stringify({ customers }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "alerts": {
        const { data, error } = await supabase.from("admin_alerts").select("*").order("created_at", { ascending: false }).limit(100);
        if (error) throw error;
        return new Response(JSON.stringify({ alerts: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "resolve_alert": {
        const body = await req.json();
        const { alert_id } = body;
        if (!alert_id) throw new Error("alert_id required");
        const { error } = await supabase.from("admin_alerts").update({ resolved: true }).eq("id", alert_id);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "credit": {
        const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
        if (!IPTV_API_KEY) {
          return new Response(JSON.stringify({ credit: "0", error: "IPTV_API_KEY not configured" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        try {
          const data = await iptvCall(IPTV_API_KEY, { action: "reseller" });
          return new Response(JSON.stringify({ credit: data?.credits || "0", username: data?.username || "", status: data?.status }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        } catch (e: any) {
          console.error("[admin-api] credit error:", e.message);
          return new Response(JSON.stringify({ credit: "0", error: e.message }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      }

      case "retry": {
        const body = await req.json();
        const orderId = body.order_id;
        if (!orderId) throw new Error("order_id required");

        const { data: order } = await supabase.from("orders").select("*").eq("id", orderId).single();
        if (!order) throw new Error("Order not found");

        const SALLA_WEBHOOK_SECRET = Deno.env.get("SALLA_WEBHOOK_SECRET")!;
        const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/salla-webhook`;
        const webhookRes = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${SALLA_WEBHOOK_SECRET}`,
            "x-salla-signature": SALLA_WEBHOOK_SECRET,
          },
          body: JSON.stringify({
            event: "order.completed",
            data: {
              id: order.salla_order_id,
              customer: { mobile: order.customer_phone, name: order.customer_name },
              total: { amount: order.amount },
              items: [{ name: order.product_name, product_id: order.salla_product_id }],
            },
          }),
        });
        const result = await webhookRes.json();
        return new Response(JSON.stringify({ success: true, result }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "webhook_logs": {
        const { data, error } = await supabase.from("webhook_logs").select("*").order("created_at", { ascending: false }).limit(50);
        if (error) throw error;
        return new Response(JSON.stringify({ logs: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "stats": {
        const [ordersRes, subsRes, alertsRes, customersRes] = await Promise.all([
          supabase.from("orders").select("status"),
          supabase.from("subscriptions").select("status"),
          supabase.from("admin_alerts").select("resolved").eq("resolved", false),
          supabase.from("customers").select("id, country, city, created_at, device_type"),
        ]);
        
        const customerData = customersRes.data || [];
        const countryMap: Record<string, number> = {};
        const cityMap: Record<string, number> = {};
        const deviceMap: Record<string, number> = {};
        const dailyRegistrations: Record<string, number> = {};
        
        for (const c of customerData) {
          if (c.country) countryMap[c.country] = (countryMap[c.country] || 0) + 1;
          if (c.city) cityMap[c.city] = (cityMap[c.city] || 0) + 1;
          if (c.device_type) deviceMap[c.device_type] = (deviceMap[c.device_type] || 0) + 1;
          if (c.created_at) {
            const day = c.created_at.slice(0, 10);
            dailyRegistrations[day] = (dailyRegistrations[day] || 0) + 1;
          }
        }

        return new Response(JSON.stringify({
          orders: {
            total: ordersRes.data?.length || 0,
            completed: ordersRes.data?.filter(o => o.status === "completed").length || 0,
            pending: ordersRes.data?.filter(o => o.status === "pending").length || 0,
            failed: ordersRes.data?.filter(o => o.status === "failed").length || 0,
          },
          subscriptions: {
            total: subsRes.data?.length || 0,
            active: subsRes.data?.filter(s => s.status === "active").length || 0,
          },
          customers_count: customerData.length,
          unresolved_alerts: alertsRes.data?.length || 0,
          analytics: {
            countries: countryMap,
            cities: cityMap,
            devices: deviceMap,
            daily_registrations: dailyRegistrations,
          },
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update_order": {
        const body = await req.json();
        const { order_id, ...updates } = body;
        if (!order_id) throw new Error("order_id required");
        const allowedFields = ["salla_order_id", "customer_name", "customer_phone", "product_name", "amount", "currency", "duration_months", "status", "error_message", "salla_product_id"];
        const safeUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        for (const key of allowedFields) {
          if (key in updates) safeUpdates[key] = updates[key];
        }
        const { error } = await supabase.from("orders").update(safeUpdates).eq("id", order_id);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update_customer": {
        const body = await req.json();
        const { customer_id, ...updates } = body;
        if (!customer_id) throw new Error("customer_id required");
        const allowedFields = ["name", "phone"];
        const safeUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        for (const key of allowedFields) {
          if (key in updates) safeUpdates[key] = updates[key];
        }
        const { error } = await supabase.from("customers").update(safeUpdates).eq("id", customer_id);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "delete_order": {
        const body = await req.json();
        const { order_id } = body;
        if (!order_id) throw new Error("order_id required");
        const { error } = await supabase.from("orders").delete().eq("id", order_id);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "delete_customer": {
        const body = await req.json();
        const { customer_id } = body;
        if (!customer_id) throw new Error("customer_id required");
        const { error } = await supabase.from("customers").delete().eq("id", customer_id);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "create_order": {
        const body = await req.json();
        const { salla_order_id, customer_name, customer_phone, product_name, amount, currency, duration_months, status: orderStatus, username, password: orderPassword } = body;
        if (!customer_phone || !salla_order_id) throw new Error("customer_phone and salla_order_id required");
        if (!username || !orderPassword) throw new Error("username and password required");

        const { error: orderError } = await supabase.from("orders").insert({
          salla_order_id,
          customer_name: customer_name || null,
          customer_phone,
          product_name: product_name || null,
          amount: amount || null,
          currency: currency || "SAR",
          duration_months: duration_months || 1,
          status: orderStatus || "pending",
        });
        if (orderError) throw orderError;

        const { error: subError } = await supabase.from("subscriptions").insert({
          phone: customer_phone,
          username,
          password: orderPassword,
          duration_months: duration_months || 1,
          status: orderStatus === "completed" ? "active" : "pending",
          salla_order_id,
          package_name: product_name || "الباقة الشاملة",
        });
        if (subError) {
          console.error("[admin-api] create subscription error:", subError);
        }

        const { data: existingCustomer } = await supabase
          .from("customers")
          .select("id")
          .eq("phone", customer_phone)
          .maybeSingle();

        if (!existingCustomer && customer_name) {
          await supabase.from("customers").insert({
            name: customer_name,
            phone: customer_phone,
          });
        }

        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "create_customer": {
        const body = await req.json();
        const { name, phone } = body;
        if (!phone) throw new Error("phone required");
        if (!name) throw new Error("name required");
        const { error } = await supabase.from("customers").insert({ name, phone });
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "create_alert": {
        const body = await req.json();
        const { type: alertType, message: alertMessage, details: alertDetails } = body;
        if (!alertType || !alertMessage) throw new Error("type and message required");
        const { error } = await supabase.from("admin_alerts").insert({
          type: alertType,
          message: alertMessage,
          details: alertDetails || null,
        });
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "chatbot_settings": {
        if (req.method === "GET" || !["POST", "PUT", "PATCH"].includes(req.method)) {
          const { data, error } = await supabase.from("chatbot_settings").select("*").eq("id", 1).single();
          if (error) throw error;
          return new Response(JSON.stringify({ success: true, settings: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const body = await req.json();
        const allowedFields = [
          "model", "system_prompt", "temperature", "max_tokens",
          "top_p", "frequency_penalty", "presence_penalty", "max_history",
          "welcome_message", "suggestions", "error_message", "is_active",
          "daily_token_limit", "per_user_limit"
        ];
        const safeUpdates: Record<string, unknown> = { updated_at: new Date().toISOString(), updated_by: user.email || "admin" };
        for (const key of allowedFields) {
          if (key in body) safeUpdates[key] = body[key];
        }
        if (safeUpdates.temperature !== undefined) {
          const t = Number(safeUpdates.temperature);
          if (t < 0 || t > 1) throw new Error("temperature must be between 0 and 1");
        }
        if (safeUpdates.max_tokens !== undefined) {
          const mt = Number(safeUpdates.max_tokens);
          if (mt < 100 || mt > 4000) throw new Error("max_tokens must be between 100 and 4000");
        }
        const { error } = await supabase.from("chatbot_settings").update(safeUpdates).eq("id", 1);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "chatbot_stats": {
        const { data: logsData } = await supabase.from("chat_logs").select("rating, response_time_ms, created_at");
        const logs = logsData || [];
        const total = logs.length;
        const positive = logs.filter((l: any) => l.rating === 1).length;
        const negative = logs.filter((l: any) => l.rating === 0).length;
        const avgResponseTime = total > 0 ? Math.round(logs.reduce((s: number, l: any) => s + (l.response_time_ms || 0), 0) / total) : 0;

        const { data: settings } = await supabase.from("chatbot_settings").select("daily_token_limit").eq("id", 1).single();

        return new Response(JSON.stringify({
          success: true,
          stats: {
            tokens_today: 0,
            daily_token_limit: settings?.daily_token_limit || 100000,
            token_usage_percent: 0,
            total_messages: total,
            positive_ratings: positive,
            negative_ratings: negative,
            avg_response_time: avgResponseTime,
          }
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "approve_order": {
        const body = await req.json();
        const { order_id } = body;
        if (!order_id) throw new Error("order_id required");

        const { data: order } = await supabase.from("orders").select("*").eq("id", order_id).single();
        if (!order) throw new Error("Order not found");
        if (order.status === "completed" && order.subscription_id) {
          return new Response(JSON.stringify({ success: true, alreadyCompleted: true, isRenewal: false }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY")!;
        const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY")!;
        const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY")!;
        const SITE_URL = "https://supr4k.com";
        const duration = await resolveOrderDuration(supabase, order);
        const isRenewal = order.order_type === "renewal";

        let username: string;
        let password: string;
        let m3uLink: string;
        let host: string;
        let endDate: Date;
        let iptvUserId: string | null = null;

        if (isRenewal && order.iptv_username) {
          // Renew existing user
          const renewResult = await renewIptvUser(IPTV_API_KEY, {
            username: order.iptv_username,
            duration_months: duration,
            notes: [order.order_number, order.customer_name].filter(Boolean).join(" — "),
          });
          username = order.iptv_username;
          password = order.iptv_password || '';
          m3uLink = renewResult.m3u_url || `http://neo4kpro.me:80/get.php?username=${username}&password=${password}&type=m3u_plus`;
          host = renewResult.host;
          endDate = renewResult.end_date;
        } else {
          // New IPTV account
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
        }

        const { data: newSub, error: insertSubError } = await supabase.from("subscriptions").insert({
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

        if (insertSubError || !newSub) {
          throw insertSubError || new Error("Failed to save subscription");
        }

        const { error: updateOrderError } = await supabase.from("orders").update({
          status: "completed",
          duration_months: duration,
          subscription_id: newSub.id,
          confirmed_at: new Date().toISOString(),
          error_message: null,
          updated_at: new Date().toISOString(),
          iptv_username: username,
          iptv_password: password,
          iptv_host: host,
          m3u_url: m3uLink,
        }).eq("id", order_id);

        if (updateOrderError) throw updateOrderError;

        const whatsappMsg = `✅ تم تفعيل اشتراكك بنجاح!\n\n📋 بيانات الدخول:\n👤 اسم المستخدم: ${username}\n🔑 كلمة المرور: ${password}\n\n🌐 السيرفر: ${host}\n\n🔗 رابط M3U:\n${m3uLink}\n\n⏰ مدة الاشتراك: ${monthsLabel(duration)}\n\n📱 لمتابعة اشتراكك:\n${SITE_URL}/my-account\n\nشكراً لثقتك! 💜`;

        try {
          await sendKarzounWhatsApp(KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, order.customer_phone, whatsappMsg);
        } catch (e) {
          console.error("[admin-api] WhatsApp failed:", e);
        }

        return new Response(JSON.stringify({ success: true, isRenewal, username }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "get_admin_settings": {
        const { data, error } = await supabase.from("admin_settings").select("*").eq("id", 1).single();
        if (error) throw error;
        return new Response(JSON.stringify(data), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update_admin_settings": {
        const body = await req.json();
        const { auto_activate } = body;
        const { error } = await supabase.from("admin_settings").update({
          auto_activate: !!auto_activate,
          updated_at: new Date().toISOString(),
        }).eq("id", 1);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "reject_order": {
        const body = await req.json();
        const { order_id, reason } = body;
        if (!order_id) throw new Error("order_id required");

        const { data: order } = await supabase.from("orders").select("*").eq("id", order_id).single();
        if (!order) throw new Error("Order not found");

        await supabase.from("orders").update({
          status: "cancelled",
          admin_note: reason || "تم رفض الطلب",
          updated_at: new Date().toISOString(),
        }).eq("id", order_id);

        const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
        const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
        if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY) {
          const msg = `❌ عذراً، تم رفض طلبك رقم ${order.order_number || order_id}.\n\nالسبب: ${reason || "لم يتم التحقق من الدفع"}\n\nللمساعدة تواصل معنا عبر الواتساب.`;
          try {
            await sendKarzounWhatsApp(KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, order.customer_phone, msg);
          } catch (e) {
            console.error("[admin-api] WhatsApp reject notification failed:", e);
          }
        }

        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "get_payment_methods": {
        const { data, error } = await supabase.from("payment_methods_settings").select("*").order("sort_order");
        if (error) throw error;
        return new Response(JSON.stringify({ methods: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update_payment_method": {
        const body = await req.json();
        const { method_id, is_enabled } = body;
        if (!method_id) throw new Error("method_id required");
        const { error } = await supabase.from("payment_methods_settings").update({
          is_enabled: !!is_enabled,
          updated_at: new Date().toISOString(),
        }).eq("id", method_id);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "get_iptv_settings": {
        const { data, error } = await supabase.from("iptv_settings").select("*").eq("id", 1).single();
        if (error) throw error;
        return new Response(JSON.stringify({ settings: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update_iptv_settings": {
        const body = await req.json();
        const allowedFields = ["api_url", "pack_id", "default_host", "use_dynamic_host"];
        const safeUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        for (const key of allowedFields) {
          if (key in body) safeUpdates[key] = body[key];
        }
        const { error } = await supabase.from("iptv_settings").update(safeUpdates).eq("id", 1);
        if (error) throw error;
        // Reload settings
        await loadIptvSettings(supabase);
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
    }
  } catch (e: any) {
    console.error("[admin-api]", e);
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: corsHeaders });
  }
});
