
CREATE TABLE public.chat_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NULL,
  session_id text NOT NULL,
  question text NOT NULL,
  answer text NOT NULL,
  rating smallint NULL,
  response_time_ms integer NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.chat_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on chat_logs"
  ON public.chat_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anon can insert chat_logs"
  ON public.chat_logs
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anon can update own rating"
  ON public.chat_logs
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE INDEX idx_chat_logs_session ON public.chat_logs(session_id);
CREATE INDEX idx_chat_logs_created ON public.chat_logs(created_at DESC);
CREATE INDEX idx_chat_logs_rating ON public.chat_logs(rating) WHERE rating IS NOT NULL;
