
-- Create refresh_tokens table for dual token auth strategy
CREATE TABLE public.refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  token_hash text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  device_info jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Index for fast lookup by phone
CREATE INDEX idx_refresh_tokens_phone ON public.refresh_tokens(phone);

-- Index for cleanup of expired tokens
CREATE INDEX idx_refresh_tokens_expires ON public.refresh_tokens(expires_at);

-- Enable RLS
ALTER TABLE public.refresh_tokens ENABLE ROW LEVEL SECURITY;

-- Only service role can access refresh tokens
CREATE POLICY "Service role only on refresh_tokens"
  ON public.refresh_tokens
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
