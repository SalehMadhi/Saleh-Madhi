import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const INVALID_PHONE_ERROR = "الرقم غير صحيح";

const COUNTRY_CODES = [
  "966", "971", "965", "973", "974", "968", "20", "962", "961", "964",
  "967", "963", "249", "218", "216", "213", "212", "970", "90", "1",
  "44", "49", "33", "91", "92",
].sort((a, b) => b.length - a.length);

const ARABIC_TO_LATIN_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};

function toLatinDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => ARABIC_TO_LATIN_DIGITS[digit] ?? digit);
}

function buildPhoneVariants(normalizedPhone: string): string[] {
  const digitsOnly = normalizedPhone.replace(/^\+/, "");
  const variants = new Set<string>([normalizedPhone, digitsOnly, `+${digitsOnly}`]);

  const saLocal = digitsOnly.match(/^966(5\d{8})$/)?.[1];
  if (saLocal) {
    variants.add(`0${saLocal}`);
    variants.add(saLocal);
    variants.add(`+966${saLocal}`);
    variants.add(`966${saLocal}`);
  }

  return [...variants];
}

function hasInvalidPhoneInput(value: string): boolean {
  if (!value) return true;
  if (/[\p{L}]/u.test(value)) return true;
  return /[^0-9+\s().-]/.test(value);
}

function normalizePhoneWithValidation(phone: string, defaultCountryCode = "966"): { normalized?: string; error?: string } {
  if (!phone || typeof phone !== "string") {
    return { error: "رقم الجوال مطلوب" };
  }

  const raw = toLatinDigits(phone.trim());
  if (!raw || hasInvalidPhoneInput(raw)) {
    return { error: INVALID_PHONE_ERROR };
  }

  const plusCount = raw.match(/\+/g)?.length ?? 0;
  if (plusCount > 1 || (raw.includes("+") && !raw.startsWith("+"))) {
    return { error: INVALID_PHONE_ERROR };
  }

  let cleaned = raw.replace(/[\s\-\(\)\.]/g, "");
  if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
  if (cleaned.startsWith("00")) cleaned = cleaned.slice(2);
  cleaned = cleaned.replace(/[^\d]/g, "");

  if (cleaned.length < 7 || cleaned.length > 15) {
    return { error: INVALID_PHONE_ERROR };
  }

  if (/^05\d{8}$/.test(cleaned)) {
    return { normalized: defaultCountryCode + cleaned.slice(1) };
  }

  if (/^5\d{8}$/.test(cleaned)) {
    return { normalized: defaultCountryCode + cleaned };
  }

  if (/^9665\d{8}$/.test(cleaned)) {
    return { normalized: cleaned };
  }

  if (cleaned.startsWith("05") && cleaned.length === 10) {
    return { normalized: defaultCountryCode + cleaned.slice(1) };
  }

  if (cleaned.startsWith("5") && cleaned.length === 9) {
    return { normalized: defaultCountryCode + cleaned };
  }

  for (const code of COUNTRY_CODES) {
    if (!cleaned.startsWith(code)) continue;
    const local = cleaned.slice(code.length);
    if (local.length < 7 || local.length > 12) return { error: INVALID_PHONE_ERROR };
    return { normalized: cleaned };
  }

  if (cleaned.startsWith("01") && cleaned.length === 11) {
    return { normalized: "20" + cleaned.slice(1) };
  }

  if (cleaned.startsWith("0") && cleaned.length > 1) {
    return { normalized: defaultCountryCode + cleaned.slice(1) };
  }

  return { normalized: defaultCountryCode + cleaned };
}

// ─── JWT helpers ───
const encoder = new TextEncoder();

async function getSigningKey(): Promise<CryptoKey> {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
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

async function hashToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const ACCESS_TOKEN_EXPIRY = 3600; // 1 hour
const REFRESH_TOKEN_DAYS = 30;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const phone = typeof body.phone === "string" ? body.phone : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const mode = body.mode === "register" ? "register" : "login";
    const deviceInfo = typeof body.device_info === "object" && body.device_info ? body.device_info : {};

    const phoneResult = normalizePhoneWithValidation(phone);
    if (!phoneResult.normalized) {
      return new Response(JSON.stringify({ error: phoneResult.error ?? INVALID_PHONE_ERROR }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!/^\d{4}$/.test(code)) {
      return new Response(JSON.stringify({ error: "رمز التحقق غير صحيح" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "register" && (name.length < 2 || name.length > 100)) {
      return new Response(JSON.stringify({ error: "يرجى إدخال الاسم بشكل صحيح" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalizedPhone = phoneResult.normalized;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Search OTP with both formats
    const otpPhones = buildPhoneVariants(normalizedPhone);

    // Find valid OTP
    const { data: otp, error: otpError } = await supabase
      .from("otp_codes")
      .select("*")
      .in("phone", otpPhones)
      .eq("code", code)
      .eq("verified", false)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (otpError) throw otpError;

    if (!otp) {
      return new Response(JSON.stringify({ error: "رمز التحقق غير صحيح أو منتهي الصلاحية" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      null;

    let detectedCountry = req.headers.get("cf-ipcountry") ||
      req.headers.get("x-vercel-ip-country") ||
      req.headers.get("x-country") ||
      (typeof deviceInfo.country === "string" ? deviceInfo.country : null) ||
      null;

    let detectedCity = req.headers.get("x-vercel-ip-city") ||
      req.headers.get("x-city") ||
      (typeof deviceInfo.city === "string" ? deviceInfo.city : null) ||
      null;

    if (clientIp && (!detectedCity || !detectedCountry)) {
      try {
        const geoRes = await fetch(`http://ip-api.com/json/${clientIp}?fields=status,country,city&lang=ar`);
        if (geoRes.ok) {
          const geo = await geoRes.json();
          if (geo.status === "success") {
            if (!detectedCountry && geo.country) detectedCountry = geo.country;
            if (!detectedCity && geo.city) detectedCity = geo.city;
          }
        }
      } catch {
        // Ignore geolocation errors
      }
    }

    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      device_type: typeof deviceInfo.device_type === "string" ? deviceInfo.device_type : null,
      device_os: typeof deviceInfo.device_os === "string" ? deviceInfo.device_os : null,
      user_agent: typeof deviceInfo.user_agent === "string" ? deviceInfo.user_agent.slice(0, 500) : null,
      ip_address: clientIp,
      city: detectedCity,
      country: detectedCountry,
    };

    if (mode === "register") {
      const customerData = {
        ...updateData,
        phone: normalizedPhone,
        name,
      };

      const { error: upsertError } = await supabase
        .from("customers")
        .upsert(customerData, { onConflict: "phone" });

      if (upsertError) throw upsertError;
    } else {
      // Search with both formats
      const { data: existingCustomer, error: existingError } = await supabase
        .from("customers")
        .select("id")
        .in("phone", otpPhones)
        .limit(1)
        .maybeSingle();

      if (existingError) throw existingError;

      if (!existingCustomer) {
        return new Response(JSON.stringify({ error: "أنت لست مسجلاً" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: updateError } = await supabase
        .from("customers")
        .update(updateData)
        .in("phone", otpPhones);

      if (updateError) throw updateError;
    }

    // Mark OTP as verified
    const { error: otpUpdateError } = await supabase
      .from("otp_codes")
      .update({ verified: true })
      .eq("id", otp.id);

    if (otpUpdateError) throw otpUpdateError;

    const { data: customerData, error: customerError } = await supabase
      .from("customers")
      .select("*")
      .in("phone", otpPhones)
      .limit(1)
      .maybeSingle();

    if (customerError) throw customerError;
    const customer = customerData;

    const { data: subscriptions, error: subscriptionsError } = await supabase
      .from("subscriptions")
      .select("*")
      .in("phone", otpPhones)
      .order("created_at", { ascending: false });

    if (subscriptionsError) throw subscriptionsError;

    // ─── Generate Dual Tokens ───
    const accessToken = await createJWT(
      { phone: normalizedPhone, customer_id: customer?.id, type: "access" },
      ACCESS_TOKEN_EXPIRY,
    );

    const refreshToken = crypto.randomUUID() + "-" + crypto.randomUUID();
    const refreshHash = await hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000).toISOString();

    // Store hashed refresh token in DB
    await supabase.from("refresh_tokens").insert({
      phone: normalizedPhone,
      token_hash: refreshHash,
      expires_at: expiresAt,
      device_info: {
        device_type: deviceInfo.device_type || null,
        device_os: deviceInfo.device_os || null,
        ip: clientIp,
      },
    });

    // Cleanup old expired tokens for this phone
    await supabase
      .from("refresh_tokens")
      .delete()
      .eq("phone", normalizedPhone)
      .lt("expires_at", new Date().toISOString());

    return new Response(JSON.stringify({
      success: true,
      phone: normalizedPhone,
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: ACCESS_TOKEN_EXPIRY,
      customer: customer
        ? { id: customer.id, name: customer.name, phone: customer.phone }
        : null,
      subscriptions: subscriptions?.map((s) => ({
        id: s.id,
        username: s.username,
        password: s.password,
        host: s.host,
        m3u_link: s.m3u_link,
        package_name: s.package_name,
        duration_months: s.duration_months,
        status: s.status,
        activated_at: s.activated_at,
        expires_at: s.expires_at,
      })) || [],
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[verify-otp] Error:", e);
    return new Response(JSON.stringify({ error: "حدث خطأ، يرجى المحاولة لاحقاً" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
