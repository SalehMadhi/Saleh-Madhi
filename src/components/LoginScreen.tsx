import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';

const parseM3uUrl = (m3uUrl: string) => {
  try {
    const url = new URL(m3uUrl);
    const host = `${url.protocol}//${url.host}`;
    const username = url.searchParams.get('username') || '';
    const password = url.searchParams.get('password') || '';
    if (username && password) return { host, username, password };
  } catch {}
  return null;
};

const LoginScreen: React.FC = () => {
  const { login, loading, error } = useAuth();
  const [host, setHost] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [localError, setLocalError] = useState('');
  const [m3uUrl, setM3uUrl] = useState('');

  const handleM3uPaste = (value: string) => {
    setM3uUrl(value);
    const parsed = parseM3uUrl(value.trim());
    if (parsed) {
      setHost(parsed.host);
      setUsername(parsed.username);
      setPassword(parsed.password);
      setLocalError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!host || !username || !password) {
      setLocalError('يرجى ملء جميع الحقول');
      return;
    }
    try {
      await login({ host, username, password }, remember);
    } catch {
      // error handled by context
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4" dir="rtl">
      <div className="w-full max-w-md animate-scale-in">
        {/* Brand */}
        <div className="text-center mb-8">
          <h1 className="font-display text-4xl font-bold text-foreground tracking-tight">
            SUPREME
          </h1>
          <p className="font-body text-muted-foreground mt-2 text-lg">متجر سوبريم</p>
        </div>

        {/* Login Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-card rounded-lg p-8 border border-border space-y-6 transition-all duration-300 focus-within:border-primary focus-within:shadow-[0_0_30px_hsl(337_78%_52%/0.15)]"
        >
          {/* M3U Quick Paste */}
          <div>
            <label className="block text-sm font-body text-muted-foreground mb-2">🔗 لصق رابط M3U (اختياري)</label>
            <input
              type="url"
              value={m3uUrl}
              onChange={(e) => handleM3uPaste(e.target.value)}
              placeholder="http://example.com/get.php?username=...&password=...&type=m3u_plus"
              className="w-full bg-surface border border-border rounded-md px-4 py-3 text-foreground font-body text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
            />
            {m3uUrl && host && username && (
              <p className="text-xs text-primary mt-1 font-body">✓ تم استخراج البيانات تلقائياً</p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground font-body">أو أدخل يدوياً</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-body text-muted-foreground mb-2">رابط الخادم (Host)</label>
              <input
                type="url"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="http://example.com:8080"
                className="w-full bg-surface border border-border rounded-md px-4 py-3 text-foreground font-body placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-body text-muted-foreground mb-2">اسم المستخدم</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="اسم المستخدم"
                className="w-full bg-surface border border-border rounded-md px-4 py-3 text-foreground font-body placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-body text-muted-foreground mb-2">كلمة المرور</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="كلمة المرور"
                className="w-full bg-surface border border-border rounded-md px-4 py-3 text-foreground font-body placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                remember ? 'bg-primary border-primary' : 'border-muted-foreground/30'
              }`}
              onClick={() => setRemember(!remember)}
            >
              {remember && (
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6L5 9L10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary-foreground" />
                </svg>
              )}
            </div>
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="sr-only" />
            <span className="text-sm font-body text-muted-foreground">تذكرني</span>
          </label>

          {(error || localError) && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-md p-3 animate-fade-in">
              <p className="text-destructive text-sm font-body text-center">{error || localError}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-md bg-primary text-primary-foreground font-display font-bold text-lg hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" opacity="0.3" />
                  <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
                </svg>
                جاري التحقق...
              </span>
            ) : (
              'تسجيل الدخول'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginScreen;
