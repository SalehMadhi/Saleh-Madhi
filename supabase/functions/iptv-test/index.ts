const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const IPTV_API_KEY = Deno.env.get("IPTV_API_KEY");
  if (!IPTV_API_KEY) {
    return new Response(JSON.stringify({ error: "IPTV_API_KEY غير موجود" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const url = new URL("https://4k.cms-only.ru/api/api.php");
    url.searchParams.set("api_key", IPTV_API_KEY);
    url.searchParams.set("action", "packages");

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
    const text = await res.text();

    return new Response(JSON.stringify({
      status: res.status,
      connected: res.ok,
      response: text.slice(0, 3000),
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({
      connected: false,
      error: e.message,
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
