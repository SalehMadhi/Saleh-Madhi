
-- Drop overly permissive policies
DROP POLICY "Service role full access on subscriptions" ON public.subscriptions;
DROP POLICY "Service role full access on orders" ON public.orders;
DROP POLICY "Service role full access on otp_codes" ON public.otp_codes;
DROP POLICY "Service role full access on admin_alerts" ON public.admin_alerts;

-- Restrictive policies: only service_role can access these tables
-- (Edge functions use service role, anon/authenticated users cannot access directly)
CREATE POLICY "Service role only on subscriptions" ON public.subscriptions FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role only on orders" ON public.orders FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role only on otp_codes" ON public.otp_codes FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role only on admin_alerts" ON public.admin_alerts FOR ALL TO service_role USING (true) WITH CHECK (true);
