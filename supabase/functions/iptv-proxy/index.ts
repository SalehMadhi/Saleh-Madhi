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
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Cache-Control': 'no-cache',
      },
      signal: controller.signal,
      redirect: 'follow',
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
