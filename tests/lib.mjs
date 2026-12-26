// أدوات مشتركة لفحوص المتصفح. كل ملف فحص يعمل مستقلًا على العنوان الموجود في TEST_ORIGIN (يحدده run.mjs).
import puppeteer from 'puppeteer-core';

export const origin = process.env.TEST_ORIGIN ?? 'http://localhost:4321';
export const browser = await puppeteer.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function ok(name, passed, detail = '') {
  if (!passed) process.exitCode = 1;
  console.log(passed ? 'PASS' : 'FAIL', name, detail);
}

/** المقاسات المعتمدة: [العرض، الارتفاع، كثافة الشاشة] */
export const SIZES = {
  320: [320, 568, 2],
  360: [360, 640, 2],
  390: [390, 844, 2],
  430: [430, 932, 2],
  768: [768, 1024, 1],
  820: [820, 1180, 1],
  844: [844, 390, 1],
  1024: [1024, 768, 1],
  1280: [1280, 800, 1],
  1440: [1440, 900, 1],
  1920: [1920, 1080, 1],
  2560: [2560, 1440, 1],
};

/** صفحة في context مستقل. size: مفتاح من SIZES أو [عرض، ارتفاع]. before: يعمل قبل التحميل. */
export async function open(size, { url = '/', before, js = true, reduce = false, touch = false } = {}) {
  const [width, height, deviceScaleFactor = 1] = SIZES[size] ?? size;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warn') page.errors.push(`${message.text()} ${message.location().url ?? ''}`);
  });
  await page.setViewport({ width, height, deviceScaleFactor, isMobile: touch, hasTouch: touch });
  await page.setJavaScriptEnabled(js);
  if (reduce) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (before) await before(page);
  await page.goto(origin + url, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  return page;
}

export const close = (page) => page.browserContext().close();

/** تخزين المتصفح مقفول، كما في بعض أوضاع التصفح الخاص */
export const lockStorage = (page) =>
  page.evaluateOnNewDocument(() => {
    for (const key of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, key, {
        get() {
          throw new DOMException('locked', 'SecurityError');
        },
      });
  });
