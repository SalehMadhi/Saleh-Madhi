import { useState } from 'react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import Dashboard from '@/components/Dashboard';
import StorePage from '@/components/store/StorePage';
import StoreLayout from '@/components/store/StoreLayout';
import FreeTrialPage from '@/components/FreeTrialPage';

type Section = 'store' | 'live' | 'vod' | 'series' | 'trial';

const AppContent = () => {
  const { isAuthenticated } = useAuth();
  const [activeSection, setActiveSection] = useState<Section>('store');

  if (!isAuthenticated) {
    // If not authenticated, still show store but IPTV sections will need login
  }

  if (activeSection === 'trial') {
    return <FreeTrialPage onBack={() => setActiveSection('store')} />;
  }

  return (
    <StoreLayout activeSection={activeSection} onNavigate={setActiveSection}>
      {activeSection === 'store' ? (
        <StorePage onNavigate={(s) => setActiveSection(s as Section)} />
      ) : (
        <Dashboard initialTab={activeSection as 'live' | 'vod' | 'series'} onNavigateToTrial={() => setActiveSection('trial')} />
      )}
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
