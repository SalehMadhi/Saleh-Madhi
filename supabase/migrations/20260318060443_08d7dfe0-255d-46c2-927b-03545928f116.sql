
CREATE TABLE public.tweet_templates (
  id text PRIMARY KEY,
  label text NOT NULL,
  template text NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.tweet_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on tweet_templates" ON public.tweet_templates FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Public can read tweet_templates" ON public.tweet_templates FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins can manage tweet_templates" ON public.tweet_templates FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.tweet_templates (id, label, template) VALUES
('daily_matches', 'مباريات اليوم', E'⚽ مباريات اليوم\n{DATE}\n━━━━━━━━━━━━━━\n{MATCHES}\n━━━━━━━━━━━━━━\n📺 شاهدها بجودة 4K على فليكس برو\n✅ اشترك من 39 ريال فقط\nhttps://supr4k.com/pricing'),
('single_match', 'مباراة معينة', E'⚽ مباراة اليوم\n\n{LEAGUE}\n\n{HOME} ⚔️ {AWAY}\n🕐 {TIME} بتوقيت الرياض\n\n📺 شاهدها بجودة 4K على فليكس برو\nhttps://supr4k.com/pricing'),
('lineup', 'تشكيلة', E'📋 تشكيلة {TEAM}\n{LEAGUE}\n\n{LINEUP}\n\n📺 تابع المباراة على فليكس برو\nhttps://supr4k.com/pricing'),
('promotion', 'عرض الباقات', E'📺 فليكس برو — اشتراكات IPTV\n\n✅ أكثر من 14,000 قناة\n🎬 62,000 فيلم ومسلسل\n📡 جودة 4K بدون تقطيع\n💬 دعم عربي 100%\n\n🔗 اشترك من 39 ريال فقط\nhttps://supr4k.com/pricing'),
('league_matches', 'مباريات دوري', E'⚽ مباريات {LEAGUE} اليوم\n📅 {DATE}\n━━━━━━━━━━━━━━\n{MATCHES}\n━━━━━━━━━━━━━━\n📺 شاهدها على فليكس برو\nhttps://supr4k.com/pricing');
