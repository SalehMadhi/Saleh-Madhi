import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const INVALID_PHONE_ERROR = "الرقم غير صحيح";

// All supported country codes, sorted longest-first for greedy matching
const SORTED_COUNTRY_CODES = [
  "966", "971", "970", "968", "967", "965", "964", "963", "962", "961",
  "880", "254", "252", "251", "249", "234", "222", "218", "216", "213",
  "212", "92", "91", "90", "63", "62", "61", "60", "55", "49", "46",
  "44", "33", "31", "27", "20", "1",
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

/**
 * Build all possible phone format variants for database lookup.
 * Supports all countries, not just Saudi.
 */
function buildPhoneVariants(phone: string): string[] {
  const digitsOnly = phone.replace(/\D/g, "");
  const variants = new Set<string>([phone, digitsOnly, `+${digitsOnly}`]);

  // Detect country code and generate local variants
  for (const code of SORTED_COUNTRY_CODES) {
    if (digitsOnly.startsWith(code)) {
      const local = digitsOnly.slice(code.length);
      if (local.length >= 7 && local.length <= 12) {
        variants.add(local);                 // 501153305
        variants.add(`0${local}`);           // 0501153305
        variants.add(`${code}${local}`);     // 966501153305
        variants.add(`+${code}${local}`);    // +966501153305
      }
      break;
    }
  }

  return [...variants];
}

function hasInvalidPhoneInput(value: string): boolean {
  if (!value) return true;
  if (/[\p{L}]/u.test(value)) return true;
  return /[^0-9+\s().-]/.test(value);
}

/**
 * Validate and normalize phone number.
 * The phone is expected to already be normalized by the frontend (E.164 digits).
 * This function serves as a safety net.
 */
function normalizePhoneWithValidation(phone: string): { normalized?: string; error?: string } {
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

  // Try to match a known country code
  for (const code of SORTED_COUNTRY_CODES) {
    if (cleaned.startsWith(code)) {
      const local = cleaned.slice(code.length);
      if (local.length >= 7 && local.length <= 12) {
        return { normalized: cleaned };
      }
    }
  }

  // If no country code detected, reject — frontend must provide normalized number
  return { error: INVALID_PHONE_ERROR };
}

function generateOTP(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const phone = typeof body.phone === "string" ? body.phone : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const mode = body.mode === "register" ? "register" : "login";

    const phoneResult = normalizePhoneWithValidation(phone);
    if (!phoneResult.normalized) {
      return new Response(JSON.stringify({ error: phoneResult.error ?? INVALID_PHONE_ERROR }), {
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
    console.log("[send-otp] Normalized phone:", normalizedPhone, "mode:", mode);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Check customer existence using all format variants
    const phonesToSearch = buildPhoneVariants(normalizedPhone);

    const { data: existingCustomer, error: customerError } = await supabase
      .from("customers")
      .select("id, phone")
      .in("phone", phonesToSearch)
      .limit(1)
      .maybeSingle();

    if (customerError) throw customerError;

    if (mode === "login" && !existingCustomer) {
      return new Response(JSON.stringify({ error: "أنت لست مسجلاً" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "register" && existingCustomer) {
      return new Response(JSON.stringify({ error: "الرقم موجود مسبقاً، يرجى تسجيل الدخول أو الإنشاء برقم آخر" }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use the actual phone from DB for OTP storage (to match on verify)
    const dbPhone = existingCustomer?.phone ?? normalizedPhone;

    // Rate limit: max 1 OTP per 60 seconds
    const { data: recentOtp, error: recentOtpError } = await supabase
      .from("otp_codes")
      .select("created_at")
      .in("phone", buildPhoneVariants(normalizedPhone))
      .eq("verified", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentOtpError) throw recentOtpError;

    if (recentOtp) {
      const diff = Date.now() - new Date(recentOtp.created_at).getTime();
      if (diff < 60000) {
        return new Response(
          JSON.stringify({
            error: "يرجى الانتظار قبل طلب رمز جديد",
            wait: Math.ceil((60000 - diff) / 1000),
          }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    const code = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // Store OTP with the DB phone format for consistency
    const { error: insertOtpError } = await supabase.from("otp_codes").insert({
      phone: dbPhone,
      code,
      expires_at: expiresAt.toISOString(),
    });

    if (insertOtpError) throw insertOtpError;

    const KARZOUN_APP_KEY = Deno.env.get("KARZOUN_APP_KEY") || "";
    const KARZOUN_AUTH_KEY = Deno.env.get("KARZOUN_AUTH_KEY") || "";

    const message = `رمز التحقق: *${code}*\n\n*هلا والله منوورنا يالشيخ 🫡❤️*\n_سم رابط متجرنا للتفاصيل والإشتراك يابعدي_\n_https://supr4k.com_\n_أبشّرك تفعيل فوري_ بضمان💯\n_يتفعل معك خلال ثواني فقط 🚀_`;

    const params = new URLSearchParams();
    params.append("appkey", KARZOUN_APP_KEY);
    params.append("authkey", KARZOUN_AUTH_KEY);
    // Karzoun needs digits only, no + prefix
    const karzounPhone = normalizedPhone.replace(/^\+/, "");
    params.append("to", karzounPhone);
    params.append("message", message);

    const karzounRes = await fetch("https://karzoun.app/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const karzounRaw = await karzounRes.text();
    console.log("[send-otp] Karzoun response status:", karzounRes.status);
    console.log("[send-otp] Karzoun response body:", karzounRaw);

    let karzounData: any = null;
    try {
      karzounData = JSON.parse(karzounRaw);
    } catch {
      karzounData = null;
    }

    if (!karzounRes.ok || (karzounData?.status && karzounData.status !== "success")) {
      return new Response(JSON.stringify({ error: "تعذر إرسال رمز التحقق حالياً، حاول مرة أخرى" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, message: "تم إرسال رمز التحقق عبر واتساب" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[send-otp] Error:", e);
    return new Response(JSON.stringify({ error: "حدث خطأ، يرجى المحاولة لاحقاً" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
