import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { authenticateUser } from '@/lib/xtream';
import { supabase } from '@/integrations/supabase/client';

export interface Credentials {
  host: string;
  username: string;
  password: string;
}

export interface ServerInfo {
  url?: string;
  port?: string;
  https_port?: string;
  server_protocol?: string;
  timezone?: string;
}

export interface UserInfo {
  username?: string;
  status?: string;
  exp_date?: string;
  max_connections?: string;
  active_cons?: string;
}

const getSavedCredentials = (): Credentials | null => {
  try {
    const saved = localStorage.getItem('supreme_creds') || sessionStorage.getItem('supreme_creds');
    if (saved) return JSON.parse(saved);
  } catch {}
  return null;
};

const getSavedServerInfo = (): { userInfo?: UserInfo; serverInfo?: ServerInfo } => {
  try {
    const saved = localStorage.getItem('supreme_server_info');
    if (saved) return JSON.parse(saved);
  } catch {}
  return {};
};

interface AuthContextType {
  credentials: Credentials | null;
  isAuthenticated: boolean;
  login: (creds: Credentials, remember: boolean) => Promise<void>;
  logout: () => void;
  loading: boolean;
  error: string | null;
  userInfo: UserInfo | null;
  serverInfo: ServerInfo | null;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const savedCreds = getSavedCredentials();
  
  // Check if saved creds match old server — if so, clear
  const isOldServer = savedCreds && (savedCreds.host?.includes('3768vunb') || savedCreds.host?.includes('suprksa') || savedCreds.username === '7966765115' || savedCreds.username === 'e7981cfaa0588');
  const effectiveCreds = (isOldServer || !savedCreds) ? null : savedCreds;
  
  const [credentials, setCredentials] = useState<Credentials | null>(effectiveCreds);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedInfo = isOldServer ? {} : getSavedServerInfo();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(savedInfo.userInfo || null);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(savedInfo.serverInfo || null);

  // Auto-login: fetch default credentials from server-side
  useEffect(() => {
    if (isOldServer) {
      localStorage.removeItem('supreme_creds');
      localStorage.removeItem('supreme_server_info');
    }
    if (!effectiveCreds) {
      // Fetch default credentials from edge function
      supabase.functions.invoke('default-creds').then(({ data, error: fetchErr }) => {
        if (!fetchErr && data && data.host && data.username && data.password) {
          const defaultCreds: Credentials = {
            host: data.host,
            username: data.username,
            password: data.password,
          };
          setCredentials(defaultCreds);
          localStorage.setItem('supreme_creds', JSON.stringify(defaultCreds));
        }
      }).catch(() => {
        // Silently fail — user can still log in manually
      });
    }
  }, []);

  const login = useCallback(async (creds: Credentials, remember: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const host = creds.host.replace(/\/+$/, '');
      const finalCreds = { ...creds, host };

      // Validate credentials against the server
      const result = await authenticateUser(finalCreds);
      if (!result.success) {
        setError(result.error || 'فشل الاتصال بالخادم');
        throw new Error(result.error);
      }

      setCredentials(finalCreds);
      setUserInfo(result.userInfo || null);
      setServerInfo(result.serverInfo || null);

      if (remember) {
        localStorage.setItem('supreme_creds', JSON.stringify(finalCreds));
        localStorage.setItem('supreme_server_info', JSON.stringify({
          userInfo: result.userInfo,
          serverInfo: result.serverInfo,
        }));
      }
    } catch (e: any) {
      if (!error) setError(e.message || 'فشل الاتصال بالخادم');
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setCredentials(null);
    setUserInfo(null);
    setServerInfo(null);
    localStorage.removeItem('supreme_creds');
    localStorage.removeItem('supreme_server_info');
    sessionStorage.removeItem('supreme_creds');
  }, []);

  return (
    <AuthContext.Provider value={{ credentials, isAuthenticated: !!credentials, login, logout, loading, error, userInfo, serverInfo }}>
      {children}
    </AuthContext.Provider>
  );
};
