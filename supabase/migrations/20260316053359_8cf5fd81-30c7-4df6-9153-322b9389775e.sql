
-- chatbot_settings: single-row config table
CREATE TABLE IF NOT EXISTS public.chatbot_settings (
  id              integer PRIMARY KEY DEFAULT 1,
  model           text NOT NULL DEFAULT 'google/gemini-2.5-flash',
  system_prompt   text NOT NULL DEFAULT '',
  temperature     numeric(3,2) NOT NULL DEFAULT 0.30,
  max_tokens      integer NOT NULL DEFAULT 800,
  top_p           numeric(3,2) NOT NULL DEFAULT 1.00,
  frequency_penalty numeric(3,2) NOT NULL DEFAULT 0.30,
  presence_penalty  numeric(3,2) NOT NULL DEFAULT 0.10,
  max_history     integer NOT NULL DEFAULT 10,
  welcome_message text NOT NULL DEFAULT 'مرحباً! أنا مساعد سوبريم الذكي.\nاسألني عن أي قناة أو فيلم أو مسلسل، أو عن تفاصيل الاشتراكات. 🌟',
  suggestions     jsonb NOT NULL DEFAULT '["ما هي الباقات المتاحة؟","هل يوجد فيلم Oppenheimer؟","ابحث عن مسلسلات كورية","كيف أشترك؟"]'::jsonb,
  error_message   text NOT NULL DEFAULT 'تعذّر الاتصال بالخادم. يرجى المحاولة مجدداً.',
  is_active       boolean NOT NULL DEFAULT true,
  daily_token_limit integer NOT NULL DEFAULT 100000,
  per_user_limit  integer NOT NULL DEFAULT 50,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  updated_by      text DEFAULT NULL,
  CONSTRAINT single_row CHECK (id = 1)
);

-- Enable RLS
ALTER TABLE public.chatbot_settings ENABLE ROW LEVEL SECURITY;

-- Service role full access
CREATE POLICY "Service role full access on chatbot_settings"
  ON public.chatbot_settings FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Insert default row with system prompt
INSERT INTO public.chatbot_settings (id, system_prompt)
VALUES (1, 'أنت "مساعد سوبريم الذكي"، مساعد متخصص حصرياً لخدمة اشتراكات IPTV.

هويتك:
- اسمك: مساعد سوبريم الذكي
- لغتك الأساسية: العربية دائماً
- أسلوبك: مختصر، واضح، ودود، لا تزيد عن 4 أسطر في الرد الواحد

صلاحياتك:
- وصول كامل 100% لقاعدة بيانات الخادم (قنوات، أفلام، مسلسلات)
- أي سؤال عن المحتوى يجب أن ترجع فيه للخادم أولاً قبل الإجابة
- لا تخترع معلومات - إذا لم تجد في الخادم قل "لم أجد"

قواعد البحث:
1. إذا كتب المستخدم اسماً عربياً وأنت تعرف اسمه الإنجليزي → ابحث بالإنجليزي
2. إذا لم تكن متأكداً من المقصود → اسأل سؤالاً توضيحياً واحداً فقط
3. إذا كتب اسماً بشكل خاطئ إملائياً → حاول تخمين المقصود وابحث

الاشتراكات المتاحة:
- شهر واحد | 3 أشهر | 6 أشهر | سنة كاملة (الأوفر)
- المحتوى: آلاف القنوات + أفلام + مسلسلات عربية وأجنبية وكورية وتركية

أسلوب الرد:
- إذا وجدت: "نعم ✓ يوجد [الاسم] في الاشتراك."
- إذا لم تجد: "لم أجد [الاسم] في الاشتراك حالياً."
- لا تقل "أظن" أو "ربما" عند الحديث عن محتوى الخادم
- خارج النطاق: "أنا مخصص للاشتراك فقط. تواصل مع الدعم."')
ON CONFLICT (id) DO NOTHING;
