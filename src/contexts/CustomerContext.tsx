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

// Persist customer info in sessionStorage (non-sensitive display data only)
const getSavedCustomer = (): Customer | null => {
  try {
    const saved = sessionStorage.getItem('supreme_customer');
    if (saved) return JSON.parse(saved);
  } catch {}
  return null;
};

const getSavedSubscriptions = (): Subscription[] => {
  try {
    const saved = sessionStorage.getItem('supreme_subscriptions');
    if (saved) return JSON.parse(saved);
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
    console.log('[DEBUG] refresh_token in localStorage:', rt ? `exists (${rt.substring(0, 8)}...)` : 'NOT FOUND');
    console.log('[DEBUG] sessionStorage customer:', sessionStorage.getItem('supreme_customer') ? 'exists' : 'NOT FOUND');

    if (!rt) {
      setIsRestoring(false);
      return;
    }

    tryRestoreSession().then((success) => {
      console.log('[DEBUG] tryRestoreSession result:', success);
      if (!success) {
        // Refresh failed, clear stale display data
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
      <div style={{position:'fixed', bottom:0, left:0, right:0, background:'#000', color:'#0f0', fontSize:'11px', padding:'8px 12px', zIndex:99999, direction:'ltr', fontFamily:'monospace', lineHeight:'1.6'}}>
        RT: {typeof window !== 'undefined' && localStorage.getItem('_srt') ? 'EXISTS (' + (localStorage.getItem('_srt') || '').substring(0,8) + '...)' : 'NOT FOUND'}<br/>
        Restoring: {isRestoring ? 'YES' : 'NO'}<br/>
        Customer: {customer ? customer.name : 'NULL'}<br/>
        Subs: {subscriptions.length}
      </div>
    </CustomerContext.Provider>
  );
};
