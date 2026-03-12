import { Credentials } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// ── Failover server list (tried sequentially) ──
const SERVERS = [
  'http://cf.supr4k.org',
  'http://supr4k.org',
  'http://places61119.matrix.supr4k.org',
];

const USERNAME = '22dc3d6d116b';
const PASSWORD = 'bc3b4d9a77';

// ── Failover status messages (Arabic) ──
const FAILOVER_MESSAGES = [
  'جاري الاتصال...',                          // Trying server 1
  'جاري المحاولة على خادم آخر...',             // Trying server 2
  'جاري المحاولة على الخادم الاحتياطي...',      // Trying server 3
];

// ── Callbacks for UI status updates ──
type StatusCallback = (message: string) => void;
let _onStatusChange: StatusCallback | null = null;

/** Register a callback to receive failover status messages. */
export const onFailoverStatus = (cb: StatusCallback | null) => {
  _onStatusChange = cb;
};

// ── Helpers ──

const getBaseUrl = (creds: Credentials) => creds.host.replace(/\/+$/, '');

const buildQueryString = (creds: Credentials, action: string, extra: Record<string, string> = {}) => {
  const params = new URLSearchParams({
    username: creds.username,
    password: creds.password,
    action,
    ...extra,
  });
  return `player_api.php?${params.toString()}`;
};

// Detect local dev (Vite dev server)
const isLocalDev = () => {
  try {
    return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  } catch {
    return false;
  }
};

// Build Vite dev proxy URL
const buildViteProxyUrl = (originalUrl: string): string => {
  const parsed = new URL(originalUrl);
  const host = `${parsed.protocol}//${parsed.host}`;
  const encodedHost = btoa(host);
  const pathAndQuery = parsed.pathname + parsed.search;
  return `/iptv-api/${encodedHost}${pathAndQuery}`;
};

// ── Single-server fetch strategies ──

/** Fetch via edge function proxy (works from HTTPS pages → HTTP servers). */
const proxyFetchSingle = async (url: string): Promise<any> => {
  const { data, error } = await supabase.functions.invoke('iptv-proxy', {
    body: { url },
  });

  if (error) throw new Error(`Proxy error: ${error.message}`);

  // Edge function wraps upstream response in { proxy_status, proxy_body, proxy_error }
  if (data && typeof data === 'object' && 'proxy_status' in data) {
    if (data.proxy_error) throw new Error(data.proxy_error);

    const body = data.proxy_body || '';
    if (!body) {
      if (data.proxy_status === 451) throw new Error('451 — blocked by provider');
      if (data.proxy_status !== 200) throw new Error(`Status ${data.proxy_status}`);
      return {};
    }
    try { return JSON.parse(body); } catch { return body; }
  }
  return data;
};

/** Fetch via Vite dev proxy (local dev only). */
const viteProxyFetchSingle = async (url: string): Promise<any> => {
  const proxyUrl = buildViteProxyUrl(url);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const res = await fetch(proxyUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: controller.signal,
  });
  clearTimeout(timeout);
  if (!res.ok) throw new Error(`Vite proxy ${res.status}`);
  return res.json();
};

/** Try direct HTTPS fetch (browser, works if server has valid TLS). */
const directFetchSingle = async (url: string): Promise<any> => {
  const httpsUrl = url.replace('http://', 'https://');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const res = await fetch(httpsUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: controller.signal,
  });
  clearTimeout(timeout);
  if (!res.ok) throw new Error(`Direct ${res.status}`);
  return res.json();
};

// ── Core failover fetch ──

/**
 * Try each server sequentially. For each server, attempt:
 *   1. Direct HTTPS (fastest, no proxy overhead)
 *   2. Edge function proxy (handles HTTP from HTTPS pages)
 *   3. Vite proxy (local dev only)
 *
 * 8-second timeout per attempt. Logs success/failure per server.
 */
async function fetchWithFailover(path: string): Promise<any> {
  let lastError: Error | null = null;
  const local = isLocalDev();

  for (let i = 0; i < SERVERS.length; i++) {
    const server = SERVERS[i];
    const fullUrl = `${server}/${path}`;

    // Notify UI of current attempt
    if (_onStatusChange) {
      _onStatusChange(FAILOVER_MESSAGES[i] || FAILOVER_MESSAGES[0]);
    }

    // Strategy 1: Direct HTTPS fetch (works if server supports TLS)
    try {
      const data = await directFetchSingle(fullUrl);
      console.log(`[Failover] ✅ Direct HTTPS success: ${server}`);
      return data;
    } catch (err) {
      console.warn(`[Failover] Direct HTTPS failed on ${server}: ${(err as Error).message}`);
    }

    // Strategy 2 (local dev): Vite proxy
    if (local) {
      try {
        const data = await viteProxyFetchSingle(fullUrl);
        console.log(`[Failover] ✅ Vite proxy success: ${server}`);
        return data;
      } catch (err) {
        console.warn(`[Failover] Vite proxy failed on ${server}: ${(err as Error).message}`);
      }
    }

    // Strategy 3: Edge function proxy (datacenter IP, may get 451)
    try {
      const data = await proxyFetchSingle(fullUrl);
      console.log(`[Failover] ✅ Edge proxy success: ${server}`);
      return data;
    } catch (err) {
      lastError = err as Error;
      console.warn(`[Failover] ❌ All methods failed on ${server}: ${lastError.message}`);
      continue;
    }
  }

  // All servers exhausted
  if (_onStatusChange) {
    _onStatusChange('تعذر الاتصال بجميع الخوادم. حاول مجدداً.');
  }
  throw new Error(`All servers failed. Last error: ${lastError?.message}`);
}

// ── Public API functions ──

/** Authenticate and return server/user info. */
export const authenticateUser = async (
  creds: Credentials
): Promise<{ success: boolean; userInfo?: any; serverInfo?: any; error?: string }> => {
  try {
    const params = new URLSearchParams({
      username: creds.username,
      password: creds.password,
    });
    const path = `player_api.php?${params.toString()}`;
    const data = await fetchWithFailover(path);

    if (data.user_info && data.user_info.auth === 1) {
      return { success: true, userInfo: data.user_info, serverInfo: data.server_info };
    }
    return { success: false, error: 'بيانات الدخول غير صحيحة أو الخادم رفض الاتصال' };
  } catch (e: any) {
    return { success: false, error: e.message || 'تعذر الاتصال بالخادم. تحقق من الرابط.' };
  }
};

/** Fetch categories for a given content type. */
export const fetchCategories = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_categories',
    vod: 'get_vod_categories',
    series: 'get_series_categories',
  };
  try {
    const path = buildQueryString(creds, actionMap[type]);
    return await fetchWithFailover(path).then(d => Array.isArray(d) ? d : []);
  } catch {
    return [];
  }
};

/** Fetch streams within a specific category. */
export const fetchStreams = async (creds: Credentials, type: 'live' | 'vod' | 'series', categoryId: string) => {
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  try {
    const path = buildQueryString(creds, actionMap[type], { category_id: categoryId });
    return await fetchWithFailover(path).then(d => Array.isArray(d) ? d : []);
  } catch {
    return [];
  }
};

/** Fetch detailed series info (seasons + episodes). */
export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  try {
    const path = buildQueryString(creds, 'get_series_info', { series_id: seriesId });
    return await fetchWithFailover(path);
  } catch {
    return {};
  }
};

/** Search across all content types. */
export const searchAllContent = async (
  creds: Credentials,
  query: string
): Promise<{ type: 'live' | 'vod' | 'series'; items: any[] }[]> => {
  const types: Array<'live' | 'vod' | 'series'> = ['live', 'vod', 'series'];
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };

  const results = await Promise.all(
    types.map(async (type) => {
      try {
        const path = buildQueryString(creds, actionMap[type]);
        const data = await fetchWithFailover(path);
        const allItems = Array.isArray(data) ? data : [];
        const lowerQuery = query.toLowerCase();
        const filtered = allItems.filter((item: any) =>
          item.name?.toLowerCase().includes(lowerQuery)
        );
        return { type, items: filtered.slice(0, 20) };
      } catch {
        return { type, items: [] };
      }
    })
  );
  return results;
};

/** Build a direct stream URL for playback. */
export const buildStreamUrl = (
  creds: Credentials,
  type: 'live' | 'vod' | 'series',
  streamId: string,
  containerExtension?: string
) => {
  const pathMap = { live: 'live', vod: 'movie', series: 'series' };
  const ext = type === 'live' ? 'm3u8' : 'mp4';
  const baseUrl = getBaseUrl(creds);
  return `${baseUrl}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
};

/** Helper to determine stream type from URL. */
export const getStreamType = (url: string): 'hls' | 'mp4' => {
  if (url.endsWith('.m3u8') || url.includes('.m3u8')) return 'hls';
  return 'mp4';
};
