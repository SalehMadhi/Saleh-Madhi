import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { provisionOrder } from "../_shared/iptv-provision.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TABBY_API = "https://api.tabby.sa/api/v2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const TABBY_SECRET = Deno.env.get("TABBY_SECRET_KEY");
  if (!TABBY_SECRET) {
    return new Response(JSON.stringify({ error: "Tabby not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const { order_id } = await req.json();

    if (!order_id) {
      return new Response(JSON.stringify({ error: "order_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Find tabby payment
    const { data: tabbyPayment } = await supabase
      .from("tabby_payments")
      .select("*")
      .eq("order_id", order_id)
      .maybeSingle();

    if (!tabbyPayment || !tabbyPayment.tabby_payment_id) {
      return new Response(JSON.stringify({ error: "Tabby payment not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Find order
    const { data: order } = await supabase
      .from("orders")
      .select("*")
      .eq("id", order_id)
      .single();

    if (!order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Already captured AND order already processed — skip
    if (tabbyPayment.status === "CLOSED" && order.status !== "awaiting_payment") {
      console.log("[tabby-capture] Already captured and order processed:", order.status);
      return new Response(JSON.stringify({ success: true, status: "CLOSED", already: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If payment not yet captured, capture it
    if (tabbyPayment.status !== "CLOSED") {
      // Verify payment status
      const verifyRes = await fetch(`${TABBY_API}/payments/${tabbyPayment.tabby_payment_id}`, {
        headers: { "Authorization": `Bearer ${TABBY_SECRET}` },
      });
      const verifyData = await verifyRes.json();
      console.log("[tabby-capture] Payment status:", verifyData.status);

      if (verifyData.status !== "AUTHORIZED") {
        return new Response(JSON.stringify({
          error: "Payment not authorized",
          status: verifyData.status,
        }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Capture
      const captureRes = await fetch(`${TABBY_API}/payments/${tabbyPayment.tabby_payment_id}/captures`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${TABBY_SECRET}`,
        },
        body: JSON.stringify({ amount: tabbyPayment.amount }),
      });
      const captureData = await captureRes.json();
      console.log("[tabby-capture] Capture result:", JSON.stringify(captureData).slice(0, 300));

      // Update tabby_payments
      await supabase.from("tabby_payments").update({
        status: "CLOSED",
        updated_at: new Date().toISOString(),
      }).eq("id", tabbyPayment.id);
    }

    // === NOW ACTIVATE THE ORDER (same logic as tamara-webhook) ===

    // Update order to pending
    await supabase.from("orders").update({
      status: "pending",
      error_message: null,
      confirmed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", order.id);

    console.log("[tabby-capture] Order updated to pending:", order.id, "type:", order.order_type);

    // Provision or renew
    if (order.order_type === "renewal") {
      console.log("[tabby-capture] Renewal order, calling execute-renewal:", order.id);
      try {
        const renewRes = await fetch(
          `${Deno.env.get("SUPABASE_URL")}/functions/v1/execute-renewal`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
            },
            body: JSON.stringify({ order_id: order.id }),
          }
        );
        const renewData = await renewRes.json();
        console.log("[tabby-capture] execute-renewal result:", JSON.stringify(renewData).slice(0, 300));
      } catch (renewErr: any) {
        console.error("[tabby-capture] execute-renewal failed:", renewErr);
        await supabase.from("orders").update({
          status: "renewal_failed",
          error_message: renewErr.message || "Renewal failed",
          updated_at: new Date().toISOString(),
        }).eq("id", order.id);
      }
    } else {
      try {
        const result = await provisionOrder(supabase, order);
        console.log("[tabby-capture] Provisioned order:", order.order_number, result.username);
      } catch (provisionError: any) {
        console.error("[tabby-capture] Provision failed:", provisionError);
        await supabase.from("orders").update({
          error_message: provisionError.message || "Provision failed",
          updated_at: new Date().toISOString(),
        }).eq("id", order.id);
      }
    }

    return new Response(JSON.stringify({ success: true, status: "CLOSED", activated: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[tabby-capture] Error:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
