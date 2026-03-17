import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { provisionOrder } from "../_shared/iptv-provision.ts";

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

  try {
    // Check if auto_approve is enabled
    const { data: settings } = await supabase
      .from("admin_settings")
      .select("auto_approve")
      .eq("id", 1)
      .single();

    if (!settings?.auto_approve) {
      return new Response(JSON.stringify({ skipped: true, reason: "auto_approve is disabled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch all pending orders
    const { data: pendingOrders, error } = await supabase
      .from("orders")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (error) throw error;
    if (!pendingOrders || pendingOrders.length === 0) {
      return new Response(JSON.stringify({ skipped: true, reason: "no pending orders" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results: any[] = [];
    for (const order of pendingOrders) {
      try {
        const result = await provisionOrder(supabase, order);
        results.push({ order_id: order.id, order_number: order.order_number, success: true, ...result });
      } catch (e: any) {
        console.error(`[auto-approve-cron] Failed for order ${order.id}:`, e.message);
        results.push({ order_id: order.id, order_number: order.order_number, success: false, error: e.message });
      }
    }

    return new Response(JSON.stringify({ processed: results.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[auto-approve-cron] Error:", e.message);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
