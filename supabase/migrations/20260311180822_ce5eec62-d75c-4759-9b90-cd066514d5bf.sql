insert into storage.buckets (id, name, public) values ('trial-barcodes', 'trial-barcodes', true);

create policy "Anyone can upload barcode images"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'trial-barcodes');

create policy "Anyone can read barcode images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'trial-barcodes');