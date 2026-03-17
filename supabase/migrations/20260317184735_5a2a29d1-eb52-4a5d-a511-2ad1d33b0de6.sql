
-- Add paypal_status column to orders table
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS paypal_status text;

-- Add PayPal to payment_methods_settings
INSERT INTO public.payment_methods_settings (id, label, is_enabled, sort_order)
VALUES ('paypal', 'PayPal', false, 6)
ON CONFLICT (id) DO NOTHING;
