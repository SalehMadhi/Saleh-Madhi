import { useState, useEffect, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useIsMobile } from '@/hooks/use-mobile';
import { showBottomToast } from '@/components/ui/BottomToast';
import {
  Shield, LogOut, Loader2, XCircle, UserCircle, Mail, Lock,
  BarChart3, ShoppingCart, Users, PieChart, MessageSquare, Bell, Settings, Trophy, Megaphone,
  Menu, X, Upload, LayoutDashboard, Zap
} from 'lucide-react';


const AdminOverview = lazy(() => import('@/components/admin/AdminOverview'));
const AdminOrders = lazy(() => import('@/components/admin/AdminOrders'));
const AdminCustomers = lazy(() => import('@/components/admin/AdminCustomers'));
const AdminReports = lazy(() => import('@/components/admin/AdminReports'));
const AdminChatbot = lazy(() => import('@/components/admin/AdminChatbot'));
const AdminAlerts = lazy(() => import('@/components/admin/AdminAlerts'));
const AdminSettings = lazy(() => import('@/components/admin/AdminSettings'));
const AdminMatches = lazy(() => import('@/components/admin/AdminMatches'));
const AdminSocialMedia = lazy(() => import('@/components/admin/AdminSocialMedia'));
const AdminImport = lazy(() => import('@/components/admin/AdminImport'));
const AdminHomepage = lazy(() => import('@/components/admin/AdminHomepage'));

type Tab = 'overview' | 'orders' | 'customers' | 'reports' | 'chatbot' | 'alerts' | 'settings' | 'matches' | 'social' | 'import' | 'homepage';

const tabs: { id: Tab; label: string; shortLabel: string; icon: any }[] = [
  { id: 'orders', label: 'طلبات العملاء', shortLabel: 'الطلبات', icon: ShoppingCart },
  { id: 'overview', label: 'نظرة عامة', shortLabel: 'الرئيسية', icon: BarChart3 },
  { id: 'customers', label: 'العملاء', shortLabel: 'العملاء', icon: Users },
  { id: 'import', label: 'استيراد العملاء', shortLabel: 'استيراد', icon: Upload },
  { id: 'homepage', label: 'إدارة الواجهة', shortLabel: 'الواجهة', icon: LayoutDashboard },
  { id: 'matches', label: 'المباريات', shortLabel: 'المباريات', icon: Trophy },
  { id: 'social', label: 'السوشل ميديا', shortLabel: 'سوشل', icon: Megaphone },
  { id: 'reports', label: 'التقارير', shortLabel: 'التقارير', icon: PieChart },
  { id: 'chatbot', label: 'الشاتبوت', shortLabel: 'الشاتبوت', icon: MessageSquare },
  { id: 'alerts', label: 'التنبيهات', shortLabel: 'التنبيهات', icon: Bell },
  { id: 'settings', label: 'الإعدادات', shortLabel: 'الإعدادات', icon: Settings },
];

// Mobile bottom bar shows these priority tabs
export default function AdminPage() {
  const { tab: urlTab, subTab: urlSubTab } = useParams<{ tab?: string; subTab?: string }>();
  const navigate = useNavigate();
  const validTabs = tabs.map(t => t.id);
  
  // Handle /admin/TV shortcut → matches tab with streaming sub-tab
  const isTVShortcut = urlTab?.toLowerCase() === 'tv';
  const initialTab: Tab = isTVShortcut ? 'matches' : (urlTab && validTabs.includes(urlTab as Tab)) ? urlTab as Tab : 'orders';
  const initialSubTab = isTVShortcut ? 'streaming' : urlSubTab || undefined;

  const [authState, setAuthState] = useState<'loading' | 'login' | 'signup' | 'authenticated'>('loading');
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isMobile = useIsMobile();

  const changeTab = (newTab: Tab) => {
    setTab(newTab);
    navigate(`/admin/${newTab}`, { replace: true });
  };

  useEffect(() => {
    let mounted = true;

    // 1. Check existing session first
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        const { data } = await supabase.from('user_roles')
          .select('role').eq('user_id', session.user.id).eq('role', 'admin');
        if (mounted) {
          setIsAdmin(data && data.length > 0);
          setAuthState('authenticated');
        }
      } else {
        if (mounted) setAuthState('login');
      }
    });

    // 2. Listen for subsequent changes (ignore INITIAL_SESSION)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'INITIAL_SESSION') return;
        if (!mounted) return;
        if (session?.user) {
          const { data } = await supabase.from('user_roles')
            .select('role').eq('user_id', session.user.id).eq('role', 'admin');
          if (mounted) {
            setIsAdmin(data && data.length > 0);
            setAuthState('authenticated');
          }
        } else {
          if (mounted) { setAuthState('login'); setIsAdmin(false); }
        }
      }
    );

    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  const handleLogin = async () => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (e: any) { showBottomToast(e.message || 'فشل تسجيل الدخول'); }
    setAuthLoading(false);
  };

  const handleSignup = async () => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin + '/admin' } });
      if (error) throw error;
      showBottomToast('تم إنشاء الحساب! تحقق من بريدك الإلكتروني ✅');
      setAuthState('login');
    } catch (e: any) { showBottomToast(e.message); }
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
          <a href="/subscribers" target="_blank" rel="noopener noreferrer" className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-primary bg-primary/5 hover:bg-primary/10 transition-all border-b border-border/30">
            <Zap className="h-4 w-4" />
            قائمة المشتركين
          </a>
          {tabs.map(t => (
            <button key={t.id} onClick={() => changeTab(t.id)} className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-all ${tab === t.id ? 'bg-primary/10 text-primary font-semibold border-l-2 border-primary' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}`}>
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

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile top header with hamburger */}
        <header className="md:hidden sticky top-0 z-50 bg-card/90 backdrop-blur-sm border-b border-border/50">
          <div className="flex items-center gap-2 px-3 py-2.5">
            <button onClick={() => setDrawerOpen(true)} className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-muted/50 transition-colors">
              <Menu className="h-5 w-5 text-foreground" />
            </button>
            <Shield className="h-4 w-4 text-primary shrink-0" />
            <h1 className="font-bold text-sm flex-1 truncate">{tabs.find(t => t.id === tab)?.label}</h1>
          </div>
        </header>

        {/* Mobile Drawer Overlay */}
        {drawerOpen && (
          <div className="md:hidden fixed inset-0 z-[80]">
            <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
            <aside className="absolute top-0 right-0 h-full w-64 bg-card border-l border-border/50 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
              <div className="p-4 border-b border-border/50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center"><Shield className="h-4 w-4 text-primary" /></div>
                  <h2 className="font-bold text-sm">لوحة التحكم</h2>
                </div>
                <button onClick={() => setDrawerOpen(false)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted/50">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
              <nav className="flex-1 py-2 overflow-y-auto">
                <a href="/subscribers" target="_blank" rel="noopener noreferrer" onClick={() => setDrawerOpen(false)} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-primary bg-primary/5 hover:bg-primary/10 transition-all border-b border-border/30">
                  <Zap className="h-4 w-4" />
                  قائمة المشتركين
                </a>
                {tabs.map(t => (
                  <button
                    key={t.id}
                    onClick={() => { changeTab(t.id); setDrawerOpen(false); }}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-all ${tab === t.id ? 'bg-primary/10 text-primary font-semibold border-l-2 border-primary' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}`}
                  >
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
          </div>
        )}

        {/* Content */}
        <main className="flex-1 p-3 md:p-6">
          <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
            {tab === 'overview' && <AdminOverview />}
            {tab === 'orders' && <AdminOrders />}
            {tab === 'customers' && <AdminCustomers />}
            {tab === 'reports' && <AdminReports />}
            {tab === 'chatbot' && <AdminChatbot />}
            {tab === 'alerts' && <AdminAlerts />}
            {tab === 'settings' && <AdminSettings />}
            {tab === 'matches' && <AdminMatches initialSubTab={initialSubTab as any} />}
            {tab === 'social' && <AdminSocialMedia />}
            {tab === 'import' && <AdminImport />}
            {tab === 'homepage' && <AdminHomepage />}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
