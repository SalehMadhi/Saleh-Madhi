Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Return default credentials from server-side environment
  // These are not exposed in the client bundle
  const credentials = {
    host: Deno.env.get('DEFAULT_IPTV_HOST') || '',
    username: Deno.env.get('DEFAULT_IPTV_USERNAME') || '',
    password: Deno.env.get('DEFAULT_IPTV_PASSWORD') || '',
  };

  if (!credentials.host || !credentials.username || !credentials.password) {
    return new Response(JSON.stringify({ error: 'Default credentials not configured' }), {
      status: 503,
      headers: corsHeaders,
    });
  }

  return new Response(JSON.stringify(credentials), {
    status: 200,
    headers: corsHeaders,
  });
});
