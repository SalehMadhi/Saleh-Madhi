/* Series page — route: /series */
import StoreLayout from '@/components/store/StoreLayout';
import Dashboard from '@/components/Dashboard';

const SeriesPage = () => (
  <StoreLayout>
    <Dashboard initialTab="series" />
  </StoreLayout>
);

export default SeriesPage;
