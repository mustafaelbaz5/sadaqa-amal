// الأدعية: النصوص من content حرفيًا، التبويبات بالكيبورد والـhash، النسخ والمشاركة، صورة الدعاء، بلا JS والمقاسات.
import { readFileSync } from 'node:fs';
import { browser, close, ok, open, origin, wait } from './lib.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../content/${path}`, import.meta.url), 'utf8'));
const deceased = read('duas-deceased.json');
const quran = read('duas-quran.json');
const nabawi = read('duas-nabawi.json');
const { surahs } = read('quran-hafs.json');

const decode = (s) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const textsOf = (html, attr) =>
  [...html.matchAll(new RegExp(`<p[^>]*\\s${attr}(?=[\\s=>])[^>]*>([\\s\\S]*?)</p>`, 'g'))].map((m) => decode(m[1]));

const general = deceased.original.filter((d) => !deceased.feminine.some((f) => f.of === d.id));
const expected = [
  ...deceased.feminine.map((d) => [d.id, d.text]),
  ...general.map((d) => [d.id, d.text]),
  ...quran.map((d) => [`${d.surah}-${d.ayah}`, d.text]),
  ...[...new Set(nabawi.map((d) => d.category))].flatMap((c) => nabawi.filter((d) => d.category === c).map((d) => [d.id, d.text])),
];

{
  const response = await fetch(`${origin}/duas`);
  const html = await response.text();
  const ids = [...html.matchAll(/data-entry="([^"]+)"/g)].map((m) => m[1]);
  ok('/duas answers 200', response.status === 200);
  ok('every dua once, feminine first, in order', ids.join() === expected.map(([id]) => id).join(), ids.join());
  ok('every dua text matches content letter for letter', JSON.stringify(textsOf(html, 'data-text')) === JSON.stringify(expected.map(([, t]) => t)));
  const originals = deceased.feminine.map((f) => deceased.original.find((d) => d.id === f.of).text);
  ok('original texts match content', JSON.stringify(textsOf(html, 'data-original-text')) === JSON.stringify(originals));
  const sources = [...deceased.feminine.map((d) => d.label), ...general.map((d) => d.source), ...nabawi.map((d) => d.source)];
  // الشرطة الطويلة في content تُعرض فاصلة
  ok('every source shown', sources.every((s) => decode(html).includes(s.replaceAll(' — ', '، '))));
  const lines = [...html.matchAll(/<p class="source"[^>]*>([\s\S]*?)<\/p>|data-credit="([^"]*)"/g)].map((m) => m[1] ?? m[2]);
  ok('no em dash in any source or copied credit', lines.length > 0 && !lines.some((l) => l.includes('—')), lines.filter((l) => l.includes('—')).join());
  ok('quran duas link to their ayah', quran.every((d) => html.includes(`href="/quran/${d.surah}#ayah-${d.ayah}"`)));
}

// يلتقط المنسوخ والمُشارَك والملفات المنزّلة والمرسوم على canvas
const spy = (page) =>
  page.evaluateOnNewDocument(() => {
    Object.assign(window, { copied: [], shared: [], saved: [], drawn: [] });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => window.copied.push(t) } });
    Object.defineProperty(navigator, 'share', { value: async (d) => window.shared.push(d), configurable: true });
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.download) return click.call(this);
      const name = this.download;
      fetch(this.href)
        .then((r) => r.blob())
        .then(createImageBitmap)
        .then((image) => window.saved.push({ name, width: image.width, height: image.height }));
    };
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      window.drawn.push({ text: args[0], font: this.font, y: args[2], width: this.measureText(args[0]).width });
      return fillText.apply(this, args);
    };
  });

const state = (page) =>
  page.evaluate(() => ({
    hash: location.hash,
    selected: document.querySelector('[role=tab][aria-selected=true]')?.textContent.trim(),
    visible: [...document.querySelectorAll('[role=tabpanel]')].filter((p) => !p.hidden).map((p) => p.id).join(),
    focused: document.activeElement?.textContent.trim(),
    tabbable: [...document.querySelectorAll('[role=tab]')].filter((t) => t.tabIndex === 0).length,
  }));
const is = (s, label, id) => s.selected === label && s.visible === id && s.tabbable === 1;

{
  const page = await open(390, { url: '/duas', before: spy });
  let s = await state(page);
  ok('default tab: for the deceased', is(s, 'للمتوفاة', 'deceased') && s.hash === '', JSON.stringify(s));
  await page.focus('#tab-deceased');
  for (const [key, label, id] of [['ArrowLeft', 'قرآنية', 'quran'], ['ArrowLeft', 'نبوية', 'nabawi'], ['ArrowLeft', 'للمتوفاة', 'deceased'], ['ArrowRight', 'نبوية', 'nabawi'], ['Home', 'للمتوفاة', 'deceased'], ['End', 'نبوية', 'nabawi']]) {
    await page.keyboard.press(key);
    s = await state(page);
    ok(`key ${key} -> ${id}`, is(s, label, id) && s.hash === `#${id}` && s.focused === label, JSON.stringify(s));
  }
  await page.click('#tab-quran');
  ok('click selects and sets the hash', is((s = await state(page)), 'قرآنية', 'quran') && s.hash === '#quran');
  await page.evaluate(() => (location.hash = '#nabawi'));
  await wait(100);
  ok('hash change selects the tab', is(await state(page), 'نبوية', 'nabawi'));
  ok('no errors', !page.errors.length, page.errors.join());
  await close(page);
}

{
  const page = await open(390, { url: '/duas#quran', before: spy });
  ok('shared link opens its tab', is(await state(page), 'قرآنية', 'quran'));
  const press = (id, hook) => page.$eval(`[data-entry="${id}"] [${hook}]`, (e) => e.click());
  const first = quran[0];
  const id = `${first.surah}-${first.ayah}`;
  const quoted = `${first.text}\n${surahs[first.surah - 1].name}، الآية ${first.ayah}`;
  await press(id, 'data-copy');
  await press(id, 'data-share');
  await wait(100);
  const got = await page.evaluate(() => ({ copied: window.copied, shared: window.shared, done: document.querySelectorAll('[data-done]').length, status: document.querySelector('[data-status]').textContent }));
  ok('copy: text and ayah reference', got.copied[0] === quoted, got.copied[0]);
  ok('copy confirms', got.done === 1 && got.status === 'تم النسخ');
  ok('share: text and tab link', got.shared[0]?.text === quoted && got.shared[0]?.url === `${origin}/duas#quran`, JSON.stringify(got.shared));

  await page.click('#tab-deceased');
  await press('d1f', 'data-toggle');
  ok('original text opens', await page.$eval('#original-d1f', (e) => e.checkVisibility()) && (await page.$eval('[data-entry=d1f] [data-toggle]', (e) => e.getAttribute('aria-expanded'))) === 'true');
  ok('image code not loaded before asking', !(await page.evaluate(() => performance.getEntriesByType('resource').some((r) => /\/image\./.test(r.name)))));

  // أقصر دعاء وأطول دعاء وآية طويلة
  const byLength = [...expected].sort((a, b) => a[1].length - b[1].length);
  for (const [entry, text] of [byLength[0], byLength.at(-1), [id, first.text]]) {
    await page.evaluate(() => Object.assign(window, { saved: [], drawn: [] }));
    await press(entry, 'data-image');
    await page.waitForFunction(() => window.saved.length, { timeout: 20000 });
    const { files, drawn } = await page.evaluate(() => ({ files: window.saved, drawn: window.drawn }));
    const isQuran = /^\d/.test(entry);
    const body = drawn.filter((d) => d.y < 960);
    const words = (t) => t.split(/\s+/).filter(Boolean).join(' ');
    ok(`image ${entry}: png 1080x1350`, files[0].name === `dua-${entry}.png` && files[0].width === 1080 && files[0].height === 1350, JSON.stringify(files));
    ok(`image ${entry}: whole text, inside the frame`, words(body.map((d) => d.text).join(' ')) === words(text) && body.every((d) => d.width <= 840 && d.y > 250), `${text.length}`);
    ok(`image ${entry}: font`, body.every((d) => d.font.includes(isQuran ? 'UthmanicHafs1Ver18' : 'Scheherazade New')), body[0].font);
    ok(`image ${entry}: dedication`, drawn.some((d) => d.text === 'على روح الدكتورة أمل العوضي الديب، رحمها الله'));
  }
  ok('no errors after images', !page.errors.length, page.errors.join());
  await close(page);
}

{
  // خط المصحف لا يصل: لا صورة بخط بديل
  const page = await open(390, {
    url: '/duas#quran',
    before: async (p) => {
      await spy(p);
      await p.setRequestInterception(true);
      p.on('request', (r) => (r.url().includes('UthmanicHafs') ? r.abort() : r.continue()));
    },
  });
  await page.$eval('#quran [data-image]', (e) => e.click());
  await page.waitForFunction(() => document.querySelector('#quran [data-image-status]').textContent === 'تعذر تجهيز الصورة.', { timeout: 20000 });
  ok('no quran font: no image, a message', await page.evaluate(() => !window.saved.length && !window.drawn.length));
  await close(page);
}

const layout = () => {
  const visible = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, .skip-link, .font-notice');
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll('a, button')].filter(visible).filter((e) => {
      const box = e.getBoundingClientRect();
      return box.width && (box.width < 43.5 || box.height < 43.5);
    }).map((e) => `${e.tagName} ${e.textContent.trim().slice(0, 20)}`),
  };
};
for (const size of [320, 390, 1280]) {
  const page = await open(size, { url: '/duas' });
  for (const id of ['deceased', 'quran', 'nabawi']) {
    await page.click(`#tab-${id}`);
    const { overflow, small } = await page.evaluate(layout);
    ok(`${size} ${id}: no horizontal scroll, 44px targets`, overflow <= 0 && !small.length, JSON.stringify({ overflow, small }));
  }
  await close(page);
}
{
  const page = await open(390, { url: '/duas', js: false });
  const found = await page.evaluate(() => ({
    headings: [...document.querySelectorAll('.panel h2')].filter((h) => h.getBoundingClientRect().height > 20).map((h) => h.textContent),
    texts: [...document.querySelectorAll('[data-text], [data-original-text]')].every((e) => e.getBoundingClientRect().height > 0),
    buttons: [...document.querySelectorAll('.entry button')].some((b) => b.checkVisibility()),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  ok('no JS: all three sections and texts shown, no dead buttons', found.headings.join() === 'للمتوفاة,قرآنية,نبوية' && found.texts && !found.buttons && found.overflow <= 0, JSON.stringify(found));
  await close(page);
}
{
  const page = await open(390, { url: '/duas', reduce: true });
  ok('reduced motion: no transition on tabs', await page.$eval('[data-tab]', (e) => parseFloat(getComputedStyle(e, '::after').transitionDuration) === 0));
  await close(page);
}
await browser.close();
