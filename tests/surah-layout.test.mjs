// الآية المختارة لا تغطيها اللوحة، ولا شيء يخرج من الشاشة، بكل أحجام الخط. يحتاج إنترنت.
import { browser, close, ok, open as openPage, wait } from './lib.mjs';

const open = async (w, h, options) => {
  const page = await openPage([w, h], { url: '/quran/67', ...options });
  await page.waitForFunction(() => document.documentElement.classList.contains('quran-font-ready'), { timeout: 20000 });
  await wait(400);
  return page;
};
for (const [w, h] of [[1280, 800], [390, 844], [320, 568]]) {
  const p = await open(w, h, { before: (pg) => pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]) });
  const room = await p.evaluate(() => document.querySelector('.listen').getBoundingClientRect().top - document.querySelector('.arch').getBoundingClientRect().bottom);
  ok(`${w}x${h} listen pill stands clear of the arch`, room >= 14, `${Math.round(room)}px`);
  const overflow = () => p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = [...document.querySelectorAll('body *')].filter((e) => {
      if (!e.checkVisibility({ visibilityProperty: true }) || e.closest('.sr-only,.skip-link,.font-notice')) return false;
      const r = e.getBoundingClientRect();
      return r.width > 1 && (r.left < -0.5 || r.right > vw + 0.5);
    }).map((e) => e.tagName + '.' + (e.getAttribute('class') ?? ''));
    return { scroll: document.documentElement.scrollWidth - vw, out: out.slice(0, 5) };
  });
  const targets = () => p.evaluate(() => [...document.querySelectorAll('surah-reader button')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }))
    .map((e) => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label') ?? e.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) }; }));
  const all = new Map(); const note = async () => (await targets()).forEach((t) => all.set(t.n, t));
  for (const size of [28, 44, 22]) {
    await p.evaluate((size) => {
      const step = (d) => document.querySelector(`[data-size-step="${d}"]`);
      for (let i = 0; i < 12; i++) step(-2).click();
      for (let i = 0; i < (size - 22) / 2; i++) step(2).click();
      scrollTo(0, 0);
    }, size);
    await note();
    const actual = await p.$eval('[data-ayahs]', (e) => getComputedStyle(e).fontSize);
    const o = await overflow();
    const bad = [];
    for (const tafsir of [false, true]) {
      for (let n = 1; n <= 30; n++) {
        await p.evaluate((n) => { getSelection().removeAllRanges(); document.querySelector(`#ayah-${n}`).click(); }, n);
        if (tafsir) {
          await p.click('[data-tool="tafsir"]');
          await p.waitForFunction(() => document.querySelector('[data-tafsir-text]').textContent.length > 5, { timeout: 15000 });
        }
        await wait(30);
        const r = await p.evaluate((n) => {
          const a = document.querySelector(`#ayah-${n}`).getBoundingClientRect();
          const top = document.querySelector('[data-panel]').getBoundingClientRect().top;
          return { top: Math.round(a.top), bottom: Math.round(a.bottom), h: Math.round(a.height), panel: Math.round(top) };
        }, n);
        const fits = r.h <= r.panel - 24;
        if (r.top < 0 || r.top >= r.panel || (fits && r.bottom > r.panel + 1)) bad.push({ n, tafsir, ...r });
        if (n === 30) { await note(); const o2 = await overflow(); if (o2.scroll || o2.out.length) bad.push(o2); }
      }
    }
    ok(`${w}x${h} at ${actual}: fits, chosen ayah never covered`, !o.scroll && !o.out.length && !bad.length, JSON.stringify([o, ...bad.slice(0, 3)]));
    await p.click('[data-close]');
  }
  const small = [...all.values()].filter((t) => t.w < 44 || t.h < 44);
  ok(`${w}x${h} touch targets >= 44, no errors`, all.size && !small.length && !p.errors.length, JSON.stringify(small) + p.errors.join());
  await close(p);
}
await browser.close();
