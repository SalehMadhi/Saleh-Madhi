

# إصلاح: جلب بيانات Host وبيانات IPTV في صفحة حسابي

## المشكلة
في `orders-api/index.ts`، الاستعلام `my_orders` (سطر 319) لا يجلب حقول IPTV من جدول الطلبات:

```
.select("id, order_number, product_name, amount, duration_months, status, created_at, plan_id, subscription_id, customer_name")
```

بينما الكود في الأسفل (سطر 364-367) يحاول استخدام `o.iptv_username`, `o.iptv_password`, `o.m3u_url`, `o.iptv_host`, `o.order_type` — وهذه كلها `undefined` لأنها لم تُجلب.

## الحل
تعديل سطر واحد في `supabase/functions/orders-api/index.ts`:

إضافة الحقول المفقودة إلى select في action `my_orders`:
```
iptv_username, iptv_password, iptv_host, m3u_url, order_type
```

هذا سيجعل بيانات الاشتراك (Username, Password, Host, M3U) تظهر بشكل صحيح في صفحة "حسابي".

## الملفات المتأثرة
1. `supabase/functions/orders-api/index.ts` — إضافة الحقول المفقودة للاستعلام

