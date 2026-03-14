CREATE TABLE public.webhook_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT,
  headers JSONB,
  payload JSONB,
  source TEXT DEFAULT 'salla',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role only on webhook_logs"
ON public.webhook_logs
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);