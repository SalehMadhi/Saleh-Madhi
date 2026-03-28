

# إرسال رسالة المعلومات تلقائياً عبر كرازون (من رقم المتجر)

## المشكلة الحالية
زر "أرسل المعلومات" يفتح رابط واتساب ويب — أي يرسل الرسالة من رقم المستخدم الشخصي وليس من رقم المتجر. المطلوب أن تُرسل الرسالة تلقائياً من رقم المتجر عبر Karzoun API.

## الحل

### 1. إنشاء Edge Function جديدة: `send-subscriber-info`
- تستقبل: `phone` + `name` + `username` + `password`
- تبني رسالة المعلومات بنفس القالب العربي الموجود في `buildWhatsAppMessage`
- ترسلها عبر `sendKarzounWhatsApp` (الدالة الموجودة في `_shared/iptv-provision.ts`)
- تستخدم KARZOUN_APP_KEY و KARZOUN_AUTH_KEY من الـ secrets
- ترجع `{ success: true }` أو خطأ

### 2. تعديل `SubscriberList.tsx`
- زر "أرسل المعلومات" يتحول من رابط `<a>` إلى `<button>`
- عند الضغط: يستدعي `supabase.functions.invoke('send-subscriber-info', { body: {...} })`
- يظهر حالة تحميل (spinner) أثناء الإرسال
- عند النجاح: toast "تم إرسال المعلومات بنجاح"
- عند الفشل: toast "فشل إرسال الرسالة"

### الملفات المتأثرة

| الملف | التغيير |
|-------|---------|
| `supabase/functions/send-subscriber-info/index.ts` | **جديد** — Edge Function للإرسال عبر كرازون |
| `src/components/subscribers/SubscriberList.tsx` | تحويل زر "أرسل المعلومات" لاستدعاء الـ Edge Function |

