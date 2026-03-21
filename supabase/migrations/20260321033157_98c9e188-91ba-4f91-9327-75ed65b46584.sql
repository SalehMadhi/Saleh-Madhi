CREATE POLICY "Admins can manage match_ad_settings"
ON public.match_ad_settings
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));