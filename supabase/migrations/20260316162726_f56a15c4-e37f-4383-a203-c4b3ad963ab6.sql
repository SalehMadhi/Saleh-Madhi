CREATE POLICY "Public can read chatbot_settings"
ON public.chatbot_settings
FOR SELECT
TO anon, authenticated
USING (true);