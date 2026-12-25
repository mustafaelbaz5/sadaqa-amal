# sadaqa-amal — صدقة جارية للدكتورة أمل

## التشغيل
```
npm install
npm run dev
```
ثم افتح http://localhost:4321

لو إصدار Node على جهازك أقدم من المطلوب، يستخدم الأمر نسخة مستقلة من `%LOCALAPPDATA%\Programs\node-v*` إن وُجدت، وإلا يعرض أمر التحديث.

للتوثيق ابدأ من `CLAUDE.md`، والمراحل في `docs/07-implementation-plan.md`.

| المجلد | المحتوى |
|---|---|
| `docs/` | التوثيق من 01 إلى 09 |
| `content/` | النصوص والبيانات، و`مراجعة_المحتوى.md` للمراجعة الشرعية |
| `src/` | كود الموقع: `pages/` الصفحات، `components/` أجزاؤها، `lib/` المنطق |
| `scripts/` | `check-content.mjs` لفحص سلامة المحتوى، و`astro.mjs` لتشغيل Astro |
| `assets/photos/` | الصورة المعتمدة. `previous/` للحفظ فقط ولا تُستخدم |
| `assets/design-reference/` | مرجع التصميم R01 |
| `cook/` | brief التصميم واللقطات المطلوبة |

فحص المحتوى: `node scripts/check-content.mjs`
