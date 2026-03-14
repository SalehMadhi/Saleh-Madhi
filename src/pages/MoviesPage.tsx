/* Movies page — route: /movies */
import StoreLayout from '@/components/store/StoreLayout';
import Dashboard from '@/components/Dashboard';
import CustomerAuthGate from '@/components/CustomerAuthGate';

const MoviesPage = () => (
  <StoreLayout>
    <CustomerAuthGate title="تسجيل الدخول" description="سجّل دخولك لاستعراض الأفلام">
      <Dashboard initialTab="vod" />
    </CustomerAuthGate>
  </StoreLayout>
);

export default MoviesPage;
