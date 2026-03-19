export type EmbeddedPlayerType = 'live' | 'vod' | 'series' | 'movie';

export function buildEmbeddedPlayerUrl(streamUrl: string, type: EmbeddedPlayerType = 'live') {
  const normalizedType = type === 'movie' ? 'vod' : type;
  const params = new URLSearchParams({
    url: streamUrl,
    type: normalizedType,
  });

  return `/player.html?${params.toString()}`;
}
