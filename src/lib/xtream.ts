import { Credentials } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

const getBaseUrl = (creds: Credentials) => {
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

// Try direct fetch first, fall back to edge function proxy
const smartFetch = async (url: string): Promise<any> => {
  // Try direct request first (works if IPTV server allows CORS)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { 
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // CORS or network error — try proxy
  }

  // Fallback: edge function proxy
  const { data, error } = await supabase.functions.invoke('iptv-proxy', {
    body: { url },
  });
  
  if (error) {
    // Check if it's a connection error from proxy
    const errMsg = typeof data === 'object' && data?.error ? data.error : error.message;
    if (errMsg?.includes('connection') || errMsg?.includes('reset') || errMsg?.includes('refused')) {
      throw new Error('الخادم يرفض الاتصال. تأكد من أن رابط الخادم صحيح ويعمل.');
    }
    throw new Error('تعذر الاتصال بالخادم');
  }
  
  if (typeof data === 'object' && data?.error) {
    throw new Error(data.error);
  }
  
  return data;
};

// Authenticate and return server/user info
export const authenticateUser = async (creds: Credentials): Promise<{ success: boolean; userInfo?: any; serverInfo?: any; error?: string }> => {
  try {
    const params = new URLSearchParams({
      username: creds.username,
      password: creds.password,
    });
    const url = `${getBaseUrl(creds)}/player_api.php?${params.toString()}`;
    const data = await smartFetch(url);
    if (data.user_info && data.user_info.auth === 1) {
      return { success: true, userInfo: data.user_info, serverInfo: data.server_info };
    }
    return { success: false, error: 'بيانات الدخول غير صحيحة' };
  } catch (e: any) {
    return { success: false, error: e.message || 'تعذر الاتصال بالخادم. تحقق من الرابط.' };
  }
};

export const fetchCategories = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_categories',
    vod: 'get_vod_categories',
    series: 'get_series_categories',
  };
  try {
    const url = `${getBaseUrl(creds)}${buildQueryString(creds, actionMap[type])}`;
    return await smartFetch(url).then(d => Array.isArray(d) ? d : []);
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
    const url = `${getBaseUrl(creds)}${buildQueryString(creds, actionMap[type], { category_id: categoryId })}`;
    return await smartFetch(url).then(d => Array.isArray(d) ? d : []);
  } catch {
    return [];
  }
};

export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  try {
    const url = `${getBaseUrl(creds)}${buildQueryString(creds, 'get_series_info', { series_id: seriesId })}`;
    return await smartFetch(url);
  } catch {
    return {};
  }
};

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
        const url = `${getBaseUrl(creds)}${buildQueryString(creds, actionMap[type])}`;
        const data = await smartFetch(url);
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

export const rewriteUrlThroughProxy = (absoluteUrl: string, _creds?: Credentials): string => {
  return absoluteUrl;
};
