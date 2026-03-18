-- Add countdown fixture selection to match_ad_settings
ALTER TABLE public.match_ad_settings 
ADD COLUMN IF NOT EXISTS countdown_fixture_id integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS countdown_match_label text DEFAULT NULL;

-- Add per-payment-method auto-approve to admin_settings
ALTER TABLE public.admin_settings 
ADD COLUMN IF NOT EXISTS auto_approve_methods jsonb DEFAULT '{"tamara": true, "paypal": true, "bank_transfer": false}'::jsonb;