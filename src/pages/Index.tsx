/* Old Index.tsx — replaced by route-based pages.
   Kept as a simple redirect to StorePage */
import { Navigate } from 'react-router-dom';

const Index = () => <Navigate to="/" replace />;

export default Index;
