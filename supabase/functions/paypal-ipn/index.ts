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

  // PayPal IPN sends POST with application/x-www-form-urlencoded
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const body = await req.text();
    console.log("[paypal-ipn] Received IPN body:", body.slice(0, 500));

    // Step 1: Verify with PayPal
    const verifyRes = await fetch("https://ipnpb.paypal.com/cgi-bin/webscr", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `cmd=_notify-validate&${body}`,
    });
    const verifyText = await verifyRes.text();
    console.log("[paypal-ipn] Verification result:", verifyText);

    if (verifyText !== "VERIFIED") {
      console.error("[paypal-ipn] IPN verification failed");
      return new Response("INVALID", { status: 400, headers: corsHeaders });
    }

    // Step 2: Parse params
    const params = new URLSearchParams(body);
    const paymentStatus = params.get("payment_status");
    const orderId = params.get("invoice");
    const amountPaid = params.get("mc_gross");
    const currency = params.get("mc_currency");
    const txnId = params.get("txn_id");

    console.log("[paypal-ipn] Payment:", { paymentStatus, orderId, amountPaid, currency, txnId });

    if (!orderId) {
      console.error("[paypal-ipn] No invoice/order_id in IPN");
      return new Response("OK", { status: 200, headers: corsHeaders });
    }

    // Fetch the order
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      console.error("[paypal-ipn] Order not found:", orderId);
      return new Response("OK", { status: 200, headers: corsHeaders });
    }

    // Step 3: Handle payment status
    if (paymentStatus === "Completed") {
      // Verify amount (PayPal sends in USD, our prices are SAR — compare raw amounts)
      const paidAmount = parseFloat(amountPaid || "0");
      const expectedAmount = parseFloat(order.amount || "0");

      if (paidAmount < expectedAmount) {
        console.warn("[paypal-ipn] Underpaid:", { paidAmount, expectedAmount });
        await supabase.from("orders").update({
          paypal_status: "Underpaid",
          admin_note: `PayPal: دفع ${paidAmount} ${currency} بدلاً من ${expectedAmount}. TXN: ${txnId}`,
          updated_at: new Date().toISOString(),
        }).eq("id", orderId);
        return new Response("OK", { status: 200, headers: corsHeaders });
      }

      // Update order as confirmed via PayPal
      await supabase.from("orders").update({
        paypal_status: "Completed",
        confirmed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", orderId);

      // Auto-provision (same as admin approve)
      try {
        const result = await provisionOrder(supabase, { ...order, paypal_status: "Completed" });
        console.log("[paypal-ipn] Provision result:", result);
      } catch (e) {
        console.error("[paypal-ipn] Provision failed:", e);
        // Still mark as confirmed, admin can manually handle
      }

      // Notify admin
      const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
      const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
      const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE");
      if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY && ADMIN_PHONE) {
        const msg = `✅ دفع PayPal مكتمل!\n\n📋 رقم الطلب: ${order.order_number}\n👤 ${order.customer_name}\n💰 ${paidAmount} ${currency}\n🔗 TXN: ${txnId}\n\n⚡ تم التفعيل التلقائي`;
        try {
          await fetch("https://karzoun.app/api/create-message", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ appkey: KARZOUN_APP_KEY, authkey: KARZOUN_AUTH_KEY, to: ADMIN_PHONE, message: msg }),
          });
        } catch (e) {
          console.error("[paypal-ipn] WhatsApp notification failed:", e);
        }
      }

    } else if (["Failed", "Denied", "Reversed", "Refunded"].includes(paymentStatus || "")) {
      await supabase.from("orders").update({
        status: "failed",
        paypal_status: paymentStatus,
        error_message: `PayPal: ${paymentStatus}. TXN: ${txnId}`,
        updated_at: new Date().toISOString(),
      }).eq("id", orderId);

    } else {
      // Pending, Processing, etc — just log
      console.log("[paypal-ipn] Non-final status:", paymentStatus);
      await supabase.from("orders").update({
        paypal_status: paymentStatus || "Unknown",
        updated_at: new Date().toISOString(),
      }).eq("id", orderId);
    }

    return new Response("OK", { status: 200, headers: corsHeaders });
  } catch (e: any) {
    console.error("[paypal-ipn] Error:", e);
    return new Response("Error", { status: 500, headers: corsHeaders });
  }
});
