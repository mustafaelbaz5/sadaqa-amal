// يولّد public/og.jpg (صورة معاينة الرابط) وpublic/apple-touch-icon.png من صور الـhero وخطوط الموقع.
// الاستخدام: node scripts/build-og.mjs   (يحتاج Chrome المثبت على الجهاز)
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const root = new URL('../', import.meta.url);
const data = (path, type) => `data:${type};base64,${readFileSync(new URL(path, root)).toString('base64')}`;
const hero = (name) => data(`assets/photos/hero/${name}.avif`, 'image/avif');
const font = (family, weight, path) =>
  `@font-face { font-family: '${family}'; font-weight: ${weight}; src: url(${data(`node_modules/${path}`, 'font/woff2')}); }`;

// الخلفية والدكتورة بنفس الارتفاع والمحاذاة كما في Scene.astro، ولا شيء فوقها إلا الذوبان السفلي.
// الوجه والكلمات داخل المربع الأوسط (285 إلى 915): WhatsApp يقص الصورة مربعة كثيرًا.
const scene = `<!doctype html>
<html lang="ar" dir="rtl">
<style>
  ${font('Ruqaa', 700, '@fontsource/aref-ruqaa/files/aref-ruqaa-arabic-700-normal.woff2')}
  ${font('Readex', '160 700', '@fontsource-variable/readex-pro/files/readex-pro-arabic-wght-normal.woff2')}
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #071a30; color: #f6ebda; font-family: Readex; }
  img, .layer { position: absolute; }
  img { top: -10px; left: 150px; height: 680px; }
  .plate { width: ${(680 * 2600) / 1419}px; }
  .person { width: ${(680 * 1109) / 1419}px; }
  /* خلف الدكتورة: حافة الخلفية اليسرى تخرج من الليل، وظل خلف الكلمات */
  .veil { inset: 0; background:
    linear-gradient(to right, #071a30 150px, transparent 260px),
    radial-gradient(ellipse 370px 250px at 790px 390px, rgb(7 26 48 / 0.9) 45%, rgb(7 26 48 / 0.55) 72%, transparent); }
  .floor { inset: auto 0 0; height: 80px; background: linear-gradient(transparent, #071a30 93%); }
  .words { position: absolute; right: 305px; top: 222px; white-space: nowrap; text-shadow: 0 2px 12px rgb(3 12 28 / 0.95); }
  h1 { margin: 0 0 8px; font: 700 92px/1.35 Ruqaa; color: #e3b86c; }
  p { margin: 0; font-size: 29px; line-height: 1.8; }
  .name { display: block; font: 700 48px/1.6 Ruqaa; color: #fff4dd; }
  .after { display: block; }
</style>
<img class="plate" src="${hero('haram-wide-2600')}" alt="">
<div class="layer veil"></div>
<img class="person" src="${hero('person-1109')}" alt="">
<div class="layer floor"></div>
<div class="words">
  <h1>صدقة جارية</h1>
  <p>على روح الدكتورة <span class="name">أمل العوضي الديب،</span> <span class="after">رحمها الله</span></p>
</div>
</html>`;

const browser = await puppeteer.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();

  await page.setViewport({ width: 1200, height: 630 });
  await page.setContent(scene, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await Promise.all([...document.images].map((image) => image.decode()));
    await document.fonts.ready;
  });
  writeFileSync(new URL('public/og.jpg', root), await page.screenshot({ type: 'jpeg', quality: 88 }));

  // iOS يدوّر الأركان بنفسه، فنملأ المربع كله بلون الأيقونة
  await page.setViewport({ width: 180, height: 180 });
  await page.setContent(`<body style="margin:0;background:#071a30"><img width="180" height="180" src="${data('public/favicon.svg', 'image/svg+xml')}">`, {
    waitUntil: 'load',
  });
  writeFileSync(new URL('public/apple-touch-icon.png', root), await page.screenshot({ type: 'png' }));
} finally {
  await browser.close();
}

for (const file of ['public/og.jpg', 'public/apple-touch-icon.png'])
  console.log(file, `${Math.round(statSync(new URL(file, root)).size / 1024)} KB`);
