

# خطة تكامل Tabby (ادفع لاحقاً)

## ملخص
إضافة Tabby كوسيلة دفع "اشترِ الآن وادفع لاحقاً" في صفحتي الدفع (Checkout) والتجديد (Renew)، مع 3 دوال Edge Functions ومتابعة الحالة عبر جدول مخصص.

---

## المهام

### 1. حفظ مفاتيح Tabby كـ Secrets
- `TABBY_PUBLIC_KEY`
- `TABBY_SECRET_KEY`
- `TABBY_MERCHANT_CODE`

### 2. إنشاء جدول `tabby_payments`
Migration SQL:
- الجدول يحتوي على: `order_id`, `tabby_payment_id`, `tabby_session_id`, `status`, `amount`, `currency`, `created_at`, `updated_at`
- فهارس على `order_id` و `tabby_payment_id`
- RLS: service_role فقط

### 3. Edge Function: `tabby-create-session`
- نفس نمط `tamara-create-session` الموجود
- يستقبل بيانات الطلب من الفرونت
- ينشئ طلب بحالة `awaiting_payment` وطريقة دفع `tabby`
- يرسل طلب checkout لـ Tabby API (`https://api.tabby.sa/api/v2/checkout`)
- يحفظ في `tabby_payments`
- يُرجع `checkout_url` للتحويل
- يرسل إشعار واتساب للأدمن (نفس نمط تمارا)
- يدعم الطلبات الجديدة والتجديد

### 4. Edge Function: `tabby-webhook`
- يستقبل إشعارات Tabby عند تغيّر حالة الدفع
- عند `authorized`: يرسل طلب capture تلقائي ثم يُفعّل الطلب (provision أو renewal)
- عند `rejected`/`expired`/`closed`: يحذف أو يحدّث الطلب
- يسجل في `webhook_logs`
- يُرجع دائماً HTTP 200

### 5. Edge Function: `tabby-capture-payment`
- يُستدعى من الـ webhook أو من صفحة النجاح كـ fallback
- يتحقق من حالة الدفع عبر GET API
- يرسل capture request
- يحدّث `tabby_payments` و `orders`

### 6. تحديث صفحة Checkout
- إضافة `tabby` في قائمة الطرق المفعّلة (الشرط `isActive` في السطر 361)
- إضافة `handleTabbyCheckout` بنفس نمط `handleTamaraCheckout`
- إضافة معلومات Tabby عند اختيارها (نفس نمط قسم Tamara Info)
- إضافة زر الدفع في الـ fixed bottom CTA

### 7. تحديث صفحة Renew
- نفس التعديلات: تفعيل Tabby + handler + زر الدفع

### 8. تحديث PaymentResultPage
- دعم `method=tabby`: عند النجاح يستدعي `tabby-capture-payment` كـ fallback
- إضافة رسائل مخصصة لـ Tabby

### 9. إعدادات config.toml
- إضافة `verify_jwt = false` للدوال الثلاث الجديدة

---

## التفاصيل التقنية

**الملفات الجديدة:**
- `supabase/functions/tabby-create-session/index.ts`
- `supabase/functions/tabby-webhook/index.ts`
- `supabase/functions/tabby-capture-payment/index.ts`

**الملفات المعدّلة:**
- `src/pages/CheckoutPage.tsx` — إضافة tabby كطريقة دفع مفعّلة + handler
- `src/pages/RenewPage.tsx` — نفس التعديلات
- `src/pages/PaymentResultPage.tsx` — دعم tabby capture fallback
- `supabase/config.toml` — إضافة 3 دوال جديدة

**تدفق الدفع:**
```text
العميل يختار Tabby → tabby-create-session → redirect to Tabby checkout
→ العميل يُتم الدفع → Tabby webhook (authorized) → capture → provision/renewal
→ العميل يعود لصفحة النجاح (/payment/success?order_id=...)
```

