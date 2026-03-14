import React, { createContext, useContext, useState, useCallback } from 'react';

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
  login: (customer: Customer, subscriptions?: Subscription[]) => void;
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
      login: () => {},
      logout: () => {},
      setSubscriptions: () => {},
    } as CustomerContextType;
  }
  return ctx;
};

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

  const login = useCallback((c: Customer, subs?: Subscription[]) => {
    setCustomer(c);
    sessionStorage.setItem('supreme_customer', JSON.stringify(c));
    if (subs) {
      setSubscriptionsState(subs);
      sessionStorage.setItem('supreme_subscriptions', JSON.stringify(subs));
    }
  }, []);

  const logout = useCallback(() => {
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
    <CustomerContext.Provider value={{ customer, subscriptions, isLoggedIn: !!customer, login, logout, setSubscriptions }}>
      {children}
    </CustomerContext.Provider>
  );
};
