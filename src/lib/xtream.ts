import { Credentials } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// Proxy all IPTV requests through the edge function to avoid CORS
const proxyFetch = async (targetUrl: string): Promise<Response> => {
  const { data, error } = await supabase.functions.invoke('iptv-proxy', {
    body: { url: targetUrl },
  });

  if (error) throw new Error(error.message || 'Proxy request failed');

  // supabase.functions.invoke returns parsed JSON in data
  // We need to wrap it back into a Response-like object
  return {
    ok: true,
    status: 200,
    json: async () => data,
    text: async () => (typeof data === 'string' ? data : JSON.stringify(data)),
  } as unknown as Response;
};

const getBaseUrl = (creds: Credentials) => {
  return creds.host.replace(/\/+$/, '');
};

const buildFullUrl = (creds: Credentials, path: string) => {
  return `${getBaseUrl(creds)}${path}`;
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
    const url = buildFullUrl(creds, `/player_api.php?${params.toString()}`);
    const res = await proxyFetch(url);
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
    const url = buildFullUrl(creds, buildQueryString(creds, actionMap[type]));
    const res = await proxyFetch(url);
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
    const url = buildFullUrl(creds, buildQueryString(creds, actionMap[type], { category_id: categoryId }));
    const res = await proxyFetch(url);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  try {
    const url = buildFullUrl(creds, buildQueryString(creds, 'get_series_info', { series_id: seriesId }));
    const res = await proxyFetch(url);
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
        const url = buildFullUrl(creds, buildQueryString(creds, actionMap[type]));
        const res = await proxyFetch(url);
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

// Pass-through for URLs
export const rewriteUrlThroughProxy = (absoluteUrl: string, _creds?: Credentials): string => {
  return absoluteUrl;
};
