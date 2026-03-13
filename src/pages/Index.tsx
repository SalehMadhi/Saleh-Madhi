import { lazy, Suspense, useState } from 'react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import StoreLayout from '@/components/store/StoreLayout';

const Dashboard = lazy(() => import('@/components/Dashboard'));
const StorePage = lazy(() => import('@/components/store/StorePage'));
const FreeTrialPage = lazy(() => import('@/components/FreeTrialPage'));
const SpeedTestPage = lazy(() => import('@/components/SpeedTestPage'));

type Section = 'store' | 'live' | 'vod' | 'series' | 'trial' | 'speedtest';

const AppContent = () => {
  const { isAuthenticated } = useAuth();
  const [activeSection, setActiveSection] = useState<Section>('store');

  if (!isAuthenticated) {
    // If not authenticated, still show store but IPTV sections will need login
  }

  // Full-screen pages (no layout wrapper)
  if (activeSection === 'trial') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <FreeTrialPage onBack={() => setActiveSection('store')} />
      </Suspense>
    );
  }

  if (activeSection === 'speedtest') {
    return (
      <StoreLayout activeSection={activeSection} onNavigate={setActiveSection}>
        <Suspense fallback={<div className="min-h-screen bg-background" />}>
          <SpeedTestPage onBack={() => setActiveSection('store')} />
        </Suspense>
      </StoreLayout>
    );
  }

  return (
    <StoreLayout activeSection={activeSection} onNavigate={setActiveSection}>
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        {activeSection === 'store' ? (
          <StorePage onNavigate={(s) => setActiveSection(s as Section)} />
        ) : (
          <Dashboard initialTab={activeSection as 'live' | 'vod' | 'series'} onNavigateToTrial={() => setActiveSection('trial')} onNavigateToStore={() => setActiveSection('store')} />
        )}
      </Suspense>
    </StoreLayout>
  );
};

const Index = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default Index;
