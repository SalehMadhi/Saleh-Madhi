import { Credentials } from '@/contexts/AuthContext';

// Use Vite proxy to avoid CORS and mixed content issues
const PROXY_PREFIX = '/iptv-api';

const buildApiUrl = (_creds: Credentials, action: string, extra: Record<string, string> = {}) => {
  const params = new URLSearchParams({
    username: _creds.username,
    password: _creds.password,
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

export const buildStreamUrl = (creds: Credentials, type: 'live' | 'vod' | 'series', streamId: string, extension?: string) => {
  const pathMap = { live: 'live', vod: 'movie', series: 'series' };
  const ext = type === 'live' ? 'm3u8' : (extension || 'mp4');
  // Route through Vite proxy to avoid mixed content
  return `${PROXY_PREFIX}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
};
