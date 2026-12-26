// روابط صفحات المجموعة أعلى الصفحة: موجودة والحالية معلَّمة، وغائبة عن صفحات القراءة والمسبحة، وتعمل بلا JS.
import { browser, close, ok, open } from './lib.mjs';

const QURAN = ['القرآن', '/quran', '/listen', '/radio', '/khatma'];
const ADHKAR = ['الأذكار', '/adhkar', '/tasbeeh', '/wird'];
const PAGES = [
  ['/quran', QURAN],
  ['/listen', QURAN],
  ['/radio', QURAN],
  ['/khatma', QURAN],
  ['/adhkar', ADHKAR],
  ['/wird', ADHKAR],
];

const inspect = () => {
  const nav = document.querySelector('.section-links');
  if (!nav) return null;
  const links = [...nav.querySelectorAll('a')];
  const boxes = links.map((a) => a.getBoundingClientRect());
  return {
    name: nav.getAttribute('aria-label'),
    hrefs: links.map((a) => a.getAttribute('href')),
    current: links.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.getAttribute('href')),
    visible: links.every((a) => a.checkVisibility()),
    oneRow: new Set(boxes.map((b) => Math.round(b.top))).size === 1,
    inside: boxes.every((b) => b.left >= 0 && b.right <= document.documentElement.clientWidth),
    small: boxes.filter((b) => b.width < 43.5 || b.height < 43.5).length,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    first: nav === document.querySelector('main').firstElementChild,
  };
};

for (const [url, [label, ...hrefs]] of PAGES) {
  for (const [size, js] of [[320, true], [390, false], [1280, true]]) {
    const page = await open(size, { url, js });
    const found = await page.evaluate(inspect);
    ok(
      `${size} ${url}${js ? '' : ' no JS'}: group links, current one marked, one row, 44px, no overflow`,
      !!found &&
        found.name === `أقسام ${label}` &&
        found.hrefs.join() === hrefs.join() &&
        found.current.join() === url &&
        found.visible && found.oneRow && found.inside && found.first && !found.small && found.overflow <= 0,
      JSON.stringify(found),
    );
    await close(page);
  }
}

for (const url of ['/', '/quran/67', '/adhkar/morning', '/tasbeeh', '/duas', '/charity']) {
  const page = await open(390, { url });
  ok(`${url}: no section links`, (await page.evaluate(inspect)) === null);
  await close(page);
}
await browser.close();
