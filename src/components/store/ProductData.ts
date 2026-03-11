export const product = {
  sku: 'flixpro-std',
  name: 'اشتراك فليكس برو IPTV تفعيل فوري جهازين – متوافق مع Android TV وSmart TV وiOS وWindows',
  shortTitle: 'فليكس برو — اشتراك IPTV',
  shortDescription: 'سيرفر أجنبي بثبات عالي، مكتبة ضخمة، تفعيل فوري ودعم عربي 24/7. تشتغل على التلفزيون والجوال والكمبيوتر. جودة حتى 4K.',
  heroSubline: 'بث مستقر 100% — مكتبة ضخمة من الأفلام والمسلسلات والقنوات الرياضية — تفعيل فوري ودعم عربي.',
  features: [
    '+14,600 قناة عربية وعالمية',
    'أكثر من 63,000 فيلم',
    'أكثر من 14,000 مسلسل',
    'جودة حتى 4K',
    'تفعيل فوري خلال دقائق',
    'دعم عربي 24/7',
  ],
  fullDescription: [
    'سيرفر أجنبي قوي مدعوم بالعربية بالكامل (قنوات + ترجمة + محتوى).',
    'المحتوى: +14,600 قناة (عربية وعالمية)، أكثر من 63,000 فيلم، أكثر من 14,000 مسلسل — مكتبة محدثة يومياً.',
    'جودة ودعم: بث مستقر بدون تقطيع، دعم حتى 4K، السيرفر مصمّم لتحمل الضغط وقت المباريات.',
    'التوافق: شاشات ذكية، جوال (Android/iOS)، كمبيوتر، أجهزة IPTV.',
    'مميزات إضافية، تحديثات يومية، ترجمة عربية للأفلام والمسلسلات.',
  ],
  quickPoints: [
    { icon: 'zap', text: 'تفعيل سريع بعد الشراء' },
    { icon: 'headset', text: 'دعم عربي 24/7' },
    { icon: 'layout', text: 'واجهة استخدام سهلة' },
    { icon: 'monitor', text: 'متوافق مع Android TV وSmart TV وiOS وWindows' },
    { icon: 'tv', text: 'أكثر من 14,600 قناة + مكتبة أفلام ومسلسلات ضخمة' },
    { icon: 'hd', text: 'بث حتى 4K وخوادم مصممة لوقت المباريات' },
  ],
};

export interface Variant {
  id: string;
  label: string;
  price: number;
  duration: string;
  devices: string;
  badge?: string;
}

export interface Variant {
  id: string;
  label: string;
  price: number;
  duration: string;
  devices: string;
  badge?: string;
  paymentUrl: string;
}

export const variants: Variant[] = [
  { id: 'monthly', label: 'شهر واحد', price: 39, duration: '1 شهر', devices: '1 جهاز', paymentUrl: 'https://suprksa.com/payment/p837243131' },
  { id: 'quarterly', label: '3 أشهر', price: 79, duration: '3 أشهر', devices: '1 جهاز', badge: 'الأكثر مبيعاً', paymentUrl: 'https://suprksa.com/payment/p970207427' },
  { id: 'semi', label: '6 أشهر', price: 99, duration: '6 أشهر', devices: '1 جهاز', paymentUrl: 'https://suprksa.com/payment/p709465573' },
  { id: 'yearly', label: 'سنة', price: 149, duration: '12 شهر', devices: '2 جهاز', badge: 'الأكثر توفيراً', paymentUrl: 'https://suprksa.com/payment/p958210135' },
];

export const paymentMethods = ['mada', 'Visa', 'Mastercard', 'STC Pay', 'Apple Pay', 'PayPal', 'Tabby', 'Tamara'];

export const faqs = [
  { q: 'هل يعمل على شاشة Smart TV؟', a: 'نعم، يعمل على Android TV، Samsung، LG وغيرها. خطوات التثبيت والتفعيل موجودة في دليل التثبيت.' },
  { q: 'ما مدة التفعيل؟', a: 'التفعيل فوري خلال دقائق بعد تأكيد الدفع.' },
  { q: 'كم عدد القنوات المتوفرة؟', a: 'أكثر من 14,600 قناة عربية وعالمية، بالإضافة لأكثر من 63,000 فيلم و14,000 مسلسل.' },
  { q: 'ما اللغات المتوفرة؟', a: 'المحتوى متوفر بالعربية والإنجليزية والفرنسية والتركية وغيرها. الأفلام والمسلسلات مترجمة للعربية.' },
  { q: 'ما طرق الدفع المتاحة؟', a: 'ندعم مدى، بطاقات الائتمان (Visa/Mastercard)، Apple Pay، STC Pay، PayPal، وخيارات التقسيط عبر Tabby وTamara.' },
  { q: 'كيف يتم التفعيل؟', a: 'بعد الدفع ستصلك بيانات الاشتراك عبر البريد الإلكتروني والواتساب مع خطوات التفعيل.' },
  { q: 'ما سياسة الاسترداد؟', a: 'الاشتراكات الرقمية غير قابلة للاسترداد بعد التفعيل. ننصح بتجربة الباقة الشهرية أولاً. في حال وجود مشكلة تقنية، فريق الدعم جاهز لمساعدتك.' },
];

export const reviews = [
  { name: 'أحمد م.', text: 'بث مستقر حتى في أوقات المباريات. ممتاز جداً!', rating: 5 },
  { name: 'سارة ع.', text: 'التفعيل كان فوري والدعم ممتاز. مكتبة الأفلام ضخمة.', rating: 5 },
  { name: 'خالد ر.', text: 'أفضل اشتراك IPTV جربته. الجودة عالية والسعر مناسب.', rating: 5 },
  { name: 'وليد القريشي', text: 'تم تجربة السيرفر الأجنبي وتقييمي له ممتاز جداً.', rating: 5 },
  { name: 'خالد', text: 'ممتاز، ألف شكر.', rating: 5 },
  { name: 'محمد الفريجي', text: 'ممتازة.', rating: 5 },
  { name: 'Ibrahim Al-Atebi', text: 'ممتاز جداً. 👍', rating: 5 },
  { name: 'غازي الجهني', text: 'تجربة ممتازة!', rating: 5 },
];
