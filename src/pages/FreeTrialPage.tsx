/* Free trial page — route: /free-trial */
import FreeTrialContent from '@/components/FreeTrialPage';
import CustomerAuthGate from '@/components/CustomerAuthGate';

const FreeTrialPage = () => (
  <CustomerAuthGate
    title="سجّل دخولك أولاً"
    description="يرجى تسجيل الدخول بالاسم ورقم الجوال للحصول على التجربة المجانية"
  >
    <FreeTrialContent />
  </CustomerAuthGate>
);

export default FreeTrialPage;
