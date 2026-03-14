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

  // Validate JWT and admin role
  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
  }

  const token = authHeader.replace("Bearer ", "");
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
  }

  // Check admin role
  const { data: roleData } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .single();

  if (!roleData) {
    return new Response(JSON.stringify({ error: "Forbidden: admin role required" }), { status: 403, headers: corsHeaders });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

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
        // Get unique customers from subscriptions
        const { data: subs, error } = await supabase.from("subscriptions").select("*").order("created_at", { ascending: false });
        if (error) throw error;
        
        // Group by phone
        const customerMap: Record<string, any> = {};
        for (const sub of subs || []) {
          if (!customerMap[sub.phone]) {
            customerMap[sub.phone] = {
              phone: sub.phone,
              subscriptions: [],
              total_subs: 0,
              active_subs: 0,
            };
          }
          customerMap[sub.phone].subscriptions.push(sub);
          customerMap[sub.phone].total_subs++;
          if (sub.status === "active") customerMap[sub.phone].active_subs++;
        }
        
        return new Response(JSON.stringify({ customers: Object.values(customerMap) }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "alerts": {
        const { data, error } = await supabase.from("admin_alerts").select("*").order("created_at", { ascending: false }).limit(50);
        if (error) throw error;
        return new Response(JSON.stringify({ alerts: data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "credit": {
        const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY")!;
        const res = await fetch(`https://neo4kpro.me/api/reseller?api_key=${IPTV_API_KEY}&action=reseller`);
        const data = await res.json();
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
        const { data: orders } = await supabase.from("orders").select("status");
        const { data: subs } = await supabase.from("subscriptions").select("status");
        const { data: alerts } = await supabase.from("admin_alerts").select("resolved").eq("resolved", false);
        return new Response(JSON.stringify({
          orders: {
            total: orders?.length || 0,
            completed: orders?.filter(o => o.status === "completed").length || 0,
            pending: orders?.filter(o => o.status === "pending").length || 0,
            failed: orders?.filter(o => o.status === "failed").length || 0,
          },
          subscriptions: {
            total: subs?.length || 0,
            active: subs?.filter(s => s.status === "active").length || 0,
          },
          unresolved_alerts: alerts?.length || 0,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
    }
  } catch (e: any) {
    console.error("[admin-api]", e);
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: corsHeaders });
  }
});
