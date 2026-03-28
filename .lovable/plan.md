

# تعديلات رمز الريال السعودي + ربط سلة المشتريات

## المشكلة
1. رمز الريال السعودي (SAR logo) لونه أسود فلا يظهر على الخلفيات الداكنة في الموقع
2. في صفحة الدفع، رابط "سلة المشتريات" في الأعلى لا ينقل إلى صفحة السلة

## الحل

### 1. تعديل لون رمز الريال — إضافة `filter: brightness(0) invert(1)` في الصفحات الداكنة

**الملفات المتأثرة:**
- `src/pages/CartPage.tsx` — إضافة `brightness(0) invert(1)` لكل `sarLogo`
- `src/pages/PricingPage.tsx` — نفس الشيء
- `src/components/store/StorePage.tsx` — نفس الشيء
- `src/components/store/StoreLayout.tsx` — نفس الشيء (السلة في الهيدر)
- `src/pages/RenewPage.tsx` — نفس الشيء

**استثناء:** `src/pages/CheckoutPage.tsx` — يبقى أسود لأن خلفية صفحة الدفع بيضاء

### 2. ربط "سلة المشتريات" في صفحة الدفع بصفحة `/cart`

في `CheckoutPage.tsx` سطر 283، الرابط موجود بالفعل كـ `onClick={() => navigate('/')}` — سيتم تغييره إلى `navigate('/cart')`.

