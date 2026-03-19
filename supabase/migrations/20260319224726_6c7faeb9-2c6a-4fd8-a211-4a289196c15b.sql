CREATE TABLE IF NOT EXISTS public.stream_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  stream_url text NOT NULL,
  iptv_stream_id bigint NOT NULL UNIQUE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.stream_channels ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'stream_channels'
      AND policyname = 'Admins can manage stream_channels'
  ) THEN
    CREATE POLICY "Admins can manage stream_channels"
    ON public.stream_channels
    FOR ALL
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'))
    WITH CHECK (public.has_role(auth.uid(), 'admin'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'stream_channels'
      AND policyname = 'Service role full access on stream_channels'
  ) THEN
    CREATE POLICY "Service role full access on stream_channels"
    ON public.stream_channels
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_stream_channels_iptv_stream_id ON public.stream_channels (iptv_stream_id);
CREATE INDEX IF NOT EXISTS idx_stream_channels_created_at ON public.stream_channels (created_at DESC);

CREATE OR REPLACE FUNCTION public.set_stream_channels_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_stream_channels_updated_at ON public.stream_channels;
CREATE TRIGGER set_stream_channels_updated_at
BEFORE UPDATE ON public.stream_channels
FOR EACH ROW
EXECUTE FUNCTION public.set_stream_channels_updated_at();