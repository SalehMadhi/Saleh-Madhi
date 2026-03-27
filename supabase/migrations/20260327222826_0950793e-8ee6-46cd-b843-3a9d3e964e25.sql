CREATE TABLE public.tabby_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL,
  tabby_payment_id TEXT UNIQUE,
  tabby_session_id TEXT,
  status TEXT DEFAULT 'CREATED',
  amount TEXT NOT NULL,
  currency TEXT DEFAULT 'SAR',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_tabby_payments_order ON public.tabby_payments(order_id);
CREATE INDEX idx_tabby_payments_tabby_id ON public.tabby_payments(tabby_payment_id);

ALTER TABLE public.tabby_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on tabby_payments"
  ON public.tabby_payments FOR ALL TO service_role
  USING (true) WITH CHECK (true);