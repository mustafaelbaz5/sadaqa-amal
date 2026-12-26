# 06 — القرارات التقنية (تفويض)

- **Node:** 22.24.0. ‏Astro 7.5.3 يتطلب 22.23.4 أو أحدث. أوامر npm تمر عبر `scripts/astro.mjs` الذي يختار إصدارًا مناسبًا من الجهاز.
- **Framework:** Astro 7.5.3 + TypeScript 6.0.3 (‏`@astrojs/check` 0.9.12 لا يدعم TypeScript 7).
- **التفاعل:** TypeScript مباشر في custom elements صغيرة، بلا React (T-08).
- **Styling:** Tailwind CSS 4.3.5. الخطوط والألوان في docs/09.
- **الحركة:** CSS وWeb Animations API، بلا مكتبة animation.
- **المشغّل:** ثابت أسفل الشاشة ويستمر بين الصفحات (Astro ClientRouter مع `transition:persist`).
- **البيانات:** JSON تُقرأ وقت الـbuild؛ صفحة لكل سورة؛ فهرس البحث يُحمّل عند الطلب. لا يُرسل `quran-hafs.json` كاملًا للمتصفح (1.6MB، ونحو 330KB بعد gzip).
- **سلامة المحتوى:** `scripts/check-content.mjs` يعمل قبل كل build ويوقفه عند أي تغيير. بعد تعديل مقصود ومراجَع: `node scripts/check-content.mjs --update`.
- **الصورة:** طبقتا `dr-amal-person.png` (1109×1419) و`haram-plate.webp` (2700×1419)، ويُنتج منهما Astro نسخ AVIF/WebP. التفاصيل في docs/09.
- **الاستضافة:** Cloudflare Pages (مجانية) ورفع من GitHub. بديل: الاستضافة الحالية إن وجدت (الملفات static).
- **بلا:** متغيرات سرية، مفاتيح API، Analytics، Cookies.
- **ميزانية الأداء للرئيسية:** JavaScript حتى 60KB بعد الضغط، وأول تحميل حتى 400KB، وLCP أقل من 2.5 ثانية على 4G، وCLS أقل من 0.1. أهداف تُقاس في المرحلة 7.
- **جودة:** موبايل أولًا، RTL، خط قابل للتكبير، تباين واضح، صور مضغوطة، لا تشغيل صوت تلقائي.
