import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
        return new Response(JSON.stringify({ orders: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
          .order("created_at", { ascending: false });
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
        const res = await fetch(`https://neo4kpro.me/api/reseller?api_key=${IPTV_API_KEY}&action=reseller`);
        const text = await res.text();
        let data: any = null;
        try {
          data = JSON.parse(text);
        } catch {
          console.error("[admin-api] credit: non-JSON response:", text.substring(0, 200));
          return new Response(JSON.stringify({ credit: "0", error: "Invalid response from IPTV provider" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({ credit: data?.user_info?.credit || "0", reseller_info: data?.user_info }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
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

        // Create the order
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

        // Also create a subscription with the username/password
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
          // Don't fail the whole request if subscription creation fails
        }

        // If the customer doesn't exist, create them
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

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
    }
  } catch (e: any) {
    console.error("[admin-api]", e);
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: corsHeaders });
  }
});
