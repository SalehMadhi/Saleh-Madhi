

# إصلاح خطأ Service Worker: "Returned response is null"

## المشكلة
الخطأ في ملف `public/sw.js` — تحديداً في السطر 34. عندما يفشل `fetch` (مثلاً: لا يوجد إنترنت أو timeout)، يتم استدعاء `caches.match(event.request)` الذي قد يُرجع `undefined` إذا لم يكن الطلب موجوداً في الكاش. و `event.respondWith()` لا يقبل `undefined` — يجب أن يستلم `Response` صالحاً دائماً.

صفحة `/pricing` ليست ضمن `PRECACHE_URLS`، فعند فشل الشبكة لا يوجد لها نسخة مخزنة، فيرجع `null`/`undefined` → الخطأ.

## الحل
تعديل `sw.js` بحيث إذا لم يوجد شيء في الكاش، يُرجع Response فارغ بدلاً من `null`:

```javascript
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) =>
          cached || new Response('Offline', { status: 503, statusText: 'Service Unavailable' })
        )
      )
  );
});
```

## الملفات المعدّلة
- `public/sw.js` — إضافة fallback response عند عدم وجود الصفحة في الكاش

## ملاحظة
بعد النشر، قد يحتاج المستخدم لمسح كاش المتصفح أو إعادة تحميل الصفحة مرتين حتى يتم تحديث الـ Service Worker القديم.

