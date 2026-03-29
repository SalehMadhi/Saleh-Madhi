import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// All supported country codes, sorted longest-first
const SORTED_COUNTRY_CODES = [
  "966", "971", "970", "968", "967", "965", "964", "963", "962", "961",
  "880", "254", "252", "251", "249", "234", "222", "218", "216", "213",
  "212", "92", "91", "90", "63", "62", "61", "60", "55", "49", "46",
  "44", "33", "31", "27", "20", "1",
].sort((a, b) => b.length - a.length);

/**
 * Normalize phone number. countryCode is the dial code digits (e.g. "966", "971").
 * Does NOT default to any country — the caller must provide the country code.
 */
function normalizePhone(phone: string, countryCode = ""): string {
  let p = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("00")) p = p.slice(2);

  // If already starts with a known country code, use as-is
  for (const code of SORTED_COUNTRY_CODES) {
    if (p.startsWith(code) && p.length > code.length + 6) {
      return p;
    }
  }

  // Strip leading zero (local format)
  if (p.startsWith("0") && p.length > 1) p = p.slice(1);

  // Prepend country code
  if (countryCode) {
    return countryCode + p;
  }

  return p;
}

const IPTV_BASE = "https://4k.cms-only.ru/api/api.php";

async function iptvCallSync(apiKey: string, params: Record<string, string>): Promise<any> {
  const url = new URL(IPTV_BASE);
  url.searchParams.set("api_key", apiKey);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { return null; }
  const result = Array.isArray(data) ? data[0] : data;
  if (!result || result.status === "false" || result.status === false) return null;
  return result;
}

async function getDeviceInfo(apiKey: string, username: string, password: string): Promise<{ daysRemaining: number; expiresAt: string | null } | null> {
  try {
    const result = await iptvCallSync(apiKey, { action: "device_info", username, password });
    if (!result) return null;
    const expDate = result.expire || result.exp_date || result.expires || result.expiry || null;
    if (!expDate) return null;
    let expTs: number;
    if (/^\d+$/.test(String(expDate))) {
      expTs = parseInt(String(expDate)) * 1000;
    } else {
      expTs = new Date(expDate).getTime();
    }
    if (isNaN(expTs)) return null;
    const daysRemaining = Math.max(0, Math.ceil((expTs - Date.now()) / 86400000));
    return { daysRemaining, expiresAt: new Date(expTs).toISOString() };
  } catch {
    return null;
  }
}

/** Sync subscription expiry from Neo 4K for a batch of usernames */
async function syncSubscriptions(supabase: any, usernames: { username: string; password: string; subscriptionId?: string }[]): Promise<Record<string, { expiresAt: string; daysRemaining: number }>> {
  const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
  if (!IPTV_API_KEY || usernames.length === 0) return {};

  const results: Record<string, { expiresAt: string; daysRemaining: number }> = {};

  // Process in parallel with concurrency limit of 5
  const chunks: typeof usernames[] = [];
  for (let i = 0; i < usernames.length; i += 5) {
    chunks.push(usernames.slice(i, i + 5));
  }

  for (const chunk of chunks) {
    const promises = chunk.map(async ({ username, password, subscriptionId }) => {
      const info = await getDeviceInfo(IPTV_API_KEY, username, password);
      if (!info || !info.expiresAt) return;

      results[username] = { expiresAt: info.expiresAt, daysRemaining: info.daysRemaining };

      // Update subscriptions table with real expiry
      if (subscriptionId) {
        await supabase.from("subscriptions").update({
          expires_at: info.expiresAt,
          status: info.daysRemaining > 0 ? "active" : "expired",
          updated_at: new Date().toISOString(),
        }).eq("id", subscriptionId);
      }
    });
    await Promise.allSettled(promises);
  }

  console.log(`[orders-api] Synced ${Object.keys(results).length}/${usernames.length} subscriptions from Neo 4K`);
  return results;
}

function buildPhoneVariants(phone: string): string[] {
  const digitsOnly = phone.replace(/\D/g, "");
  const variants = new Set<string>([phone, digitsOnly, `+${digitsOnly}`]);

  for (const code of SORTED_COUNTRY_CODES) {
    if (digitsOnly.startsWith(code)) {
      const local = digitsOnly.slice(code.length);
      if (local.length >= 7 && local.length <= 12) {
        variants.add(local);
        variants.add(`0${local}`);
        variants.add(`${code}${local}`);
        variants.add(`+${code}${local}`);
      }
      break;
    }
  }

  return [...variants];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  try {
    switch (action) {
      // ── Get active plans ──
      case "plans": {
        const { data, error } = await supabase
          .from("subscription_plans")
          .select("*")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });
        if (error) throw error;
        return new Response(JSON.stringify({ plans: data }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // ── Create order ──
      case "create_order": {
        const body = await req.json();
        const { plan_id, customer_name, customer_phone, country_code, payment_method } = body;

        if (!plan_id || !customer_name || !customer_phone) {
          return new Response(
            JSON.stringify({ error: "plan_id, customer_name, customer_phone required" }),
            { status: 400, headers: corsHeaders }
          );
        }

        // Get plan
        const { data: plan, error: planError } = await supabase
          .from("subscription_plans")
          .select("*")
          .eq("id", plan_id)
          .eq("is_active", true)
          .single();
        if (planError || !plan) {
          return new Response(
            JSON.stringify({ error: "Plan not found" }),
            { status: 404, headers: corsHeaders }
          );
        }

        const cc = (country_code || "966").replace(/^\+/, "");
        const fullPhone = normalizePhone(customer_phone, cc);

        // Create order
        const { data: order, error: orderError } = await supabase
          .from("orders")
          .insert({
            customer_name,
            customer_phone: fullPhone,
            product_name: plan.name,
            amount: plan.price,
            duration_months: plan.duration_months,
            plan_id: plan.id,
            payment_method: payment_method || "bank_transfer",
            status: "pending",
          })
          .select("id, order_number")
          .single();

        if (orderError) throw orderError;

        // Upsert customer
        const { data: existingCustomer } = await supabase
          .from("customers")
          .select("id")
          .eq("phone", fullPhone)
          .maybeSingle();

        if (!existingCustomer) {
          await supabase.from("customers").insert({
            name: customer_name,
            phone: fullPhone,
          });
        }

        // Notify admin via WhatsApp
        const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
        const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
        const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE");

        if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY && ADMIN_PHONE) {
          const pmLabel = (payment_method === 'paypal') ? 'PayPal' : (payment_method === 'tamara') ? 'تمارا' : 'تحويل بنكي';
          const msg = `🆕 طلب جديد!\n\n📋 رقم الطلب: ${order.order_number}\n👤 الاسم: ${customer_name}\n📱 الجوال: ${fullPhone}\n📦 الباقة: ${plan.name}\n💰 المبلغ: ${plan.price} ر.س\n💳 طريقة الدفع: ${pmLabel}\n\n⏳ بانتظار ${payment_method === 'paypal' ? 'تأكيد PayPal' : 'إيصال الدفع'}`;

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
            console.error("[orders-api] WhatsApp notification failed:", e);
          }
        }

        return new Response(
          JSON.stringify({
            success: true,
            order_id: order.id,
            order_number: order.order_number,
            plan_name: plan.name,
            amount: plan.price,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ── Upload receipt ──
      case "upload_receipt": {
        const formData = await req.formData();
        const file = formData.get("file") as File;
        const orderId = formData.get("order_id") as string;

        if (!file || !orderId) {
          return new Response(
            JSON.stringify({ error: "file and order_id required" }),
            { status: 400, headers: corsHeaders }
          );
        }

        // Verify order exists
        const { data: order } = await supabase
          .from("orders")
          .select("id, order_number, customer_phone")
          .eq("id", orderId)
          .single();

        if (!order) {
          return new Response(
            JSON.stringify({ error: "Order not found" }),
            { status: 404, headers: corsHeaders }
          );
        }

        const ext = file.name.split(".").pop() || "jpg";
        const filePath = `${order.order_number}/${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("receipts")
          .upload(filePath, file, { contentType: file.type, upsert: true });

        if (uploadError) throw uploadError;

        const { data: publicUrl } = supabase.storage
          .from("receipts")
          .getPublicUrl(filePath);

        // Update order with receipt URL
        await supabase
          .from("orders")
          .update({
            receipt_url: publicUrl.publicUrl,
            status: "pending",
            updated_at: new Date().toISOString(),
          })
          .eq("id", orderId);

        // Notify admin
        const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
        const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
        const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE");

        if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY && ADMIN_PHONE) {
          const msg = `📎 تم رفع إيصال!\n\n📋 رقم الطلب: ${order.order_number}\n📱 العميل: ${order.customer_phone}\n\n🔗 رابط الإيصال:\n${publicUrl.publicUrl}\n\n⏳ بانتظار المراجعة`;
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
            console.error("[orders-api] WhatsApp receipt notification failed:", e);
          }
        }

        return new Response(
          JSON.stringify({ success: true, receipt_url: publicUrl.publicUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ── Get order status ──
      case "order_status": {
        const orderId = url.searchParams.get("order_id");
        if (!orderId) {
          return new Response(
            JSON.stringify({ error: "order_id required" }),
            { status: 400, headers: corsHeaders }
          );
        }
        const { data: order, error } = await supabase
          .from("orders")
          .select("id, order_number, status, product_name, amount, receipt_url, created_at, updated_at")
          .eq("id", orderId)
          .single();
        if (error || !order) {
          return new Response(
            JSON.stringify({ error: "Order not found" }),
            { status: 404, headers: corsHeaders }
          );
        }
        return new Response(JSON.stringify({ order }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // ── Get PayPal order status by ref (for polling after PayPal redirect) ──
      case "paypal_order_status": {
        const ref = url.searchParams.get("ref");
        if (!ref) {
          return new Response(
            JSON.stringify({ error: "ref required" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const { data: ppOrder } = await supabase
          .from("orders")
          .select("id, order_number, status, product_name, amount, created_at")
          .like("admin_note", `paypal_ref:${ref}%`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!ppOrder) {
          return new Response(
            JSON.stringify({ order: null, pending: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        return new Response(JSON.stringify({ order: ppOrder }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // ── Cancel awaiting_payment order (from cancel/failure redirect) ──
      case "cancel_awaiting_order": {
        const cancelOrderId = url.searchParams.get("order_id");
        if (!cancelOrderId) {
          return new Response(
            JSON.stringify({ error: "order_id required" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        // Only delete if still awaiting_payment (safety check)
        const { data: awaitingOrder } = await supabase
          .from("orders")
          .select("id, status")
          .eq("id", cancelOrderId)
          .eq("status", "awaiting_payment")
          .maybeSingle();

        if (awaitingOrder) {
          await supabase.from("orders").delete().eq("id", awaitingOrder.id);
          console.log(`[orders-api] Deleted awaiting_payment order: ${cancelOrderId}`);
        }

        return new Response(JSON.stringify({ success: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // ── Get my orders (customer portal) ──
      case "my_orders": {
        const phone = url.searchParams.get("phone");
        if (!phone) {
          return new Response(
            JSON.stringify({ error: "phone required" }),
            { status: 400, headers: corsHeaders }
          );
        }
        const phoneVariants = buildPhoneVariants(phone);

        // Fetch orders with plan info
        const { data: ordersData, error: ordersErr } = await supabase
          .from("orders")
          .select("id, order_number, product_name, amount, duration_months, status, created_at, plan_id, subscription_id, customer_name, iptv_username, iptv_password, iptv_host, m3u_url, order_type")
          .in("customer_phone", phoneVariants)
          .neq("status", "awaiting_payment")
          .order("created_at", { ascending: false });

        if (ordersErr) throw ordersErr;

        // Fetch plan info for devices
        const planIds = [...new Set((ordersData || []).map(o => o.plan_id).filter(Boolean))];
        let plansMap: Record<string, any> = {};
        if (planIds.length > 0) {
          const { data: plans } = await supabase
            .from("subscription_plans")
            .select("id, devices, duration_months")
            .in("id", planIds);
          if (plans) plans.forEach(p => { plansMap[p.id] = p; });
        }

        // Fetch subscriptions linked to these orders
        const subIds = [...new Set((ordersData || []).map(o => o.subscription_id).filter(Boolean))];
        let subsMap: Record<string, any> = {};
        if (subIds.length > 0) {
          const { data: subs } = await supabase
            .from("subscriptions")
            .select("id, username, password, m3u_link, host, activated_at, expires_at, status")
            .in("id", subIds);
          if (subs) subs.forEach(s => { subsMap[s.id] = s; });
        }

        // ── Auto-sync with Neo 4K: get real expiry for completed subscriptions ──
        const toSync: { username: string; password: string; subscriptionId?: string }[] = [];
        const seenUsernames = new Set<string>();
        (ordersData || []).forEach(o => {
          const isCompleted = ["completed", "completed_manual", "renewal_completed"].includes(o.status);
          const username = o.iptv_username || (o.subscription_id && subsMap[o.subscription_id]?.username);
          const password = o.iptv_password || (o.subscription_id && subsMap[o.subscription_id]?.password);
          if (isCompleted && username && password && !seenUsernames.has(username)) {
            seenUsernames.add(username);
            toSync.push({ username, password, subscriptionId: o.subscription_id || undefined });
          }
        });

        const syncResults = await syncSubscriptions(supabase, toSync);

        // Update subsMap with synced data
        Object.entries(syncResults).forEach(([username, info]) => {
          Object.values(subsMap).forEach((sub: any) => {
            if (sub.username === username) {
              sub.expires_at = info.expiresAt;
              sub.status = info.daysRemaining > 0 ? "active" : "expired";
            }
          });
        });

        // Fetch dynamic default host from iptv_settings
        const { data: iptvSettings } = await supabase
          .from("iptv_settings")
          .select("default_host")
          .eq("id", 1)
          .maybeSingle();
        const XTREAM_HOST_FALLBACK = "http://supr4k.org"; // must match src/config/xtream.ts
        const defaultHost = iptvSettings?.default_host || XTREAM_HOST_FALLBACK;

        // Enrich orders
        const enriched = (ordersData || []).map(o => {
          const sub = o.subscription_id ? subsMap[o.subscription_id] : null;
          const plan = o.plan_id ? plansMap[o.plan_id] : null;
          let days_remaining: number | null = null;
          let is_expired = false;
          const isCompleted = ["completed", "completed_manual", "renewal_completed"].includes(o.status);

          // Use synced data if available
          const username = o.iptv_username || sub?.username || null;
          const syncedInfo = username ? syncResults[username] : null;

          if (isCompleted && (syncedInfo || sub?.expires_at)) {
            const expiresAt = syncedInfo?.expiresAt || sub?.expires_at;
            const diff = new Date(expiresAt).getTime() - Date.now();
            days_remaining = Math.max(0, Math.ceil(diff / 86400000));
            is_expired = days_remaining === 0;
          }

          const password = o.iptv_password || sub?.password || null;

          // Use stored host per user, fallback to iptv_settings.default_host
          const rawHost = o.iptv_host || sub?.host || null;
          // If stored host is the API URL (4k.cms-only.ru), replace with default
          const isApiUrl = rawHost && /4k\.cms-only\.ru/i.test(rawHost);
          const resolvedHost = (rawHost && !isApiUrl) ? rawHost : defaultHost;

          // Build per-user M3U URL from their credentials
          let normalizedM3u: string | null = null;
          if (username && password) {
            const m3uHost = resolvedHost.replace(/\/$/, "");
            normalizedM3u = `${m3uHost}:80/get.php?username=${username}&password=${password}&type=m3u_plus`;
          } else {
            normalizedM3u = o.m3u_url || sub?.m3u_link || null;
          }

          // Use synced expiry if available
          const realExpiresAt = syncedInfo?.expiresAt || sub?.expires_at || null;

          return {
            id: o.id,
            order_number: o.order_number,
            plan_name: o.product_name,
            status: o.status,
            iptv_username: username,
            iptv_password: password,
            m3u_url: normalizedM3u,
            host: resolvedHost,
            subscription_start: sub?.activated_at || null,
            subscription_end: realExpiresAt,
            days_remaining,
            is_expired,
            amount: o.amount,
            order_type: o.order_type || "new",
            created_at: o.created_at,
            duration_months: o.duration_months,
            devices: plan?.devices || 1,
          };
        });

        // Group by iptv_username to consolidate duplicate subscriptions
        const grouped: Record<string, typeof enriched> = {};
        enriched.forEach(order => {
          const key = order.iptv_username || order.id; // ungrouped if no username
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(order);
        });

        const consolidated = Object.values(grouped).map(orders => {
          // Sort: non-expired first, then by created_at desc
          orders.sort((a, b) => {
            if (a.is_expired !== b.is_expired) return a.is_expired ? 1 : -1;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
          const primary = orders[0];
          // Build history from all orders for this username
          const history = orders.map(o => ({
            order_number: o.order_number,
            order_type: o.order_type,
            created_at: o.created_at,
            amount: o.amount,
            status: o.status,
            subscription_start: o.subscription_start,
            subscription_end: o.subscription_end,
          }));
          return { ...primary, history };
        });

        return new Response(JSON.stringify({ success: true, orders: consolidated }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // ── Get single order with subscription data (for renewal page) ──
      case "get_order": {
        const orderId = url.searchParams.get("order_id");
        if (!orderId) {
          return new Response(JSON.stringify({ error: "order_id required" }), { status: 400, headers: corsHeaders });
        }
        const { data: order, error } = await supabase
          .from("orders")
          .select("*")
          .eq("id", orderId)
          .single();
        if (error || !order) {
          return new Response(JSON.stringify({ error: "Order not found" }), { status: 404, headers: corsHeaders });
        }

        let sub: any = null;
        if (order.subscription_id) {
          const { data: s } = await supabase.from("subscriptions").select("*").eq("id", order.subscription_id).single();
          sub = s;
        }

        return new Response(JSON.stringify({
          order: {
            ...order,
            iptv_username: order.iptv_username || sub?.username || null,
            iptv_password: order.iptv_password || sub?.password || null,
            m3u_url: order.m3u_url || sub?.m3u_link || null,
            iptv_host: order.iptv_host || sub?.host || null,
            subscription_start: sub?.activated_at || null,
            subscription_end: sub?.expires_at || null,
          }
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // ── Create renewal order ──
      case "create_renewal_order": {
        const body = await req.json();
        const { parent_order_id, plan_id, customer_name, customer_phone, country_code, payment_method } = body;

        if (!parent_order_id || !plan_id) {
          return new Response(JSON.stringify({ error: "parent_order_id and plan_id required" }), { status: 400, headers: corsHeaders });
        }

        // Get parent order
        const { data: parentOrder } = await supabase.from("orders").select("*").eq("id", parent_order_id).single();
        if (!parentOrder) {
          return new Response(JSON.stringify({ error: "Parent order not found" }), { status: 404, headers: corsHeaders });
        }

        // Get parent subscription for iptv_username
        let parentUsername = parentOrder.iptv_username;
        let parentPassword = parentOrder.iptv_password;
        let parentSubscriptionId = parentOrder.subscription_id || null;
        if ((!parentUsername || !parentPassword) && parentSubscriptionId) {
          const { data: parentSub } = await supabase.from("subscriptions").select("username, password").eq("id", parentSubscriptionId).single();
          parentUsername = parentUsername || parentSub?.username;
          parentPassword = parentPassword || parentSub?.password;
        }

        // Get plan
        const { data: plan, error: planError } = await supabase
          .from("subscription_plans")
          .select("*")
          .eq("id", plan_id)
          .eq("is_active", true)
          .single();
        if (planError || !plan) {
          return new Response(JSON.stringify({ error: "Plan not found" }), { status: 404, headers: corsHeaders });
        }

        const cc = (country_code || "966").replace(/^\+/, "");
        const fullPhone = normalizePhone(customer_phone || parentOrder.customer_phone, cc);

        const { data: newOrder, error: orderError } = await supabase
          .from("orders")
          .insert({
            customer_name: customer_name || parentOrder.customer_name,
            customer_phone: fullPhone,
            product_name: plan.name,
            amount: plan.price,
            duration_months: plan.duration_months,
            plan_id: plan.id,
            payment_method: payment_method || "bank_transfer",
            status: "pending",
            order_type: "renewal",
            parent_order_id,
            subscription_id: parentSubscriptionId,
            iptv_username: parentUsername || null,
            iptv_password: parentPassword || null,
            iptv_host: parentOrder.iptv_host || null,
            m3u_url: parentOrder.m3u_url || null,
          })
          .select("id, order_number")
          .single();

        if (orderError) throw orderError;

        // Notify admin
        const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY");
        const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY");
        const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE");
        if (KARZOUN_APP_KEY && KARZOUN_AUTH_KEY && ADMIN_PHONE) {
          const msg = `🔄 طلب تجديد!\n\n📋 رقم الطلب: ${newOrder.order_number}\n👤 الاسم: ${customer_name || parentOrder.customer_name}\n📱 الجوال: ${fullPhone}\n📦 الباقة: ${plan.name}\n💰 المبلغ: ${plan.price} ر.س\n👤 اليوزر: ${parentUsername || '-'}\n\n⏳ بانتظار إيصال الدفع`;
          try {
            await fetch("https://karzoun.app/api/create-message", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ appkey: KARZOUN_APP_KEY, authkey: KARZOUN_AUTH_KEY, to: ADMIN_PHONE, message: msg }),
            });
          } catch (e) {
            console.error("[orders-api] WhatsApp renewal notification failed:", e);
          }
        }

        return new Response(JSON.stringify({
          success: true,
          order_id: newOrder.id,
          order_number: newOrder.order_number,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // ── Sync subscriptions from Neo 4K (for admin/subscribers pages) ──
      case "sync_subscriptions": {
        const body = await req.json();
        const { usernames } = body; // Array of { username, password, subscriptionId? }
        if (!Array.isArray(usernames) || usernames.length === 0) {
          return new Response(JSON.stringify({ error: "usernames array required" }), { status: 400, headers: corsHeaders });
        }
        // Limit to 20 at a time
        const limited = usernames.slice(0, 20);
        const results = await syncSubscriptions(supabase, limited);
        return new Response(JSON.stringify({ success: true, synced: results }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(
          JSON.stringify({ error: "Unknown action" }),
          { status: 400, headers: corsHeaders }
        );
    }
  } catch (e: any) {
    console.error("[orders-api] Error:", e);
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: corsHeaders }
    );
  }
});
