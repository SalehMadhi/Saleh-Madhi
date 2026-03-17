import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
  const NOTIFICATION_KEY = Deno.env.get("TAMARA_NOTIFICATION_KEY");

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const event = await req.json();
    const tamara_order_id = event.order_id;
    const event_type = event.event_type;

    console.log(`[tamara-webhook] Event: ${event_type}, Order: ${tamara_order_id}`);

    // Log webhook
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

    // Find the order by tamara_order_id
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("id, order_number, customer_phone, customer_name, product_name, amount, duration_months, plan_id, status")
      .eq("tamara_order_id", tamara_order_id)
      .single();

    if (orderErr || !order) {
      console.error("[tamara-webhook] Order not found for tamara_order_id:", tamara_order_id);
      return new Response(JSON.stringify({ received: true, error: "order not found" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── ORDER APPROVED ──
    if (event_type === "order_approved") {
      // Step 1: Authorise the order with Tamara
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
        console.error("[tamara-webhook] Authorise failed:", authoriseData);
        await supabase.from("orders").update({
          tamara_status: "authorise_failed",
          error_message: `Authorise failed: ${JSON.stringify(authoriseData).slice(0, 300)}`,
          updated_at: new Date().toISOString(),
        }).eq("id", order.id);

        return new Response(JSON.stringify({ received: true }), {
          status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Step 2: Payment confirmed — update order to completed
      await supabase.from("orders").update({
        tamara_status: "completed",
        status: "completed",
        confirmed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", order.id);

      console.log("[tamara-webhook] Order approved and authorised:", order.order_number);

      // Step 3: Notify admin
      const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
      const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
      const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE");

      if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY && ADMIN_PHONE) {
        const msg = `✅ تم الدفع عبر تمارا!\n\n📋 رقم الطلب: ${order.order_number}\n👤 ${order.customer_name}\n📱 ${order.customer_phone}\n📦 ${order.product_name}\n💰 ${order.amount} ر.س\n\n💳 الدفع مؤكد — جاهز للتفعيل`;
        try {
          await fetch("https://karzoun.app/api/create-message", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              appkey: KARZOUN_APP_KEY,
              authkey: KARZOUN_AUTH_KEY,
              to: ADMIN_PHONE,
              message: msg,
            }),
          });
        } catch (e) {
          console.error("[tamara-webhook] WhatsApp notification failed:", e);
        }
      }
    }

    // ── ORDER DECLINED ──
    if (event_type === "order_declined") {
      await supabase.from("orders").update({
        tamara_status: "declined",
        status: "cancelled",
        updated_at: new Date().toISOString(),
      }).eq("id", order.id);
      console.log("[tamara-webhook] Order declined:", order.order_number);
    }

    // ── ORDER EXPIRED ──
    if (event_type === "order_expired") {
      await supabase.from("orders").update({
        tamara_status: "expired",
        status: "cancelled",
        updated_at: new Date().toISOString(),
      }).eq("id", order.id);
      console.log("[tamara-webhook] Order expired:", order.order_number);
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
