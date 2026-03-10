import { Credentials } from '@/contexts/AuthContext';

const CORS_PROXIES = [
  'https://api.allorigins.win/raw?url=',
  'https://api.codetabs.com/v1/proxy?quest=',
];

let proxyIndex = 0;

const buildApiUrl = (creds: Credentials, action: string, extra: Record<string, string> = {}) => {
  const params = new URLSearchParams({
    username: creds.username,
    password: creds.password,
    action,
    ...extra,
  });
  const originalUrl = `${creds.host}/player_api.php?${params.toString()}`;
  return `${CORS_PROXIES[proxyIndex % CORS_PROXIES.length]}${encodeURIComponent(originalUrl)}`;
};

const fetchWithFallback = async (creds: Credentials, action: string, extra: Record<string, string> = {}) => {
  for (let i = 0; i < CORS_PROXIES.length; i++) {
    proxyIndex = i;
    const url = buildApiUrl(creds, action, extra);
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      if (data && !data.error) return data;
    } catch {
      continue;
    }
  }
  return [];
};

export const fetchCategories = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_categories',
    vod: 'get_vod_categories',
    series: 'get_series_categories',
  };
  const data = await fetchWithFallback(creds, actionMap[type]);
  return Array.isArray(data) ? data : [];
};

export const fetchStreams = async (creds: Credentials, type: 'live' | 'vod' | 'series', categoryId: string) => {
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  const data = await fetchWithFallback(creds, actionMap[type], { category_id: categoryId });
  return Array.isArray(data) ? data : [];
};

export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  return fetchWithFallback(creds, 'get_series_info', { series_id: seriesId });
};

export const buildStreamUrl = (creds: Credentials, type: 'live' | 'vod' | 'series', streamId: string, extension?: string) => {
  const pathMap = { live: 'live', vod: 'movie', series: 'series' };
  const ext = type === 'live' ? 'm3u8' : (extension || 'mp4');
  // Use the host as-is but also provide an HTTPS version for fallback
  const host = creds.host;
  return `${host}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
};

// Build a proxied URL for video playback (to avoid mixed content)
export const buildProxiedStreamUrl = (creds: Credentials, type: 'live' | 'vod' | 'series', streamId: string, extension?: string) => {
  const directUrl = buildStreamUrl(creds, type, streamId, extension);
  // Try HTTPS first
  const httpsUrl = directUrl.replace(/^http:\/\//, 'https://');
  return httpsUrl;
};
