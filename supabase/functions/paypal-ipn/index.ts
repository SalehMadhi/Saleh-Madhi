import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { provisionOrder } from "../_shared/iptv-provision.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PAYPAL_CURRENCY = "USD";
const SAR_TO_USD_RATE = 3.75;

const convertSarToUsd = (amountSar: number) => Number((amountSar / SAR_TO_USD_RATE).toFixed(2));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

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

    const params = new URLSearchParams(body);
    const paymentStatus = params.get("payment_status");
    const amountPaid = params.get("mc_gross");
    const currency = params.get("mc_currency");
    const txnId = params.get("txn_id");
    const invoiceRef = params.get("invoice");
    const customRaw = params.get("custom");

    console.log("[paypal-ipn] Payment:", { paymentStatus, amountPaid, currency, txnId, invoiceRef });

    let customData: { plan_id?: string; name?: string; phone?: string } = {};
    try {
      if (customRaw) customData = JSON.parse(customRaw);
    } catch (e) {
      console.error("[paypal-ipn] Failed to parse custom field:", e);
    }

    if (!customData.plan_id || !customData.phone) {
      console.error("[paypal-ipn] Missing plan_id or phone in custom data");
      return new Response("OK", { status: 200, headers: corsHeaders });
    }

    if (paymentStatus === "Completed") {
      const { data: plan, error: planErr } = await supabase
        .from("subscription_plans")
        .select("*")
        .eq("id", customData.plan_id)
        .single();

      if (planErr || !plan) {
        console.error("[paypal-ipn] Plan not found:", customData.plan_id);
        return new Response("OK", { status: 200, headers: corsHeaders });
      }

      const paidAmount = parseFloat(amountPaid || "0");
      const expectedAmountUsd = convertSarToUsd(parseFloat(String(plan.price)));

      const { data: existingOrder } = await supabase
        .from("orders")
        .select("id")
        .eq("admin_note", `paypal_ref:${invoiceRef}`)
        .maybeSingle();

      if (existingOrder) {
        console.log("[paypal-ipn] Order already exists for ref:", invoiceRef);
        return new Response("OK", { status: 200, headers: corsHeaders });
      }

      if (currency !== PAYPAL_CURRENCY || paidAmount < expectedAmountUsd) {
        console.warn("[paypal-ipn] Currency mismatch or underpaid:", { paidAmount, expectedAmountUsd, currency });
        await supabase.from("orders").insert({
          customer_phone: customData.phone,
          customer_name: customData.name || "",
          plan_id: plan.id,
          product_name: plan.name,
          amount: plan.price,
          duration_months: plan.duration_months,
          currency: "SAR",
          payment_method: "paypal",
          status: "failed",
          paypal_status: currency !== PAYPAL_CURRENCY ? "CurrencyMismatch" : "Underpaid",
          admin_note: `paypal_ref:${invoiceRef} | expected ${expectedAmountUsd} ${PAYPAL_CURRENCY}, received ${paidAmount} ${currency}. TXN: ${txnId}`,
        });
        return new Response("OK", { status: 200, headers: corsHeaders });
      }

      const { data: newOrder, error: orderErr } = await supabase
        .from("orders")
        .insert({
          customer_phone: customData.phone,
          customer_name: customData.name || "",
          plan_id: plan.id,
          product_name: plan.name,
          amount: plan.price,
          duration_months: plan.duration_months,
          currency: "SAR",
          payment_method: "paypal",
          status: "confirmed",
          paypal_status: "Completed",
          confirmed_at: new Date().toISOString(),
          admin_note: `paypal_ref:${invoiceRef} | paid ${paidAmount} ${currency} | TXN: ${txnId}`,
        })
        .select()
        .single();

      if (orderErr || !newOrder) {
        console.error("[paypal-ipn] Failed to create order:", orderErr);
        return new Response("OK", { status: 200, headers: corsHeaders });
      }

      console.log("[paypal-ipn] Order created:", newOrder.id, newOrder.order_number);

      try {
        const result = await provisionOrder(supabase, newOrder);
        console.log("[paypal-ipn] Provision result:", result);
      } catch (e) {
        console.error("[paypal-ipn] Provision failed:", e);
      }

      const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
      const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
      const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE");
      if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY && ADMIN_PHONE) {
        const msg = `✅ دفع PayPal مكتمل!\n\n📋 رقم الطلب: ${newOrder.order_number}\n👤 ${newOrder.customer_name}\n💰 ${paidAmount} ${currency}\n🔗 TXN: ${txnId}\n\n⚡ تم التفعيل التلقائي`;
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
      await supabase.from("orders").insert({
        customer_phone: customData.phone,
        customer_name: customData.name || "",
        plan_id: customData.plan_id,
        payment_method: "paypal",
        status: "failed",
        paypal_status: paymentStatus,
        error_message: `PayPal: ${paymentStatus}. TXN: ${txnId}`,
        admin_note: `paypal_ref:${invoiceRef}`,
      });
    } else {
      console.log("[paypal-ipn] Non-final status:", paymentStatus);
    }

    return new Response("OK", { status: 200, headers: corsHeaders });
  } catch (e: any) {
    console.error("[paypal-ipn] Error:", e);
    return new Response("Error", { status: 500, headers: corsHeaders });
  }
});
