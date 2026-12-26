// صفحة المصادر وصفحة 404: العناوين، الفتاوى حرفيًا من content، الروابط، بلا JS والمقاسات.
import { readFileSync } from 'node:fs';
import { browser, close, lockStorage, ok, open, origin } from './lib.mjs';

const fatwas = JSON.parse(readFileSync(new URL('../content/fatwas.json', import.meta.url), 'utf8'));
const TITLES = ['نص المصحف وخطه', 'التفسير', 'الأدعية', 'الأذكار', 'الفتاوى', 'التلاوات والإذاعة'];
const LINKS = [
  'https://qurancomplex.gov.sa', 'https://quran.com/ar', 'https://alquran.cloud/api', 'https://www.hisnmuslim.com',
  'https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB', 'https://mp3quran.net/ar', 'https://everyayah.com', 'https://www.maspero.eg/stream/7',
];

{
  const page = await open(390, { url: '/sources', js: false });
  const found = await page.evaluate(() => ({
    title: document.title,
    heading: document.querySelector('h1').textContent,
    titles: [...document.querySelectorAll('main h2')].map((h) => h.textContent),
    links: [...document.querySelectorAll('main a')].map((a) => a.getAttribute('href')),
    fatwas: [...document.querySelectorAll('[data-fatwa]')].map((f) => ({
      id: f.dataset.fatwa,
      topic: f.querySelector('h3').textContent,
      quote: f.querySelector('[data-quote]').textContent,
      by: f.querySelector('figcaption').textContent,
      url: f.querySelector('a').getAttribute('href'),
      link: f.querySelector('a').textContent,
      visible: f.checkVisibility(),
    })),
  }));
  ok('title and heading', found.title === 'المصادر — صدقة جارية' && found.heading === 'المصادر');
  ok('the six sections of docs/05', found.titles.join('|') === TITLES.join('|'), found.titles.join('|'));
  ok('all source links', LINKS.every((url) => found.links.includes(url)), LINKS.filter((url) => !found.links.includes(url)).join());
  ok(
    'every fatwa letter for letter, with its link (no JS)',
    found.fatwas.length === fatwas.length &&
      fatwas.every((f, i) => {
        const s = found.fatwas[i];
        return s.visible && s.id === f.id && s.topic === f.topic && s.quote === f.quote && s.by === f.by && s.url === f.url && s.link === 'نص الفتوى';
      }),
  );
  await close(page);
}

{
  const response = await fetch(`${origin}/404.html`);
  const html = await response.text();
  ok('404.html is built', response.status === 200 && html.includes('الصفحة غير موجودة'));
}
for (const [name, options] of [['with JS', {}], ['no JS', { js: false }], ['locked storage', { before: lockStorage }]]) {
  const page = await open(390, { url: '/404', ...options });
  const found = await page.evaluate(() => ({
    title: document.title,
    heading: document.querySelector('h1').textContent,
    text: document.querySelector('main p').textContent,
    home: [...document.querySelectorAll('main a')].map((a) => `${a.getAttribute('href')}|${a.textContent.trim()}`).join(),
    hidden: document.querySelector('lantern-swing').getAttribute('aria-hidden'),
    lit: [...document.querySelectorAll('lantern-swing [data-lit]')].map((e) => getComputedStyle(e).opacity),
  }));
  ok(`404 ${name}: texts and way home`, found.title === 'الصفحة غير موجودة — صدقة جارية' && found.heading === 'الصفحة غير موجودة' && found.text === 'قد يكون الرابط تغيّر أو كُتب خطأ.' && found.home === '/|العودة إلى الرئيسية', JSON.stringify(found));
  ok(`404 ${name}: lantern unlit and decorative`, found.hidden === 'true' && found.lit.length > 0 && found.lit.every((o) => o === '0'), found.lit.join());
  ok(`404 ${name}: no errors`, !page.errors.some((e) => !e.includes('locked')), page.errors.join());
  if (name === 'with JS') {
    await page.focus('main a');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.pathname === '/');
    ok('404: keyboard returns home', true);
  }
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
  for (const url of ['/sources', '/404']) {
    const page = await open(size, { url });
    const { overflow, small } = await page.evaluate(layout);
    ok(`${size} ${url}: no horizontal scroll, 44px targets`, overflow <= 0 && !small.length && !page.errors.length, JSON.stringify({ overflow, small, errors: page.errors }));
    await close(page);
  }
}
{
  const page = await open(390, { url: '/404', reduce: true });
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().activeDuration > 1).length);
  ok('404 reduced motion: nothing moves', running === 0, `${running}`);
  await close(page);
}
await browser.close();
