/* Live TV channels page — route: /channels */
import StoreLayout from '@/components/store/StoreLayout';
import Dashboard from '@/components/Dashboard';

const ChannelsPage = () => (
  <StoreLayout>
    <Dashboard initialTab="live" />
  </StoreLayout>
);

export default ChannelsPage;
