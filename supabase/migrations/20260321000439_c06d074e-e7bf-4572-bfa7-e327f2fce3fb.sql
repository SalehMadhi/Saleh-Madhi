
CREATE POLICY "Public can read streams"
ON public.streams FOR SELECT
TO anon, authenticated
USING (true);
