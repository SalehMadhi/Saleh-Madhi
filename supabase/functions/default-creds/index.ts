import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Require a valid Supabase auth session
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: corsHeaders,
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const token = authHeader.replace('Bearer ', '');
  const { data, error: claimsError } = await supabase.auth.getClaims(token);
  if (claimsError || !data?.claims) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: corsHeaders,
    });
  }

  // Return default credentials from server-side environment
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
