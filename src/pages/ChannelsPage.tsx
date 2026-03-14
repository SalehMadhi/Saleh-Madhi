/* Live TV channels page — route: /channels */
import StoreLayout from '@/components/store/StoreLayout';
import Dashboard from '@/components/Dashboard';
import CustomerAuthGate from '@/components/CustomerAuthGate';

const ChannelsPage = () => (
  <StoreLayout>
    <CustomerAuthGate title="تسجيل الدخول" description="سجّل دخولك لاستعراض القنوات">
      <Dashboard initialTab="live" />
    </CustomerAuthGate>
  </StoreLayout>
);

export default ChannelsPage;
