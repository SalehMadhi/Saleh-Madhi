CREATE TABLE public.match_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id integer NOT NULL UNIQUE,
  league_id integer NOT NULL,
  broadcaster text,
  broadcaster_logo text,
  commentator text,
  match_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.match_broadcasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read match_broadcasts"
  ON public.match_broadcasts FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Service role full access on match_broadcasts"
  ON public.match_broadcasts FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);