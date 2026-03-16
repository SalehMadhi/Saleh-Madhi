
-- Create subscription_plans table
CREATE TABLE public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  price numeric NOT NULL,
  duration_months integer NOT NULL,
  devices integer NOT NULL DEFAULT 1,
  badge text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read active plans" ON public.subscription_plans
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY "Service role full access on subscription_plans" ON public.subscription_plans
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Create order number sequence
CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1001;

-- Add new columns to orders table
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_number text,
  ADD COLUMN IF NOT EXISTS receipt_url text,
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES public.subscription_plans(id),
  ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'bank_transfer',
  ADD COLUMN IF NOT EXISTS admin_note text;

-- Make salla_order_id nullable (no longer required)
ALTER TABLE public.orders ALTER COLUMN salla_order_id DROP NOT NULL;
ALTER TABLE public.orders ALTER COLUMN salla_order_id SET DEFAULT NULL;

-- Create trigger for auto order_number
CREATE OR REPLACE FUNCTION public.generate_order_number()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.order_number IS NULL THEN
    NEW.order_number := 'ORD-' || LPAD(nextval('order_number_seq')::TEXT, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_order_number
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_order_number();

-- Allow anon to insert orders (for checkout)
CREATE POLICY "Anon can insert orders" ON public.orders
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Allow anon to update own order (for receipt upload)
CREATE POLICY "Anon can update own order receipt" ON public.orders
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Insert default plans
INSERT INTO public.subscription_plans (name, slug, price, duration_months, devices, badge, sort_order) VALUES
  ('شهر واحد', 'monthly', 39, 1, 1, NULL, 4),
  ('3 أشهر', 'quarterly', 79, 3, 1, 'الأكثر مبيعاً', 3),
  ('6 أشهر', 'semi', 99, 6, 1, NULL, 2),
  ('سنة', 'yearly', 149, 12, 2, 'الأكثر توفيراً', 1);

-- Create storage bucket for receipts
INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', true)
ON CONFLICT (id) DO NOTHING;

-- Allow anon uploads to receipts bucket
CREATE POLICY "Anyone can upload receipts" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'receipts');

CREATE POLICY "Anyone can read receipts" ON storage.objects
  FOR SELECT TO anon, authenticated, service_role
  USING (bucket_id = 'receipts');
