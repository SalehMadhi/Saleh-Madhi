CREATE TABLE public.telegram_ai_instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instruction text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.telegram_ai_instructions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage telegram_ai_instructions"
  ON public.telegram_ai_instructions
  FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role full access on telegram_ai_instructions"
  ON public.telegram_ai_instructions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);