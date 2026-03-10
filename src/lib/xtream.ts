import { Credentials } from '@/contexts/AuthContext';

const CORS_PROXY = 'https://corsproxy.io/?';

const buildApiUrl = (creds: Credentials, action: string, extra: Record<string, string> = {}) => {
  const params = new URLSearchParams({
    username: creds.username,
    password: creds.password,
    action,
    ...extra,
  });
  const originalUrl = `${creds.host}/player_api.php?${params.toString()}`;
  return `${CORS_PROXY}${encodeURIComponent(originalUrl)}`;
};

export const fetchCategories = async (creds: Credentials, type: 'live' | 'vod' | 'series') => {
  const actionMap = {
    live: 'get_live_categories',
    vod: 'get_vod_categories',
    series: 'get_series_categories',
  };
  const res = await fetch(buildApiUrl(creds, actionMap[type]));
  return res.json();
};

export const fetchStreams = async (creds: Credentials, type: 'live' | 'vod' | 'series', categoryId: string) => {
  const actionMap = {
    live: 'get_live_streams',
    vod: 'get_vod_streams',
    series: 'get_series',
  };
  const res = await fetch(buildApiUrl(creds, actionMap[type], { category_id: categoryId }));
  return res.json();
};

export const fetchSeriesInfo = async (creds: Credentials, seriesId: string) => {
  const res = await fetch(buildApiUrl(creds, 'get_series_info', { series_id: seriesId }));
  return res.json();
};

export const buildStreamUrl = (creds: Credentials, type: 'live' | 'vod' | 'series', streamId: string, extension?: string) => {
  const pathMap = { live: 'live', vod: 'movie', series: 'series' };
  const ext = type === 'live' ? 'm3u8' : (extension || 'mp4');
  return `${creds.host}/${pathMap[type]}/${creds.username}/${creds.password}/${streamId}.${ext}`;
};
