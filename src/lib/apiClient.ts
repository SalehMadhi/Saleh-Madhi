/**
 * API Client with Dual Token Strategy
 * - Access token stored in memory (never persisted)
 * - Refresh token stored in localStorage (encrypted label)
 * - Auto-refresh on 401 responses
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ─── In-memory token store ───
let accessToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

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

// ─── Token management ───
export function getAccessToken(): string | null {
  return accessToken;
}

export function setTokens(access: string, refresh: string) {
  accessToken = access;
  // Dual-store: iOS Safari can clear localStorage under memory pressure
  localStorage.setItem('_srt', refresh);
  try { sessionStorage.setItem('_srt', refresh); } catch {}
}

export function clearTokens() {
  accessToken = null;
  localStorage.removeItem('_srt');
  try { sessionStorage.removeItem('_srt'); } catch {}
}

export function getRefreshToken(): string | null {
  // Try localStorage first, fall back to sessionStorage (iOS Safari resilience)
  const rt = localStorage.getItem('_srt');
  if (rt) return rt;
  const fallback = sessionStorage.getItem('_srt');
  if (fallback) {
    // Restore to localStorage if it was cleared
    try { localStorage.setItem('_srt', fallback); } catch {}
    return fallback;
  }
  return null;
}

export function hasSession(): boolean {
  return !!accessToken || !!getRefreshToken();
}

// ─── Refresh logic ───
async function refreshAccessToken(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/auth-token?action=refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify({ refresh_token: rt }),
    });

    if (!res.ok) {
      // Only clear tokens on auth errors (401/403) — NOT on server/network errors
      if (res.status === 401 || res.status === 403) {
        clearTokens();
        notifyListeners('logout');
      }
      return false;
    }

    const data = await res.json();
    setTokens(data.access_token, data.refresh_token);
    notifyListeners('refresh', {
      customer: data.customer,
      subscriptions: data.subscriptions,
    });
    return true;
  } catch {
    // Network error (offline, timeout, etc.) — do NOT clear tokens
    // User can retry when connection is restored
    return false;
  }
}

// Deduplicated refresh (prevent multiple simultaneous refresh calls)
function ensureRefresh(): Promise<boolean> {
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

  // If 401 and we have a refresh token, try to refresh
  if (res.status === 401 && getRefreshToken()) {
    const refreshed = await ensureRefresh();
    if (refreshed && accessToken) {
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
    } catch {
      // Best effort
    }
  }
  clearTokens();
  notifyListeners('logout');
}

// Try to restore session from refresh token on app startup
export async function tryRestoreSession(): Promise<boolean> {
  if (accessToken) return true;
  if (!getRefreshToken()) return false;
  return ensureRefresh();
}

// Build full edge function URL
export function edgeFnUrl(name: string, action?: string): string {
  const base = `${SUPABASE_URL}/functions/v1/${name}`;
  return action ? `${base}?action=${action}` : base;
}
