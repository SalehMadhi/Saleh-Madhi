const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, range, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Content-Type',
};

const FUNCTION_BASE = `https://xrmixrbudjukzhewwtjq.supabase.co/functions/v1/video-proxy`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const targetUrl = url.searchParams.get('url');

  if (!targetUrl) {
    return new Response('Missing url parameter', { status: 400, headers: corsHeaders });
  }

  try {
    // Build headers for upstream request
    const upstreamHeaders: Record<string, string> = {
      'User-Agent': 'IPTVSmarters/1.0',
      'Accept': '*/*',
    };

    // Forward Range header for MP4 seeking
    const rangeHeader = req.headers.get('Range');
    if (rangeHeader) {
      upstreamHeaders['Range'] = rangeHeader;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(targetUrl, {
      headers: upstreamHeaders,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const contentType = response.headers.get('content-type') || '';
    const isM3U8 = targetUrl.endsWith('.m3u8') || contentType.includes('mpegurl') || contentType.includes('m3u');

    if (isM3U8) {
      // For HLS manifests, rewrite internal URLs to go through this proxy
      let text = await response.text();
      
      // Determine base URL for resolving relative paths
      const lastSlash = targetUrl.lastIndexOf('/');
      const baseUrl = targetUrl.substring(0, lastSlash + 1);

      // Rewrite each line
      const lines = text.split('\n');
      const rewritten = lines.map(line => {
        const trimmed = line.trim();
        // Skip empty lines and comments/tags
        if (!trimmed || trimmed.startsWith('#')) {
          // But check for URI= in tags (e.g., #EXT-X-KEY:...URI="...")
          if (trimmed.includes('URI="')) {
            return trimmed.replace(/URI="([^"]+)"/g, (_match, uri) => {
              const absoluteUri = uri.startsWith('http') ? uri : baseUrl + uri;
              return `URI="${FUNCTION_BASE}?url=${encodeURIComponent(absoluteUri)}"`;
            });
          }
          return line;
        }
        // This is a URL line (segment or sub-playlist)
        const absoluteUrl = trimmed.startsWith('http') ? trimmed : baseUrl + trimmed;
        return `${FUNCTION_BASE}?url=${encodeURIComponent(absoluteUrl)}`;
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

    // For video segments and MP4 files, stream through
    const responseHeaders: Record<string, string> = {
      ...corsHeaders,
    };

    if (contentType) responseHeaders['Content-Type'] = contentType;
    
    const contentLength = response.headers.get('content-length');
    if (contentLength) responseHeaders['Content-Length'] = contentLength;
    
    const contentRange = response.headers.get('content-range');
    if (contentRange) responseHeaders['Content-Range'] = contentRange;

    const acceptRanges = response.headers.get('accept-ranges');
    if (acceptRanges) responseHeaders['Accept-Ranges'] = acceptRanges;

    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
