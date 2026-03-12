// Allowed hostname patterns for IPTV API requests
const BLOCKED_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^localhost$/i,
  /^\[::1\]$/,
  /^metadata\.google\.internal$/i,
];

function isBlockedUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    const hostname = parsed.hostname;
    // Block non-http(s) schemes
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
    // Block private/internal IPs
    for (const pattern of BLOCKED_IP_PATTERNS) {
      if (pattern.test(hostname)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Validate apikey header — Supabase gateway validates the key value;
  // we just ensure the header is present to block raw external requests
  const apikey = req.headers.get('apikey');
  if (!apikey) {
    return new Response(JSON.stringify({ proxy_status: 401, proxy_error: 'Unauthorized' }), {
      status: 401,
      headers: corsHeaders,
    });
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

  // SSRF protection: block private/internal URLs
  if (isBlockedUrl(url)) {
    return new Response(JSON.stringify({ proxy_status: 403, proxy_error: 'Blocked URL' }), {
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
