
CREATE POLICY "Service role can manage name_translations" ON public.name_translations FOR ALL TO service_role USING (true) WITH CHECK (true);
