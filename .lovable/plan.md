# خطة تنفيذ ميزة التجديد اليدوي من صفحة المشتركين

## ملخص

إضافة زر "تجديد" على كل بطاقة مشترك في صفحة `/subscribers`، يفتح نافذة لاختيار المدة ثم يتصل مباشرة بسيرفر Neo 4K للتجديد بدون طلب جديد أو دفع.

## الخطوات

### 1. إنشاء Edge Function جديدة: `admin-renew-subscription`

ملف: `supabase/functions/admin-renew-subscription/index.ts`

- تستقبل: `username`, `password`, `duration_days`, `order_id` (اختياري), `salla_order_number` (اختياري)
- تستخدم نفس منطق `renewIptvUser` من `_shared/iptv-provision.ts` + `getDeviceInfo` من `execute-renewal`
- الخطوات:
  1. استدعاء `device_info` للحصول على تاريخ الانتهاء الحالي
  2. استدعاء `renew` API على Neo 4K مباشرة
  3. استدعاء `device_info` مرة ثانية للتحقق
  4. تحديث جدول `subscriptions` بتاريخ الانتهاء الجديد
  5. تحديث جدول `orders` (إن وُجد `order_id`)
  6. تسجيل العملية في جدول `renewals` الجديد
- ترجع: `{ success, new_expires_at, old_expires_at, message }`

**سبب عدم استخراج `renewalService.ts` في الفرونت**: المنطق الفعلي كله في Edge Functions (سيرفر)، والفرونت لا يستدعي Neo 4K مباشرة. لذلك الحل الأنسب هو Edge Function مخصصة تُستدعى من الفرونت عبر `supabase.functions.invoke`.

### 2. إنشاء جدول `renewals` (Migration)

```sql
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

-- RLS: service_role only
ALTER TABLE renewals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role only on renewals" ON renewals FOR ALL TO service_role USING (true) WITH CHECK (true);
```

ملاحظة: لن نستخدم `customer_id` لأن النظام الحالي لا يربط المشتركين عبر `customers.id` في هذا السياق — سنستخدم `iptv_username` كمعرف.

### 3. تعديل `SubscriberList.tsx`

**أ) إضافة زر "تجديد"** بجانب زري واتساب وإرسال المعلومات:

```
[ 💬 واتساب ]  [ 📤 أرسل المعلومات ]  [ 🔄 تجديد ]
```

**ب) إضافة حالة للمودال:**

- `renewTarget`: المشترك المحدد للتجديد (أو null)
- `renewDuration`: المدة المختارة (30/90/180/365)
- `sallaOrderNumber`: رقم طلب سلة الاختياري
- `renewLoading`: حالة التحميل
- `renewError`: رسالة الخطأ

**ج) مكون المودال (داخل نفس الملف أو مكون فرعي):**

- عرض: اسم العميل، اليوزر، تاريخ الانتهاء الحالي
- حقل رقم طلب سلة (اختياري)
- اختيار المدة: radio buttons (شهر / 3 أشهر / 6 أشهر / سنة)
- زر "تجديد" معطل حتى اختيار المدة
- RTL، min-h 44px لجميع الأزرار

**د) عند التأكيد:**

1. استدعاء `supabase.functions.invoke('admin-renew-subscription', { body: {...} })`
2. عند النجاح: تحديث `subscribers` state مباشرة (تاريخ انتهاء جديد)، إغلاق المودال، toast نجاح
3. عند الفشل: عرض الخطأ داخل المودال، إعادة تفعيل الزر

### 4. عدم تعديل صفحة "حسابي"

صفحة "حسابي" تستخدم `execute-renewal` Edge Function عبر مسار مختلف (يتطلب order_id ودفع). لن نغير شيئاً فيها.

---

## التفاصيل التقنية

**Edge Function `admin-renew-subscription`:**

- تستورد من `_shared/iptv-provision.ts`: `iptvCall` logic (ستُنسخ محلياً لأن الدالة ليست مُصدَّرة)
- تحوّل `duration_days` إلى `sub` parameter (1/3/6/12)
- CORS headers مطلوبة
- `verify_jwt = false` (افتراضي)

**تحديث الحالة المحلية بعد النجاح:**

- تعديل `expires_at` في مصفوفة `subscribers` للمشترك المعني
- بدون إعادة تحميل الصفحة

&nbsp;

بعد الانتهاء، إذا أمكن اجعل الكود المنسوخ مُصدَّراً من مكان واحد لتسهيل الصيانة مستقبلاً.