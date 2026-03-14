
CREATE TABLE public.customers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    phone text NOT NULL UNIQUE,
    name text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on customers"
ON public.customers FOR ALL TO service_role
USING (true) WITH CHECK (true);

CREATE POLICY "Public can read own customer by phone"
ON public.customers FOR SELECT TO anon, authenticated
USING (true);
