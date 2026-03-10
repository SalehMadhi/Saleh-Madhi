const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: corsHeaders,
    });
  }

  const targetUrl = body?.url;
  if (!targetUrl || typeof targetUrl !== 'string') {
    return new Response(JSON.stringify({ error: 'Missing url' }), {
      status: 400,
      headers: corsHeaders,
    });
  }

  console.log('Proxying request to:', targetUrl);

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'IPTVSmarters/1.0',
        'Accept': '*/*',
      },
    });

    console.log('Response status:', response.status);

    const text = await response.text();

    return new Response(text, {
      status: response.status,
      headers: {
        ...corsHeaders,
        'Content-Type': response.headers.get('content-type') || 'application/json',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('Fetch error:', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 502,
      headers: corsHeaders,
    });
  }
});
