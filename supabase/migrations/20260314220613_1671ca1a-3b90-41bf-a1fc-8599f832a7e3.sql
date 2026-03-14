CREATE POLICY "Anon can read orders by phone"
ON public.orders
FOR SELECT
TO anon, authenticated
USING (true);