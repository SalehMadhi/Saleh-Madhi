
CREATE TABLE public.discount_codes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  code text UNIQUE NOT NULL,
  percentage integer NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read active discount codes"
ON public.discount_codes FOR SELECT
TO anon, authenticated
USING (is_active = true);

CREATE POLICY "Admins can manage discount codes"
ON public.discount_codes FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role full access on discount_codes"
ON public.discount_codes FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
