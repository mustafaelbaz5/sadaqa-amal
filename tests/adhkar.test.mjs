// الأذكار: كل الأبواب تُفتح ونصوصها من content حرفيًا، البحث، العدّ والحفظ وتجدد اليوم، بلا JS والمقاسات.
import { readFileSync } from 'node:fs';
import { browser, close, lockStorage, ok, open, origin, wait } from './lib.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../content/${path}`, import.meta.url), 'utf8'));
const index = read('adhkar-index.json');
const hisn = read('adhkar-hisn-official.json');
const seen = read('adhkar-seen.json');
const decode = (s) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const fromHisn = (id) =>
  hisn.find((c) => c.id === id).items.map((i) => ({ id: String(i.id), text: i.text, steps: index.count_steps[i.id] ?? [i.repeat] }));
const featured = index.featured.map((f) => ({
  slug: f.slug,
  title: f.title,
  items: f.chapter
    ? fromHisn(f.chapter)
    : seen.filter((i) => f.types.includes(i.type)).map((i) => ({ id: String(i.order), text: i.content, steps: [i.count], source: i.source })),
}));
const taken = [...index.hide_chapters, ...index.featured.map((f) => f.chapter)];
const chapters = [...featured, ...hisn.filter((c) => !taken.includes(c.id)).map((c) => ({ slug: String(c.id), title: c.title, items: fromHisn(c.id) }))];

{
  const bad = [];
  await Promise.all(
    chapters.map(async (chapter, n) => {
      const response = await fetch(`${origin}/adhkar/${chapter.slug}`);
      const html = await response.text();
      const found = html.split(/<article/).slice(1).map((a) => ({
        id: a.match(/data-item="([^"]+)"/)[1],
        steps: a.match(/data-steps="([^"]+)"/)[1].split(',').map(Number),
        text: decode(a.match(/<p[^>]*\sdata-text[^>]*>([\s\S]*?)<\/p>/)[1]),
        source: a.match(/<p[^>]*\sdata-source[^>]*>([\s\S]*?)<\/p>/)?.[1],
      }));
      const same = JSON.stringify(found.map((f) => ({ ...f, source: f.source && decode(f.source) }))) === JSON.stringify(chapter.items.map(({ id, steps, text, source }) => ({ id, steps, text, source })));
      const next = chapters[n + 1]?.slug;
      const link = html.match(/href="\/adhkar\/([^"]+)"[^>]*data-next/)?.[1];
      if (response.status !== 200 || !same || link !== next || !decode(html).includes(chapter.title)) bad.push(chapter.slug);
    }),
  );
  ok(`all ${chapters.length} chapter pages: 200, texts/counts/sources letter for letter, next link`, !bad.length, bad.join());
  const morning = await (await fetch(`${origin}/adhkar/morning`)).text();
  ok('fadl is never shown', seen.filter((i) => i.fadl).every((i) => !decode(morning).includes(i.fadl)));
  ok('hidden chapter has no page', (await fetch(`${origin}/adhkar/27`)).status === 404);
  const list = await (await fetch(`${origin}/adhkar`)).text();
  const links = [...list.matchAll(/href="\/adhkar\/([^"]+)"/g)].map((m) => m[1]);
  const all = hisn.filter((c) => c.id !== 27).map((c) => index.featured.find((f) => f.chapter === c.id)?.slug ?? String(c.id));
  ok('index: featured then every hisn chapter', links.join() === [...featured.map((f) => f.slug), ...all].join(), `${links.length}`);
}

{
  const page = await open(390, { url: '/adhkar' });
  const search = async (query) => {
    await page.$eval('input[type=search]', (e, q) => { e.value = q; e.dispatchEvent(new Event('input')); }, query);
    return page.evaluate(() => ({ titles: [...document.querySelectorAll('chapter-search li:not([hidden])')].map((li) => li.textContent.trim()), empty: document.querySelector('[data-empty]').textContent }));
  };
  const total = (await search('')).titles.length;
  ok('search ignores hamza', (await search('الاذان')).titles.includes('أذكار الآذان'));
  ok('search ignores tashkeel', (await search('أَذْكَارُ النَّوْم')).titles.includes('أذكار النوم'));
  const none = await search('زززز');
  ok('no results message', !none.titles.length && none.empty === 'لا توجد نتائج. جرّب كلمة أقصر.');
  const back = await search('');
  ok('clearing shows everything', back.titles.length === total && back.empty === '' && total === 131, `${total}`);
  await close(page);
}

/** حالة العداد رقم i */
const look = (page, i) =>
  page.evaluate((i) => {
    const a = document.querySelectorAll('[data-item]')[i];
    return { count: +a.querySelector('[data-count]').textContent, of: +a.querySelector('[data-of]').textContent, done: a.hasAttribute('data-complete') };
  }, i);
const tap = (page, i, times = 1) =>
  page.evaluate((i, times) => { const b = document.querySelectorAll('[data-tap]')[i]; for (let n = 0; n < times; n++) b.click(); }, i, times);
const completed = (page) => page.$eval('[data-completed]', (e) => +e.textContent);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sa:adhkar')));
const today = (page) => page.evaluate(() => new Date().toLocaleDateString('en-CA'));
const watch = (page) =>
  page.evaluate(() => {
    window.said = [];
    const live = document.querySelector('[data-announce]');
    new MutationObserver(() => live.textContent && window.said.push(live.textContent)).observe(live, { childList: true });
  });

{
  // بعد الصلاة: 66 خطوتان (3 ثم 1)، 69 أربع خطوات (33،33،33،1)
  const items = featured.find((f) => f.slug === 'after-prayer').items;
  const i66 = items.findIndex((i) => i.id === '66');
  const i69 = items.findIndex((i) => i.id === '69');
  const page = await open(390, { url: '/adhkar/after-prayer', touch: true });
  await watch(page);
  await tap(page, i69, 33);
  let now = await look(page, i69);
  ok('count_steps: first step shows 33 of 33', now.count === 33 && now.of === 33 && !now.done, JSON.stringify(now));
  await tap(page, i69);
  now = await look(page, i69);
  ok('next press starts the second step', now.count === 1 && now.of === 33);
  await tap(page, i69, 65);
  now = await look(page, i69);
  ok('last step of 1', now.count === 33 && now.of === 33 && !now.done, JSON.stringify(now));
  ok('nothing announced before completion', !(await page.evaluate(() => window.said.length)));
  await tap(page, i69);
  now = await look(page, i69);
  ok('completes at 100', now.done && (await completed(page)) === 1);
  await tap(page, i69, 5);
  ok('presses after completion are ignored', (await saved(page)).counts['after-prayer:69'] === 100);

  const box = await (await page.$$('[data-tap]'))[i66].evaluateHandle((e) => (e.scrollIntoView({ block: 'center', behavior: 'instant' }), e)).then((h) => h.boundingBox());
  for (let n = 0; n < 4; n++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await wait(100);
  ok('4 quick touches complete 3+1', (await look(page, i66)).done && (await completed(page)) === 2);
  ok('two completions, two announcements', (await page.evaluate(() => window.said.join())) === 'تم,تم', await page.evaluate(() => window.said.join()));

  await page.reload({ waitUntil: 'networkidle0' });
  ok('progress survives reload', (await completed(page)) === 2 && (await look(page, i66)).done && (await saved(page)).date === (await today(page)));
  ok('no errors', !page.errors.length, page.errors.join());

  await page.evaluate(() => localStorage.setItem('sa:adhkar', JSON.stringify({ date: '2020-01-01', counts: { 'after-prayer:69': 100 } })));
  await page.reload({ waitUntil: 'networkidle0' });
  ok('a new day starts from zero', (await completed(page)) === 0 && (await look(page, i69)).count === 0);
  await close(page);
}

{
  // اليوم يتغير والصفحة مفتوحة
  const page = await open(390, {
    url: '/adhkar/sleep',
    before: (p) =>
      p.evaluateOnNewDocument(() => {
        const Real = Date;
        window.shift = 0;
        window.Date = class extends Real {
          constructor(...args) {
            super(...(args.length ? args : [Real.now() + window.shift]));
          }
        };
      }),
  });
  await tap(page, 0, 3);
  ok('item done today', (await look(page, 0)).done);
  await page.evaluate(() => { window.shift = 86_400_000; dispatchEvent(new Event('pageshow')); });
  ok('open page resets on a new day', (await look(page, 0)).count === 0 && (await completed(page)) === 0);
  await close(page);
}

{
  const page = await open(390, { url: '/adhkar/morning' });
  await watch(page);
  const items = featured[0].items;
  const hundred = items.findIndex((i) => i.steps[0] === 100);
  const box = await (await page.$$('[data-tap]'))[hundred].evaluateHandle((e) => (e.scrollIntoView({ block: 'center', behavior: 'instant' }), e)).then((h) => h.boundingBox());
  await Promise.all(Array.from({ length: 50 }, () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)));
  ok('50 rapid clicks = 50', (await look(page, hundred)).count === 50, `${(await look(page, hundred)).count}`);

  await page.evaluate((i) => document.querySelectorAll('[data-tap]')[i].focus(), hundred);
  await page.keyboard.down('Enter');
  for (let n = 0; n < 5; n++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  ok('held Enter counts once', (await look(page, hundred)).count === 51);

  for (const [i, item] of items.entries()) await tap(page, i, item.steps[0]);
  ok('chapter finished', (await completed(page)) === items.length && (await page.$eval('.finished', (e) => e.checkVisibility())));
  ok('finishing announced', (await page.evaluate(() => window.said.at(-1))) === 'اكتمل الباب');

  await page.$eval('[data-reset]', (e) => e.click());
  ok('reset asks first', await page.$eval('dialog', (e) => e.open && e.textContent.includes('تصفير العداد؟ لن تستطيع التراجع.')));
  await page.keyboard.press('Escape');
  ok('Escape keeps the counts', (await completed(page)) === items.length);
  await page.$eval('[data-reset]', (e) => e.click());
  await page.$eval('[data-confirm]', (e) => e.click());
  ok('reset clears this chapter', (await completed(page)) === 0 && (await look(page, hundred)).count === 0 && !(await page.$eval('dialog', (e) => e.open)));

  await tap(page, 0);
  await page.$eval('[data-next]', (e) => e.click());
  await page.waitForFunction(() => location.pathname.startsWith('/adhkar/evening') && document.querySelector('[data-completed]'));
  ok('next chapter, counted separately', (await completed(page)) === 0);
  await tap(page, 0);
  ok('counters work after navigation', (await completed(page)) === 1);
  ok('no errors', !page.errors.length, page.errors.join());
  await close(page);
}

{
  const page = await open(390, { url: '/adhkar/sleep', before: lockStorage });
  await tap(page, 0, 2);
  ok('locked storage: still counts', (await look(page, 0)).count === 2);
  await tap(page, 0);
  ok('locked storage: completes, no errors', (await look(page, 0)).done && !page.errors.some((e) => !e.includes('locked')), page.errors.join());
  await close(page);
}

const layout = () => {
  const visible = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, .skip-link, .font-notice');
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll('a, button, input')].filter(visible).filter((e) => {
      const box = e.getBoundingClientRect();
      return box.width && (box.width < 43.5 || box.height < 43.5);
    }).map((e) => `${e.tagName} ${e.textContent.trim().slice(0, 20)}`),
  };
};
for (const size of [320, 390, 1280]) {
  for (const url of ['/adhkar', '/adhkar/morning', '/adhkar/after-prayer', '/adhkar/sleep', '/adhkar/47', '/adhkar/110']) {
    const page = await open(size, { url });
    const { overflow, small } = await page.evaluate(layout);
    ok(`${size} ${url}: no horizontal scroll, 44px targets`, overflow <= 0 && !small.length && !page.errors.length, JSON.stringify({ overflow, small, errors: page.errors }));
    await close(page);
  }
}
{
  const page = await open(390, { url: '/adhkar/after-prayer', js: false });
  const found = await page.evaluate(() => ({
    texts: [...document.querySelectorAll('[data-text]')].every((e) => e.getBoundingClientRect().height > 0),
    times: [...document.querySelectorAll('.times')].every((e) => e.checkVisibility()),
    dead: [...document.querySelectorAll('main button')].some((b) => b.checkVisibility()),
  }));
  ok('no JS: texts and counts shown, no dead buttons', found.texts && found.times && !found.dead, JSON.stringify(found));
  await close(page);
}
{
  const page = await open(390, { url: '/adhkar/sleep', reduce: true });
  await tap(page, 0, 3);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.effect.getComputedTiming().activeDuration > 1 && a.playState === 'running').length);
  ok('reduced motion: completion without movement', running === 0 && (await look(page, 0)).done, `${running}`);
  await close(page);
}
await browser.close();
