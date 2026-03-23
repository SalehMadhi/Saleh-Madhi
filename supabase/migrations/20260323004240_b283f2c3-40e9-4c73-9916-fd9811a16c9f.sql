
CREATE TABLE public.homepage_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section text NOT NULL CHECK (section IN ('live', 'vod', 'series')),
  name text NOT NULL,
  logo_url text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.homepage_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read homepage_content"
  ON public.homepage_content FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can manage homepage_content"
  ON public.homepage_content FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service role full access on homepage_content"
  ON public.homepage_content FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
