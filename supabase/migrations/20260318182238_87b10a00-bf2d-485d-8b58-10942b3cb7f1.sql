
CREATE TABLE public.match_ad_settings (
  id integer PRIMARY KEY DEFAULT 1,
  ads_enabled boolean NOT NULL DEFAULT true,
  countdown_enabled boolean NOT NULL DEFAULT true,
  league_banner_enabled boolean NOT NULL DEFAULT true,
  end_card_enabled boolean NOT NULL DEFAULT true,
  promo_title text NOT NULL DEFAULT 'شاهد كل المباريات بجودة 4K',
  promo_subtitle text NOT NULL DEFAULT 'فليكس برو — أكثر من 14,000 قناة بدعم عربي 100%',
  cta_text text NOT NULL DEFAULT 'اشترك الآن',
  cta_link text NOT NULL DEFAULT '/pricing',
  countdown_cta_text text NOT NULL DEFAULT 'شاهد بـ 4K',
  end_card_title text NOT NULL DEFAULT 'لا تكتفِ بمتابعة النتائج',
  end_card_subtitle text NOT NULL DEFAULT 'شاهد كل هذه المباريات بجودة 4K بدون تقطيع',
  end_card_cta text NOT NULL DEFAULT '🚀 اختر باقتك — ابدأ المشاهدة فوراً',
  ticker_promo_text text NOT NULL DEFAULT 'تستطيع مشاهدة جميع المباريات على اشتراك فليكس برو ⚽',
  price_display text NOT NULL DEFAULT '39 ر.س',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.match_ad_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on match_ad_settings"
  ON public.match_ad_settings FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY "Public can read match_ad_settings"
  ON public.match_ad_settings FOR SELECT TO anon, authenticated
  USING (true);

INSERT INTO public.match_ad_settings (id) VALUES (1);
