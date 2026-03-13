
-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Authenticated users can upload barcode images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can read barcode images" ON storage.objects;

-- Allow anyone to upload to trial-barcodes bucket
CREATE POLICY "Anyone can upload barcode images"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'trial-barcodes');

-- Allow anyone to read from trial-barcodes bucket (for signed URLs)
CREATE POLICY "Anyone can read barcode images"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'trial-barcodes');
