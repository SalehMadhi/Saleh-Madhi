
CREATE POLICY "Admins can read chat_logs"
ON public.chat_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
