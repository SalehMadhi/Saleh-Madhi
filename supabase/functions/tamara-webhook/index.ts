import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { provisionOrder } from "../_shared/iptv-provision.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TAMARA_URL = Deno.env.get("TAMARA_API_URL") || "https://api-sandbox.tamara.co";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const TAMARA_TOKEN = Deno.env.get("TAMARA_API_TOKEN");

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const event = await req.json();
    const tamara_order_id = event.order_id;
    // Tamara sends order_status (approved/declined/expired), not event_type
    const order_status = event.order_status;
    const event_type = event.event_type || order_status;

    console.log(`[tamara-webhook] order_status: ${order_status}, event_type: ${event_type}, Order: ${tamara_order_id}`);

    await supabase.from("webhook_logs").insert({
      source: "tamara",
      event_type,
      payload: event,
      headers: Object.fromEntries(req.headers.entries()),
    });

    if (!tamara_order_id) {
      return new Response(JSON.stringify({ received: true, error: "no order_id" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("tamara_order_id", tamara_order_id)
      .single();

    if (orderErr || !order) {
      console.error("[tamara-webhook] Order not found for tamara_order_id:", tamara_order_id);
      return new Response(JSON.stringify({ received: true, error: "order not found" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (event_type === "order_approved" || order_status === "approved") {
      console.log("[tamara-webhook] Authorising order:", tamara_order_id);
      const authoriseRes = await fetch(`${TAMARA_URL}/orders/${tamara_order_id}/authorise`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${TAMARA_TOKEN}`,
        },
      });

      const authoriseData = await authoriseRes.json();
      console.log("[tamara-webhook] Authorise response:", JSON.stringify(authoriseData).slice(0, 300));

      if (authoriseData.status !== "authorised") {
        await supabase.from("orders").update({
          tamara_status: "authorise_failed",
          error_message: `Authorise failed: ${JSON.stringify(authoriseData).slice(0, 300)}`,
          updated_at: new Date().toISOString(),
        }).eq("id", order.id);

        return new Response(JSON.stringify({ received: true }), {
          status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await supabase.from("orders").update({
        status: "pending",
        tamara_status: "payment_authorised",
        error_message: null,
        confirmed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", order.id);

      // Distinguish between new orders and renewals
      if (order.order_type === "renewal") {
        // Call execute-renewal for renewal orders
        console.log("[tamara-webhook] Renewal order detected, calling execute-renewal for:", order.id);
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
          console.log("[tamara-webhook] execute-renewal result:", JSON.stringify(renewData).slice(0, 300));
          await supabase.from("orders").update({
            tamara_status: renewData.success ? "renewal_done" : "renewal_failed",
            updated_at: new Date().toISOString(),
          }).eq("id", order.id);
        } catch (renewErr: any) {
          console.error("[tamara-webhook] execute-renewal failed:", renewErr);
          await supabase.from("orders").update({
            status: "renewal_failed",
            tamara_status: "renewal_error",
            error_message: renewErr.message || "Renewal failed",
            updated_at: new Date().toISOString(),
          }).eq("id", order.id);
        }
      } else {
        // New order: provision via IPTV API
        try {
          const result = await provisionOrder(supabase, order);
          await supabase.from("orders").update({
            tamara_status: result.alreadyCompleted ? "completed" : "activated",
            updated_at: new Date().toISOString(),
          }).eq("id", order.id);
          console.log("[tamara-webhook] Provisioned order:", order.order_number, result.username);
        } catch (provisionError: any) {
          console.error("[tamara-webhook] Provision failed:", provisionError);
          await supabase.from("orders").update({
            tamara_status: "activation_failed",
            error_message: provisionError.message || "Provision failed",
            updated_at: new Date().toISOString(),
          }).eq("id", order.id);
        }
      }
    }

    if (event_type === "order_declined" || event_type === "order_expired" || order_status === "declined" || order_status === "expired") {
      console.log(`[tamara-webhook] Deleting awaiting_payment order: ${order.id} (${event_type})`);
      await supabase.from("orders").delete().eq("id", order.id);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[tamara-webhook] Error:", e);
    return new Response(JSON.stringify({ received: true, error: e.message }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
