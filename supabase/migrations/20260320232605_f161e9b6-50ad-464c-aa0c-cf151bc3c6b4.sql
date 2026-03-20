DROP POLICY IF EXISTS "Authenticated users can read streams" ON public.streams;

CREATE POLICY "Authenticated users can read streams"
ON public.streams
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);