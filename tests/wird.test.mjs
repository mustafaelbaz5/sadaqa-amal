// الورد: المنطق، البنود وروابطها، الإنجاز اليدوي والحفظ، تغير اليوم، «مسح تقدمي»، التخزين المقفول، بلا JS والمقاسات.
import { markWird, wirdOf } from '../src/lib/wird.ts';
import { browser, close, lockStorage, ok, open } from './lib.mjs';

const ITEMS = [
  ['morning', 'أذكار الصباح', '/adhkar/morning'],
  ['quran', 'ورد قرآني: صفحتان على الأقل', '/quran'],
  ['tasbeeh', '100 تسبيحة', '/tasbeeh'],
  ['evening', 'أذكار المساء', '/adhkar/evening'],
  ['dua', 'دعاء للدكتورة أمل', '/duas'],
];
const ids = ITEMS.map(([id]) => id);

{
  const saved = { date: '2026-03-01', done: ['quran', 'quran', 'nope'] };
  ok('logic: same day keeps known items once', wirdOf(saved, '2026-03-01').done.join() === 'quran');
  ok('logic: another day starts empty', !wirdOf(saved, '2026-03-02').done.length && wirdOf(saved, '2026-02-28').done.length === 0);
  const today = wirdOf(null, '2026-03-01');
  ok('logic: mark and unmark', markWird(markWird(today, 'dua', true), 'dua', true).done.join() === 'dua' && !markWird(markWird(today, 'dua', true), 'dua', false).done.length);
  ok('logic: unknown item ignored', markWird(today, 'x', true) === today);
}

const state = (page) =>
  page.evaluate(() => ({
    checked: [...document.querySelectorAll('[data-wird]:checked')].map((b) => b.dataset.wird),
    count: +document.querySelector('[data-count]').textContent,
    finished: document.querySelector('.finished').checkVisibility(),
    said: document.querySelector('[data-announce]').textContent,
    cleared: document.querySelector('[data-cleared]').textContent,
  }));
const press = (page, ...items) => page.evaluate((items) => items.forEach((id) => document.querySelector(`[data-wird="${id}"]`).click()), items);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sa:wird')));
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
  const page = await open(390, { url: '/wird', before: fakeClock });
  const found = await page.$$eval('wird-list li', (items) => items.map((li) => [li.querySelector('input').dataset.wird, li.querySelector('label').textContent, li.querySelector('a').getAttribute('href'), li.querySelector('a').textContent.trim(), li.querySelector('input').labels[0] === li.querySelector('label'), li.querySelector('a').getAttribute('aria-label')]));
  ok('five items with labels and links', JSON.stringify(found.map((f) => f.slice(0, 3))) === JSON.stringify(ITEMS));
  ok('real labelled checkboxes, named links', found.every((f) => f[3] === 'افتح' && f[4] && f[5] === `افتح ${f[1]}`));
  ok('texts from docs/05', await page.evaluate(() => ['وردي اليومي', 'يتجدد كل يوم.', 'مسح تقدمي'].every((t) => document.querySelector('wird-list').textContent.includes(t))));
  let now = await state(page);
  ok('starts empty', now.count === 0 && !now.checked.length && !now.finished);

  await page.click('label[for="wird-quran"]');
  await page.focus('[data-wird="morning"]');
  await page.keyboard.press('Space');
  now = await state(page);
  ok('label and Space mark items', String(now.checked) === 'morning,quran' && now.count === 2 && now.said === 'تم 2 من 5', JSON.stringify(now));
  const today = await page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  ok('saved in sa:wird shape', JSON.stringify(await saved(page)) === JSON.stringify({ date: today, done: ['quran', 'morning'] }));
  await page.keyboard.press('Space');
  ok('unmarking', (await state(page)).count === 1);
  await press(page, 'morning', 'tasbeeh', 'evening', 'dua');
  now = await state(page);
  ok('five: day completed and announced', now.finished && now.count === 5 && now.said === 'اكتمل ورد اليوم');
  await page.reload({ waitUntil: 'networkidle0' });
  now = await state(page);
  ok('survives reload', now.count === 5 && now.finished);

  await page.evaluate(() => { window.shift = 86_400_000; document.dispatchEvent(new Event('visibilitychange')); });
  now = await state(page);
  ok('open page renews on return the next day', now.count === 0 && !now.checked.length && !now.finished);

  // يوم جديد ثم ضغطة قبل أي حدث عودة: لا يُنقل إنجاز الأمس
  await press(page, 'dua');
  await page.evaluate(() => (window.shift = 2 * 86_400_000));
  await press(page, 'quran');
  now = await state(page);
  ok('press after midnight keeps only the new one', String(now.checked) === 'quran' && now.count === 1);

  await page.evaluate(() => {
    localStorage.setItem('sa:khatma', JSON.stringify({ done: [1], start: '2026-01-01', targetDays: null }));
    localStorage.setItem('sa:bookmark', JSON.stringify({ surah: 1, ayah: 1 }));
    localStorage.setItem('other', '1');
  });
  await page.$eval('[data-clear]', (b) => b.click());
  ok('clear asks first', (await dialogOpen(page)) && (await page.$eval('dialog', (d) => d.textContent.includes('مسح تقدمي؟ ستُحذف العلامات والعدادات من هذا المتصفح.'))));
  await page.keyboard.press('Escape');
  ok('Escape keeps progress', !(await dialogOpen(page)) && (await state(page)).count === 1 && (await page.evaluate(() => !!localStorage.getItem('sa:khatma'))));
  await page.$eval('[data-clear]', (b) => b.click());
  await page.$eval('[data-confirm]', (b) => b.click());
  now = await state(page);
  const keys = await page.evaluate(() => Object.keys(localStorage).join());
  ok('confirm removes every progress key only', keys === 'other', keys);
  ok('cleared message', now.count === 0 && now.cleared === 'مُسح تقدمك.');
  await press(page, 'dua');
  ok('message goes away on next action', (await state(page)).cleared === '');

  // التنقل داخل الموقع ثم العودة
  await page.click('wird-list a[href="/tasbeeh"]');
  await page.waitForFunction(() => location.pathname.startsWith('/tasbeeh'));
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('wird-list [data-count]')?.textContent === '1');
  await press(page, 'quran');
  ok('works after navigating back', (await state(page)).count === 2);
  ok('no errors', !page.errors.length, page.errors.join());
  await close(page);
}

{
  const page = await open(390, { url: '/wird', before: lockStorage });
  await press(page, ...ids);
  let now = await state(page);
  ok('locked storage: completes', now.count === 5 && now.finished);
  await page.$eval('[data-clear]', (b) => b.click());
  await page.$eval('[data-confirm]', (b) => b.click());
  now = await state(page);
  ok('locked storage: clear resets, no errors', now.count === 0 && !now.checked.length && !page.errors.some((e) => !e.includes('locked')), page.errors.join());
  await close(page);
}

const layout = () => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  small: [...document.querySelectorAll('a, button, input, label')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, .skip-link, .font-notice'))
    .filter((e) => {
      const box = e.getBoundingClientRect();
      return box.width && (box.width < 43.5 || box.height < 43.5);
    })
    .map((e) => `${e.tagName} ${e.textContent.trim().slice(0, 20)}`),
});
for (const size of [320, 390, 1280]) {
  const page = await open(size, { url: '/wird' });
  await press(page, ...ids);
  const { overflow, small } = await page.evaluate(layout);
  ok(`${size}: no horizontal scroll, 44px targets`, overflow <= 0 && !small.length && !page.errors.length, JSON.stringify({ overflow, small }));
  await close(page);
}
{
  const page = await open(390, { url: '/wird', js: false });
  const found = await page.evaluate(() => ({
    links: [...document.querySelectorAll('wird-list li a')].filter((a) => a.checkVisibility()).length,
    labels: [...document.querySelectorAll('wird-list label')].filter((e) => e.checkVisibility()).length,
    dead: [...document.querySelectorAll('main button')].some((b) => b.checkVisibility()),
  }));
  ok('no JS: items and links, no dead buttons', found.links === 5 && found.labels === 5 && !found.dead, JSON.stringify(found));
  await close(page);
}
{
  const page = await open(390, { url: '/wird', reduce: true });
  await press(page, ...ids);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().activeDuration > 1).length);
  ok('reduced motion: no movement', running === 0 && (await state(page)).finished, `${running}`);
  await close(page);
}
await browser.close();
