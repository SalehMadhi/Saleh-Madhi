import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  setTokens,
  clearTokens,
  getRefreshToken,
  tryRestoreSession,
  authLogout,
  onAuthChange,
} from '@/lib/apiClient';
import type { RestoreResult } from '@/lib/apiClient';

export interface Subscription {
  id: string;
  username: string;
  password: string;
  host: string;
  m3u_link: string;
  package_name: string;
  duration_months: number;
  status: string;
  activated_at: string;
  expires_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
}

interface CustomerContextType {
  customer: Customer | null;
  subscriptions: Subscription[];
  isLoggedIn: boolean;
  isRestoring: boolean;
  login: (customer: Customer, subscriptions?: Subscription[], tokens?: { access_token: string; refresh_token: string }) => void;
  logout: () => void;
  setSubscriptions: (subs: Subscription[]) => void;
}

const CustomerContext = createContext<CustomerContextType | null>(null);

export const useCustomer = () => {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    return {
      customer: null,
      subscriptions: [],
      isLoggedIn: false,
      isRestoring: false,
      login: () => {},
      logout: () => {},
      setSubscriptions: () => {},
    } as CustomerContextType;
  }
  return ctx;
};

// ─── Storage helpers with triple redundancy ───
function safeRead(key: string): string | null {
  try { const v = localStorage.getItem(key); if (v) return v; } catch {}
  try { const v = sessionStorage.getItem(key); if (v) return v; } catch {}
  return null;
}

function safeWrite(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch {}
  try { sessionStorage.setItem(key, value); } catch {}
}

function safeRemove(key: string) {
  try { localStorage.removeItem(key); } catch {}
  try { sessionStorage.removeItem(key); } catch {}
}

function getSavedCustomer(): Customer | null {
  try {
    const raw = safeRead('supreme_customer');
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

function getSavedSubscriptions(): Subscription[] {
  try {
    const raw = safeRead('supreme_subscriptions');
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export const CustomerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize state SYNCHRONOUSLY from localStorage (no async, no flicker)
  const [customer, setCustomer] = useState<Customer | null>(getSavedCustomer);
  const [subscriptions, setSubscriptionsState] = useState<Subscription[]>(getSavedSubscriptions);

  // isRestoring = true ONLY if we have a refresh token to try
  const [isRestoring, setIsRestoring] = useState(() => !!getRefreshToken());
  const restoredRef = useRef(false);

  // ─── Listen for auth state changes ───
  useEffect(() => {
    const unsub = onAuthChange((event: string, data?: any) => {
      if (event === 'refresh' && data) {
        if (data.customer) {
          setCustomer(data.customer);
          safeWrite('supreme_customer', JSON.stringify(data.customer));
        }
        if (data.subscriptions) {
          setSubscriptionsState(data.subscriptions);
          safeWrite('supreme_subscriptions', JSON.stringify(data.subscriptions));
        }
      } else if (event === 'logout') {
        setCustomer(null);
        setSubscriptionsState([]);
        safeRemove('supreme_customer');
        safeRemove('supreme_subscriptions');
      }
    });
    return () => { unsub(); };
  }, []);

  // ─── Restore session on mount (runs ONCE) ───
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    const rt = getRefreshToken();
    if (!rt) {
      // No refresh token — if customer data exists locally, keep showing it
      // (stale but better than kicking user out)
      setIsRestoring(false);
      return;
    }

    // Try to refresh the token
    tryRestoreSession().then((result: RestoreResult) => {
      if (result === 'invalid') {
        // Token is definitively expired/revoked — clear everything
        setCustomer(null);
        setSubscriptionsState([]);
        safeRemove('supreme_customer');
        safeRemove('supreme_subscriptions');
      }
      // 'retry' = transient failure → keep local data, don't log out
      // 'restored' = success → data already updated via onAuthChange listener
      setIsRestoring(false);
    });
  }, []);

  const login = useCallback((c: Customer, subs?: Subscription[], tokens?: { access_token: string; refresh_token: string }) => {
    setCustomer(c);
    safeWrite('supreme_customer', JSON.stringify(c));
    if (subs) {
      setSubscriptionsState(subs);
      safeWrite('supreme_subscriptions', JSON.stringify(subs));
    }
    if (tokens) {
      setTokens(tokens.access_token, tokens.refresh_token);
    }
  }, []);

  const logout = useCallback(() => {
    authLogout();
    setCustomer(null);
    setSubscriptionsState([]);
    safeRemove('supreme_customer');
    safeRemove('supreme_subscriptions');
  }, []);

  const setSubscriptions = useCallback((subs: Subscription[]) => {
    setSubscriptionsState(subs);
    safeWrite('supreme_subscriptions', JSON.stringify(subs));
  }, []);

  const isLoggedIn = !!customer;

  return (
    <CustomerContext.Provider value={{ customer, subscriptions, isLoggedIn, isRestoring, login, logout, setSubscriptions }}>
      {children}
    </CustomerContext.Provider>
  );
};
