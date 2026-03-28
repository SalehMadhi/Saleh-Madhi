

# إصلاح مشاكل لوحة التحكم: فقدان الجلسة والبطء

## المشكلة الأولى: تسجيل الخروج عند تحديث الصفحة

**السبب الجذري:** في `AdminPage.tsx` السطر 70-83، يوجد Race Condition:

```text
1. onAuthStateChange يُسجّل أولاً
2. Supabase يُطلق حدث INITIAL_SESSION مع session = null (قبل استعادة الجلسة من التخزين)
3. الكود يضع authState = 'login' فوراً
4. بعدها getSession يجد الجلسة لكن الشاشة انتقلت للـ login بالفعل
```

**الحل:** إعادة كتابة منطق التحقق من الجلسة بحيث يتم استدعاء `getSession()` أولاً ثم `onAuthStateChange` — مع تجاهل حدث `INITIAL_SESSION` لأن `getSession` يغطيه:

```typescript
useEffect(() => {
  let mounted = true;
  
  // 1. Check existing session first
  supabase.auth.getSession().then(async ({ data: { session } }) => {
    if (!mounted) return;
    if (session?.user) {
      const { data } = await supabase.from('user_roles')
        .select('role').eq('user_id', session.user.id).eq('role', 'admin');
      if (mounted) {
        setIsAdmin(data && data.length > 0);
        setAuthState('authenticated');
      }
    } else {
      if (mounted) setAuthState('login');
    }
  });

  // 2. Listen for subsequent changes (ignore INITIAL_SESSION)
  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    async (event, session) => {
      if (event === 'INITIAL_SESSION') return; // Already handled above
      if (!mounted) return;
      if (session?.user) {
        const { data } = await supabase.from('user_roles')
          .select('role').eq('user_id', session.user.id).eq('role', 'admin');
        if (mounted) {
          setIsAdmin(data && data.length > 0);
          setAuthState('authenticated');
        }
      } else {
        if (mounted) { setAuthState('login'); setIsAdmin(false); }
      }
    }
  );

  return () => { mounted = false; subscription.unsubscribe(); };
}, []);
```

## المشكلة الثانية: بطء عام في فتح الصفحات

**السبب:** `AuthContext` يقوم بـ auto-login عبر Edge Function (`default-creds`) عند كل تحميل للتطبيق حتى لو المستخدم لا يحتاج محتوى IPTV. هذا يُبطئ التحميل الأولي لكل صفحة.

**الحل:** جعل auto-login يعمل فقط عند الحاجة — أي في الصفحات التي تحتاج بيانات IPTV (القنوات، الأفلام، المسلسلات). إضافة خاصية `lazy` بحيث لا يُستدعى auto-login فوراً بل يتم تشغيله عند أول طلب للبيانات.

## المشكلة الثالثة: بطء لوحة التحكم

**السبب:** عند فتح لوحة التحكم، يتم تحميل التبويب الأول (الطلبات) الذي يجلب بيانات كثيرة. بالإضافة لذلك، `getToken()` في `shared.tsx` يستدعي `getSession()` مع كل API call (وهي عملية async).

**الحل:**
1. تخزين التوكن مؤقتاً في `getToken()` بدلاً من استدعاء `getSession()` كل مرة
2. تحسين `AdminOrders` بتأخير تحميل البيانات الثقيلة

---

## الملفات المعدّلة

| الملف | التغيير |
|-------|---------|
| `src/pages/AdminPage.tsx` | إصلاح Race Condition في منطق الجلسة |
| `src/contexts/AuthContext.tsx` | جعل auto-login كسول (lazy) — لا يعمل حتى يُطلب |
| `src/components/admin/shared.tsx` | تخزين مؤقت للتوكن في `getToken()` |

