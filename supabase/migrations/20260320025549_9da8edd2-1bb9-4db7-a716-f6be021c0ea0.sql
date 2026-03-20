
CREATE TABLE public.streams (
  id text PRIMARY KEY,
  display_name text NOT NULL,
  stream_url text NOT NULL,
  iptv_url text NOT NULL,
  status text NOT NULL DEFAULT 'running',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.streams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage streams"
  ON public.streams FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Service role full access on streams"
  ON public.streams FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
