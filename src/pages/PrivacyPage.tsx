/* Privacy / usage policy page — route: /privacy
   Renders the store page and auto-scrolls to the details section */
import { useEffect } from 'react';
import StoreLayout from '@/components/store/StoreLayout';
import StoreContent from '@/components/store/StorePage';

const PrivacyPage = () => {
  useEffect(() => {
    setTimeout(() => {
      document.getElementById('details')?.scrollIntoView({ behavior: 'smooth' });
    }, 300);
  }, []);

  return (
    <StoreLayout>
      <StoreContent />
    </StoreLayout>
  );
};

export default PrivacyPage;
