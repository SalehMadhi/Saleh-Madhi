DROP POLICY IF EXISTS "Anyone can upload barcode images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read barcode images" ON storage.objects;

CREATE POLICY "Authenticated users can upload barcode images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'trial-barcodes');

CREATE POLICY "Authenticated users can read barcode images"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'trial-barcodes');