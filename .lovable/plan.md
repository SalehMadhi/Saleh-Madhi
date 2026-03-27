

# تجميع الاشتراكات بنفس اسم المستخدم في صفحة حسابي

## المشكلة
عند استيراد البيانات من Excel، تم إنشاء اشتراكات مكررة لنفس اسم المستخدم (username). هذا يجعل صفحة "حسابي" مزدحمة باشتراكات متكررة بنفس البيانات.

## الحل
تجميع الطلبات التي تحمل نفس `iptv_username` في بطاقة واحدة، مع عرض سجل زمني (Timeline) لكل عمليات التجديد أسفل بيانات الاشتراك.

## كيف سيبدو للعميل

```text
┌──────────────────────────────────┐
│ 🟢  الباقة الشاملة              │
│     مفعّل  #ORD-00123  39﷼      │
├──────────────────────────────────┤
│  Username: user123               │
│  Password: pass456               │
│  MyHost: http://supr4k.org       │
│  M3U: http://...                 │
│                                  │
│  تاريخ البدء: 01/01/2026        │
│  تاريخ الانتهاء: 01/03/2026     │
│  [══════ العد التنازلي ══════]   │
│                                  │
│  [ تمديد الاشتراك ]             │
│                                  │
│  ── سجل الاشتراك ──             │
│  🔄 تجديد - #ORD-00456 - 15/02  │
│  🆕 اشتراك جديد - #ORD-00123   │
│     01/01/2026                   │
└──────────────────────────────────┘
```

## التغييرات

### 1. Backend — `orders-api/index.ts` (action: `my_orders`)
- بعد جلب الطلبات وإثرائها، تجميعها حسب `iptv_username`
- لكل مجموعة: اختيار الطلب الأحدث (أو الذي اشتراكه لم ينتهِ) كطلب رئيسي
- إضافة حقل `history` يحتوي على قائمة بجميع الطلبات المرتبطة بنفس الـ username (رقم الطلب، التاريخ، النوع، المبلغ)
- الطلبات بدون `iptv_username` تبقى كما هي (مثل الطلبات المعلقة)

### 2. Frontend — `MyAccountPage.content.tsx`
- تحديث `Order` interface لإضافة `history` array
- إضافة قسم "سجل الاشتراك" أسفل بيانات الاشتراك يعرض:
  - أيقونة (🆕 جديد / 🔄 تجديد)
  - رقم الطلب
  - التاريخ
  - المبلغ
- ترتيب السجل من الأحدث للأقدم

## التفاصيل التقنية

**تجميع Backend (pseudo-code):**
```typescript
// Group by iptv_username
const grouped = {};
enriched.forEach(order => {
  const key = order.iptv_username || order.id; // ungrouped if no username
  if (!grouped[key]) grouped[key] = [];
  grouped[key].push(order);
});

// Pick primary (latest non-expired, or latest overall)
const result = Object.values(grouped).map(orders => {
  const primary = orders.find(o => !o.is_expired) || orders[0];
  primary.history = orders.map(o => ({
    order_number: o.order_number,
    order_type: o.order_type,
    created_at: o.created_at,
    amount: o.amount,
    status: o.status,
  }));
  return primary;
});
```

## الملفات المتأثرة
- `supabase/functions/orders-api/index.ts` — تجميع الطلبات بنفس username
- `src/pages/MyAccountPage.content.tsx` — عرض سجل الاشتراك في البطاقة

