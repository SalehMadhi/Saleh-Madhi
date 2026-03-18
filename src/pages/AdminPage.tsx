import { useState, useEffect, lazy, Suspense } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import {
  Shield, LogOut, Loader2, XCircle, UserCircle, Mail, Lock,
  BarChart3, ShoppingCart, Users, PieChart, MessageSquare, Bell, Settings, Trophy, Megaphone
} from 'lucide-react';

const AdminOverview = lazy(() => import('@/components/admin/AdminOverview'));
const AdminOrders = lazy(() => import('@/components/admin/AdminOrders'));
const AdminCustomers = lazy(() => import('@/components/admin/AdminCustomers'));
const AdminReports = lazy(() => import('@/components/admin/AdminReports'));
const AdminChatbot = lazy(() => import('@/components/admin/AdminChatbot'));
const AdminAlerts = lazy(() => import('@/components/admin/AdminAlerts'));
const AdminSettings = lazy(() => import('@/components/admin/AdminSettings'));
const AdminMatches = lazy(() => import('@/components/admin/AdminMatches'));
const AdminTwitter = lazy(() => import('@/components/admin/AdminTwitter'));

type Tab = 'overview' | 'orders' | 'customers' | 'reports' | 'chatbot' | 'alerts' | 'settings' | 'matches' | 'twitter';

const tabs: { id: Tab; label: string; icon: any }[] = [
  { id: 'overview', label: 'نظرة عامة', icon: BarChart3 },
  { id: 'orders', label: 'طلبات العملاء', icon: ShoppingCart },
  { id: 'customers', label: 'العملاء', icon: Users },
  { id: 'matches', label: 'المباريات', icon: Trophy },
  { id: 'twitter', label: 'تويتر / X', icon: Megaphone },
  { id: 'reports', label: 'التقارير', icon: PieChart },
  { id: 'chatbot', label: 'الشاتبوت', icon: MessageSquare },
  { id: 'alerts', label: 'التنبيهات', icon: Bell },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
];

export default function AdminPage() {
  const [authState, setAuthState] = useState<'loading' | 'login' | 'signup' | 'authenticated'>('loading');
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        const { data } = await supabase.from('user_roles').select('role').eq('user_id', session.user.id).eq('role', 'admin');
        setIsAdmin(data && data.length > 0 ? true : false);
        setAuthState('authenticated');
      } else {
        setAuthState('login');
        setIsAdmin(false);
      }
    });
    supabase.auth.getSession().then(({ data: { session } }) => { if (!session) setAuthState('login'); });
    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async () => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (e: any) { toast.error(e.message || 'فشل تسجيل الدخول'); }
    setAuthLoading(false);
  };

  const handleSignup = async () => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin + '/admin' } });
      if (error) throw error;
      toast.success('تم إنشاء الحساب! تحقق من بريدك الإلكتروني ✅');
      setAuthState('login');
    } catch (e: any) { toast.error(e.message); }
    setAuthLoading(false);
  };

  const handleLogout = async () => { await supabase.auth.signOut(); setAuthState('login'); setIsAdmin(false); };

  if (authState === 'loading') return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  if (authState === 'login' || authState === 'signup') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Card className="w-full max-w-md border-border/50 bg-card/90 backdrop-blur-sm shadow-2xl">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/20"><Shield className="h-10 w-10 text-primary" /></div>
            <div>
              <CardTitle className="text-2xl font-bold">لوحة التحكم</CardTitle>
              <p className="text-muted-foreground text-sm mt-1">{authState === 'login' ? 'سجّل دخولك' : 'أنشئ حساب جديد'}</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {authState === 'signup' && (
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground flex items-center gap-2"><UserCircle className="h-4 w-4" /> الاسم</label>
                <Input value={fullName} onChange={e => setFullName(e.target.value)} />
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-2"><Mail className="h-4 w-4" /> البريد</label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-2"><Lock className="h-4 w-4" /> كلمة المرور</label>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} dir="ltr" />
            </div>
            <Button className="w-full h-12" onClick={authState === 'login' ? handleLogin : handleSignup} disabled={authLoading}>
              {authLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : authState === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب'}
            </Button>
            <div className="text-center">
              <Button variant="link" className="text-sm text-muted-foreground" onClick={() => setAuthState(authState === 'login' ? 'signup' : 'login')}>
                {authState === 'login' ? 'ليس لديك حساب؟ أنشئ واحداً' : 'لديك حساب؟ سجّل دخولك'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Card className="w-full max-w-sm border-border/50 bg-card/80 text-center">
          <CardContent className="py-12 space-y-4">
            <XCircle className="h-16 w-16 mx-auto text-destructive" />
            <h2 className="text-xl font-bold">غير مصرح</h2>
            <p className="text-muted-foreground text-sm">هذا الحساب ليس لديه صلاحيات المدير</p>
            <Button variant="outline" onClick={handleLogout}><LogOut className="h-4 w-4 ml-2" /> تسجيل الخروج</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex" dir="rtl">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-l border-border/50 bg-card/80 backdrop-blur-sm sticky top-0 h-screen">
        <div className="p-4 border-b border-border/50 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center"><Shield className="h-5 w-5 text-primary" /></div>
          <h1 className="font-bold text-base">لوحة التحكم</h1>
        </div>
        <nav className="flex-1 py-2 overflow-y-auto">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-all ${tab === t.id ? 'bg-primary/10 text-primary font-semibold border-l-2 border-primary' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}`}>
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-border/50">
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground" onClick={handleLogout}>
            <LogOut className="h-4 w-4" /> تسجيل الخروج
          </Button>
        </div>
      </aside>

      {/* Mobile header + overlay sidebar */}
      <div className="flex-1 flex flex-col min-h-screen">
        <header className="md:hidden sticky top-0 z-50 bg-card/80 backdrop-blur-sm border-b border-border/50">
          <div className="flex items-center gap-3 px-4 py-3">
            <button onClick={() => setSidebarOpen(true)} className="w-9 h-9 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-muted transition-colors">
              <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 5H17M3 10H17M3 15H17" /></svg>
            </button>
            <div className="flex items-center gap-2 flex-1">
              <Shield className="h-5 w-5 text-primary" />
              <h1 className="font-bold text-sm">{tabs.find(t => t.id === tab)?.label || 'لوحة التحكم'}</h1>
            </div>
          </div>
        </header>

        {/* Mobile sidebar overlay */}
        {sidebarOpen && <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-[110] md:hidden" onClick={() => setSidebarOpen(false)} />}
        <aside className={`fixed top-0 right-0 h-full z-[120] bg-card border-l border-border/50 flex flex-col w-64 transition-transform duration-300 md:hidden ${sidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="p-4 border-b border-border/50 flex items-center justify-between">
            <div className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" /><span className="font-bold">لوحة التحكم</span></div>
            <button onClick={() => setSidebarOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">✕</button>
          </div>
          <nav className="flex-1 py-2 overflow-y-auto">
            {tabs.map(t => (
              <button key={t.id} onClick={() => { setTab(t.id); setSidebarOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-all ${tab === t.id ? 'bg-primary/10 text-primary font-semibold' : 'text-muted-foreground hover:bg-muted/50'}`}>
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            ))}
          </nav>
          <div className="p-3 border-t border-border/50">
            <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground" onClick={handleLogout}><LogOut className="h-4 w-4" /> خروج</Button>
          </div>
        </aside>

        {/* Content */}
        <main className="flex-1 p-4 md:p-6">
          <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
            {tab === 'overview' && <AdminOverview />}
            {tab === 'orders' && <AdminOrders />}
            {tab === 'customers' && <AdminCustomers />}
            {tab === 'reports' && <AdminReports />}
            {tab === 'chatbot' && <AdminChatbot />}
            {tab === 'alerts' && <AdminAlerts />}
            {tab === 'settings' && <AdminSettings />}
            {tab === 'matches' && <AdminMatches />}
            {tab === 'twitter' && <AdminTwitter />}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
