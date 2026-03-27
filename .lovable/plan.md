

# تحسين نظام استيراد العملاء والطلبات

## الوضع الحالي
النظام الحالي يعمل كالتالي عند رفع ملف Excel:
- يُنشئ العميل (أو يتجاهله إذا موجود)
- يُنشئ طلباً بحالة `completed_manual`
- يُنشئ اشتراكاً نشطاً `active` تلقائياً إذا وُجد User/Password
- **لا يوجد حماية من تكرار الطلبات** عند رفع نفس الملف مرتين

## المشاكل المحتملة
1. رفع نفس الملف مرتين → طلبات واشتراكات مكررة
2. لا يتم جلب بيانات السيرفر (Host, تاريخ الانتهاء) تلقائياً من IPTV API
3. لا يوجد تأكيد نهائي قبل بدء الاستيراد

## الخطة المقترحة

### 1. حماية من التكرار (Backend)
في `import_customers` action بالـ Edge Function:
- قبل إنشاء طلب جديد، التحقق إذا يوجد طلب بنفس `customer_phone` + `iptv_username` بحالة `completed_manual`
- إذا موجود → تخطي الصف وتسجيله كـ "مكرر" بدلاً من إنشاء طلب جديد
- إضافة عداد `skipped_duplicates` في نتيجة الاستيراد

### 2. جلب بيانات السيرفر تلقائياً (Backend)
- بعد قراءة User/Password من الملف، استدعاء `player_api` لجلب:
  - Host الفعلي
  - تاريخ الانتهاء الفعلي
  - حالة الاشتراك
- إذا فشل الاستعلام (مثلاً بيانات خاطئة) → تسجيل تحذير والمتابعة بالبيانات المُدخلة

### 3. إضافة تأكيد ملخص قبل الاستيراد (Frontend)
- عرض نافذة تأكيد تُظهر:
  - عدد العملاء الجدد vs الموجودين
  - عدد الطلبات التي ستُنشأ
  - تحذير واضح: "سيتم إنشاء اشتراكات نشطة لهؤلاء العملاء"

### 4. عرض نتيجة التكرارات (Frontend)
- إضافة خانة "مكرر" في نتيجة الاستيراد بلون برتقالي
- عرض الصفوف المتخطاة مع السبب

## الملفات المتأثرة
- `supabase/functions/admin-api/index.ts` — تعديل `import_customers` action (حماية التكرار + جلب بيانات السيرفر)
- `src/components/admin/AdminImport.tsx` — إضافة تأكيد + عرض التكرارات

## التفاصيل التقنية

**فحص التكرار (SQL)**:
```sql
SELECT id FROM orders 
WHERE customer_phone = $phone 
  AND iptv_username = $username 
  AND status = 'completed_manual'
LIMIT 1
```

**جلب بيانات السيرفر (IPTV API)**:
```
GET http://supr4k.org/player_api.php?username=XXX&password=YYY
→ user_info.exp_date, server_info.url, server_info.port
```

**عداد جديد في الاستجابة**:
```json
{
  "new_customers": 5,
  "existing_customers": 3,
  "orders_added": 5,
  "skipped_duplicates": 3,
  "errors": []
}
```

