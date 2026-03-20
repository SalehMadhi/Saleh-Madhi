import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const VPS_URL = "http://204.168.165.147:3001";
const API_KEY = "SUPR4K_API_SECRET_2026";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, body } = await req.json();

    if (!action) {
      return new Response(JSON.stringify({ error: "action is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Determine HTTP method: GET for "channels", POST for everything else
    const isGet = action === "channels";

    const res = await fetch(`${VPS_URL}/${action}`, {
      method: isGet ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": API_KEY,
      },
      body: !isGet && body ? JSON.stringify(body) : undefined,
    });

    const data = await res.json();

    // Always return 200 so supabase.functions.invoke doesn't throw
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
