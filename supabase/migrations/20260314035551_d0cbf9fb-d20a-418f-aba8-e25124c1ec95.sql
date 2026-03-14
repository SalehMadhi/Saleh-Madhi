
-- Subscriptions table
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  username TEXT,
  password TEXT,
  host TEXT DEFAULT 'http://neo4kpro.me',
  m3u_link TEXT,
  package_name TEXT DEFAULT 'الباقة الشاملة',
  duration_months INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'pending', 'failed')),
  salla_order_id TEXT,
  salla_product_id TEXT,
  iptv_sub_id TEXT,
  activated_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Orders table for tracking all incoming orders
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  salla_order_id TEXT NOT NULL,
  salla_product_id TEXT,
  product_name TEXT,
  customer_phone TEXT NOT NULL,
  customer_name TEXT,
  amount NUMERIC,
  currency TEXT DEFAULT 'SAR',
  duration_months INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'retrying')),
  error_message TEXT,
  subscription_id UUID REFERENCES public.subscriptions(id),
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- OTP codes table
CREATE TABLE public.otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Admin alerts table
CREATE TABLE public.admin_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('low_credit', 'activation_failed', 'webhook_error', 'system')),
  message TEXT NOT NULL,
  details JSONB,
  resolved BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_subscriptions_phone ON public.subscriptions(phone);
CREATE INDEX idx_subscriptions_status ON public.subscriptions(status);
CREATE INDEX idx_orders_salla_order_id ON public.orders(salla_order_id);
CREATE INDEX idx_orders_phone ON public.orders(customer_phone);
CREATE INDEX idx_otp_codes_phone ON public.otp_codes(phone);
CREATE INDEX idx_otp_codes_expires ON public.otp_codes(expires_at);

-- RLS
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_alerts ENABLE ROW LEVEL SECURITY;

-- Service role policies (edge functions use service role)
CREATE POLICY "Service role full access on subscriptions" ON public.subscriptions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on orders" ON public.orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on otp_codes" ON public.otp_codes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on admin_alerts" ON public.admin_alerts FOR ALL USING (true) WITH CHECK (true);
