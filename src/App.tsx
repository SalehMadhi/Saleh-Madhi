import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { CustomerProvider } from "@/contexts/CustomerContext";
import ChatBot from "@/components/ChatBot";
import BottomToastProvider from "@/components/ui/BottomToast";

/* ── Lazy-loaded page components ── */
const StorePage = lazy(() => import("./pages/StorePage"));
const ChannelsPage = lazy(() => import("./pages/ChannelsPage"));
const MoviesPage = lazy(() => import("./pages/MoviesPage"));
const SeriesPage = lazy(() => import("./pages/SeriesPage"));
const SpeedPage = lazy(() => import("./pages/SpeedPage"));
const AppsPage = lazy(() => import("./pages/AppsPage"));
const FreeTrialPage = lazy(() => import("./pages/FreeTrialPage"));
const FaqPage = lazy(() => import("./pages/FaqPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const MyAccountPage = lazy(() => import("./pages/MyAccountPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const OrderSuccessPage = lazy(() => import("./pages/OrderSuccessPage"));
const PaymentResultPage = lazy(() => import("./pages/PaymentResultPage"));
const RenewPage = lazy(() => import("./pages/RenewPage"));
const RenewalVerifyPage = lazy(() => import("./pages/RenewalVerifyPage"));
const PricingPage = lazy(() => import("./pages/PricingPage"));
const MatchesPage = lazy(() => import("./pages/MatchesPage"));
const PlayerPage = lazy(() => import("./pages/PlayerPage"));
const ChannelPlayerPage = lazy(() => import("./pages/ChannelPage"));
const QuickRegisterPage = lazy(() => import("./pages/QuickRegisterPage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const SubscribersPage = lazy(() => import("./pages/SubscribersPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

/* ── Animated Routes wrapper ── */
const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <div key={location.pathname} className="page-enter">
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <Routes location={location}>
          <Route path="/" element={<StorePage />} />
          <Route path="/channels" element={<ChannelsPage />} />
          <Route path="/movies" element={<MoviesPage />} />
          <Route path="/series" element={<SeriesPage />} />
          <Route path="/speed" element={<SpeedPage />} />
          <Route path="/apps" element={<AppsPage />} />
          <Route path="/free-trial" element={<FreeTrialPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/my-account" element={<MyAccountPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-success" element={<OrderSuccessPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/:tab" element={<AdminPage />} />
          <Route path="/admin/:tab/:subTab" element={<AdminPage />} />
          <Route path="/payment/success" element={<PaymentResultPage type="success" />} />
          <Route path="/payment/failure" element={<PaymentResultPage type="failure" />} />
          <Route path="/payment/cancel" element={<PaymentResultPage type="cancel" />} />
          <Route path="/renew" element={<RenewPage />} />
          <Route path="/renewal-verify" element={<RenewalVerifyPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/player" element={<PlayerPage />} />
          <Route path="/channel/:streamId" element={<ChannelPlayerPage />} />
          <Route path="/quick-register" element={<QuickRegisterPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/subscribers" element={<SubscribersPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </div>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <CustomerProvider>
          <BrowserRouter>
            <AnimatedRoutes />
            {/* <ChatBot /> */}
            <BottomToastProvider />
          </BrowserRouter>
        </CustomerProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
