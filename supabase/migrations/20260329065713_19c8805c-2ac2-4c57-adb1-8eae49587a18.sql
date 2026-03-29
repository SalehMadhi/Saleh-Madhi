
CREATE TABLE IF NOT EXISTS renewals (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id            UUID,
  salla_order_number  TEXT,
  duration_days       INTEGER NOT NULL,
  old_end_date        TIMESTAMPTZ,
  new_end_date        TIMESTAMPTZ,
  renewed_by          TEXT DEFAULT 'admin_manual',
  iptv_username       TEXT,
  created_at          TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE renewals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role only on renewals" ON renewals FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_renewals_order ON renewals(order_id);
CREATE INDEX IF NOT EXISTS idx_renewals_username ON renewals(iptv_username);
