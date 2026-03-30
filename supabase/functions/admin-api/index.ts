import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { provisionOrder, sendKarzounWhatsApp } from "../_shared/iptv-provision.ts";

const IPTV_BASE = "https://4k.cms-only.ru/api/api.php";

async function iptvCall(apiKey: string, params: Record<string, string>): Promise<any> {
  const url = new URL(IPTV_BASE);
  url.searchParams.set("api_key", apiKey);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(20000) });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error(`IPTV bad JSON: ${text.slice(0, 100)}`); }
  const result = Array.isArray(data) ? data[0] : data;
  if (!result) throw new Error("IPTV empty response");
  if (result.status === "false" || result.status === false) throw new Error(`IPTV: ${result.message || result.error}`);
  return result;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

/** Silently fetch device_info from Neo 4K and update subscription expiry */
async function syncSubscriptionFromNeo4K(supabase: any, username: string, password: string, subscriptionId?: string | null): Promise<{ expiresAt: string | null; daysRemaining: number } | null> {
  const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
  if (!IPTV_API_KEY || !username || !password) return null;
  try {
    const url = new URL(IPTV_BASE);
    url.searchParams.set("api_key", IPTV_API_KEY);
    url.searchParams.set("action", "device_info");
    url.searchParams.set("username", username);
    url.searchParams.set("password", password);
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
    const text = await res.text();
    let data: any;
    try { data = JSON.parse(text); } catch { return null; }
    const result = Array.isArray(data) ? data[0] : data;
    if (!result || result.status === "false" || result.status === false) return null;
    const expDate = result.expire || result.exp_date || result.expires || result.expiry || null;
    if (!expDate) return null;
    let expTs: number;
    if (/^\d+$/.test(String(expDate))) {
      expTs = parseInt(String(expDate)) * 1000;
    } else {
      expTs = new Date(expDate).getTime();
    }
    if (isNaN(expTs)) return null;
    const daysRemaining = Math.max(0, Math.ceil((expTs - Date.now()) / 86400000));
    const expiresAt = new Date(expTs).toISOString();

    // Update subscription in DB
    if (subscriptionId) {
      await supabase.from("subscriptions").update({
        expires_at: expiresAt,
        status: daysRemaining > 0 ? "active" : "expired",
        updated_at: new Date().toISOString(),
      }).eq("id", subscriptionId);
    }

    return { expiresAt, daysRemaining };
  } catch {
    return null;
  }
}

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
        const limit = parseInt(url.searchParams.get("limit") || "200");
        const offset = parseInt(url.searchParams.get("offset") || "0");
        const search = url.searchParams.get("search") || "";

        // Get total count (exclude awaiting_payment unless explicitly filtered)
        // "completed" filter shows only new orders, not renewals
        let countQuery = supabase.from("orders").select("id", { count: "exact", head: true });
        if (status === "completed") {
          countQuery = countQuery.eq("status", "completed").or("order_type.eq.new,order_type.is.null");
        } else if (status) {
          countQuery = countQuery.eq("status", status);
        } else {
          countQuery = countQuery.neq("status", "awaiting_payment");
        }
        const { count: totalCount } = await countQuery;

        let query = supabase.from("orders").select("*").order("created_at", { ascending: false }).range(offset, offset + limit - 1);
        if (status === "completed") {
          query = query.eq("status", "completed").or("order_type.eq.new,order_type.is.null");
        } else if (status) {
          query = query.eq("status", status);
        } else {
          query = query.neq("status", "awaiting_payment");
        }
        if (search) {
          query = query.or(`customer_name.ilike.%${search}%,customer_phone.ilike.%${search}%,order_number.ilike.%${search}%,salla_order_id.ilike.%${search}%`);
        }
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
            subscription_start: sub?.activated_at || null,
            subscription_end: sub?.expires_at || null,
          };
        });

        return new Response(JSON.stringify({ orders: enriched, total: totalCount || 0 }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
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

      case "delete_subscription": {
        const body = await req.json();
        const { subscription_id } = body;
        if (!subscription_id) throw new Error("subscription_id required");
        // First nullify subscription_id in related orders to avoid FK constraint
        await supabase.from("orders").update({ subscription_id: null }).eq("subscription_id", subscription_id);
        // Then delete the subscription
        const { error } = await supabase.from("subscriptions").delete().eq("id", subscription_id);
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update_subscription": {
        const body = await req.json();
        const { subscription_id, username, password, host, expires_at } = body;
        if (!subscription_id) throw new Error("subscription_id required");
        const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (username !== undefined) updates.username = username;
        if (password !== undefined) updates.password = password;
        if (host !== undefined) updates.host = host;
        if (expires_at !== undefined) updates.expires_at = expires_at;
        // Rebuild m3u_link if username/password changed
        if (username || password) {
          const { data: sub } = await supabase.from("subscriptions").select("username, password, host").eq("id", subscription_id).single();
          if (sub) {
            const u = username || sub.username;
            const p = password || sub.password;
            const h = host || sub.host || "http://4k.cms-only.ru";
            updates.m3u_link = `${h}/get.php?username=${u}&password=${p}&type=m3u_plus&output=ts`;
          }
        }
        const { error } = await supabase.from("subscriptions").update(updates).eq("id", subscription_id);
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

      case "lookup_iptv_user": {
        const body = await req.json();
        const { username, password: pwd } = body;
        if (!username || !pwd) throw new Error("username and password required");

        // Call IPTV player_api to get user info
        try {
          const playerUrl = `http://4k.cms-only.ru/player_api.php?username=${encodeURIComponent(username)}&password=${encodeURIComponent(pwd)}`;
          const iptvRes = await fetch(playerUrl, { signal: AbortSignal.timeout(15000) });
          const iptvData = await iptvRes.json();
          const userInfo = iptvData?.user_info;
          if (!userInfo) throw new Error("User not found");

          const expiresAt = userInfo.exp_date
            ? new Date(Number(userInfo.exp_date) * 1000).toISOString()
            : null;
          const serverInfo = iptvData?.server_info;
          const host = serverInfo?.url ? `${serverInfo.url}:${serverInfo.port || '80'}` : "http://4k.cms-only.ru";

          return new Response(JSON.stringify({
            expires_at: expiresAt,
            host,
            status: userInfo.status || "unknown",
            max_connections: userInfo.max_connections,
            created_at: userInfo.created_at ? new Date(Number(userInfo.created_at) * 1000).toISOString() : null,
          }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        } catch (e: any) {
          throw new Error("Failed to lookup IPTV user: " + e.message);
        }
      }

      case "create_order": {
        const body = await req.json();
        const { customer_name, customer_phone, product_name, amount, currency, status: orderStatus, username, password: orderPassword, iptv_host, iptv_expires_at } = body;
        if (!customer_phone) throw new Error("customer_phone required");

        const isManual = orderStatus === "completed_manual";
        if (isManual && (!username || !orderPassword)) throw new Error("username and password required for manual completion");

        // Calculate duration from iptv_expires_at if available, otherwise default 1
        let duration_months = 1;
        if (iptv_expires_at) {
          const now = new Date();
          const exp = new Date(iptv_expires_at);
          const diffMonths = Math.max(1, Math.round((exp.getTime() - now.getTime()) / (30.44 * 24 * 60 * 60 * 1000)));
          duration_months = diffMonths;
        }

        const hostValue = iptv_host || "http://4k.cms-only.ru";

        // Insert order — order_number is auto-generated by trigger
        const orderInsert: Record<string, unknown> = {
          customer_name: customer_name || null,
          customer_phone,
          product_name: product_name || null,
          amount: amount || null,
          currency: currency || "SAR",
          duration_months,
          status: orderStatus || "pending",
          payment_method: "manual",
        };

        // For completed_manual, store IPTV creds on the order
        if (isManual) {
          orderInsert.iptv_username = username;
          orderInsert.iptv_password = orderPassword;
          orderInsert.iptv_host = hostValue;
        }

        const { data: newOrder, error: orderError } = await supabase.from("orders").insert(orderInsert).select("id, order_number").single();
        if (orderError) throw orderError;

        // Create subscription if we have credentials
        if (username && orderPassword) {
          const now = new Date();
          const expiresAt = iptv_expires_at ? new Date(iptv_expires_at) : (() => {
            const d = new Date(now);
            d.setMonth(d.getMonth() + duration_months);
            return d;
          })();

          const { data: subData, error: subError } = await supabase.from("subscriptions").insert({
            phone: customer_phone,
            username,
            password: orderPassword,
            duration_months,
            status: "active",
            package_name: product_name || "الباقة الشاملة",
            host: hostValue,
            m3u_link: `http://4k.cms-only.ru/get.php?username=${username}&password=${orderPassword}&type=m3u_plus&output=ts`,
            activated_at: now.toISOString(),
            expires_at: expiresAt.toISOString(),
          }).select("id").single();

          if (subError) {
            console.error("[admin-api] create subscription error:", subError);
          } else if (subData) {
            await supabase.from("orders").update({
              subscription_id: subData.id,
              m3u_url: `http://4k.cms-only.ru/get.php?username=${username}&password=${orderPassword}&type=m3u_plus&output=ts`,
            }).eq("id", newOrder.id);
          }
        }

        return new Response(JSON.stringify({ success: true, order_number: newOrder?.order_number }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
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

        const result = await provisionOrder(supabase, order);
        return new Response(JSON.stringify(result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "get_admin_settings": {
        const { data, error } = await supabase.from("admin_settings").select("*").eq("id", 1).single();
        if (error) throw error;
        return new Response(JSON.stringify(data), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update_admin_settings": {
        const body = await req.json();
        const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if ("auto_activate" in body) updates.auto_activate = !!body.auto_activate;
        if ("auto_approve" in body) updates.auto_approve = !!body.auto_approve;
        if ("auto_approve_methods" in body) updates.auto_approve_methods = body.auto_approve_methods;
        const { error } = await supabase.from("admin_settings").update(updates).eq("id", 1);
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

      case "import_customers": {
        const body = await req.json();
        const { rows } = body;
        if (!rows || !Array.isArray(rows) || rows.length === 0) throw new Error("rows required");

        let new_customers = 0;
        let existing_customers = 0;
        let orders_added = 0;
        let skipped_duplicates = 0;
        const errors: { row: number; phone: string; reason: string }[] = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          try {
            const phone = String(row.customer_phone || "").trim();
            if (!phone || phone.length < 8) {
              errors.push({ row: i + 1, phone, reason: "رقم غير صحيح" });
              continue;
            }

            // Check if customer exists
            const { data: existingCust } = await supabase
              .from("customers")
              .select("id")
              .eq("phone", phone)
              .maybeSingle();

            if (existingCust) {
              existing_customers++;
            } else {
              const { error: custErr } = await supabase.from("customers").insert({
                name: row.customer_name || "عميل مستورد",
                phone,
              });
              if (custErr) {
                existing_customers++;
              } else {
                new_customers++;
              }
            }

            // ── Duplicate check: skip if order with same phone+username already exists ──
            if (row.username) {
              const { data: existingOrder } = await supabase
                .from("orders")
                .select("id")
                .eq("customer_phone", phone)
                .eq("iptv_username", row.username)
                .eq("status", "completed_manual")
                .maybeSingle();

              if (existingOrder) {
                skipped_duplicates++;
                continue;
              }
            }

            // ── Fetch real data from IPTV server if credentials provided ──
            let fetchedHost = row.host || "http://4k.cms-only.ru";
            let fetchedExpiry = row.expiry_date || "";
            let fetchedM3u = row.m3u_url || "";

            if (row.username && row.password) {
              try {
                const playerUrl = `http://4k.cms-only.ru/player_api.php?username=${encodeURIComponent(row.username)}&password=${encodeURIComponent(row.password)}`;
                const iptvRes = await fetch(playerUrl, { signal: AbortSignal.timeout(10000) });
                const iptvData = await iptvRes.json();
                const userInfo = iptvData?.user_info;
                const serverInfo = iptvData?.server_info;

                if (userInfo && userInfo.auth === 1) {
                  if (userInfo.exp_date) {
                    fetchedExpiry = new Date(Number(userInfo.exp_date) * 1000).toISOString();
                  }
                  if (serverInfo?.url) {
                    fetchedHost = serverInfo.port ? `${serverInfo.url}:${serverInfo.port}` : serverInfo.url;
                  }
                  if (!fetchedM3u) {
                    fetchedM3u = `${fetchedHost}/get.php?username=${row.username}&password=${row.password}&type=m3u_plus&output=ts`;
                  }
                }
              } catch (e: any) {
                console.warn(`[import] IPTV lookup failed for ${row.username}: ${e.message}`);
              }
            }

            // Calculate duration_months from dates
            let duration_months = 1;
            if (row.subscription_date && fetchedExpiry) {
              const start = new Date(row.subscription_date);
              const end = new Date(fetchedExpiry);
              if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
                duration_months = Math.max(1, Math.round((end.getTime() - start.getTime()) / (30.44 * 24 * 60 * 60 * 1000)));
              }
            }

            // Insert order
            const orderInsert: Record<string, unknown> = {
              customer_name: row.customer_name || null,
              customer_phone: phone,
              product_name: row.platform_name || null,
              platform_name: row.platform_name || null,
              status: "completed_manual",
              payment_method: "manual",
              duration_months,
              order_type: "new",
              iptv_username: row.username || null,
              iptv_password: row.password || null,
              iptv_host: fetchedHost,
              m3u_url: fetchedM3u || null,
            };

            if (row.order_number) {
              orderInsert.salla_order_id = row.order_number;
            }

            const { data: newOrder, error: orderErr } = await supabase.from("orders").insert(orderInsert).select("id").single();
            if (orderErr) {
              errors.push({ row: i + 1, phone, reason: orderErr.message });
              continue;
            }
            orders_added++;

            // Create subscription if we have credentials (NO new IPTV account created — just storing existing creds)
            if (row.username && row.password) {
              const now = new Date();
              const activatedAt = row.subscription_date ? new Date(row.subscription_date) : now;
              const expiresAt = fetchedExpiry ? new Date(fetchedExpiry) : (() => {
                const d = new Date(now);
                d.setMonth(d.getMonth() + duration_months);
                return d;
              })();

              const m3uLink = fetchedM3u || `${fetchedHost}/get.php?username=${row.username}&password=${row.password}&type=m3u_plus&output=ts`;

              const { data: subData } = await supabase.from("subscriptions").insert({
                phone,
                username: row.username,
                password: row.password,
                duration_months,
                status: "active",
                package_name: row.platform_name || "الباقة الشاملة",
                host: fetchedHost,
                m3u_link: m3uLink,
                activated_at: activatedAt.toISOString(),
                expires_at: expiresAt.toISOString(),
              }).select("id").single();

              if (subData) {
                await supabase.from("orders").update({
                  subscription_id: subData.id,
                  m3u_url: m3uLink,
                }).eq("id", newOrder.id);
              }
            }
          } catch (e: any) {
            errors.push({ row: i + 1, phone: row.customer_phone || "", reason: e.message });
          }
        }

        return new Response(JSON.stringify({ new_customers, existing_customers, orders_added, skipped_duplicates, errors }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "order_detail": {
        const orderId = url.searchParams.get("order_id");
        if (!orderId) throw new Error("order_id required");

        const { data: order, error: orderErr } = await supabase.from("orders").select("*").eq("id", orderId).single();
        if (orderErr || !order) throw new Error("Order not found");

        // Get subscription data if linked
        let subscription = null;
        if (order.subscription_id) {
          const { data: sub } = await supabase.from("subscriptions").select("*").eq("id", order.subscription_id).single();
          subscription = sub;
        }

        // Get customer data
        let customer = null;
        if (order.customer_phone) {
          const { data: cust } = await supabase.from("customers").select("*").eq("phone", order.customer_phone).maybeSingle();
          customer = cust;
        }

        // Get plan data
        let plan = null;
        if (order.plan_id) {
          const { data: p } = await supabase.from("subscription_plans").select("*").eq("id", order.plan_id).maybeSingle();
          plan = p;
        }

        // Get webhook logs related to this order (via tamara_order_id or salla_order_id)
        let webhookLogs: any[] = [];
        if (order.tamara_order_id) {
          const { data: logs } = await supabase.from("webhook_logs").select("*")
            .or(`payload->>order_id.eq.${order.tamara_order_id},payload->>order_reference_id.eq.${order.id}`)
            .order("created_at", { ascending: false }).limit(10);
          webhookLogs = logs || [];
        }
        if (order.salla_order_id && webhookLogs.length === 0) {
          const { data: logs } = await supabase.from("webhook_logs").select("*")
            .order("created_at", { ascending: false }).limit(20);
          // Filter in-memory for salla_order_id match
          webhookLogs = (logs || []).filter((l: any) => {
            const p = l.payload;
            return p?.data?.id?.toString() === order.salla_order_id?.toString();
          }).slice(0, 5);
        }

        // Get tabby payment data if payment method is tabby
        let tabbyPayment = null;
        if (order.payment_method === 'tabby') {
          const { data: tp } = await supabase.from("tabby_payments").select("*").eq("order_id", order.id).maybeSingle();
          tabbyPayment = tp;
        }

        // ── Auto-sync with Neo 4K ──
        const isCompleted = ["completed", "completed_manual", "renewal_completed"].includes(order.status);
        const syncUsername = order.iptv_username || subscription?.username;
        const syncPassword = order.iptv_password || subscription?.password;
        let syncedExpiresAt: string | null = null;
        if (isCompleted && syncUsername && syncPassword) {
          const syncResult = await syncSubscriptionFromNeo4K(supabase, syncUsername, syncPassword, order.subscription_id);
          if (syncResult?.expiresAt) {
            syncedExpiresAt = syncResult.expiresAt;
            if (subscription) subscription.expires_at = syncResult.expiresAt;
          }
        }

        return new Response(JSON.stringify({
          order: {
            ...order,
            iptv_username: order.iptv_username || subscription?.username || null,
            iptv_password: order.iptv_password || subscription?.password || null,
            m3u_url: order.m3u_url || subscription?.m3u_link || null,
            subscription_start: subscription?.activated_at || null,
            subscription_end: syncedExpiresAt || subscription?.expires_at || null,
          },
          subscription,
          customer,
          plan,
          webhook_logs: webhookLogs,
          tabby_payment: tabbyPayment,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "quick_register": {
        const body = await req.json();
        const { name, phone, salla_order_id, duration_months, bouquet } = body;
        if (!name || !phone || !salla_order_id) throw new Error("name, phone, salla_order_id required");

        let normalizedPhone = String(phone).replace(/[^\d+]/g, '');
        if (normalizedPhone.startsWith('+')) normalizedPhone = normalizedPhone.slice(1);
        if (normalizedPhone.startsWith('00')) normalizedPhone = normalizedPhone.slice(2);
        if (normalizedPhone.startsWith('05') && normalizedPhone.length === 10) normalizedPhone = '966' + normalizedPhone.slice(1);
        if (normalizedPhone.startsWith('5') && normalizedPhone.length === 9) normalizedPhone = '966' + normalizedPhone;
        if (normalizedPhone.length < 8) throw new Error("الرقم غير صحيح");
        normalizedPhone = '+' + normalizedPhone;

        const durationVal = [1, 3, 6, 12].includes(Number(duration_months)) ? Number(duration_months) : 1;

        // Get or create customer
        const { data: existingCust } = await supabase
          .from("customers")
          .select("id")
          .eq("phone", normalizedPhone)
          .maybeSingle();

        if (!existingCust) {
          const { error: custErr } = await supabase.from("customers").insert({
            name,
            phone: normalizedPhone,
          });
          if (custErr) console.warn("[quick_register] customer insert:", custErr.message);
        }

        // Create IPTV user via API
        const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
        if (!IPTV_API_KEY) throw new Error("IPTV_API_KEY not configured");

        const sub = durationVal <= 1 ? "1" : durationVal <= 3 ? "3" : durationVal <= 6 ? "6" : "12";
        const iptvParams: Record<string, string> = { action: "new", type: "m3u", sub, pack: "42931", notes: normalizedPhone };
        if (bouquet) iptvParams.bouquet = bouquet;

        const iptvResult = await iptvCall(IPTV_API_KEY, iptvParams);
        const m3uUrl = iptvResult.url || "";
        // Parse credentials from M3U URL
        let username = "", password = "", host = "http://4k.cms-only.ru";
        if (m3uUrl) {
          try {
            const u = new URL(m3uUrl.startsWith("http") ? m3uUrl : `http:${m3uUrl}`);
            username = u.searchParams.get("username") || "";
            password = u.searchParams.get("password") || "";
            host = `${u.protocol}//${u.hostname}${u.port ? ':' + u.port : ''}`;
          } catch {
            const um = m3uUrl.match(/[?&]username=([^&]+)/);
            const pm = m3uUrl.match(/[?&]password=([^&]+)/);
            if (um) username = decodeURIComponent(um[1]);
            if (pm) password = decodeURIComponent(pm[1]);
          }
        }
        if (!username || !password) throw new Error("فشل في إنشاء بيانات IPTV");

        const now = new Date();
        const expiresAt = new Date(now);
        expiresAt.setMonth(expiresAt.getMonth() + durationVal);

        // Create subscription
        const { data: subData, error: subErr } = await supabase.from("subscriptions").insert({
          phone: normalizedPhone,
          username,
          password,
          host,
          m3u_link: m3uUrl,
          package_name: "الباقة الشاملة",
          duration_months: durationVal,
          iptv_sub_id: iptvResult.user_id?.toString() || null,
          activated_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
          status: "active",
        }).select("id").single();
        if (subErr || !subData) throw subErr || new Error("Failed to create subscription");

        // Create order
        const { data: newOrder, error: orderErr } = await supabase.from("orders").insert({
          customer_name: name,
          customer_phone: normalizedPhone,
          salla_order_id,
          product_name: "الباقة الشاملة",
          duration_months: durationVal,
          status: "completed",
          payment_method: "manual",
          order_type: "new",
          iptv_username: username,
          iptv_password: password,
          iptv_host: host,
          m3u_url: m3uUrl,
          subscription_id: subData.id,
          confirmed_at: now.toISOString(),
        }).select("id, order_number").single();
        if (orderErr) throw orderErr;

        // Send WhatsApp
        const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY") || "";
        const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY") || "";
        const durationLabel: Record<number, string> = { 1: "شهر", 3: "3 أشهر", 6: "6 أشهر", 12: "سنة" };
        if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY) {
          const msg = `✅ تم تفعيل اشتراكك بنجاح!\n\n📋 بيانات الدخول:\n👤 اسم المستخدم: ${username}\n🔑 كلمة المرور: ${password}\n\n🔗 رابط M3U:\n${m3uUrl}\n\n🌐 السيرفر: ${host}\n\n⏰ مدة الاشتراك: ${durationLabel[durationVal] || durationVal + " شهر"}\n\n📱 لمتابعة اشتراكك:\nhttps://supr4k.com/my-account\n\nشكراً لثقتك! 💜`;
          try {
            await sendKarzounWhatsApp(KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, normalizedPhone, msg);
          } catch (e) {
            console.error("[quick_register] WhatsApp failed:", e);
          }
        }

        return new Response(JSON.stringify({
          username,
          password,
          m3u_url: m3uUrl,
          host,
          order_number: newOrder?.order_number || "",
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "iptv_bouquets": {
        // Fetch bouquets/packages from IPTV API
        const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
        if (!IPTV_API_KEY) throw new Error("IPTV_API_KEY not configured");

        try {
          const apiUrl = new URL(IPTV_BASE);
          apiUrl.searchParams.set("api_key", IPTV_API_KEY);
          apiUrl.searchParams.set("action", "packages");
          const res = await fetch(apiUrl.toString(), { signal: AbortSignal.timeout(15000) });
          const text = await res.text();
          let data: any;
          try { data = JSON.parse(text); } catch { data = []; }

          // Arabic translation map for common bouquet/region names
          const arabicMap: Record<string, string> = {
            "saudi": "السعودية", "saudi arabia": "السعودية",
            "uae": "الإمارات", "emirates": "الإمارات",
            "kuwait": "الكويت",
            "qatar": "قطر",
            "bahrain": "البحرين",
            "oman": "عُمان",
            "egypt": "مصر",
            "jordan": "الأردن",
            "iraq": "العراق",
            "morocco": "المغرب",
            "tunisia": "تونس",
            "algeria": "الجزائر",
            "libya": "ليبيا",
            "sudan": "السودان",
            "syria": "سوريا",
            "lebanon": "لبنان",
            "palestine": "فلسطين",
            "yemen": "اليمن",
            "middle east": "الشرق الأوسط",
            "gulf": "الخليج",
            "arabic": "عربي",
            "all": "الكل",
            "full": "كاملة",
          };

          const translateName = (name: string): string => {
            const lower = name.toLowerCase().trim();
            for (const [key, val] of Object.entries(arabicMap)) {
              if (lower.includes(key)) return val;
            }
            return name;
          };

          const bouquets = (Array.isArray(data) ? data : []).map((item: any) => ({
            id: String(item.id || item.bouquet_id || item.package_id || ""),
            name: item.name || item.bouquet_name || item.package_name || "",
            nameAr: translateName(item.name || item.bouquet_name || item.package_name || ""),
          })).filter((b: any) => b.id && b.name);

          return new Response(JSON.stringify({ bouquets }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        } catch (e: any) {
          console.error("[admin-api] iptv_bouquets error:", e.message);
          // Return empty list on failure (user can still register without bouquet)
          return new Response(JSON.stringify({ bouquets: [] }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      }

      case "find_duplicates": {
        // Find customers with duplicate phones (last 9 digits match)
        const { data: allCustomers, error: dupErr } = await supabase
          .from("customers")
          .select("id, phone, name, customer_id, created_at")
          .order("created_at", { ascending: true });
        if (dupErr) throw dupErr;

        // Group by last 9 digits
        const groups: Record<string, any[]> = {};
        for (const c of allCustomers || []) {
          const digits = (c.phone || "").replace(/[^\d]/g, "");
          const key = digits.slice(-9);
          if (key.length < 9) continue;
          if (!groups[key]) groups[key] = [];
          groups[key].push(c);
        }

        const duplicates = Object.entries(groups)
          .filter(([, arr]) => arr.length > 1)
          .map(([key, customers]) => ({ key, customers }));

        return new Response(JSON.stringify({ duplicates }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "merge_customers": {
        const body = await req.json();
        const { keep_id, merge_ids } = body;
        if (!keep_id || !merge_ids || !Array.isArray(merge_ids) || merge_ids.length === 0) {
          throw new Error("keep_id and merge_ids required");
        }

        // Get the kept customer
        const { data: keepCustomer } = await supabase
          .from("customers")
          .select("phone")
          .eq("id", keep_id)
          .single();
        if (!keepCustomer) throw new Error("Customer not found");

        const keptPhone = keepCustomer.phone;

        // Move subscriptions and orders from duplicates to kept customer
        for (const mergeId of merge_ids) {
          const { data: mergeCustomer } = await supabase
            .from("customers")
            .select("phone")
            .eq("id", mergeId)
            .single();
          if (!mergeCustomer) continue;

          // Update subscriptions
          await supabase
            .from("subscriptions")
            .update({ phone: keptPhone })
            .eq("phone", mergeCustomer.phone);

          // Update orders
          await supabase
            .from("orders")
            .update({ customer_phone: keptPhone })
            .eq("customer_phone", mergeCustomer.phone);

          // Delete the duplicate customer
          await supabase
            .from("customers")
            .delete()
            .eq("id", mergeId);
        }

        return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
    }
  } catch (e: any) {
    console.error("[admin-api]", e);
    // Translate common errors to Arabic
    let errorMsg = e.message || "خطأ غير معروف";
    if (errorMsg.includes("dns") || errorMsg.includes("DNS") || errorMsg.includes("lookup")) {
      errorMsg = "تعذر الاتصال بسيرفر IPTV، يرجى المحاولة لاحقاً";
    } else if (errorMsg.includes("timeout") || errorMsg.includes("Timeout") || errorMsg.includes("AbortError")) {
      errorMsg = "انتهت مهلة الاتصال بالسيرفر، يرجى المحاولة مرة أخرى";
    } else if (errorMsg.includes("Failed to fetch") || errorMsg.includes("NetworkError")) {
      errorMsg = "خطأ في الاتصال بالشبكة";
    } else if (errorMsg.includes("IPTV bad JSON")) {
      errorMsg = "استجابة غير صالحة من سيرفر IPTV";
    } else if (errorMsg.includes("IPTV empty response")) {
      errorMsg = "لم يستجب سيرفر IPTV، يرجى المحاولة لاحقاً";
    } else if (errorMsg.includes("Failed to create subscription") || errorMsg.includes("Failed to save subscription")) {
      errorMsg = "فشل في حفظ بيانات الاشتراك";
    }
    return new Response(JSON.stringify({ error: errorMsg }), { status: 500, headers: corsHeaders });
  }
});
