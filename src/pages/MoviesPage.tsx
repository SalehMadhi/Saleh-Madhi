/* Movies page — route: /movies */
import StoreLayout from '@/components/store/StoreLayout';
import Dashboard from '@/components/Dashboard';

const MoviesPage = () => (
  <StoreLayout>
    <Dashboard initialTab="vod" />
  </StoreLayout>
);

export default MoviesPage;
