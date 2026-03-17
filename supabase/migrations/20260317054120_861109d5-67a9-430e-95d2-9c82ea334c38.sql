
CREATE TABLE public.admin_settings (
  id integer PRIMARY KEY DEFAULT 1,
  auto_activate boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role only on admin_settings" ON public.admin_settings FOR ALL TO service_role USING (true) WITH CHECK (true);

INSERT INTO public.admin_settings (id, auto_activate) VALUES (1, false);

ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
