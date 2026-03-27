import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TABBY_API = "https://api.tabby.sa/api/v2";

function normalizePhone(phone: string): string {
  let p = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("00")) p = p.slice(2);
  if (p.startsWith("05") && p.length === 10) p = "966" + p.slice(1);
  if (p.startsWith("5") && p.length === 9) p = "966" + p;
  if (!p.startsWith("966")) p = "966" + p;
  return p;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const TABBY_SECRET = Deno.env.get("TABBY_SECRET_KEY");
  const TABBY_MERCHANT = Deno.env.get("TABBY_MERCHANT_CODE");

  if (!TABBY_SECRET || !TABBY_MERCHANT) {
    return new Response(JSON.stringify({ error: "Tabby not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const { plan_id, customer_name, customer_phone, country_code, order_type, parent_order_id, override_amount, discount_code } = await req.json();

    if (!plan_id || !customer_name || !customer_phone) {
      return new Response(
        JSON.stringify({ error: "plan_id, customer_name, customer_phone required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: plan, error: planError } = await supabase
      .from("subscription_plans")
      .select("*")
      .eq("id", plan_id)
      .eq("is_active", true)
      .single();

    if (planError || !plan) {
      return new Response(
        JSON.stringify({ error: "Plan not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const fullPhone = normalizePhone(
      (country_code || "966").replace(/^\+/, "") === "966"
        ? customer_phone
        : (country_code || "+966").replace(/^\+/, "") + customer_phone.replace(/^0+/, "")
    );

    const isRenewal = order_type === "renewal" && !!parent_order_id;
    let parentOrder: any = null;
    let renewalUsername: string | null = null;
    let renewalPassword: string | null = null;
    let renewalSubscriptionId: string | null = null;

    if (isRenewal) {
      const { data } = await supabase.from("orders").select("*").eq("id", parent_order_id).single();
      parentOrder = data;
      if (!parentOrder) {
        return new Response(
          JSON.stringify({ error: "Parent order not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      renewalUsername = parentOrder.iptv_username || null;
      renewalPassword = parentOrder.iptv_password || null;
      renewalSubscriptionId = parentOrder.subscription_id || null;

      if ((!renewalUsername || !renewalPassword) && renewalSubscriptionId) {
        const { data: parentSub } = await supabase
          .from("subscriptions")
          .select("username, password")
          .eq("id", renewalSubscriptionId)
          .maybeSingle();
        renewalUsername = renewalUsername || parentSub?.username || null;
        renewalPassword = renewalPassword || parentSub?.password || null;
      }
    }

    const chargeAmount = (override_amount !== undefined && override_amount !== null) ? Number(override_amount) : Number(plan.price);

    // Create order
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        customer_name,
        customer_phone: fullPhone,
        product_name: plan.name,
        amount: chargeAmount,
        duration_months: plan.duration_months,
        plan_id: plan.id,
        payment_method: "tabby",
        status: "awaiting_payment",
        order_type: isRenewal ? "renewal" : "new",
        parent_order_id: isRenewal ? parent_order_id : null,
        subscription_id: isRenewal ? renewalSubscriptionId : null,
        iptv_username: isRenewal ? renewalUsername : null,
        iptv_password: isRenewal ? renewalPassword : null,
      })
      .select("id, order_number")
      .single();

    if (orderError) throw orderError;

    // Ensure customer exists
    const { data: existingCustomer } = await supabase
      .from("customers")
      .select("id")
      .eq("phone", fullPhone)
      .maybeSingle();

    if (!existingCustomer) {
      await supabase.from("customers").insert({ name: customer_name, phone: fullPhone });
    }

    // Create Tabby checkout session
    const tabbyBody = {
      payment: {
        amount: chargeAmount.toFixed(2),
        currency: "SAR",
        buyer: {
          name: customer_name,
          email: `${fullPhone}@customer.supr4k.com`,
          phone: `+${fullPhone}`,
        },
        order: {
          reference_id: order.id,
          items: [{
            title: isRenewal ? `تجديد ${plan.name}` : `اشتراك ${plan.name}`,
            quantity: 1,
            unit_price: chargeAmount.toFixed(2),
            category: "Digital Services",
            reference_id: `plan-${plan.id}`,
          }],
        },
        description: isRenewal ? `تجديد ${plan.name} - سوبريم` : `اشتراك ${plan.name} - سوبريم`,
      },
      lang: "ar",
      merchant_code: TABBY_MERCHANT,
      merchant_urls: {
        success: `https://supr4k.com/payment/success?order_id=${order.id}&method=tabby`,
        cancel: `https://supr4k.com/payment/cancel?order_id=${order.id}&method=tabby`,
        failure: `https://supr4k.com/payment/failure?order_id=${order.id}&method=tabby`,
      },
    };

    console.log("[tabby-create-session] Creating checkout for order:", order.id);

    const tabbyRes = await fetch(`${TABBY_API}/checkout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${TABBY_SECRET}`,
      },
      body: JSON.stringify(tabbyBody),
    });

    const tabbyData = await tabbyRes.json();

    if (!tabbyRes.ok || tabbyData.status === "rejected") {
      await supabase.from("orders").delete().eq("id", order.id);

      const rejectionReason = tabbyData.status === "rejected"
        ? (tabbyData.configuration?.products?.installments?.rejection_reason || "غير مؤهل")
        : JSON.stringify(tabbyData).slice(0, 500);

      return new Response(
        JSON.stringify({ eligible: false, rejectionReason }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract checkout URL
    const checkoutUrl = tabbyData.configuration?.available_products?.installments?.[0]?.web_url
      || tabbyData.checkout_url
      || null;

    if (!checkoutUrl) {
      await supabase.from("orders").delete().eq("id", order.id);
      return new Response(
        JSON.stringify({ error: "فشل الحصول على رابط الدفع من تابي", details: tabbyData }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Save to tabby_payments
    await supabase.from("tabby_payments").insert({
      order_id: order.id,
      tabby_payment_id: tabbyData.payment?.id || null,
      tabby_session_id: tabbyData.id || null,
      status: "CREATED",
      amount: chargeAmount.toFixed(2),
      currency: "SAR",
    });

    // WhatsApp notification to admin
    const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
    const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
    const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE");

    if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY && ADMIN_PHONE) {
      const discountNote = discount_code ? `\n🏷️ كود خصم: ${discount_code}` : '';
      const msg = isRenewal
        ? `🔄 طلب تجديد (تابي)!\n\n📋 رقم الطلب: ${order.order_number}\n👤 الاسم: ${customer_name}\n📱 الجوال: ${fullPhone}\n📦 الباقة: ${plan.name}\n💰 المبلغ: ${chargeAmount} ر.س${discountNote}\n👤 اليوزر: ${renewalUsername || '-'}\n💳 طريقة الدفع: تابي\n\n⏳ بانتظار إتمام الدفع عبر تابي`
        : `🆕 طلب جديد (تابي)!\n\n📋 رقم الطلب: ${order.order_number}\n👤 الاسم: ${customer_name}\n📱 الجوال: ${fullPhone}\n📦 الباقة: ${plan.name}\n💰 المبلغ: ${chargeAmount} ر.س${discountNote}\n💳 طريقة الدفع: تابي (أقساط)\n\n⏳ بانتظار إتمام الدفع عبر تابي`;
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
        console.error("[tabby-create-session] WhatsApp notification failed:", e);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        eligible: true,
        checkout_url: checkoutUrl,
        order_id: order.id,
        order_number: order.order_number,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    console.error("[tabby-create-session] Error:", e);
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
