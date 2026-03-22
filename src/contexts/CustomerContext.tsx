import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  setTokens,
  clearTokens,
  getRefreshToken,
  tryRestoreSession,
  authLogout,
  onAuthChange,
} from '@/lib/apiClient';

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
const getSavedCustomer = (): Customer | null => {
  try {
    const saved = localStorage.getItem('supreme_customer');
    if (saved) return JSON.parse(saved);
    // Migrate from sessionStorage
    const legacy = sessionStorage.getItem('supreme_customer');
    if (legacy) {
      localStorage.setItem('supreme_customer', legacy);
      sessionStorage.removeItem('supreme_customer');
      return JSON.parse(legacy);
    }
  } catch {}
  return null;
};

const getSavedSubscriptions = (): Subscription[] => {
  try {
    const saved = localStorage.getItem('supreme_subscriptions');
    if (saved) return JSON.parse(saved);
    const legacy = sessionStorage.getItem('supreme_subscriptions');
    if (legacy) {
      localStorage.setItem('supreme_subscriptions', legacy);
      sessionStorage.removeItem('supreme_subscriptions');
      return JSON.parse(legacy);
    }
  } catch {}
  return [];
};

export const CustomerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customer, setCustomer] = useState<Customer | null>(getSavedCustomer());
  const [subscriptions, setSubscriptionsState] = useState<Subscription[]>(getSavedSubscriptions());
  const [isRestoring, setIsRestoring] = useState(() => !!getRefreshToken());
  const restoredRef = useRef(false);

  // Try to restore session from refresh token on mount
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    const rt = getRefreshToken();

    if (!rt) {
      setIsRestoring(false);
      return;
    }

    tryRestoreSession().then((success) => {
      if (!success) {
        setCustomer(null);
        setSubscriptionsState([]);
        sessionStorage.removeItem('supreme_customer');
        sessionStorage.removeItem('supreme_subscriptions');
      }
      setIsRestoring(false);
    });
  }, []);

  // Listen for auth state changes from apiClient (e.g. refresh success, forced logout)
  useEffect(() => {
    const unsub = onAuthChange((event, data) => {
      if (event === 'refresh' && data) {
        if (data.customer) {
          setCustomer(data.customer);
          sessionStorage.setItem('supreme_customer', JSON.stringify(data.customer));
        }
        if (data.subscriptions) {
          setSubscriptionsState(data.subscriptions);
          sessionStorage.setItem('supreme_subscriptions', JSON.stringify(data.subscriptions));
        }
      } else if (event === 'logout') {
        setCustomer(null);
        setSubscriptionsState([]);
        sessionStorage.removeItem('supreme_customer');
        sessionStorage.removeItem('supreme_subscriptions');
      }
    });
    return () => { unsub(); };
  }, []);

  const login = useCallback((c: Customer, subs?: Subscription[], tokens?: { access_token: string; refresh_token: string }) => {
    setCustomer(c);
    sessionStorage.setItem('supreme_customer', JSON.stringify(c));
    if (subs) {
      setSubscriptionsState(subs);
      sessionStorage.setItem('supreme_subscriptions', JSON.stringify(subs));
    }
    if (tokens) {
      setTokens(tokens.access_token, tokens.refresh_token);
    }
  }, []);

  const logout = useCallback(() => {
    authLogout(); // Clears tokens + notifies server
    setCustomer(null);
    setSubscriptionsState([]);
    sessionStorage.removeItem('supreme_customer');
    sessionStorage.removeItem('supreme_subscriptions');
  }, []);

  const setSubscriptions = useCallback((subs: Subscription[]) => {
    setSubscriptionsState(subs);
    sessionStorage.setItem('supreme_subscriptions', JSON.stringify(subs));
  }, []);

  return (
    <CustomerContext.Provider value={{ customer, subscriptions, isLoggedIn: !!customer, isRestoring, login, logout, setSubscriptions }}>
      {children}
    </CustomerContext.Provider>
  );
};
