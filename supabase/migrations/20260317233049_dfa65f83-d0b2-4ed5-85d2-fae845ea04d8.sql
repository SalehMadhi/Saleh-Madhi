CREATE TABLE public.name_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_name text NOT NULL UNIQUE,
  arabic_name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.name_translations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read translations" ON public.name_translations FOR SELECT USING (true);
