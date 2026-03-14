import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-salla-secret",
};

const IPTV_API_URL = "https://neo4kpro.me/api/reseller";
const PACK_ID = "42931"; // الباقة الشاملة

// Duration mapping based on Salla product name keywords
function getDurationFromProduct(productName: string, amount: number): number {
  const name = productName?.toLowerCase() || "";
  if (name.includes("سنة") || name.includes("12") || name.includes("yearly")) return 12;
  if (name.includes("6 أشهر") || name.includes("semi")) return 6;
  if (name.includes("3 أشهر") || name.includes("quarterly")) return 3;
  // Fallback by price
  if (amount >= 140) return 12;
  if (amount >= 90) return 6;
  if (amount >= 70) return 3;
  return 1;
}

function normalizePhone(phone: string): string {
  let p = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
  if (p.startsWith("05")) p = "+966" + p.slice(1);
  if (p.startsWith("966")) p = "+" + p;
  if (!p.startsWith("+")) p = "+966" + p;
  return p;
}

async function checkResellerCredit(apiKey: string): Promise<{ success: boolean; credits?: number; error?: string }> {
  try {
    const res = await fetch(`${IPTV_API_URL}?api_key=${apiKey}&action=reseller`);
    const data = await res.json();
    if (data?.result === true || data?.user_info) {
      const credits = parseFloat(data?.user_info?.credit || data?.credit || "0");
      return { success: true, credits };
    }
    return { success: false, error: "Failed to fetch reseller info" };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

async function createIPTVSubscription(apiKey: string, duration: number): Promise<{ success: boolean; username?: string; password?: string; subId?: string; error?: string }> {
  const url = `${IPTV_API_URL}?api_key=${apiKey}&action=user&sub=${duration}&pack=${PACK_ID}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data?.result === true && data?.username && data?.password) {
      return { success: true, username: data.username, password: data.password, subId: data.id?.toString() };
    }
    return { success: false, error: data?.error || data?.message || "Unknown IPTV API error" };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

async function extendIPTVSubscription(apiKey: string, username: string, duration: number): Promise<{ success: boolean; error?: string }> {
  const url = `${IPTV_API_URL}?api_key=${apiKey}&action=user&sub=${duration}&pack=${PACK_ID}&username=${username}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data?.result === true) {
      return { success: true };
    }
    return { success: false, error: data?.error || data?.message || "Unknown extend error" };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

async function sendWhatsApp(appKey: string, authKey: string, phone: string, message: string): Promise<boolean> {
  try {
    const res = await fetch("https://karzoun.app/api/create-message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appkey: appKey, authkey: authKey, to: phone, message }),
    });
    const data = await res.json();
    return data?.status === true || data?.success === true || res.ok;
  } catch {
    return false;
  }
}

async function alertAdmin(supabase: any, karzounAppKey: string, karzounAuthKey: string, adminPhone: string, type: string, message: string, details?: any) {
  // Save to DB
  await supabase.from("admin_alerts").insert({ type, message, details });
  // Send WhatsApp to admin
  await sendWhatsApp(karzounAppKey, karzounAuthKey, adminPhone, `⚠️ تنبيه النظام:\n${message}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY")!;
  const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY")!;
  const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY")!;
  const SALLA_WEBHOOK_SECRET = Deno.env.get("SALLA_WEBHOOK_SECRET")!;
  const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE")!;
  const SITE_URL = "https://supreme-stream-hub.lovable.app";

  try {
    // Capture raw headers for logging
    const headersObj: Record<string, string> = {};
    req.headers.forEach((value, key) => { headersObj[key] = value; });

    const sallaSecret = req.headers.get("x-salla-secret");
    const body = await req.json();
    const event = body.event || body.type || "unknown";

    // 📝 Log EVERYTHING to webhook_logs before any processing
    await supabase.from("webhook_logs").insert({
      event_type: event,
      headers: headersObj,
      payload: body,
      source: "salla",
    });
    console.log(`[Webhook] 📝 Raw payload logged. Event: ${event}`);

    // Validate webhook secret
    if (SALLA_WEBHOOK_SECRET) {
      if (sallaSecret !== SALLA_WEBHOOK_SECRET) {
        console.warn("[Webhook] Invalid secret header:", sallaSecret);
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
      }
    }

    const orderData = body.data || body;
    const orderStatus = (orderData.status?.slug || orderData.status?.name || (typeof orderData.status === "string" ? orderData.status : "")).toLowerCase();
    console.log(`[Webhook] Event: ${event}, Status: ${orderStatus}`);

    // Accept subscription.created (Salla's order creation event) + legacy events
    const acceptedEvents = [
      "subscription.created",       // حدث إنشاء الاشتراك (الرئيسي)
      "order.status.updated",       // تحديث حالة الطلب (احتياطي)
      "order.completed",            // طلب مكتمل (احتياطي)
      "order.payment.confirmed",    // تأكيد الدفع (احتياطي)
    ];

    if (!acceptedEvents.includes(event)) {
      console.log(`[Webhook] Event "${event}" ignored — not in accepted list`);
      return new Response(JSON.stringify({ message: "Event ignored" }), { status: 200, headers: corsHeaders });
    }

    // For order.status.updated, only process completed/delivered statuses
    if (event === "order.status.updated") {
      const validStatuses = ["completed", "delivered", "تم التسليم", "مكتمل"];
      if (!validStatuses.includes(orderStatus)) {
        console.log(`[Webhook] Status "${orderStatus}" ignored — waiting for completed/delivered`);
        return new Response(JSON.stringify({ message: `Status "${orderStatus}" ignored` }), { status: 200, headers: corsHeaders });
      }
    }
    const sallaOrderId = orderData.id?.toString() || orderData.order_id?.toString();
    const customer = orderData.customer || {};
    const phone = normalizePhone(customer.mobile || customer.phone || "");
    const customerName = customer.first_name ? `${customer.first_name} ${customer.last_name || ""}`.trim() : customer.name || "";
    const amount = parseFloat(orderData.total?.amount || orderData.amount || "0");
    const productName = orderData.items?.[0]?.name || orderData.product?.name || "";
    const sallaProductId = orderData.items?.[0]?.product_id?.toString() || "";
    const duration = getDurationFromProduct(productName, amount);

    if (!phone || !sallaOrderId) {
      console.error("[Webhook] Missing phone or order ID");
      return new Response(JSON.stringify({ error: "Missing data" }), { status: 400, headers: corsHeaders });
    }

    // Check if order already processed
    const { data: existingOrder } = await supabase
      .from("orders")
      .select("id, status")
      .eq("salla_order_id", sallaOrderId)
      .maybeSingle();

    if (existingOrder?.status === "completed") {
      return new Response(JSON.stringify({ message: "Order already processed" }), { status: 200, headers: corsHeaders });
    }

    // Create/update order record
    const orderRecord = {
      salla_order_id: sallaOrderId,
      salla_product_id: sallaProductId,
      product_name: productName,
      customer_phone: phone,
      customer_name: customerName,
      amount,
      duration_months: duration,
      status: "pending",
    };

    let orderId: string;
    if (existingOrder) {
      await supabase.from("orders").update({ ...orderRecord, status: "retrying", retry_count: (existingOrder as any).retry_count + 1, updated_at: new Date().toISOString() }).eq("id", existingOrder.id);
      orderId = existingOrder.id;
    } else {
      const { data: newOrder } = await supabase.from("orders").insert(orderRecord).select("id").single();
      orderId = newOrder!.id;
    }

    // Check reseller credit
    const creditCheck = await checkResellerCredit(IPTV_API_KEY);
    if (!creditCheck.success || (creditCheck.credits !== undefined && creditCheck.credits < 1)) {
      const msg = `رصيد الريسيلر منخفض أو غير متاح (${creditCheck.credits ?? "N/A"}). الطلب ${sallaOrderId} معلق.`;
      await alertAdmin(supabase, KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, ADMIN_PHONE, "low_credit", msg, { orderId, credits: creditCheck.credits });
      await supabase.from("orders").update({ status: "pending", error_message: msg, updated_at: new Date().toISOString() }).eq("id", orderId);
      return new Response(JSON.stringify({ message: "Pending: low credit" }), { status: 200, headers: corsHeaders });
    }

    // Check if customer already has an active subscription (renewal)
    const { data: existingSub } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("phone", phone)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let username: string;
    let password: string;
    let subId: string | undefined;
    let isRenewal = false;

    if (existingSub?.username) {
      // Renewal — extend existing subscription
      isRenewal = true;
      console.log(`[Webhook] Renewing subscription for ${phone}, user: ${existingSub.username}`);
      const extResult = await extendIPTVSubscription(IPTV_API_KEY, existingSub.username, duration);
      if (!extResult.success) {
        const msg = `فشل تجديد اشتراك ${existingSub.username}: ${extResult.error}`;
        await alertAdmin(supabase, KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, ADMIN_PHONE, "activation_failed", msg, { orderId, phone });
        await supabase.from("orders").update({ status: "failed", error_message: extResult.error, updated_at: new Date().toISOString() }).eq("id", orderId);
        return new Response(JSON.stringify({ error: "Renewal failed" }), { status: 200, headers: corsHeaders });
      }
      username = existingSub.username;
      password = existingSub.password;
      subId = existingSub.iptv_sub_id;

      // Update subscription expiry
      const newExpiry = new Date(existingSub.expires_at ? new Date(existingSub.expires_at) : new Date());
      newExpiry.setMonth(newExpiry.getMonth() + duration);
      await supabase.from("subscriptions").update({
        expires_at: newExpiry.toISOString(),
        duration_months: (existingSub.duration_months || 0) + duration,
        salla_order_id: sallaOrderId,
        updated_at: new Date().toISOString(),
      }).eq("id", existingSub.id);
      await supabase.from("orders").update({ status: "completed", subscription_id: existingSub.id, updated_at: new Date().toISOString() }).eq("id", orderId);
    } else {
      // New subscription
      console.log(`[Webhook] Creating new subscription for ${phone}`);
      const createResult = await createIPTVSubscription(IPTV_API_KEY, duration);
      if (!createResult.success) {
        const msg = `فشل إنشاء اشتراك جديد للعميل ${phone}: ${createResult.error}`;
        await alertAdmin(supabase, KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, ADMIN_PHONE, "activation_failed", msg, { orderId, phone });
        await supabase.from("orders").update({ status: "failed", error_message: createResult.error, updated_at: new Date().toISOString() }).eq("id", orderId);
        return new Response(JSON.stringify({ error: "Activation failed" }), { status: 200, headers: corsHeaders });
      }
      username = createResult.username!;
      password = createResult.password!;
      subId = createResult.subId;

      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + duration);

      const m3uLink = `http://neo4kpro.me:80/get.php?username=${username}&password=${password}&type=m3u_plus`;
      const { data: newSub } = await supabase.from("subscriptions").insert({
        phone,
        username,
        password,
        m3u_link: m3uLink,
        duration_months: duration,
        iptv_sub_id: subId,
        salla_order_id: sallaOrderId,
        salla_product_id: sallaProductId,
        expires_at: expiresAt.toISOString(),
        status: "active",
      }).select("id").single();
      await supabase.from("orders").update({ status: "completed", subscription_id: newSub!.id, updated_at: new Date().toISOString() }).eq("id", orderId);
    }

    // Send WhatsApp notification to customer
    const m3uLink = `http://neo4kpro.me:80/get.php?username=${username}&password=${password}&type=m3u_plus`;
    const whatsappMsg = isRenewal
      ? `✅ تم تجديد اشتراكك بنجاح!\n\n📋 بياناتك (نفس السابقة):\n👤 اسم المستخدم: ${username}\n🔑 كلمة المرور: ${password}\n🔗 رابط M3U:\n${m3uLink}\n\n⏰ تم تمديد الاشتراك ${duration} ${duration === 1 ? "شهر" : "أشهر"} إضافية.\n\n📱 لمتابعة اشتراكك:\n${SITE_URL}/my-account\n\nشكراً لثقتك! 💜`
      : `✅ تم تفعيل اشتراكك بنجاح!\n\n📋 بيانات الدخول:\n👤 اسم المستخدم: ${username}\n🔑 كلمة المرور: ${password}\n🌐 السيرفر: http://neo4kpro.me\n🔗 رابط M3U:\n${m3uLink}\n\n⏰ مدة الاشتراك: ${duration} ${duration === 1 ? "شهر" : "أشهر"}\n\n📱 لمتابعة اشتراكك:\n${SITE_URL}/my-account\n\nشكراً لثقتك! 💜`;

    await sendWhatsApp(KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, phone, whatsappMsg);

    console.log(`[Webhook] ✅ ${isRenewal ? "Renewed" : "Created"} subscription for ${phone}`);
    return new Response(JSON.stringify({ success: true, isRenewal }), { status: 200, headers: corsHeaders });

  } catch (e: any) {
    console.error("[Webhook] Error:", e);
    await alertAdmin(supabase, KARZOUN_APP_KEY, KARZOUN_AUTH_KEY, ADMIN_PHONE, "webhook_error", `خطأ في الويب هوك: ${e.message}`, { error: e.message });
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: corsHeaders });
  }
});
