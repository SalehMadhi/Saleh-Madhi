/**
 * Module-level in-memory cache for IPTV content data.
 *
 * This singleton lives outside the React component tree so it persists
 * across route navigations within the same browser session.
 * It is automatically cleared on tab close or hard refresh (no extra
 * logic needed — JavaScript module scope is ephemeral).
 *
 * No localStorage / sessionStorage / IndexedDB is used.
 */

export interface ContentCacheData {
  live: any[];
  vod: any[];
  series: any[];
}

/** The actual in-memory store — a plain JS object. */
let cachedData: ContentCacheData | null = null;

/** A fingerprint of the credentials that produced the cached data. */
let cachedCredKey: string | null = null;

/**
 * Build a simple string key from host + username so we can detect
 * when the user logs in with different credentials.
 */
const buildKey = (host: string, username: string) => `${host}::${username}`;

/** Return cached data if it exists and belongs to the same user. */
export const getCachedContent = (host: string, username: string): ContentCacheData | null => {
  if (cachedData && cachedCredKey === buildKey(host, username)) {
    return cachedData;
  }
  return null;
};

/** Store freshly-fetched data in the cache. */
export const setCachedContent = (host: string, username: string, data: ContentCacheData): void => {
  cachedCredKey = buildKey(host, username);
  cachedData = data;
};

/** Manually clear the cache (used by the "Refresh Content" button). */
export const clearContentCache = (): void => {
  cachedData = null;
  cachedCredKey = null;
};
