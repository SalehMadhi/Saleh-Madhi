/**
 * API Client with Dual Token Strategy
 * - Access token stored in memory (never persisted)
 * - Refresh token stored in localStorage
 * - Proactive auto-refresh before expiry
 * - Auto-refresh on 401 responses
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
  console.log(`[Auth] Token refresh scheduled in ${Math.round(refreshIn / 60000)} min`);
  refreshTimer = setTimeout(() => {
    console.log('[Auth] Proactive token refresh...');
    ensureRefresh();
  }, refreshIn);
}

function clearRefreshTimer() {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

// ─── Token management ───
export function getAccessToken(): string | null {
  return accessToken;
}

export function setTokens(access: string, refresh: string, expiresIn?: number) {
  accessToken = access;
  try { localStorage.setItem('_srt', refresh); } catch {}
  try { sessionStorage.setItem('_srt', refresh); } catch {}
  try { localStorage.setItem('supreme_refresh_token', refresh); } catch {}
  try { sessionStorage.setItem('supreme_refresh_token', refresh); } catch {}
  scheduleRefresh(expiresIn || 3600);
}

export function clearTokens() {
  accessToken = null;
  localStorage.removeItem('_srt');
  localStorage.removeItem('supreme_refresh_token');
  try {
    sessionStorage.removeItem('_srt');
    sessionStorage.removeItem('supreme_refresh_token');
  } catch {}
  clearRefreshTimer();
}

export function getRefreshToken(): string | null {
  const candidates = [
    () => localStorage.getItem('_srt'),
    () => localStorage.getItem('supreme_refresh_token'),
    () => sessionStorage.getItem('_srt'),
    () => sessionStorage.getItem('supreme_refresh_token'),
  ];

  for (const read of candidates) {
    try {
      const token = read();
      if (token) {
        try {
          localStorage.setItem('_srt', token);
          localStorage.setItem('supreme_refresh_token', token);
          sessionStorage.setItem('_srt', token);
          sessionStorage.setItem('supreme_refresh_token', token);
        } catch {}
        return token;
      }
    } catch {}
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
    const res = await fetch(`${SUPABASE_URL}/functions/v1/auth-token?action=refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify({ refresh_token: rt }),
    });

    if (!res.ok) {
      // Definitive failure: token is invalid/expired
      if (res.status === 401 || res.status === 403) {
        clearTokens();
        notifyListeners('logout');
        return 'invalid';
      }
      // Server error (5xx, 429, etc.) — transient, don't clear session
      console.warn(`[Auth] Refresh returned ${res.status}, treating as transient`);
      scheduleRefresh(120); // Retry in 2 min
      return 'retry';
    }

    const data = await res.json();
    setTokens(data.access_token, data.refresh_token, data.expires_in);
    notifyListeners('refresh', {
      customer: data.customer,
      subscriptions: data.subscriptions,
    });
    return 'restored';
  } catch (err) {
    // Network error — transient failure, keep session data
    console.warn('[Auth] Refresh network error, will retry', err);
    scheduleRefresh(120); // Retry in 2 min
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
      console.log('[Auth] Tab visible, restoring session...');
      ensureRefresh();
    }
  });
}
