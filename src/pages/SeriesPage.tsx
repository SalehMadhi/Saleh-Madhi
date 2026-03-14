/* Series page — route: /series */
import StoreLayout from '@/components/store/StoreLayout';
import Dashboard from '@/components/Dashboard';
import CustomerAuthGate from '@/components/CustomerAuthGate';

const SeriesPage = () => (
  <StoreLayout>
    <CustomerAuthGate title="تسجيل الدخول" description="سجّل دخولك لاستعراض المسلسلات">
      <Dashboard initialTab="series" />
    </CustomerAuthGate>
  </StoreLayout>
);

export default SeriesPage;
