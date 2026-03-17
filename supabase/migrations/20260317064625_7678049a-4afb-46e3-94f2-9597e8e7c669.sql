
-- Payment methods settings table
CREATE TABLE public.payment_methods_settings (
  id text PRIMARY KEY,
  label text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_methods_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on payment_methods_settings"
  ON public.payment_methods_settings FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY "Public can read payment_methods_settings"
  ON public.payment_methods_settings FOR SELECT TO anon, authenticated
  USING (true);

-- Seed payment methods
INSERT INTO public.payment_methods_settings (id, label, is_enabled, sort_order) VALUES
  ('bank_transfer', 'تحويل بنكي', true, 1),
  ('mada', 'مدى', false, 2),
  ('visa', 'فيزا', false, 3),
  ('apple_pay', 'Apple Pay', false, 4),
  ('tabby', 'تابي', false, 5),
  ('tamara', 'تمارا', true, 6);

-- Add order_type and parent_order_id to orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS order_type text NOT NULL DEFAULT 'new';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS parent_order_id uuid REFERENCES public.orders(id);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS iptv_username text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS iptv_password text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS iptv_host text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS m3u_url text;
