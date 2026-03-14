import MyAccountContent from '@/pages/MyAccountPage.content';
import CustomerAuthGate from '@/components/CustomerAuthGate';

const MyAccountPage = () => (
  <CustomerAuthGate
    title="تسجيل الدخول"
    description="أدخل اسمك ورقم جوالك للوصول إلى بيانات اشتراكك"
  >
    <MyAccountContent />
  </CustomerAuthGate>
);

export default MyAccountPage;
