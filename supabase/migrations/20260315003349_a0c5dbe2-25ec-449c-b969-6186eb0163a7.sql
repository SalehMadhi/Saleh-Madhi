
-- Add customer_id column with auto-generated sequential ID
CREATE SEQUENCE IF NOT EXISTS customer_id_seq START WITH 1;

ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS customer_id TEXT UNIQUE;

-- Function to generate customer_id
CREATE OR REPLACE FUNCTION public.generate_customer_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.customer_id IS NULL THEN
    NEW.customer_id := 'CUST-' || LPAD(nextval('customer_id_seq')::TEXT, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger to auto-generate customer_id on insert
CREATE TRIGGER trg_generate_customer_id
BEFORE INSERT ON public.customers
FOR EACH ROW
EXECUTE FUNCTION public.generate_customer_id();

-- Backfill existing customers
UPDATE public.customers
SET customer_id = 'CUST-' || LPAD(nextval('customer_id_seq')::TEXT, 5, '0')
WHERE customer_id IS NULL;

-- Make it NOT NULL after backfill
ALTER TABLE public.customers ALTER COLUMN customer_id SET NOT NULL;
