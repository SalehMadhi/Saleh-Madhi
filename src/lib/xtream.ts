import { Credentials } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

import { XTREAM_HOST } from '@/config/xtream';

// ── Default server + credentials ──
const DEFAULT_SERVER = XTREAM_HOST;
const DEFAULT_USERNAME = '9048d6d744';
const DEFAULT_PASSWORD = '1b9138e391';

/** Returns default credentials for auto-login */
export const getDefaultCredentials = (): Credentials => ({
  host: DEFAULT_SERVER,
  username: DEFAULT_USERNAME,
  password: DEFAULT_PASSWORD,
});

// ── Failover status messages (Arabic) ──
type StatusCallback = (message: string, type: 'info' | 'success' | 'error') => void;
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

// ── Single-server fetch via edge function proxy ──
const proxyFetchSingle = async (url: string): Promise<any> => {
  const { data, error } = await supabase.functions.invoke('iptv-proxy', {
    body: { url },
  });

  if (error) throw new Error(`Proxy invoke error: ${error.message}`);

  if (data && typeof data === 'object' && 'proxy_status' in data) {
    if (data.proxy_error) throw new Error(data.proxy_error);

    const body = data.proxy_body || '';
    if (!body) {
      if (data.proxy_status === 451) throw new Error('451 — blocked');
      if (data.proxy_status !== 200) throw new Error(`Status ${data.proxy_status}`);
      return {};
    }
    try { return JSON.parse(body); } catch { return body; }
  }
  return data;
};

// Vite dev proxy (local dev only)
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

// ── Core fetch (single server, with proxy) ──
async function fetchFromServer(path: string, creds: Credentials): Promise<any> {
  const baseUrl = getBaseUrl(creds);
  const fullUrl = `${baseUrl}/${path}`;
  const local = isLocalDev();

  // Notify UI
  if (_onStatusChange) {
    _onStatusChange('جاري الاتصال بالخادم...', 'info');
  }

  // In local dev, try Vite proxy first
  if (local) {
    try {
      const data = await viteProxyFetchSingle(fullUrl);
      console.log(`[Server] ✅ Vite proxy success`);
      if (_onStatusChange) _onStatusChange('تم الاتصال بنجاح ✓', 'success');
      return data;
    } catch (err) {
      console.warn(`[Server] Vite proxy failed: ${(err as Error).message}`);
    }
  }

  // Edge function proxy — primary method in production
  try {
    const data = await proxyFetchSingle(fullUrl);
    console.log(`[Server] ✅ Edge proxy success`);
    if (_onStatusChange) _onStatusChange('تم الاتصال بنجاح ✓', 'success');
    return data;
  } catch (err) {
    const error = err as Error;
    console.error(`[Server] ❌ Failed: ${error.message}`);
    if (_onStatusChange) {
      _onStatusChange('تعذر الاتصال بالخادم. حاول مجدداً.', 'error');
    }
    throw error;
  }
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
    const data = await fetchFromServer(path, creds);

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
  const path = buildQueryString(creds, actionMap[type]);
  const data = await fetchFromServer(path, creds);
  return Array.isArray(data) ? data : [];
};

/** Fetch streams within a specific category. */
export const fetchStreams = async (creds: Credentials, type: 'live' | 'vod' | 'series', categoryId: string) => {
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  const path = buildQueryString(creds, actionMap[type], { category_id: categoryId });
  const data = await fetchFromServer(path, creds);
  return Array.isArray(data) ? data : [];
};

/** Fetch ALL streams for a content type (no category filter). */
export const fetchAllStreams = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  const path = buildQueryString(creds, actionMap[type]);
  const data = await fetchFromServer(path, creds);
  return Array.isArray(data) ? data : [];
};

/** Fetch detailed series info (seasons + episodes). */
export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  const path = buildQueryString(creds, 'get_series_info', { series_id: seriesId });
  return await fetchFromServer(path, creds);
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
        const data = await fetchFromServer(path, creds);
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
