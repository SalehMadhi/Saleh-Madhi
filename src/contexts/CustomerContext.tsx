import React, { createContext, useContext, useState, useCallback } from 'react';

export interface Customer {
  id: string;
  name: string;
  phone: string;
}

interface CustomerContextType {
  customer: Customer | null;
  isLoggedIn: boolean;
  login: (customer: Customer) => void;
  logout: () => void;
}

const CustomerContext = createContext<CustomerContextType | null>(null);

export const useCustomer = () => {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    return {
      customer: null,
      isLoggedIn: false,
      login: () => {},
      logout: () => {},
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

export const CustomerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customer, setCustomer] = useState<Customer | null>(getSavedCustomer());

  const login = useCallback((c: Customer) => {
    setCustomer(c);
    sessionStorage.setItem('supreme_customer', JSON.stringify(c));
  }, []);

  const logout = useCallback(() => {
    setCustomer(null);
    sessionStorage.removeItem('supreme_customer');
  }, []);

  return (
    <CustomerContext.Provider value={{ customer, isLoggedIn: !!customer, login, logout }}>
      {children}
    </CustomerContext.Provider>
  );
};
