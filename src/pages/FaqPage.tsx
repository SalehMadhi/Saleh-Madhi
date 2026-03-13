/* FAQ page — route: /faq
   Renders the store page and auto-scrolls to the FAQ section */
import { useEffect } from 'react';
import StoreLayout from '@/components/store/StoreLayout';
import StoreContent from '@/components/store/StorePage';

const FaqPage = () => {
  useEffect(() => {
    setTimeout(() => {
      document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
    }, 300);
  }, []);

  return (
    <StoreLayout>
      <StoreContent />
    </StoreLayout>
  );
};

export default FaqPage;
