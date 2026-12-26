// «دعاء اليوم»: الرقم حسب يوم الجهاز، النص حرفيًا من content، خط المجمع، النسخ، وبلا JS.
import { readFileSync } from 'node:fs';
import { dailyDuaIndex } from '../src/lib/daily-dua.ts';
import { browser, close, lockStorage, ok, open, wait } from './lib.mjs';

const content = (name) => JSON.parse(readFileSync(new URL(`../content/${name}.json`, import.meta.url), 'utf8'));
const deceased = content('duas-deceased');
const feminine = (id) => deceased.feminine.find((item) => item.id === id);
const d2 = deceased.original.find((item) => item.id === 'd2');
const DUAS = [
  ...['d1f', 'd4f'].map((id) => ({ text: feminine(id).text, source: feminine(id).label, quran: false })),
  { text: d2.text, source: d2.source.replace(' — ', '، '), quran: false },
  ...content('duas-quran').map((item) => ({ text: item.text, source: item.ref, quran: true })),
];

/** ساعة متصفح مزيفة بالتوقيت المحلي. window.setNow يغيّرها بعد التحميل. */
const clock = (local) => (page) =>
  page.evaluateOnNewDocument((start) => {
    const Real = Date;
    let now = new Real(start).getTime();
    window.setNow = (value) => (now = new Real(value).getTime());
    window.Date = class extends Real {
      constructor(...args) {
        if (args.length) super(...args);
        else super(now);
      }
      static now() {
        return now;
      }
    };
  }, local);

const fakeClipboard = (page) =>
  page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => (window.copied = text) } });
    Object.defineProperty(navigator, 'share', { value: undefined });
  });

/** ما يراه الزائر وقارئ الشاشة: العناصر غير المخفية فقط */
const shown = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('home-daily-dua [data-item]')]
      .filter((item) => !item.hidden && getComputedStyle(item).display !== 'none')
      .map((item) => {
        const [text, source] = item.querySelectorAll('p');
        return {
          text: text.textContent.trim(),
          source: source.textContent.trim(),
          quran: text.classList.contains('font-quran'),
          font: getComputedStyle(text).fontFamily.replaceAll('"', ''),
        };
      }),
  );
const matches = (items, index) =>
  items.length === 1 && ['text', 'source', 'quran'].every((key) => items[0][key] === DUAS[index][key]);
const show = (page) =>
  page.evaluate(() => document.querySelector('home-daily-dua').scrollIntoView({ block: 'center', behavior: 'instant' }));

ok('17 duas in content', DUAS.length === 17, DUAS.length);

const DAYS = [
  ['2026-01-01T00:00:00', 0, 'first day'],
  ['2026-01-04T12:00:00', 3, 'first Quran dua'],
  ['2026-01-17T23:59:59', 16, 'last of the list'],
  ['2026-01-18T00:00:00', 0, 'day 17 returns to the first'],
  ['2026-12-31T23:59:59', 364 % 17, "new year's eve"],
  ['2027-01-01T00:00:00', 365 % 17, 'new year'],
  ['2025-12-31T12:00:00', 16, 'before 2026'],
];
for (const [local, index, name] of DAYS) {
  ok(`index: ${name}`, dailyDuaIndex(new Date(local), 17) === index, dailyDuaIndex(new Date(local), 17));
  const page = await open(390, { before: clock(local) });
  const items = await shown(page);
  ok(`page: ${name}`, matches(items, index), JSON.stringify(items).slice(0, 80));
  if (items[0]?.quran) ok(`${name}: Quran in the King Fahd font only`, items[0].font === 'UthmanicHafs1Ver18', items[0].font);
  ok(`${name}: no errors`, !page.errors.length, page.errors.join());
  await close(page);
}

// توقيت صيفي: كل يوم متتالٍ يقدّم دعاءً واحدًا بالضبط
{
  const page = await open(390, { before: (p) => p.emulateTimezone('Africa/Cairo') });
  const wrong = await page.evaluate((source) => {
    const index = new Function(`const DAY_MS = 86400000, FIRST_DAY = Date.UTC(2026, 0, 1); return (${source});`)();
    const bad = [];
    for (let day = 1; day < 365; day++) {
      const step = (index(new Date(2026, 0, day + 1, 0, 30), 17) - index(new Date(2026, 0, day, 23, 30), 17) + 17) % 17;
      if (step !== 1) bad.push(day);
    }
    return bad;
  }, dailyDuaIndex.toString());
  ok('daylight saving: one step per day', !wrong.length, wrong.join());
  await close(page);
}

for (const event of ['visibilitychange', 'pageshow']) {
  const page = await open(390, { before: clock('2026-01-01T23:59:00') });
  await page.evaluate((name) => {
    window.setNow('2026-01-02T00:01:00');
    (name === 'pageshow' ? window : document).dispatchEvent(new Event(name));
  }, event);
  const items = await shown(page);
  ok(`${event} on a new day updates the dua`, matches(items, 1), JSON.stringify(items).slice(0, 80));
  await close(page);
}

for (const size of [390, 1280]) {
  const page = await open(size, {
    before: async (p) => {
      await clock('2026-01-10T12:00:00')(p);
      await fakeClipboard(p);
    },
  });
  await show(page);
  await page.evaluate(() => document.querySelector('home-daily-dua [data-copy]').click());
  await wait(200);
  const state = await page.evaluate(() => ({
    copied: window.copied,
    done: document.querySelector('home-daily-dua [data-copy]').hasAttribute('data-done'),
    status: document.querySelector('home-daily-dua [data-status]').textContent,
  }));
  ok(`${size} copy copies the shown dua and confirms`, state.copied === DUAS[9].text && state.done && state.status === 'تم النسخ', JSON.stringify(state).slice(0, 80));
  await page.evaluate(() => document.querySelector('home-daily-dua [data-share]').click());
  await wait(200);
  const shared = await page.evaluate(() => window.copied);
  ok(`${size} share without system share copies text and link`, shared === `${DUAS[9].text}\n${new URL(page.url()).origin}/`);
  await wait(2200);
  ok(`${size} confirmation goes away`, await page.evaluate(() => !document.querySelector('home-daily-dua [data-done]')));
  const layout = await page.evaluate(() => {
    const right = (s) => Math.round(document.querySelector(s).getBoundingClientRect().right);
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      fixed: right('#dua h2'),
      daily: right('#daily-dua-title'),
      motionOnText: document
        .getAnimations()
        .filter((a) => a.effect.target.closest('home-daily-dua [data-item], home-daily-dua h2')).length,
    };
  });
  ok(`${size} no sideways scroll`, layout.overflow <= 0, layout.overflow);
  ok(`${size} same right edge as the fixed dua`, layout.fixed === layout.daily, `${layout.fixed} ${layout.daily}`);
  ok(`${size} no motion on the dua`, layout.motionOnText === 0, layout.motionOnText);
  const loops = () =>
    page.evaluate(
      () =>
        document
          .querySelector('home-daily-dua')
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === 'running').length,
    );
  ok(`${size} the sun moves while on screen`, (await loops()) === 1);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await wait(500);
  ok(`${size} and pauses off screen`, (await loops()) === 0);
  ok(`${size} no errors`, !page.errors.length, page.errors.join());
  await close(page);
}

// بعد تنقل ClientRouter ذهابًا وإيابًا
{
  const page = await open(390, {
    before: async (p) => {
      await clock('2026-01-02T12:00:00')(p);
      await fakeClipboard(p);
    },
  });
  for (const href of ['/tasbeeh', '/']) {
    await page.evaluate((to) => {
      const link = Object.assign(document.createElement('a'), { href: to });
      document.body.append(link);
      link.click();
    }, href);
    await page.waitForFunction((to) => location.pathname === to, {}, href);
    await wait(600);
  }
  const items = await shown(page);
  await page.evaluate(() => document.querySelector('home-daily-dua [data-copy]').click());
  await wait(200);
  const copied = await page.evaluate(() => window.copied);
  ok('after client navigation: today and copy still work', matches(items, 1) && copied === DUAS[1].text && !page.errors.length, page.errors.join());
  await close(page);
}

{
  const page = await open(390, { js: false });
  const items = await shown(page);
  ok('no JS: the first dua in full', matches(items, 0), JSON.stringify(items).slice(0, 80));
  const buttons = await page.evaluate(() => [...document.querySelectorAll('home-daily-dua button')].filter((b) => b.checkVisibility()).length);
  ok('no JS: no buttons', buttons === 0, buttons);
  await close(page);
}

{
  const page = await open(390, {
    before: async (p) => {
      await lockStorage(p);
      await clock('2026-01-02T12:00:00')(p);
    },
  });
  ok('storage locked: today shows, no errors', matches(await shown(page), 1) && !page.errors.length, page.errors.join());
  await close(page);
}

await browser.close();
