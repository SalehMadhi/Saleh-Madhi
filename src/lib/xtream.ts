import { Credentials } from '@/contexts/AuthContext';

const isDev = import.meta.env.DEV;
const PROXY_PREFIX = '/iptv-api';

const getBaseUrl = (creds: Credentials) => {
  if (isDev) {
    const encodedHost = btoa(creds.host);
    return `${PROXY_PREFIX}/${encodedHost}`;
  }
  // In production/preview, call the IPTV server directly
  return creds.host.replace(/\/+$/, '');
};

const buildQueryString = (creds: Credentials, action: string, extra: Record<string, string> = {}) => {
  const params = new URLSearchParams({
    username: creds.username,
    password: creds.password,
    action,
    ...extra,
  });
  return `/player_api.php?${params.toString()}`;
};

// Authenticate and return server/user info
export const authenticateUser = async (creds: Credentials): Promise<{ success: boolean; userInfo?: any; serverInfo?: any; error?: string }> => {
  try {
    const params = new URLSearchParams({
      username: creds.username,
      password: creds.password,
    });
    const res = await fetch(`${getBaseUrl(creds)}/player_api.php?${params.toString()}`);
    if (!res.ok) return { success: false, error: `خطأ في الاتصال: ${res.status}` };
    const data = await res.json();
    if (data.user_info && data.user_info.auth === 1) {
      return { success: true, userInfo: data.user_info, serverInfo: data.server_info };
    }
    return { success: false, error: 'بيانات الدخول غير صحيحة' };
  } catch (e: any) {
    return { success: false, error: 'تعذر الاتصال بالخادم. تحقق من الرابط.' };
  }
};

export const fetchCategories = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_categories',
    vod: 'get_vod_categories',
    series: 'get_series_categories',
  };
  try {
    const res = await fetch(`${getBaseUrl(creds)}${buildQueryString(creds, actionMap[type])}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

export const fetchStreams = async (creds: Credentials, type: 'live' | 'vod' | 'series', categoryId: string) => {
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  try {
    const res = await fetch(`${getBaseUrl(creds)}${buildQueryString(creds, actionMap[type], { category_id: categoryId })}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  try {
    const res = await fetch(`${getBaseUrl(creds)}${buildQueryString(creds, 'get_series_info', { series_id: seriesId })}`);
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
};

// Search across all content types
export const searchAllContent = async (creds: Credentials, query: string): Promise<{ type: 'live' | 'vod' | 'series'; items: any[] }[]> => {
  const types: Array<'live' | 'vod' | 'series'> = ['live', 'vod', 'series'];
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  
  const results = await Promise.all(
    types.map(async (type) => {
      try {
        const res = await fetch(`${getBaseUrl(creds)}${buildQueryString(creds, actionMap[type])}`);
        if (!res.ok) return { type, items: [] };
        const data = await res.json();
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

export const buildStreamUrl = (creds: Credentials, type: 'live' | 'vod' | 'series', streamId: string, _extension?: string) => {
  const pathMap = { live: 'live', vod: 'movie', series: 'series' };
  const ext = type === 'live' ? 'm3u8' : 'mp4';
  return `${getBaseUrl(creds)}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
};

// Rewrite absolute HTTP URLs to go through the proxy (for HLS segments in dev)
export const rewriteUrlThroughProxy = (absoluteUrl: string, creds?: Credentials): string => {
  if (!isDev) return absoluteUrl;
  if (!absoluteUrl.startsWith('http://') && !absoluteUrl.startsWith('https://')) return absoluteUrl;
  
  try {
    const parsed = new URL(absoluteUrl);
    const host = `${parsed.protocol}//${parsed.host}`;
    const encodedHost = btoa(host);
    return `${PROXY_PREFIX}/${encodedHost}${parsed.pathname}${parsed.search}`;
  } catch {
    return absoluteUrl;
  }
};
