-- Add Tamara-related columns to orders table
ALTER TABLE public.orders 
  ADD COLUMN IF NOT EXISTS tamara_order_id text,
  ADD COLUMN IF NOT EXISTS tamara_status text,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;

-- Index for webhook lookups
CREATE INDEX IF NOT EXISTS idx_orders_tamara_order_id ON public.orders(tamara_order_id) WHERE tamara_order_id IS NOT NULL;