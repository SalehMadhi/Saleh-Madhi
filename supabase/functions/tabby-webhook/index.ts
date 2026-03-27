import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { provisionOrder } from "../_shared/iptv-provision.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TABBY_API = "https://api.tabby.sa/api/v2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const TABBY_SECRET = Deno.env.get("TABBY_SECRET_KEY");
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const event = await req.json();
    const paymentId = event.id;
    const status = (event.status || "").toLowerCase(); // Tabby webhooks use lowercase

    console.log(`[tabby-webhook] paymentId: ${paymentId}, status: ${status}`);

    // Log webhook
    await supabase.from("webhook_logs").insert({
      source: "tabby",
      event_type: status,
      payload: event,
      headers: Object.fromEntries(req.headers.entries()),
    });

    if (!paymentId) {
      return new Response(JSON.stringify({ received: true }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Find order via tabby_payments
    const { data: tabbyPayment } = await supabase
      .from("tabby_payments")
      .select("*")
      .eq("tabby_payment_id", paymentId)
      .maybeSingle();

    if (!tabbyPayment) {
      console.error("[tabby-webhook] No tabby_payment found for:", paymentId);
      return new Response(JSON.stringify({ received: true }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: order } = await supabase
      .from("orders")
      .select("*")
      .eq("id", tabbyPayment.order_id)
      .single();

    if (!order) {
      console.error("[tabby-webhook] Order not found:", tabbyPayment.order_id);
      return new Response(JSON.stringify({ received: true }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (status === "authorized") {
      console.log("[tabby-webhook] Capturing payment:", paymentId);

      // Capture
      const captureRes = await fetch(`${TABBY_API}/payments/${paymentId}/captures`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${TABBY_SECRET}`,
        },
        body: JSON.stringify({ amount: tabbyPayment.amount }),
      });

      const captureData = await captureRes.json();
      console.log("[tabby-webhook] Capture result:", JSON.stringify(captureData).slice(0, 300));

      // Update tabby_payments
      await supabase.from("tabby_payments").update({
        status: "CLOSED",
        updated_at: new Date().toISOString(),
      }).eq("id", tabbyPayment.id);

      // Update order to pending (triggers auto-approve flow)
      await supabase.from("orders").update({
        status: "pending",
        error_message: null,
        confirmed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", order.id);

      // Provision or renew
      if (order.order_type === "renewal") {
        console.log("[tabby-webhook] Renewal order, calling execute-renewal:", order.id);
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
          console.log("[tabby-webhook] execute-renewal result:", JSON.stringify(renewData).slice(0, 300));
        } catch (renewErr: any) {
          console.error("[tabby-webhook] execute-renewal failed:", renewErr);
          await supabase.from("orders").update({
            status: "renewal_failed",
            error_message: renewErr.message || "Renewal failed",
            updated_at: new Date().toISOString(),
          }).eq("id", order.id);
        }
      } else {
        try {
          const result = await provisionOrder(supabase, order);
          console.log("[tabby-webhook] Provisioned order:", order.order_number, result.username);
        } catch (provisionError: any) {
          console.error("[tabby-webhook] Provision failed:", provisionError);
          await supabase.from("orders").update({
            error_message: provisionError.message || "Provision failed",
            updated_at: new Date().toISOString(),
          }).eq("id", order.id);
        }
      }
    }

    if (status === "rejected" || status === "expired" || status === "closed") {
      console.log(`[tabby-webhook] ${status} — deleting order:`, order.id);
      await supabase.from("tabby_payments").update({
        status: status.toUpperCase(),
        updated_at: new Date().toISOString(),
      }).eq("id", tabbyPayment.id);
      await supabase.from("orders").delete().eq("id", order.id);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[tabby-webhook] Error:", e);
    return new Response(JSON.stringify({ received: true, error: e.message }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
