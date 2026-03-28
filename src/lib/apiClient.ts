/**
 * API Client with Dual Token Strategy
 * - Access token stored in memory (never persisted)
 * - Refresh token stored in localStorage + sessionStorage + cookie (triple redundancy)
 * - Proactive auto-refresh before expiry
 * - Auto-refresh on 401 responses
 * - Grace period on server prevents token rotation race conditions
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ─── In-memory token store ───
let accessToken: string | null = null;
let refreshPromise: Promise<RestoreResult> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

// Restore result types
export type RestoreResult = 'restored' | 'invalid' | 'retry';

// Listeners for auth state changes
type AuthListener = (event: 'login' | 'logout' | 'refresh', data?: any) => void;
const listeners: Set<AuthListener> = new Set();

export function onAuthChange(listener: AuthListener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyListeners(event: 'login' | 'logout' | 'refresh', data?: any) {
  listeners.forEach((fn) => fn(event, data));
}

// ─── Proactive refresh scheduler ───
function scheduleRefresh(expiresIn: number) {
  if (refreshTimer) clearTimeout(refreshTimer);
  // Refresh 5 minutes before expiry, minimum 30 seconds
  const refreshIn = Math.max((expiresIn - 300) * 1000, 30_000);
  refreshTimer = setTimeout(() => {
    ensureRefresh();
  }, refreshIn);
}

function clearRefreshTimer() {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

// ─── Cookie helpers for triple-redundancy ───
function setCookie(name: string, value: string, maxAgeSec: number) {
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAgeSec}; path=/; SameSite=Lax`;
  } catch {}
}

function getCookie(name: string): string | null {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function deleteCookie(name: string) {
  try {
    document.cookie = `${name}=; max-age=0; path=/`;
  } catch {}
}

// ─── Token management with triple redundancy ───
export function getAccessToken(): string | null {
  return accessToken;
}

const RT_COOKIE = '_srt_ck';
const RT_STORAGE_KEYS = ['_srt', 'supreme_refresh_token'];
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60; // 30 days in seconds

export function setTokens(access: string, refresh: string, expiresIn?: number) {
  accessToken = access;
  // Write to all storage locations
  for (const key of RT_STORAGE_KEYS) {
    try { localStorage.setItem(key, refresh); } catch {}
    try { sessionStorage.setItem(key, refresh); } catch {}
  }
  setCookie(RT_COOKIE, refresh, REFRESH_MAX_AGE);
  scheduleRefresh(expiresIn || 3600);
}

export function clearTokens() {
  accessToken = null;
  for (const key of RT_STORAGE_KEYS) {
    try { localStorage.removeItem(key); } catch {}
    try { sessionStorage.removeItem(key); } catch {}
  }
  deleteCookie(RT_COOKIE);
  clearRefreshTimer();
}

export function getRefreshToken(): string | null {
  // Try all storage locations — first valid one wins
  const readers: (() => string | null)[] = [];

  for (const key of RT_STORAGE_KEYS) {
    readers.push(() => { try { return localStorage.getItem(key); } catch { return null; } });
    readers.push(() => { try { return sessionStorage.getItem(key); } catch { return null; } });
  }
  readers.push(() => getCookie(RT_COOKIE));

  for (const read of readers) {
    const token = read();
    if (token) {
      // Self-heal: re-sync all storage locations
      for (const key of RT_STORAGE_KEYS) {
        try { localStorage.setItem(key, token); } catch {}
        try { sessionStorage.setItem(key, token); } catch {}
      }
      setCookie(RT_COOKIE, token, REFRESH_MAX_AGE);
      return token;
    }
  }

  return null;
}

export function hasSession(): boolean {
  return !!accessToken || !!getRefreshToken();
}

// ─── Refresh logic ───
async function refreshAccessToken(): Promise<RestoreResult> {
  const rt = getRefreshToken();
  if (!rt) return 'invalid';

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000); // 15s timeout

    const res = await fetch(`${SUPABASE_URL}/functions/v1/auth-token?action=refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify({ refresh_token: rt }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        clearTokens();
        notifyListeners('logout');
        return 'invalid';
      }
      // Server error — transient, don't clear session
      console.warn(`[Auth] Refresh returned ${res.status}, treating as transient`);
      scheduleRefresh(120);
      return 'retry';
    }

    const data = await res.json();

    // CRITICAL: Save new tokens IMMEDIATELY before any other work
    setTokens(data.access_token, data.refresh_token, data.expires_in);

    // Then notify listeners with updated data
    notifyListeners('refresh', {
      customer: data.customer,
      subscriptions: data.subscriptions,
    });

    return 'restored';
  } catch (err: any) {
    if (err.name === 'AbortError') {
      console.warn('[Auth] Refresh request timed out, will retry');
    } else {
      console.warn('[Auth] Refresh network error, will retry', err);
    }
    scheduleRefresh(120);
    return 'retry';
  }
}

// Deduplicated refresh
function ensureRefresh(): Promise<RestoreResult> {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

// ─── Authenticated fetch wrapper ───
export async function authFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers || {});
  headers.set('apikey', SUPABASE_KEY);

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let res = await fetch(url, { ...options, headers });

  if (res.status === 401 && getRefreshToken()) {
    const result = await ensureRefresh();
    if (result === 'restored' && accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
      res = await fetch(url, { ...options, headers });
    }
  }

  return res;
}

// ─── Auth API methods ───
export async function authLogout(): Promise<void> {
  const rt = getRefreshToken();
  if (rt) {
    try {
      await fetch(`${SUPABASE_URL}/functions/v1/auth-token?action=logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
        body: JSON.stringify({ refresh_token: rt }),
      });
    } catch {}
  }
  clearTokens();
  notifyListeners('logout');
}

export async function tryRestoreSession(): Promise<RestoreResult> {
  if (accessToken) return 'restored';
  if (!getRefreshToken()) return 'invalid';
  return ensureRefresh();
}

export function edgeFnUrl(name: string, action?: string): string {
  const base = `${SUPABASE_URL}/functions/v1/${name}`;
  return action ? `${base}?action=${action}` : base;
}

// ─── Visibility change: refresh when tab becomes visible ───
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && getRefreshToken() && !accessToken) {
      ensureRefresh();
    }
  });
}