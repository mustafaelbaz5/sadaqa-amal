// معرض الذكريات. الحالة المتوقعة من عدد الصور في المصدر: أقل من اثنتين تعني صفحة مخفية، وإلا معرض كامل.
import { existsSync, readdirSync } from 'node:fs';
import { browser, close, ok, open, origin, wait } from './lib.mjs';

const folder = new URL('../assets/photos/memories/', import.meta.url);
const count = existsSync(folder) ? readdirSync(folder).filter((name) => /\.(jpe?g|png|webp|avif)$/i.test(name)).length : 0;
const ALT = 'الدكتورة أمل العوضي الديب';
const { status } = await fetch(`${origin}/memories`);

if (count < 2) {
  ok(`${count} photos: page is not built`, status === 404, status);
  const page = await open(1280);
  const found = await page.evaluate(() => ({
    links: document.querySelectorAll('a[href^="/memories"]').length,
    label: [...document.querySelectorAll('nav a, .rows a')].filter((a) => a.textContent.includes('الذكريات')).length,
  }));
  ok(`${count} photos: no link in menu or sections`, !found.links && !found.label, JSON.stringify(found));
  await close(page);
} else {
  ok(`${count} photos: page is built`, status === 200, status);
  const thumbs = () =>
    [...document.querySelectorAll('photo-gallery li img')].map((img) => {
      img.loading = 'eager';
      return img;
    });

  for (const size of [320, 390, 820, 1280]) {
    const page = await open(size, { url: '/memories', touch: size < 1100 });
    const lazy = await page.evaluate(() => [...document.querySelectorAll('photo-gallery li img')].every((img) => img.loading === 'lazy'));
    await page.evaluate(thumbs);
    await page.waitForFunction(() => [...document.querySelectorAll('photo-gallery li img')].every((img) => img.complete && img.naturalWidth));
    const found = await page.evaluate(() => {
      const images = [...document.querySelectorAll('photo-gallery li img')];
      return {
        total: images.length,
        alts: [...new Set(images.map((img) => img.alt))],
        distorted: images.filter((img) => {
          const box = img.getBoundingClientRect();
          // النسبة المعروضة تساوي نسبة الملف: لا قص ولا مط
          return Math.abs(box.width / box.height / (img.naturalWidth / img.naturalHeight) - 1) > 0.02 || getComputedStyle(img).filter !== 'none';
        }).length,
        small: [...document.querySelectorAll('photo-gallery li a')].filter((a) => a.offsetWidth < 44 || a.offsetHeight < 44).length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    ok(`${size} every photo, lazy, with the name as alt`, lazy && found.total === count && found.alts.join() === ALT, JSON.stringify(found));
    ok(`${size} uncropped, 44px, no horizontal scroll`, !found.distorted && !found.small && found.overflow <= 0, JSON.stringify(found));
    ok(`${size} no errors`, !page.errors.length, page.errors.join());
    await close(page);
  }

  for (const size of [390, 1280]) {
    const page = await open(size, { url: '/memories', touch: size < 1100 });
    const state = () =>
      page.evaluate(() => ({
        open: document.querySelector('dialog').open,
        counter: document.querySelector('[data-counter]').textContent,
        src: document.querySelector('[data-shown]').src,
        hrefs: [...document.querySelectorAll('photo-gallery li a')].map((a) => a.href),
        focus: [...document.querySelectorAll('photo-gallery li a')].indexOf(document.activeElement),
      }));
    const at = async (name, i) => {
      const now = await state();
      ok(`${size} ${name}`, now.open && now.counter === `صورة ${i + 1} من ${count}` && now.src === now.hrefs[i], now.counter);
    };
    const second = (await page.$$('photo-gallery li a'))[1];
    await second.focus();
    await page.keyboard.press('Enter');
    await at('opens on the chosen photo', 1);
    await page.keyboard.press('ArrowLeft');
    await at('left arrow is next', 2 % count);
    await page.keyboard.press('ArrowRight');
    await at('right arrow is previous', 1);
    await page.click('[data-next]');
    await at('next button', 2 % count);
    await page.click('[data-prev]');
    await at('previous button', 1);

    const sides = await page.evaluate(() => ['[data-prev]', '[data-next]'].map((s) => document.querySelector(s).getBoundingClientRect().left));
    ok(`${size} previous sits right of next`, sides[0] > sides[1], sides.join(' '));
    const small = await page.evaluate(() => [...document.querySelectorAll('dialog button')].filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44).length);
    ok(`${size} dialog buttons are 44px`, !small, small);
    const fits = await page.evaluate(() => {
      const img = document.querySelector('[data-shown]');
      const box = img.getBoundingClientRect();
      return getComputedStyle(img).objectFit === 'contain' && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
    });
    ok(`${size} whole photo fits the screen`, fits);

    if (size < 1100) {
      const swipe = async (from, to) => {
        const y = 400;
        const finger = await page.touchscreen.touchStart(from, y);
        await finger.move((from + to) / 2, y);
        await finger.move(to, y);
        await finger.end();
        await wait(100);
      };
      await swipe(100, 280);
      await at('swipe right is next', 2 % count);
      await swipe(280, 100);
      await at('swipe left is previous', 1);
    }

    await page.keyboard.press('Escape');
    await wait(100);
    let now = await state();
    ok(`${size} Escape closes and focus returns`, !now.open && now.focus === 1, now.focus);
    await second.click();
    await page.click('[data-close]');
    await wait(100);
    now = await state();
    ok(`${size} close button closes and focus returns`, !now.open && now.focus === 1, now.focus);
    ok(`${size} no dialog errors`, !page.errors.length, page.errors.join());
    await close(page);
  }

  {
    // التنقل من داخل الموقع يشغّل المعرض أيضًا
    const page = await open(1280, { url: '/charity' });
    await page.click('#site-nav a[href="/memories"]');
    await page.waitForSelector('photo-gallery li a');
    await wait(500);
    await page.click('photo-gallery li a');
    ok('works after client navigation', await page.evaluate(() => document.querySelector('dialog').open));
    await close(page);
  }

  {
    const page = await open(390, { url: '/memories', js: false });
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('photo-gallery li a')].map((a) => a.href));
    const types = await Promise.all(hrefs.map(async (href) => (await fetch(href)).headers.get('content-type')));
    ok('no JS: every photo links to its image', hrefs.length === count && types.every((type) => type?.startsWith('image/')), types.join());
    ok('no JS: photos visible, dialog hidden', await page.evaluate(() => !document.querySelector('dialog').checkVisibility() && [...document.querySelectorAll('photo-gallery li a')].every((a) => a.checkVisibility())));
    await close(page);
  }
}
await browser.close();
