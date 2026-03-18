-- Create broadcasters table to store channel names and logos
CREATE TABLE public.broadcasters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  logo_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.broadcasters ENABLE ROW LEVEL SECURITY;

-- Public can read
CREATE POLICY "Public can read broadcasters" ON public.broadcasters
  FOR SELECT TO anon, authenticated USING (true);

-- Service role full access
CREATE POLICY "Service role full access on broadcasters" ON public.broadcasters
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Admins can manage broadcasters
CREATE POLICY "Admins can manage broadcasters" ON public.broadcasters
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Create storage bucket for broadcaster logos
INSERT INTO storage.buckets (id, name, public) VALUES ('broadcaster-logos', 'broadcaster-logos', true);

-- Storage policies for broadcaster logos
CREATE POLICY "Public can view broadcaster logos" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'broadcaster-logos');

CREATE POLICY "Admins can upload broadcaster logos" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'broadcaster-logos');

CREATE POLICY "Admins can update broadcaster logos" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'broadcaster-logos');

CREATE POLICY "Admins can delete broadcaster logos" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'broadcaster-logos');