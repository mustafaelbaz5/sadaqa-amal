// أبواب الخير: نص الحديث من content حرفيًا، روابط الجهات، العمل بلا JS، وتوقف الحركة.
// ومعها: الذكريات مخفية تمامًا ما دامت صورها أقل من اثنتين.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { browser, close, ok, open, origin, wait } from './lib.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../content/${path}`, import.meta.url), 'utf8'));
const { text, source } = read('fixed-texts.json').charity_hadith;
const charities = read('charities.json');

const inspect = () => ({
  title: document.title,
  h1: document.querySelector('h1').textContent,
  hadith: document.querySelector('blockquote').textContent,
  source: document.querySelector('figcaption').textContent,
  links: [...document.querySelectorAll('.charities a')].map((a) => ({
    name: a.querySelector('.name').textContent,
    domain: a.querySelector('.domain').textContent,
    url: a.getAttribute('href'),
    target: a.target,
    rel: a.rel,
    spoken: a.querySelector('.sr-only').textContent,
    visible: a.checkVisibility(),
  })),
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  main: document.querySelector('main').textContent,
});
const expected = charities.map(({ name, url }) => ({
  name,
  domain: new URL(url).hostname.replace(/^www\./, ''),
  url,
  target: '_blank',
  rel: 'noopener noreferrer',
  spoken: 'يفتح موقع الجهة',
  visible: true,
}));

for (const js of [true, false]) {
  for (const size of [320, 390, 1280]) {
    const page = await open(size, { url: '/charity', js });
    const found = await page.evaluate(inspect);
    const label = `${size} ${js ? 'JS' : 'no JS'}`;
    ok(`${label} heading and tab title`, found.h1 === 'أبواب الخير' && found.title === 'أبواب الخير — صدقة جارية', found.title);
    ok(`${label} hadith matches content letter for letter`, found.hadith === text && found.source === source);
    ok(`${label} 8 charity links`, found.links.length === 8 && JSON.stringify(found.links) === JSON.stringify(expected), JSON.stringify(found.links));
    ok(`${label} no check notes on the page`, charities.every((c) => !found.main.includes(c.checked) && !found.main.includes(c.opens)));
    ok(`${label} no horizontal scroll, no errors`, found.overflow <= 0 && !page.errors.length, `${found.overflow} ${page.errors.join()}`);
    await close(page);
  }
}

const loops = (page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime === Infinity)
      .map((a) => a.effect.target.className),
  );
{
  const page = await open(390, { url: '/charity' });
  await wait(400);
  const running = await loops(page);
  ok('one quiet loop, on the decoration only', running.length === 1 && String(running[0]).includes('light'), running.join());
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await wait(500);
  ok('loop pauses off screen', !(await loops(page)).length);
  await page.evaluate(() => {
    scrollTo({ top: 0, behavior: 'instant' });
    document.querySelector('[data-motion-toggle]').click();
  });
  await wait(500);
  ok('visitor button stops the loop', !(await loops(page)).length);
  await close(page);
}
{
  const page = await open(390, { url: '/charity', reduce: true });
  await wait(400);
  ok('reduced motion: nothing loops', !(await loops(page)).length);
  await close(page);
}

const folder = new URL('../assets/photos/memories/', import.meta.url);
const photos = existsSync(folder) ? readdirSync(folder).filter((name) => /\.(jpe?g|png|webp|avif)$/i.test(name)).length : 0;
const shown = photos >= 2;
const { status } = await fetch(`${origin}/memories`);
ok(`${photos} photos: /memories ${shown ? 'exists' : 'is 404'}`, status === (shown ? 200 : 404), status);
for (const url of ['/', '/charity', '/tasbeeh', '/quran/67']) {
  const page = await open(390, { url });
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href^="/memories"]')].length);
  ok(`${photos} photos: ${url} ${shown ? 'links to' : 'has no link to'} memories`, shown ? links > 0 : links === 0, links);
  await close(page);
}
await browser.close();
