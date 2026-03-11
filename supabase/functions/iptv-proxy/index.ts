Deno.serve(async (req) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers });
  }

  let url = '';
  try {
    const body = await req.json();
    url = body.url;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
  }

  if (!url) {
    return new Response(JSON.stringify({ error: 'Missing url' }), { status: 400, headers });
  }

  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'IPTVSmarters/1.0' },
    });
    const text = await resp.text();
    return new Response(text, {
      status: resp.status,
      headers: { ...headers, 'Content-Type': resp.headers.get('content-type') || 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers });
  }
});
