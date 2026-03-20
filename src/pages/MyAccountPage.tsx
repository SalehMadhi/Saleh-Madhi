import MyAccountContent from '@/pages/MyAccountPage.content';
import CustomerAuthGate from '@/components/CustomerAuthGate';
import StoreLayout from '@/components/store/StoreLayout';

const MyAccountPage = () => (
  <StoreLayout>
    <CustomerAuthGate
      title="تسجيل الدخول"
      description="أدخل رقم جوالك للوصول إلى بيانات اشتراكك"
    >
      <MyAccountContent />
    </CustomerAuthGate>
  </StoreLayout>
);

export default MyAccountPage;
