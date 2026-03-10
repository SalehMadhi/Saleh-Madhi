import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export interface Credentials {
  host: string;
  username: string;
  password: string;
}

const getSavedCredentials = (): Credentials | null => {
  try {
    const saved = localStorage.getItem('supreme_creds') || sessionStorage.getItem('supreme_creds');
    if (saved) return JSON.parse(saved);
  } catch {}
  return null;
};

interface AuthContextType {
  credentials: Credentials | null;
  isAuthenticated: boolean;
  login: (creds: Credentials, remember: boolean) => Promise<void>;
  logout: () => void;
  loading: boolean;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [credentials, setCredentials] = useState<Credentials | null>(getSavedCredentials());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useCallback(async (creds: Credentials, remember: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const host = creds.host.replace(/\/+$/, '');
      const finalCreds = { ...creds, host };
      setCredentials(finalCreds);
      if (remember) {
        localStorage.setItem('supreme_creds', JSON.stringify(finalCreds));
      }
    } catch (e: any) {
      setError(e.message || 'فشل الاتصال بالخادم');
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setCredentials(null);
    localStorage.removeItem('supreme_creds');
    sessionStorage.removeItem('supreme_creds');
  }, []);

  return (
    <AuthContext.Provider value={{ credentials, isAuthenticated: !!credentials, login, logout, loading, error }}>
      {children}
    </AuthContext.Provider>
  );
};
