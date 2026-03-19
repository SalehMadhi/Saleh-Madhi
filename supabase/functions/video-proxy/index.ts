const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, range, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Content-Type, Accept-Ranges',
};

const FUNCTION_BASE = `https://xrmixrbudjukzhewwtjq.supabase.co/functions/v1/video-proxy`;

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
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Validate apikey — accept from header or query parameter (needed for native <video> elements)
  const apikey = req.headers.get('apikey') || new URL(req.url).searchParams.get('apikey');
  if (!apikey) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const url = new URL(req.url);
  const targetUrl = url.searchParams.get('url');

  if (!targetUrl) {
    return new Response('Missing url parameter', { status: 400, headers: corsHeaders });
  }

  // SSRF protection
  if (isBlockedUrl(targetUrl)) {
    return new Response(JSON.stringify({ error: 'Blocked URL' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const target = new URL(targetUrl);

    // Build headers for upstream request
    const upstreamHeaders: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept': 'application/vnd.apple.mpegurl, application/x-mpegURL, video/mp2t, video/mp4, application/octet-stream, */*',
      'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
      'Origin': target.origin,
      'Referer': `${target.origin}/`,
    };

    // Forward Range header for MP4 seeking (critical for Safari)
    const rangeHeader = req.headers.get('Range');
    if (rangeHeader) {
      upstreamHeaders['Range'] = rangeHeader;
    }

    const controller = new AbortController();
    // Longer timeout for video streams
    const timeout = setTimeout(() => controller.abort(), 60000);

    let response = await fetch(targetUrl, {
      headers: upstreamHeaders,
      signal: controller.signal,
      redirect: 'follow',
    });

    if ([403, 451, 456].includes(response.status)) {
      response = await fetch(targetUrl, {
        headers: {
          'User-Agent': upstreamHeaders['User-Agent'],
          'Accept': upstreamHeaders['Accept'],
          'Accept-Language': upstreamHeaders['Accept-Language'],
          ...(rangeHeader ? { 'Range': rangeHeader } : {}),
        },
        signal: controller.signal,
        redirect: 'follow',
      });
    }

    clearTimeout(timeout);

    // Check if upstream returned an error
    if (!response.ok && response.status !== 206) {
      return new Response(JSON.stringify({ error: `Upstream returned ${response.status}` }), {
        status: response.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const contentType = response.headers.get('content-type') || '';
    const isM3U8 = targetUrl.endsWith('.m3u8') || contentType.includes('mpegurl') || contentType.includes('m3u');

    if (isM3U8) {
      // For HLS manifests, rewrite internal URLs to go through this proxy
      const text = await response.text();
      
      // Determine base URL for resolving relative paths
      const lastSlash = targetUrl.lastIndexOf('/');
      const baseUrl = targetUrl.substring(0, lastSlash + 1);

      // Include apikey in rewritten URLs so segment requests are authorized
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || apikey;
      const proxyPrefix = `${FUNCTION_BASE}?apikey=${encodeURIComponent(anonKey)}&url=`;

      // Rewrite each line
      const lines = text.split('\n');
      const rewritten = lines.map(line => {
        const trimmed = line.trim();
        // Skip empty lines
        if (!trimmed) return line;
        
        // Handle tags with URI= (e.g., #EXT-X-KEY:...URI="...")
        if (trimmed.startsWith('#')) {
          if (trimmed.includes('URI="')) {
            return trimmed.replace(/URI="([^"]+)"/g, (_match: string, uri: string) => {
              const absoluteUri = uri.startsWith('http') ? uri : baseUrl + uri;
              return `URI="${proxyPrefix}${encodeURIComponent(absoluteUri)}"`;
            });
          }
          return line;
        }
        
        // This is a URL line (segment or sub-playlist)
        const absoluteUrl = trimmed.startsWith('http') ? trimmed : baseUrl + trimmed;
        return `${proxyPrefix}${encodeURIComponent(absoluteUrl)}`;
      });

      return new Response(rewritten.join('\n'), {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/vnd.apple.mpegurl',
          'Cache-Control': 'no-cache',
        },
      });
    }

    // For video segments, MP4, and TS files — stream through with proper headers
    const responseHeaders: Record<string, string> = {
      ...corsHeaders,
    };

    // Set proper content type
    if (contentType) {
      responseHeaders['Content-Type'] = contentType;
    } else if (targetUrl.endsWith('.ts')) {
      responseHeaders['Content-Type'] = 'video/mp2t';
    } else if (targetUrl.endsWith('.mp4')) {
      responseHeaders['Content-Type'] = 'video/mp4';
    }
    
    const contentLength = response.headers.get('content-length');
    if (contentLength) responseHeaders['Content-Length'] = contentLength;
    
    const contentRange = response.headers.get('content-range');
    if (contentRange) responseHeaders['Content-Range'] = contentRange;

    // Critical for MP4 seeking on Safari
    responseHeaders['Accept-Ranges'] = response.headers.get('accept-ranges') || 'bytes';

    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (e) {
    const errorMsg = String(e);
    console.error('Video proxy error:', errorMsg);
    return new Response(JSON.stringify({ error: 'Proxy error' }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
