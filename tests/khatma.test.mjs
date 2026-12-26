// الختمة: منطق التاريخ والتقدم، روابط الأجزاء، التعليم والحفظ، المدة، التأكيد، الإتمام، التخزين المقفول، بلا JS والمقاسات.
import { readFileSync } from 'node:fs';
import { dayNumber, khatmaOf, restart, toggleJuz, withTarget } from '../src/lib/khatma.ts';
import { browser, close, lockStorage, ok, open, wait } from './lib.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../content/${path}`, import.meta.url), 'utf8'));
const { surahs } = read('quran-hafs.json');
const gift = read('fatwas.json').find((f) => f.id === 'gift');
const ayahs = surahs.flatMap((s) => s.ayahs.map((a) => ({ ...a, surah: s.n })));
const starts = Array.from({ length: 30 }, (_, i) => ayahs.find((a) => a.juz === i + 1)).map((a) => `/quran/${a.surah}#ayah-${a.n}`);
const all = Array.from({ length: 30 }, (_, i) => i + 1);

{
  const k = khatmaOf({ done: [1, 1, 31, 0, 2.5, 4], start: '2026-02-27', targetDays: 30 }, '2026-03-01');
  ok('logic: cleans saved juz', String(k.done) === '1,4');
  ok('logic: day across month end', dayNumber(k, '2026-02-27') === 1 && dayNumber(k, '2026-03-01') === 3);
  ok('logic: day stays inside 1..target', dayNumber(k, '2026-09-01') === 30 && dayNumber(k, '2026-01-01') === 1);
  ok('logic: no target, no day', dayNumber({ ...k, targetDays: null }, '2026-03-01') === null);
  ok('logic: bad start date is day 1', dayNumber({ ...k, start: 'x' }, '2026-03-01') === 1);
  ok('logic: toggle on and off', toggleJuz(toggleJuz(k, 7), 7).done.join() === '1,4' && toggleJuz(k, 99) === k);
  ok('logic: target before reading starts today', withTarget(khatmaOf(null, '2026-01-01'), 60, '2026-01-05').start === '2026-01-05');
  ok('logic: target during reading keeps start', withTarget(k, 60, '2026-03-09').start === '2026-02-27');
  const fresh = restart(k, '2026-03-09');
  ok('logic: restart keeps the target', !fresh.done.length && fresh.start === '2026-03-09' && fresh.targetDays === 30);
}

const state = (page) =>
  page.evaluate(() => ({
    pressed: [...document.querySelectorAll('[data-juz][aria-pressed="true"]')].map((b) => +b.dataset.juz),
    count: +document.querySelector('[data-count]').textContent,
    day: document.querySelector('[data-day]').textContent,
    said: document.querySelector('[data-announce]').textContent,
    target: document.querySelector('input[name="target"]:checked').value,
    complete: document.querySelector('[data-complete]').checkVisibility(),
    reset: document.querySelector('[data-new]').checkVisibility(),
  }));
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sa:khatma')));
const press = (page, ...juz) => page.evaluate((juz) => juz.forEach((n) => document.querySelector(`[data-juz="${n}"]`).click()), juz);
const dialogOpen = (page) => page.$eval('dialog', (d) => d.open);
const fakeClock = (p) =>
  p.evaluateOnNewDocument(() => {
    const Real = Date;
    window.shift = 0;
    window.Date = class extends Real {
      constructor(...args) {
        super(...(args.length ? args : [Real.now() + window.shift]));
      }
    };
  });

{
  const page = await open(390, { url: '/khatma', before: fakeClock });
  const found = await page.$$eval('khatma-board li', (items) => items.map((li) => [li.querySelector('a').getAttribute('href'), li.querySelector('button').getAttribute('aria-label'), li.querySelector('a').getAttribute('aria-label')]));
  ok('30 juz with the right first-ayah links', found.length === 30 && found.every(([href], i) => href === starts[i]), String(found.length));
  ok('buttons and links named per juz', found.every(([, b, a], i) => b === `الجزء ${i + 1}` && a === `قراءة الجزء ${i + 1}`));
  let now = await state(page);
  ok('starts empty', now.count === 0 && !now.pressed.length && !now.complete && !now.reset && now.day === '' && now.target === '');
  ok('intro text shown', await page.$eval('.intro', (e) => e.checkVisibility() && e.textContent === 'ابدأ ختمتك. علّم كل جزء بعد قراءته.'));

  await press(page, 3, 5);
  now = await state(page);
  ok('marking counts and announces', now.count === 2 && String(now.pressed) === '3,5' && now.said === 'تم 2 من 30');
  await press(page, 5);
  ok('unmarking', String((await state(page)).pressed) === '3');
  const today = await page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  ok('saved in sa:khatma shape', JSON.stringify(await saved(page)) === JSON.stringify({ done: [3], start: today, targetDays: null }));

  await page.focus('[data-juz="7"]');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  ok('Space and Enter toggle', String((await state(page)).pressed) === '3,7');

  await page.click('input[value="30"] + span');
  ok('target: day 1 of 30', (await state(page)).day === 'اليوم 1 من 30' && (await saved(page)).targetDays === 30);
  await page.evaluate(() => { window.shift = 3 * 86_400_000; document.dispatchEvent(new Event('visibilitychange')); });
  ok('open page: day 4 on return', (await state(page)).day === 'اليوم 4 من 30');
  await page.focus('input[value="30"]');
  await page.keyboard.press('ArrowLeft');
  now = await state(page);
  ok('arrow keys change the target', now.target === '60' && now.day === 'اليوم 4 من 60', `${now.target} ${now.day}`);

  await page.reload({ waitUntil: 'networkidle0' });
  now = await state(page);
  ok('survives reload', String(now.pressed) === '3,7' && now.target === '60');

  await page.$eval('[data-new]', (b) => b.click());
  ok('new khatma asks first', (await dialogOpen(page)) && (await page.$eval('dialog', (d) => d.textContent.includes('ابدأ ختمة جديدة؟ ستُمسح الأجزاء المعلّمة.'))));
  await page.keyboard.press('Escape');
  ok('Escape keeps marks', !(await dialogOpen(page)) && (await state(page)).count === 2);
  await page.$eval('[data-new]', (b) => b.click());
  await page.keyboard.press('Enter'); // التركيز على «إلغاء»
  ok('cancel is the default and keeps marks', !(await dialogOpen(page)) && (await state(page)).count === 2);
  await page.$eval('[data-new]', (b) => b.click());
  await page.$eval('[data-confirm]', (b) => b.click());
  now = await state(page);
  ok('confirm clears, keeps target', now.count === 0 && now.target === '60' && !now.reset && now.day === 'اليوم 1 من 60');
  ok('focus stays on the board', (await page.evaluate(() => document.activeElement.dataset.juz)) === '1');
  ok('no errors', !page.errors.length, page.errors.join());
  await close(page);
}

{
  const page = await open(390, { url: '/khatma' });
  await press(page, ...all.slice(0, 29));
  ok('29: not complete', !(await state(page)).complete);
  await page.$eval('[data-juz="30"]', (b) => b.click());
  await wait(900);
  const now = await state(page);
  ok('30: completion shown and announced', now.complete && now.count === 30 && now.said === 'أتممت ختمتك');
  const block = await page.$eval('[data-complete]', (s) => ({
    title: s.querySelector('h2').textContent,
    quote: s.querySelector('[data-quote]').textContent,
    by: s.querySelector('.by').textContent,
    href: s.querySelector('a').getAttribute('href'),
    link: s.querySelector('a').textContent.trim(),
    top: s.getBoundingClientRect().top,
    bottom: s.getBoundingClientRect().bottom,
    height: innerHeight,
  }));
  ok('gift wording letter for letter, with source', block.title === 'أتممت ختمتك' && block.quote === gift.quote && block.by === gift.by && block.href === gift.url && block.link === 'نص الفتوى');
  ok('completion brought into view', block.top >= 0 && block.bottom <= block.height, JSON.stringify(block));
  await press(page, 30);
  ok('unmarking hides completion', !(await state(page)).complete);
  await close(page);
}

{
  const page = await open(390, { url: '/khatma', before: lockStorage });
  await press(page, ...all);
  let now = await state(page);
  ok('locked storage: full khatma works', now.count === 30 && now.complete);
  await page.$eval('[data-new]', (b) => b.click());
  await page.$eval('[data-confirm]', (b) => b.click());
  now = await state(page);
  ok('locked storage: restart, no errors', now.count === 0 && !page.errors.some((e) => !e.includes('locked')), page.errors.join());
  await close(page);
}

const layout = () => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  small: [...document.querySelectorAll('a, button, input')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, .skip-link, .font-notice'))
    .filter((e) => {
      const box = e.getBoundingClientRect();
      return box.width && (box.width < 43.5 || box.height < 43.5);
    })
    .map((e) => `${e.tagName} ${e.textContent.trim().slice(0, 20)}`),
});
for (const size of [320, 390, 1280]) {
  const page = await open(size, { url: '/khatma' });
  await press(page, ...all);
  const { overflow, small } = await page.evaluate(layout);
  ok(`${size}: no horizontal scroll, 44px targets`, overflow <= 0 && !small.length && !page.errors.length, JSON.stringify({ overflow, small }));
  await close(page);
}
{
  const page = await open(1280, { url: '/khatma' });
  const gap = await page.evaluate(() => document.querySelector('khatma-board h1').getBoundingClientRect().top - document.querySelector('.site-header').getBoundingClientRect().bottom);
  ok('1280: title stands clear of the header line', gap >= 44, `${Math.round(gap)}px`);
  await close(page);
}
{
  const page = await open(390, { url: '/khatma', js: false });
  const found = await page.evaluate(() => ({
    links: [...document.querySelectorAll('khatma-board li a')].filter((a) => a.checkVisibility()).length,
    numbers: [...document.querySelectorAll('[data-juz] span')].filter((e) => e.checkVisibility()).length,
    live: [...document.querySelectorAll('main button:not(:disabled), main input')].filter((b) => b.checkVisibility()).length,
    complete: document.querySelector('[data-complete]').checkVisibility(),
  }));
  ok('no JS: 30 arches and links, no dead controls', found.links === 30 && found.numbers === 30 && !found.live && !found.complete, JSON.stringify(found));
  await close(page);
}
{
  const page = await open(390, { url: '/khatma', reduce: true });
  await press(page, ...all);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().activeDuration > 1).length);
  ok('reduced motion: final state at once', running === 0 && (await state(page)).complete, `${running}`);
  await close(page);
}
await browser.close();
