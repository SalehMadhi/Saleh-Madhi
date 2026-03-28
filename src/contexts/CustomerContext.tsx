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

// Persist customer info in localStorage for 30-day session persistence
const readStoredValue = (keys: string[]) => {
  for (const key of keys) {
    try {
      const localValue = localStorage.getItem(key);
      if (localValue) return localValue;
    } catch {}
    try {
      const sessionValue = sessionStorage.getItem(key);
      if (sessionValue) return sessionValue;
    } catch {}
  }
  return null;
};

const writeStoredValue = (keys: string[], value: string) => {
  for (const key of keys) {
    try { localStorage.setItem(key, value); } catch {}
    try { sessionStorage.setItem(key, value); } catch {}
  }
};

const removeStoredValue = (keys: string[]) => {
  for (const key of keys) {
    try { localStorage.removeItem(key); } catch {}
    try { sessionStorage.removeItem(key); } catch {}
  }
};

const getSavedCustomer = (): Customer | null => {
  try {
    const saved = readStoredValue(['supreme_customer']);
    if (saved) {
      writeStoredValue(['supreme_customer'], saved);
      return JSON.parse(saved);
    }
  } catch {}
  return null;
};

const getSavedSubscriptions = (): Subscription[] => {
  try {
    const saved = readStoredValue(['supreme_subscriptions']);
    if (saved) {
      writeStoredValue(['supreme_subscriptions'], saved);
      return JSON.parse(saved);
    }
  } catch {}
  return [];
};

export const CustomerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customer, setCustomer] = useState<Customer | null>(getSavedCustomer());
  const [subscriptions, setSubscriptionsState] = useState<Subscription[]>(getSavedSubscriptions());
  const [isRestoring, setIsRestoring] = useState(() => !!getRefreshToken());
  const restoredRef = useRef(false);

  // Listen for auth state changes FIRST (before restore attempt)
  useEffect(() => {
    const unsub = onAuthChange((event, data) => {
      if (event === 'refresh' && data) {
        if (data.customer) {
          setCustomer(data.customer);
          localStorage.setItem('supreme_customer', JSON.stringify(data.customer));
        }
        if (data.subscriptions) {
          setSubscriptionsState(data.subscriptions);
          localStorage.setItem('supreme_subscriptions', JSON.stringify(data.subscriptions));
        }
      } else if (event === 'logout') {
        // Only clear on definitive logout (called from authLogout or invalid token)
        setCustomer(null);
        setSubscriptionsState([]);
        localStorage.removeItem('supreme_customer');
        localStorage.removeItem('supreme_subscriptions');
      }
    });
    return () => { unsub(); };
  }, []);

  // Try to restore session from refresh token on mount
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    const rt = getRefreshToken();

    if (!rt) {
      // No refresh token at all — if there's persisted customer data without a token, clean it up
      if (!customer) {
        setIsRestoring(false);
        return;
      }
      // Customer data exists but no token — stale data, clear it
      setCustomer(null);
      setSubscriptionsState([]);
      localStorage.removeItem('supreme_customer');
      localStorage.removeItem('supreme_subscriptions');
      setIsRestoring(false);
      return;
    }

    tryRestoreSession().then((result: RestoreResult) => {
      if (result === 'invalid') {
        // Token is definitively invalid — clear everything
        setCustomer(null);
        setSubscriptionsState([]);
        localStorage.removeItem('supreme_customer');
        localStorage.removeItem('supreme_subscriptions');
      }
      // For 'restored': onAuthChange listener already updated state
      // For 'retry': keep existing persisted data, don't clear
      if (result === 'retry') {
        console.log('[Customer] Restore failed temporarily, keeping persisted session');
      }
      setIsRestoring(false);
    });
  }, []);

  const login = useCallback((c: Customer, subs?: Subscription[], tokens?: { access_token: string; refresh_token: string }) => {
    setCustomer(c);
    localStorage.setItem('supreme_customer', JSON.stringify(c));
    if (subs) {
      setSubscriptionsState(subs);
      localStorage.setItem('supreme_subscriptions', JSON.stringify(subs));
    }
    if (tokens) {
      setTokens(tokens.access_token, tokens.refresh_token);
    }
  }, []);

  const logout = useCallback(() => {
    authLogout();
    setCustomer(null);
    setSubscriptionsState([]);
    localStorage.removeItem('supreme_customer');
    localStorage.removeItem('supreme_subscriptions');
  }, []);

  const setSubscriptions = useCallback((subs: Subscription[]) => {
    setSubscriptionsState(subs);
    localStorage.setItem('supreme_subscriptions', JSON.stringify(subs));
  }, []);

  // isLoggedIn is true if we have persisted customer data (even during transient failures)
  const isLoggedIn = !!customer;

  return (
    <CustomerContext.Provider value={{ customer, subscriptions, isLoggedIn, isRestoring, login, logout, setSubscriptions }}>
      {children}
    </CustomerContext.Provider>
  );
};
