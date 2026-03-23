
INSERT INTO storage.buckets (id, name, public)
VALUES ('homepage-logos', 'homepage-logos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public can read homepage-logos"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'homepage-logos');

CREATE POLICY "Admins can upload homepage-logos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'homepage-logos' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete homepage-logos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'homepage-logos' AND public.has_role(auth.uid(), 'admin'));
