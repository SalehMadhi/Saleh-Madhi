
CREATE TABLE public.telegram_templates (
  id text PRIMARY KEY,
  label text NOT NULL,
  template text NOT NULL,
  category text NOT NULL DEFAULT 'template',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.telegram_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage telegram_templates" ON public.telegram_templates
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role full access on telegram_templates" ON public.telegram_templates
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);
