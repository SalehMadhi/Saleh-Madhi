
-- Add auto_approve column to admin_settings (separate from auto_activate for backward compat)
ALTER TABLE public.admin_settings ADD COLUMN IF NOT EXISTS auto_approve boolean NOT NULL DEFAULT false;
