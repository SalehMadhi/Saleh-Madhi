

# إصلاح جلب المشتركين الجدد

## المشكلة
الاستعلام الحالي يفلتر على الحالات `completed, completed_manual, approved` فقط، لكن الطلبات الجديدة/المجددة تأتي بحالة `renewal_completed` — وهذه غير مشمولة فتختفي من القائمة.

## الحل
في ملف `src/components/subscribers/SubscriberList.tsx` سطر 73، تعديل الفلتر ليشمل جميع الحالات المكتملة:

```typescript
.in('status', ['completed', 'completed_manual', 'renewal_completed'])
```

تغيير واحد فقط — إضافة `renewal_completed` وإزالة `approved` (لا يوجد طلبات بهذه الحالة).

