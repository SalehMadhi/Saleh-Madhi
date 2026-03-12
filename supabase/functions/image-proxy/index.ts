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
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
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
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Validate apikey header to prevent open proxy abuse
  const apikey = req.headers.get('apikey');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!apikey || apikey !== anonKey) {
    return new Response('Unauthorized', { status: 401, headers: corsHeaders });
  }

  const url = new URL(req.url);
  const imageUrl = url.searchParams.get('url');

  if (!imageUrl) {
    return new Response('Missing url parameter', { status: 400, headers: corsHeaders });
  }

  // SSRF protection
  if (isBlockedUrl(imageUrl)) {
    return new Response('Blocked URL', { status: 403, headers: corsHeaders });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const resp = await fetch(imageUrl, {
      headers: { 'User-Agent': 'IPTVSmarters/1.0', 'Accept': 'image/*' },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!resp.ok) {
      return new Response('Image not found', { status: 404, headers: corsHeaders });
    }

    const contentType = resp.headers.get('content-type') || 'image/jpeg';
    const body = await resp.arrayBuffer();

    return new Response(body, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=2592000, immutable',
      },
    });
  } catch {
    return new Response('Failed to fetch image', { status: 502, headers: corsHeaders });
  }
});
