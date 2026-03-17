
CREATE TABLE IF NOT EXISTS public.iptv_settings (
  id integer NOT NULL DEFAULT 1 PRIMARY KEY,
  api_url text NOT NULL DEFAULT 'https://neo4kpro.me/api/api.php',
  pack_id text NOT NULL DEFAULT '42931',
  default_host text NOT NULL DEFAULT 'http://neo4kpro.me',
  use_dynamic_host boolean NOT NULL DEFAULT true,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.iptv_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on iptv_settings" ON public.iptv_settings FOR ALL TO service_role USING (true) WITH CHECK (true);

INSERT INTO public.iptv_settings (id, api_url, pack_id, default_host, use_dynamic_host)
VALUES (1, 'https://neo4kpro.me/api/api.php', '42931', 'http://neo4kpro.me', true)
ON CONFLICT (id) DO NOTHING;
