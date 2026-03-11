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

// Detect if running on localhost (Vite dev server)
const isLocalDev = () => {
  try {
    return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  } catch {
    return false;
  }
};

// Build a URL that goes through the Vite dev proxy
const buildViteProxyUrl = (originalUrl: string): string => {
  const parsed = new URL(originalUrl);
  const host = `${parsed.protocol}//${parsed.host}`;
  const encodedHost = btoa(host);
  const pathAndQuery = parsed.pathname + parsed.search;
  return `/iptv-api/${encodedHost}${pathAndQuery}`;
};

// Check if a URL is HTTP (not HTTPS)
const isHttpUrl = (url: string) => url.startsWith('http://');

// Fetch through edge function proxy
const proxyFetch = async (url: string): Promise<any> => {
  const { data, error } = await supabase.functions.invoke('iptv-proxy', {
    body: { url },
  });

  if (error) {
    throw new Error('تعذر الاتصال بالخادم عبر الوسيط');
  }

  if (data && typeof data === 'object' && 'proxy_status' in data) {
    if (data.proxy_error) {
      throw new Error(data.proxy_error);
    }
    
    const body = data.proxy_body || '';
    if (!body) {
      if (data.proxy_status !== 200) {
        throw new Error(`الخادم أعاد رمز حالة ${data.proxy_status} - تأكد من صحة بيانات الدخول`);
      }
      return {};
    }

    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }

  return data;
};

// Fetch through local Vite proxy (for local dev)
const viteProxyFetch = async (url: string): Promise<any> => {
  const proxyUrl = buildViteProxyUrl(url);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const res = await fetch(proxyUrl, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
    signal: controller.signal,
  });
  clearTimeout(timeout);
  if (!res.ok) {
    throw new Error(`Vite proxy returned ${res.status}`);
  }
  return await res.json();
};

// Smart fetch: local dev → Vite proxy, otherwise → direct (HTTPS only) → edge function proxy
const smartFetch = async (url: string): Promise<any> => {
  // In local dev, always use the Vite proxy
  if (isLocalDev()) {
    try {
      return await viteProxyFetch(url);
    } catch {
      // Fall through to other methods
    }
  }

  // For non-HTTP URLs, try direct fetch
  if (!isHttpUrl(url)) {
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
  }

  // Use edge function proxy
  return await proxyFetch(url);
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
    return { success: false, error: 'بيانات الدخول غير صحيحة أو الخادم رفض الاتصال' };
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

const VIDEO_PROXY_BASE = `https://xrmixrbudjukzhewwtjq.supabase.co/functions/v1/video-proxy`;

export const buildStreamUrl = (creds: Credentials, type: 'live' | 'vod' | 'series', streamId: string, containerExtension?: string) => {
  const pathMap = { live: 'live', vod: 'movie', series: 'series' };
  
  // Live TV → always m3u8 (HLS)
  // VOD/Series → use container_extension if available, default to mp4 for Safari compatibility
  let ext: string;
  if (type === 'live') {
    ext = 'm3u8';
  } else {
    ext = containerExtension || 'mp4';
  }
  
  const rawUrl = `${getBaseUrl(creds)}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
  
  // Route all streams through the video proxy to solve mixed content (HTTP→HTTPS) and CORS
  return `${VIDEO_PROXY_BASE}?url=${encodeURIComponent(rawUrl)}`;
};

export const rewriteUrlThroughProxy = (absoluteUrl: string, _creds?: Credentials): string => {
  if (absoluteUrl.includes('video-proxy')) return absoluteUrl;
  return `${VIDEO_PROXY_BASE}?url=${encodeURIComponent(absoluteUrl)}`;
};

// Helper to determine stream type from URL
export const getStreamType = (url: string): 'hls' | 'mp4' => {
  // Check the original URL inside the proxy
  const match = url.match(/[?&]url=([^&]+)/);
  if (match) {
    const decoded = decodeURIComponent(match[1]);
    if (decoded.endsWith('.m3u8')) return 'hls';
  }
  if (url.endsWith('.m3u8') || url.includes('.m3u8')) return 'hls';
  return 'mp4';
};
