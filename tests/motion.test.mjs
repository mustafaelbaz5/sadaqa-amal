// D-24: الاسم أكبر وبعيد عن الوجه، التنقل بين الصفحات، حركة التمرير وإيقافها، ولا حركة على نص ديني.
import { browser, close, ok, open, wait } from './lib.mjs';

const RELIGIOUS = '.font-quran, .type-dua, .hadith, [data-dua], .site-footer .dua, .dedication p';
// مهلة لا requestAnimationFrame: لا يعمل مع JS مقفول
const frame = () => wait(50);
/** عناصر data-rise التي ليست في حالتها النهائية الآن */
const unfinished = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-rise]')]
      .filter((e) => {
        const style = getComputedStyle(e);
        return style.opacity !== '1' || !['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(style.transform);
      })
      .map((e) => `${e.tagName}.${e.getAttribute('data-rise') || 'up'}`),
  );
/** يصعد بكل عنصر حتى يصير أعلاه عند 65% من الشاشة (أو حيث ينتهي التمرير) ثم يفحصه */
async function reach(page) {
  const bad = [];
  const count = await page.evaluate(() => document.querySelectorAll('[data-rise]').length);
  for (let i = 0; i < count; i++) {
    // مرتان: content-visibility يغيّر الارتفاع المقدَّر بعد أول تمرير
    for (let pass = 0; pass < 2; pass++) {
      await page.evaluate((i) => {
        const e = document.querySelectorAll('[data-rise]')[i];
        let top = 0;
        for (let node = e; node; node = node.offsetParent) top += node.offsetTop;
        if (e instanceof SVGElement) top = e.getBoundingClientRect().top + scrollY;
        scrollTo({ top: top - innerHeight * 0.65, behavior: 'instant' });
      }, i);
      await frame();
    }
    const state = await page.evaluate((i) => {
      const e = document.querySelectorAll('[data-rise]')[i];
      const style = getComputedStyle(e);
      const done = style.opacity === '1' && ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(style.transform);
      return done ? '' : `${i}:${e.tagName}.${e.getAttribute('data-rise') || 'up'} ${style.opacity} ${style.transform}`;
    }, i);
    if (state) bad.push(state);
  }
  return [count, bad];
}

// ---- الاسم
await Promise.all([['320', 32], ['360', 32], ['390', 34], ['820', 40], ['844', 28], ['1280', 40], ['1920', 54]].map(async ([size, min]) => {
  const page = await open(size, { reduce: true });
  const m = await page.evaluate(() => {
    const name = document.querySelector('.under .name');
    const box = name.getBoundingClientRect();
    const person = document.querySelector('[data-person]').getBoundingClientRect();
    const face = { left: person.x + person.width * 0.3, right: person.x + person.width * 0.65, top: person.y + person.height * 0.22, bottom: person.y + person.height * 0.58 };
    const words = [...document.querySelectorAll('.words h1, .under > *, .under')].map((e) => e.getBoundingClientRect());
    const style = getComputedStyle(name);
    return {
      size: parseFloat(style.fontSize),
      family: style.fontFamily,
      text: document.querySelector('.under').textContent.replace(/\s+/g, ' ').trim(),
      others: Math.max(...['.under', '.under .after'].map((s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize))),
      inScreen: box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth,
      clear: words.every((w) => w.right < face.left || w.left > face.right || w.bottom < face.top || w.top > face.bottom),
    };
  });
  ok(`${size} name is Aref Ruqaa and big`, m.family.includes('Aref Ruqaa') && m.size >= min && m.size > m.others * 1.5, `${m.size}px`);
  ok(`${size} name in first screen, text off the face`, m.inScreen && m.clear);
  ok(`${size} text as docs/05`, m.text === 'على روح الدكتورة أمل العوضي الديب، رحمها الله', m.text);
  await close(page);
}));

// ---- التنقل
for (const size of ['390', '1280']) {
  const page = await open(size);
  const header = () =>
    page.evaluate(() => ({
      path: location.pathname,
      current: [...document.querySelectorAll('.site-header [aria-current="page"]')].map((a) => a.getAttribute('href')).join(),
      position: getComputedStyle(document.querySelector('.site-header')).position,
      menu: document.querySelector('[data-menu-toggle]').getAttribute('aria-expanded'),
      same: window.__same === 1,
      direction: window.__direction,
      y: Math.round(scrollY),
    }));
  await page.evaluate(() => {
    window.__same = 1;
    document.addEventListener('astro:before-swap', (event) => (window.__direction = event.direction));
  });
  await page.evaluate(() => document.querySelector('.rows a[href="/charity"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await wait(400);
  const before = await header();
  await page.evaluate(() => document.querySelector('.rows a[href="/charity"]').click());
  await wait(900);
  const there = await header();
  ok(`${size} / to /charity: client side, header right`, there.same && there.path === '/charity' && there.current === '/charity' && there.position === 'relative' && there.y === 0 && there.direction === 'forward', JSON.stringify(there));
  await page.evaluate(() => history.back());
  await wait(1100);
  const back = await header();
  ok(`${size} back: scroll restored, header overlay again`, back.same && back.path === '/' && back.current === '/' && back.position === 'absolute' && back.direction === 'back' && before.y > 500 && Math.abs(back.y - before.y) <= 4, `${before.y} -> ${back.y} ${JSON.stringify(back)}`);
  if (size === '390') {
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.click('[data-menu-toggle]');
    await page.click('#site-nav a[href="/charity"]');
    await wait(900);
    const menu = await header();
    ok('390 from the menu: closed after navigation', menu.path === '/charity' && menu.menu === 'false' && menu.current === '/charity', JSON.stringify(menu));
  }
  ok(`${size} navigation: no errors`, !page.errors.length, page.errors.join(' | '));
  await close(page);
}

// ---- حركة التمرير
for (const size of ['390', '1280']) {
  for (const url of ['/', '/charity']) {
    const page = await open(size, {
      url,
      before: (p) =>
        p.evaluateOnNewDocument(() => {
          window.__shift = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shift += entry.value;
          }).observe({ type: 'layout-shift', buffered: true });
        }),
    });
    await page.evaluate(() => (window.__shift = 0));
    const [count, bad] = await reach(page);
    ok(`${size} ${url} every data-rise is complete once reached`, count > 3 && !bad.length, `${count} ${bad.join(' | ')}`);
    const shift = await page.evaluate(() => window.__shift);
    ok(`${size} ${url} scrolling shifts nothing`, shift < 0.02, shift.toFixed(4));
    await close(page);
  }
}

{
  const page = await open('390');
  // داخل content-visibility: الحركة مربوطة بالتمرير فعلًا
  const partial = await page.evaluate(async () => {
    const row = () => document.querySelector('.rows li');
    row().scrollIntoView({ block: 'end', behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 300));
    scrollBy({ top: -(row().offsetHeight - 10), behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 300));
    return +getComputedStyle(row()).opacity;
  });
  ok('view timeline works below the fold', partial < 0.6, String(partial));
  // زر «إيقاف الحركة»، ويبقى بعد التنقل
  await page.evaluate(() => {
    document.querySelector('[data-motion-toggle]').click();
    scrollTo({ top: 0, behavior: 'instant' });
  });
  await frame();
  const still = await unfinished(page);
  ok('visitor button: everything in place', !still.length, still.join());
  await page.evaluate(() => document.querySelector('.rows a[href="/charity"]').click());
  await wait(900);
  const kept = await page.evaluate(() => document.documentElement.hasAttribute('data-still'));
  const after = await unfinished(page);
  ok('still survives navigation', kept && !after.length, after.join());
  await close(page);
}

await Promise.all(['/', '/charity'].map(async (url) => {
  const page = await open('390', { url, reduce: true });
  const left = await unfinished(page);
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.timeline !== document.timeline).length);
  ok(`reduced motion ${url}: in place, nothing scroll driven`, !left.length && moving === 0, `${moving} ${left.join()}`);
  await close(page);

  const noJs = await open('390', { url, js: false });
  const [count, bad] = await reach(noJs);
  ok(`no JS ${url}: visible once reached`, count > 3 && !bad.length, bad.join(' | '));
  await close(noJs);
}));

await Promise.all(['/', '/charity', '/quran/67', '/tasbeeh'].map(async (url) => {
  const page = await open('390', { url });
  const wrong = await page.evaluate(
    (religious) =>
      [...document.querySelectorAll('[data-rise]')].filter((e) => e.closest(religious) || e.querySelector(religious)).map((e) => e.outerHTML.slice(0, 80)),
    RELIGIOUS,
  );
  ok(`${url} no data-rise on or around religious text`, !wrong.length, wrong.join());
  await close(page);
}));
await browser.close();
