import { Credentials } from '@/contexts/AuthContext';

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
  'جاري الاتصال...', // Trying server 1
  'جاري المحاولة على خادم آخر...', // Trying server 2
  'جاري المحاولة على الخادم الاحتياطي...', // Trying server 3
];

// ── Callbacks for UI status updates ──
type StatusCallback = (message: string) => void;
let _onStatusChange: StatusCallback | null = null;

/**
 * Register a callback to receive failover status messages.
 * Call with null to unregister.
 */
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
  return `/player_api.php?${params.toString()}`;
};

// ── Core failover fetch ──

/**
 * Try each server sequentially with an 8-second timeout per attempt.
 * On any error (network, timeout, 4xx, 5xx) move to the next server.
 * Notifies the registered status callback with Arabic messages.
 *
 * @param path - The path + query string (no leading server URL).
 *               Example: "player_api.php?username=...&password=...&action=get_live_categories"
 * @returns The raw Response object from the first successful server.
 */
async function fetchWithFailover(path: string): Promise<Response> {
  let lastError: Error | null = null;

  for (let i = 0; i < SERVERS.length; i++) {
    const server = SERVERS[i];

    // Notify UI of current attempt
    if (_onStatusChange) {
      _onStatusChange(FAILOVER_MESSAGES[i] || FAILOVER_MESSAGES[0]);
    }

    try {
      const url = `${server}/${path}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000); // 8s timeout

      // Try HTTPS version first (avoids mixed-content on HTTPS pages)
      const httpsUrl = url.replace('http://', 'https://');
      let response: Response | null = null;

      try {
        response = await fetch(httpsUrl, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
      } catch {
        // HTTPS failed (CORS, mixed-content, etc.) — try original HTTP
        response = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
      }

      clearTimeout(timeout);

      if (!response || !response.ok) {
        throw new Error(`Server responded with ${response?.status}`);
      }

      console.log(`[Failover] ✅ Success from: ${server}`);
      return response;
    } catch (err) {
      lastError = err as Error;
      console.warn(`[Failover] ❌ Failed on: ${server} — ${lastError.message}`);
      continue; // Move to next server
    }
  }

  // All servers failed — notify UI
  if (_onStatusChange) {
    _onStatusChange('تعذر الاتصال بجميع الخوادم. حاول مجدداً.');
  }

  throw new Error(`All servers failed. Last error: ${lastError?.message}`);
}

/**
 * Convenience wrapper: fetchWithFailover + parse JSON.
 */
async function failoverJSON(path: string): Promise<any> {
  const response = await fetchWithFailover(path);
  return response.json();
}

// ── Public API functions ──

/**
 * Authenticate against IPTV servers using the hardcoded credentials.
 * The `creds` parameter is kept for interface compatibility but the
 * actual username/password/servers are the constants above.
 */
export const authenticateUser = async (
  creds: Credentials
): Promise<{ success: boolean; userInfo?: any; serverInfo?: any; error?: string }> => {
  try {
    const params = new URLSearchParams({
      username: creds.username,
      password: creds.password,
    });
    const path = `player_api.php?${params.toString()}`;
    const data = await failoverJSON(path);

    if (data.user_info && data.user_info.auth === 1) {
      return { success: true, userInfo: data.user_info, serverInfo: data.server_info };
    }
    return { success: false, error: 'بيانات الدخول غير صحيحة أو الخادم رفض الاتصال' };
  } catch (e: any) {
    return { success: false, error: e.message || 'تعذر الاتصال بالخادم. تحقق من الرابط.' };
  }
};

/**
 * Fetch categories for a given content type (live / vod / series).
 */
export const fetchCategories = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_categories',
    vod: 'get_vod_categories',
    series: 'get_series_categories',
  };
  try {
    const path = buildQueryString(creds, actionMap[type]).replace(/^\//, ''); // strip leading /
    const data = await failoverJSON(path);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

/**
 * Fetch streams within a specific category.
 */
export const fetchStreams = async (creds: Credentials, type: 'live' | 'vod' | 'series', categoryId: string) => {
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  try {
    const path = buildQueryString(creds, actionMap[type], { category_id: categoryId }).replace(/^\//, '');
    const data = await failoverJSON(path);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

/**
 * Fetch detailed series info (seasons + episodes).
 */
export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  try {
    const path = buildQueryString(creds, 'get_series_info', { series_id: seriesId }).replace(/^\//, '');
    return await failoverJSON(path);
  } catch {
    return {};
  }
};

/**
 * Search across all content types (live, vod, series).
 * Fetches full lists then filters client-side.
 */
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
        const path = buildQueryString(creds, actionMap[type]).replace(/^\//, '');
        const data = await failoverJSON(path);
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

/**
 * Build a direct stream URL for playback.
 * Uses the first server by default (player handles failover separately via HLS).
 */
export const buildStreamUrl = (
  creds: Credentials,
  type: 'live' | 'vod' | 'series',
  streamId: string,
  containerExtension?: string
) => {
  const pathMap = { live: 'live', vod: 'movie', series: 'series' };

  // Live → m3u8 (HLS), VOD/Series → always .mp4 for browser compatibility
  const ext = type === 'live' ? 'm3u8' : 'mp4';

  // Use the first server for stream URLs (direct connection, residential IP)
  const baseUrl = getBaseUrl(creds);
  return `${baseUrl}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
};

/**
 * Helper to determine stream type from URL.
 */
export const getStreamType = (url: string): 'hls' | 'mp4' => {
  if (url.endsWith('.m3u8') || url.includes('.m3u8')) return 'hls';
  return 'mp4';
};
