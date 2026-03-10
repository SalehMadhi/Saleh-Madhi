import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export interface Credentials {
  host: string;
  username: string;
  password: string;
}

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
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem('supreme_creds') || sessionStorage.getItem('supreme_creds');
    if (stored) {
      try {
        setCredentials(JSON.parse(stored));
      } catch {}
    }
  }, []);

  const login = useCallback(async (creds: Credentials, remember: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const host = creds.host.replace(/\/+$/, '');
      const url = `${host}/player_api.php?username=${encodeURIComponent(creds.username)}&password=${encodeURIComponent(creds.password)}`;
      const res = await fetch(url);
      const data = await res.json();
      
      if (data.user_info && data.user_info.auth === 1) {
        const finalCreds = { ...creds, host };
        setCredentials(finalCreds);
        const storage = remember ? localStorage : sessionStorage;
        storage.setItem('supreme_creds', JSON.stringify(finalCreds));
      } else {
        throw new Error('بيانات الدخول غير صحيحة');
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
