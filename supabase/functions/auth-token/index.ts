import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ─── JWT helpers using Web Crypto API ───
const encoder = new TextEncoder();

async function getSigningKey(): Promise<CryptoKey> {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function base64url(data: Uint8Array): string {
  return btoa(String.fromCharCode(...data))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64urlEncode(str: string): string {
  return base64url(encoder.encode(str));
}

async function createJWT(payload: Record<string, unknown>, expiresInSeconds: number): Promise<string> {
  const key = await getSigningKey();
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = { ...payload, iat: now, exp: now + expiresInSeconds };

  const headerB64 = base64urlEncode(JSON.stringify(header));
  const payloadB64 = base64urlEncode(JSON.stringify(fullPayload));
  const data = encoder.encode(`${headerB64}.${payloadB64}`);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, data));

  return `${headerB64}.${payloadB64}.${base64url(sig)}`;
}

async function verifyJWT(token: string): Promise<Record<string, unknown> | null> {
  try {
    const key = await getSigningKey();
    const [headerB64, payloadB64, sigB64] = token.split(".");
    if (!headerB64 || !payloadB64 || !sigB64) return null;

    const data = encoder.encode(`${headerB64}.${payloadB64}`);
    const sig = Uint8Array.from(atob(sigB64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const valid = await crypto.subtle.verify("HMAC", key, sig, data);
    if (!valid) return null;

    const payload = JSON.parse(atob(payloadB64.replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

// ─── Token hashing ───
async function hashToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ─── Constants ───
const ACCESS_TOKEN_EXPIRY = 3600; // 1 hour
const REFRESH_TOKEN_DAYS = 30;
// Grace period: keep old refresh token valid for 2 minutes after rotation
// This prevents race conditions when page refreshes before new token is saved
const GRACE_PERIOD_SECONDS = 120;

// All supported country codes, sorted longest-first
const SORTED_COUNTRY_CODES = [
  "966", "971", "970", "968", "967", "965", "964", "963", "962", "961",
  "880", "254", "252", "251", "249", "234", "222", "218", "216", "213",
  "212", "92", "91", "90", "63", "62", "61", "60", "55", "49", "46",
  "44", "33", "31", "27", "20", "1",
].sort((a, b) => b.length - a.length);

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

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action");

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    // ─── REFRESH ───
    if (action === "refresh") {
      const body = await req.json().catch(() => ({}));
      const refreshToken = typeof body.refresh_token === "string" ? body.refresh_token : "";

      if (!refreshToken) {
        return json({ error: "refresh_token مطلوب" }, 400);
      }

      const tokenHash = await hashToken(refreshToken);

      // Find valid refresh token
      const { data: stored, error: findErr } = await supabase
        .from("refresh_tokens")
        .select("*")
        .eq("token_hash", tokenHash)
        .gte("expires_at", new Date().toISOString())
        .maybeSingle();

      if (findErr || !stored) {
        return json({ error: "جلسة منتهية، يرجى تسجيل الدخول مجدداً" }, 401);
      }

      // ── GRACE PERIOD ROTATION ──
      // Instead of deleting the old token immediately, we set its expiry to
      // GRACE_PERIOD_SECONDS from now. This way, if the client crashes or
      // refreshes before saving the new token, the old token still works
      // for a brief window.
      const graceExpiry = new Date(Date.now() + GRACE_PERIOD_SECONDS * 1000).toISOString();
      await supabase
        .from("refresh_tokens")
        .update({ expires_at: graceExpiry })
        .eq("id", stored.id);

      // Get customer data
      const phoneVariants = buildPhoneVariants(stored.phone);

      const { data: customer } = await supabase
        .from("customers")
        .select("id, name, phone")
        .in("phone", phoneVariants)
        .maybeSingle();

      if (!customer) {
        return json({ error: "العميل غير موجود" }, 404);
      }

      // Get subscriptions
      const { data: subscriptions } = await supabase
        .from("subscriptions")
        .select("id, username, password, host, m3u_link, package_name, duration_months, status, activated_at, expires_at")
        .in("phone", phoneVariants)
        .order("created_at", { ascending: false });

      // Generate new token pair
      const newAccessToken = await createJWT(
        { phone: stored.phone, customer_id: customer.id, type: "access" },
        ACCESS_TOKEN_EXPIRY,
      );

      const newRefreshToken = crypto.randomUUID() + "-" + crypto.randomUUID();
      const newRefreshHash = await hashToken(newRefreshToken);
      const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000).toISOString();

      await supabase.from("refresh_tokens").insert({
        phone: stored.phone,
        token_hash: newRefreshHash,
        expires_at: expiresAt,
        device_info: stored.device_info,
      });

      // Cleanup expired tokens for this user (excluding the grace-period one)
      await supabase
        .from("refresh_tokens")
        .delete()
        .eq("phone", stored.phone)
        .lt("expires_at", new Date().toISOString());

      return json({
        access_token: newAccessToken,
        refresh_token: newRefreshToken,
        expires_in: ACCESS_TOKEN_EXPIRY,
        customer,
        subscriptions: subscriptions || [],
      });
    }

    // ─── LOGOUT ───
    if (action === "logout") {
      const body = await req.json().catch(() => ({}));
      const refreshToken = typeof body.refresh_token === "string" ? body.refresh_token : "";

      if (refreshToken) {
        const tokenHash = await hashToken(refreshToken);
        await supabase.from("refresh_tokens").delete().eq("token_hash", tokenHash);
      }

      return json({ success: true });
    }

    // ─── VERIFY (validate access token) ───
    if (action === "verify") {
      const authHeader = req.headers.get("Authorization") || "";
      const token = authHeader.replace("Bearer ", "");
      const payload = await verifyJWT(token);

      if (!payload) {
        return json({ error: "توكن غير صالح" }, 401);
      }

      return json({ valid: true, phone: payload.phone, customer_id: payload.customer_id });
    }

    return json({ error: "إجراء غير معروف" }, 400);
  } catch (e: any) {
    console.error("[auth-token] Error:", e);
    return json({ error: "حدث خطأ داخلي" }, 500);
  }
});
