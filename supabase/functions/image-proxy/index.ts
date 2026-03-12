Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const imageUrl = url.searchParams.get('url');

  if (!imageUrl) {
    return new Response('Missing url parameter', { status: 400, headers: corsHeaders });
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
