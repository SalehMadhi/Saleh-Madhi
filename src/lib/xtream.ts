import { Credentials } from '@/contexts/AuthContext';

// Use Vite proxy to avoid CORS and mixed content issues
const PROXY_PREFIX = '/iptv-api';

const buildApiUrl = (creds: Credentials, action: string, extra: Record<string, string> = {}) => {
  const params = new URLSearchParams({
    username: creds.username,
    password: creds.password,
    action,
    ...extra,
  });
  return `${PROXY_PREFIX}/player_api.php?${params.toString()}`;
};

export const fetchCategories = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_categories',
    vod: 'get_vod_categories',
    series: 'get_series_categories',
  };
  try {
    const res = await fetch(buildApiUrl(creds, actionMap[type]));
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
    const res = await fetch(buildApiUrl(creds, actionMap[type], { category_id: categoryId }));
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  try {
    const res = await fetch(buildApiUrl(creds, 'get_series_info', { series_id: seriesId }));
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
        const res = await fetch(buildApiUrl(creds, actionMap[type]));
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
  // For live: use m3u8 (HLS). For VOD/series: always use mp4 (browsers can't play mkv)
  const ext = type === 'live' ? 'm3u8' : 'mp4';
  // Route through Vite proxy to avoid mixed content
  return `${PROXY_PREFIX}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
};

// Rewrite absolute HTTP URLs to go through the proxy
export const rewriteUrlThroughProxy = (absoluteUrl: string): string => {
  // If it's already relative or HTTPS, return as-is
  if (!absoluteUrl.startsWith('http://')) return absoluteUrl;
  
  try {
    const parsed = new URL(absoluteUrl);
    // Rewrite http://supr4k.org/path → /iptv-api/path
    return `${PROXY_PREFIX}${parsed.pathname}${parsed.search}`;
  } catch {
    return absoluteUrl;
  }
};
