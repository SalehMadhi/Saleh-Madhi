import { lazy, Suspense, useState } from 'react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import StoreLayout from '@/components/store/StoreLayout';

const Dashboard = lazy(() => import('@/components/Dashboard'));
const StorePage = lazy(() => import('@/components/store/StorePage'));
const FreeTrialPage = lazy(() => import('@/components/FreeTrialPage'));

type Section = 'store' | 'live' | 'vod' | 'series' | 'trial';

const AppContent = () => {
  const { isAuthenticated } = useAuth();
  const [activeSection, setActiveSection] = useState<Section>('store');

  if (!isAuthenticated) {
    // If not authenticated, still show store but IPTV sections will need login
  }

  if (activeSection === 'trial') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <FreeTrialPage onBack={() => setActiveSection('store')} />
      </Suspense>
    );
  }

  return (
    <StoreLayout activeSection={activeSection} onNavigate={setActiveSection}>
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        {activeSection === 'store' ? (
          <StorePage onNavigate={(s) => setActiveSection(s as Section)} />
        ) : (
          <Dashboard initialTab={activeSection as 'live' | 'vod' | 'series'} onNavigateToTrial={() => setActiveSection('trial')} />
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
