/* Free trial page — route: /free-trial */
import FreeTrialContent from '@/components/FreeTrialPage';
import CustomerAuthGate from '@/components/CustomerAuthGate';

const FreeTrialPage = () => (
  <CustomerAuthGate
    title="سجّل دخولك أولاً"
    description="يرجى إدخال رقم الجوال أولاً للمتابعة"
  >
    <FreeTrialContent />
  </CustomerAuthGate>
);

export default FreeTrialPage;
