import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import Dashboard from '@/components/Dashboard';
import LoginScreen from '@/components/LoginScreen';

const AppContent = () => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Dashboard /> : <LoginScreen />;
};

const Index = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default Index;
