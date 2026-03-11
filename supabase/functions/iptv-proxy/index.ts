Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let url = '';
  try {
    const body = await req.json();
    url = body.url;
  } catch {
    return new Response(JSON.stringify({ proxy_status: 400, proxy_error: 'Invalid JSON' }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  if (!url) {
    return new Response(JSON.stringify({ proxy_status: 400, proxy_error: 'Missing url' }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const resp = await fetch(url, {
      headers: { 'User-Agent': 'IPTVSmarters/1.0', 'Accept': '*/*' },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const text = await resp.text();

    // Always return 200 to avoid Supabase interpreting upstream status codes as edge function errors
    return new Response(JSON.stringify({
      proxy_status: resp.status,
      proxy_content_type: resp.headers.get('content-type') || '',
      proxy_body: text,
    }), {
      status: 200,
      headers: corsHeaders,
    });
  } catch (e) {
    return new Response(JSON.stringify({
      proxy_status: 502,
      proxy_error: String(e),
    }), {
      status: 200,
      headers: corsHeaders,
    });
  }
});
