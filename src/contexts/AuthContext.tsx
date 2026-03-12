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
    // Use sessionStorage only — credentials are cleared when the tab closes
    const saved = sessionStorage.getItem('supreme_creds');
    if (saved) return JSON.parse(saved);
    // Migrate any old localStorage credentials to sessionStorage, then clear
    const legacy = localStorage.getItem('supreme_creds');
    if (legacy) {
      localStorage.removeItem('supreme_creds');
      sessionStorage.setItem('supreme_creds', legacy);
      return JSON.parse(legacy);
    }
  } catch {}
  return null;
};

const getSavedServerInfo = (): { userInfo?: UserInfo; serverInfo?: ServerInfo } => {
  try {
    const saved = sessionStorage.getItem('supreme_server_info');
    if (saved) return JSON.parse(saved);
    const legacy = localStorage.getItem('supreme_server_info');
    if (legacy) {
      localStorage.removeItem('supreme_server_info');
      sessionStorage.setItem('supreme_server_info', legacy);
      return JSON.parse(legacy);
    }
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
  if (!ctx) {
    // During HMR, the component tree can momentarily render outside the provider.
    // Return a safe fallback instead of throwing to prevent blank-screen crashes.
    return {
      credentials: null,
      isAuthenticated: false,
      login: async () => { throw new Error('AuthProvider not mounted'); },
      logout: () => {},
      loading: false,
      error: null,
      userInfo: null,
      serverInfo: null,
    } as AuthContextType;
  }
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

  // Clear old server credentials on mount
  useEffect(() => {
    if (isOldServer) {
      localStorage.removeItem('supreme_creds');
      localStorage.removeItem('supreme_server_info');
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

      // Always use sessionStorage (cleared on tab close) to avoid plaintext credential persistence
      // 'remember' flag now only controls sessionStorage (still session-scoped for security)
      sessionStorage.setItem('supreme_creds', JSON.stringify(finalCreds));
      sessionStorage.setItem('supreme_server_info', JSON.stringify({
        userInfo: result.userInfo,
        serverInfo: result.serverInfo,
      }));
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
    sessionStorage.removeItem('supreme_creds');
    sessionStorage.removeItem('supreme_server_info');
    localStorage.removeItem('supreme_creds');
    localStorage.removeItem('supreme_server_info');
  }, []);

  return (
    <AuthContext.Provider value={{ credentials, isAuthenticated: !!credentials, login, logout, loading, error, userInfo, serverInfo }}>
      {children}
    </AuthContext.Provider>
  );
};
