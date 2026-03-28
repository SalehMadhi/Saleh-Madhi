import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Lock, Loader2, LogIn, Shield } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';

const QuickRegisterForm = React.lazy(() => import('@/components/subscribers/QuickRegisterForm'));
const SubscriberList = React.lazy(() => import('@/components/subscribers/SubscriberList'));

type ActiveTab = 'register' | 'subscribers';

const PIN_CODE = '38088';

export default function SubscribersPage() {
  const navigate = useNavigate();
  const [authState, setAuthState] = useState<'loading' | 'pin' | 'admin_login' | 'authenticated'>('loading');
  const [isAdmin, setIsAdmin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('register');
  const contentRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef(0);

  // Check admin auth & PIN
  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setAuthState('admin_login');
        return;
      }
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id)
        .eq('role', 'admin')
        .maybeSingle();
      if (!data) {
        setAuthState('admin_login');
        return;
      }
      setIsAdmin(true);
      // Check sessionStorage for PIN
      if (sessionStorage.getItem('sub_auth') === 'true') {
        setAuthState('authenticated');
      } else {
        setAuthState('pin');
      }
    };
    init();
  }, []);

  const handlePinSubmit = () => {
    if (pin === PIN_CODE) {
      sessionStorage.setItem('sub_auth', 'true');
      setAuthState('authenticated');
      setPinError(false);
    } else {
      setPinError(true);
      setPin('');
    }
  };

  // Swipe handling
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0) setActiveTab('register'); // swipe right → first tab (RTL)
      else setActiveTab('subscribers'); // swipe left → second tab
    }
  };

  // Loading
  if (authState === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Admin login required
  if (authState === 'admin_login') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Card className="w-full max-w-sm border-border">
          <CardContent className="p-6 text-center space-y-4">
            <LogIn className="w-12 h-12 mx-auto text-muted-foreground" />
            <p className="text-foreground">يرجى تسجيل الدخول كمسؤول أولاً</p>
            <Button onClick={() => navigate('/admin')} className="w-full">
              تسجيل الدخول
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // PIN screen
  if (authState === 'pin') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Card className="w-full max-w-sm border-border">
          <CardContent className="p-6 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center">
              <Lock className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-bold text-foreground">أدخل رمز الدخول</h2>
            <div className="space-y-3">
              <Input
                type="password"
                inputMode="numeric"
                maxLength={5}
                value={pin}
                onChange={e => { setPin(e.target.value); setPinError(false); }}
                onKeyDown={e => e.key === 'Enter' && handlePinSubmit()}
                placeholder="•••••"
                className={`text-center text-2xl tracking-[0.5em] h-14 ${pinError ? 'animate-shake border-destructive' : ''}`}
                dir="ltr"
                autoFocus
              />
              {pinError && (
                <p className="text-sm text-destructive font-medium">رمز الدخول غير صحيح</p>
              )}
              <Button onClick={handlePinSubmit} className="w-full h-12" disabled={pin.length < 5}>
                دخول
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Authenticated — show tabs
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col" dir="rtl">
      {/* Sticky tabs */}
      <div className="sticky top-0 z-40 bg-card/95 backdrop-blur-sm border-b border-border">
        <div className="flex">
          <button
            onClick={() => setActiveTab('register')}
            className={`flex-1 py-3.5 text-sm font-semibold text-center transition-colors relative min-h-[48px] ${
              activeTab === 'register' ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            تسجيل سريع
            {activeTab === 'register' && (
              <div className="absolute bottom-0 left-4 right-4 h-[3px] bg-primary rounded-t-full" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('subscribers')}
            className={`flex-1 py-3.5 text-sm font-semibold text-center transition-colors relative min-h-[48px] ${
              activeTab === 'subscribers' ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            جميع المشتركين
            {activeTab === 'subscribers' && (
              <div className="absolute bottom-0 left-4 right-4 h-[3px] bg-primary rounded-t-full" />
            )}
          </button>
        </div>
      </div>

      {/* Tab content */}
      <div
        ref={contentRef}
        className="flex-1 overflow-x-hidden"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <React.Suspense fallback={
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        }>
          {activeTab === 'register' && <QuickRegisterForm />}
          {activeTab === 'subscribers' && <SubscriberList />}
        </React.Suspense>
      </div>
    </div>
  );
}
