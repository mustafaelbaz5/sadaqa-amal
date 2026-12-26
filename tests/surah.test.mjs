// قارئ السورة: الأدوات ولوحة المفاتيح والصوت والتفسير والعلامة وحجم الخط وانقطاع الخدمات. يحتاج إنترنت.
import { browser, close, lockStorage, ok, open as openPage, wait } from './lib.mjs';

const open = async (w, h, options) => {
  const page = await openPage([w, h], { url: '/quran/67', ...options });
  await page.waitForFunction(() => document.documentElement.classList.contains('quran-font-ready'), { timeout: 20000 });
  await wait(400);
  return page;
};
const spy = async (pg) => pg.evaluateOnNewDocument(() => {
  const A = window.Audio; window.__audios = [];
  window.Audio = function (src) { const a = new A(src); window.__audios.push(a); return a; };
  window.__copied = null; window.__shared = null;
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied = t; } } });
  navigator.share = async (d) => { window.__shared = d; };
});
const active = (p) => p.evaluate(() => document.activeElement.id || document.activeElement.dataset.tool || document.activeElement.tagName);
const st = (p, sel, fn) => p.$eval(sel, fn);
const isOpen = (p) => st(p, '[data-panel]', (e) => 'open' in e.dataset);
const label = (p) => st(p, '[data-tool="listen"] [data-label]', (e) => e.textContent);

let p = await open(390, 844, { before: spy });
const net = []; p.on('request', (r) => /alquran|everyayah/.test(r.url()) && net.push(r.url()));
ok('no audio/tafsir request on load', net.length === 0 && (await p.evaluate(() => __audios.length)) === 0);
// keyboard
await p.focus('#ayah-2'); await p.keyboard.press('Enter');
ok('Enter opens tools, focus on first tool', (await isOpen(p)) && (await active(p)) === 'listen');
const order = [];
for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); order.push(await active(p)); }
ok('Tab walks tools ' + order, order.join() === 'tafsir,bookmark,copy,share');
await p.keyboard.press('Escape');
ok('Escape closes and returns focus to ayah', !(await isOpen(p)) && (await active(p)) === 'ayah-2');
await p.keyboard.press('Space');
ok('Space opens', await isOpen(p));
const ax = await p.accessibility.snapshot({ root: await p.$('#ayah-2') });
const norm = (t) => t.replace(/\s+/g, ' ');
ok('screen reader: button named by ayah text', ax.role === 'button' && norm(ax.name) === norm(await st(p, '#ayah-2', (e) => e.textContent)));
await p.keyboard.press('Escape');
// selection
await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('#ayah-3')); getSelection().removeAllRanges(); getSelection().addRange(r); document.querySelector('#ayah-3').click(); });
ok('click with selected text does not open', !(await isOpen(p)));
await p.evaluate(() => getSelection().removeAllRanges());
const box = await (await p.$('#ayah-1')).boundingBox();
await p.mouse.move(360, box.y + 25); await p.mouse.down(); await p.mouse.move(120, box.y + 25, { steps: 8 }); await p.mouse.up();
ok('mouse drag selection does not open', !(await isOpen(p)));
await p.evaluate(() => getSelection().removeAllRanges());
// no reflow on select
// مواضع الكلمات نفسها (مستطيلات العنصر قد تندمج مع التظليل بلا حركة)
const rects = () => p.$eval('[data-ayahs]', (root) => JSON.stringify([...root.querySelectorAll('.ayah')].flatMap((e) => [...e.firstChild.data.matchAll(/[^ \u00a0]+/g)].map((m) => { const g = document.createRange(); g.setStart(e.firstChild, m.index); g.setEnd(e.firstChild, m.index + m[0].length); const q = g.getBoundingClientRect(); return [Math.round(q.x), Math.round(q.y + scrollY), Math.round(q.width)]; }))));
const before = await rects(); await p.evaluate(() => document.querySelector('#ayah-4').click());
await p.click('[data-tool="bookmark"]'); ok('select/bookmark does not move any line', before === (await rects()));
ok('bookmark saved + message', (await p.evaluate(() => localStorage.getItem('sa:bookmark'))) === '{"surah":67,"ayah":4}' && (await st(p, '[data-status]', (e) => e.textContent)) === 'حُفظت العلامة');
const text4 = await st(p, '#ayah-4', (e) => e.textContent);
await p.click('[data-tool="copy"]');
const copied = await p.evaluate(() => __copied);
ok('copy = exact ayah + ref', copied.startsWith(text4 + '\n') && copied.endsWith('، الآية 4') && (await st(p, '[data-status]', (e) => e.textContent)) === 'تم النسخ');
await p.click('[data-tool="share"]');
const shared = await p.evaluate(() => __shared);
ok('share text + url', shared.text === copied && shared.url.endsWith('/quran/67#ayah-4'));
// audio
await p.click('[data-tool="listen"]'); await wait(2500);
ok('audio plays 067004, button = إيقاف', (await label(p)) === 'إيقاف' && (await p.evaluate(() => !__audios.at(-1).paused && __audios.at(-1).currentTime > 0)) && net.some((u) => u.endsWith('/067004.mp3')));
await p.click('[data-tool="listen"]');
ok('stop', (await label(p)) === 'استماع' && (await p.evaluate(() => __audios.at(-1).paused)));
// tafsir cached
await p.click('[data-tool="tafsir"]'); await p.waitForFunction(() => document.querySelector('[data-tafsir-text]').textContent.length > 5);
await p.evaluate(() => document.querySelector('#ayah-7').click()); await p.click('[data-tool="tafsir"]'); await wait(300);
ok('tafsir fetched once', net.filter((u) => u.includes('alquran')).length === 1);
// reload: bookmark mark
await p.reload({ waitUntil: 'networkidle0' });
ok('bookmark mark on return', (await p.$$eval('[data-bookmarked]', (e) => e.map((x) => x.id).join())) === 'ayah-4');
// size
for (let i = 0; i < 12; i++) await p.click('[data-size-step="2"]').catch(() => {});
const dis = () => p.$$eval('[data-size-step]', (e) => e.map((x) => x.disabled).join());
ok('max 44, plus disabled', (await st(p, '[data-ayahs]', (e) => getComputedStyle(e).fontSize)) === '44px' && (await dis()) === 'false,true');
await p.reload({ waitUntil: 'networkidle0' });
ok('size kept in session', (await st(p, '[data-ayahs]', (e) => getComputedStyle(e).fontSize)) === '44px');
for (let i = 0; i < 12; i++) await p.click('[data-size-step="-2"]').catch(() => {});
ok('min 22, minus disabled', (await st(p, '[data-ayahs]', (e) => getComputedStyle(e).fontSize)) === '22px' && (await dis()) === 'true,false');
await p.evaluate(() => sessionStorage.clear());
// lastRead
await p.evaluate(() => { localStorage.removeItem('sa:lastRead'); window.__writes = 0; const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sa:lastRead') __writes++; s.call(this, k, v); }; });
for (let y = 200; y <= 1000; y += 40) { await p.evaluate((y) => scrollTo(0, y), y); await wait(30); }
await wait(1200);
const lr = await p.evaluate(() => [localStorage.getItem('sa:lastRead'), __writes]);
ok(`lastRead ${lr[0]} writes=${lr[1]}`, lr[0] && lr[1] <= 2);
// ClientRouter: leave while audio plays, come back
await p.evaluate(() => { scrollTo(0, 0); document.querySelector('#ayah-1').click(); });
await p.click('[data-tool="listen"]'); await wait(1500);
await p.evaluate(() => { window.__marker = 1; scrollTo(0, 0); document.querySelector('.brand').click(); });
await p.waitForFunction(() => location.pathname === '/' && !document.querySelector('surah-reader'));
ok('audio stops on client navigation', await p.evaluate(() => window.__marker === 1 && __audios.every((a) => a.paused)));
await p.evaluate(() => history.back());
await p.waitForSelector('surah-reader'); await wait(800);
await p.click('#ayah-2'); await wait(300);
ok('works after navigating back', await isOpen(p));
await p.keyboard.press('Escape');
ok('no page errors', !p.errors.length, p.errors.join(' | '));
await close(p);

// hash
p = await open(390, 844, { url: '/quran/67#ayah-20' }); await wait(1200);
const hr = await st(p, '#ayah-20', (e) => ({ sel: 'selected' in e.dataset, top: e.getBoundingClientRect().top, bottom: e.getBoundingClientRect().bottom }));
ok(`#ayah-20 scrolled + highlighted, panel closed (top=${Math.round(hr.top)})`, hr.sel && hr.top >= 0 && hr.bottom <= 844 && !(await isOpen(p)));

await close(p);

// blocked services, then retry
let block = true;
p = await open(390, 844, { before: async (pg) => { await spy(pg); await pg.setRequestInterception(true); pg.on('request', (r) => block && /everyayah|alquran\.cloud/.test(r.url()) ? r.abort() : r.continue()); } });
await p.click('#ayah-3'); await p.click('[data-tool="listen"]'); await p.click('[data-tool="tafsir"]'); await wait(1500);
const hidden = (sel) => st(p, sel, (e) => e.hidden);
ok('blocked: both messages, ayahs still visible', !(await hidden('[data-audio-error]')) && !(await hidden('[data-tafsir-error]')) && (await p.$$('.ayah')).length === 30);
block = false;
await p.focus('[data-audio-retry]'); await p.keyboard.press('Enter'); await wait(2500);
ok('audio retry succeeds', (await hidden('[data-audio-error]')) && (await label(p)) === 'إيقاف' && (await p.evaluate(() => __audios.at(-1).currentTime > 0)));
await p.focus('[data-tafsir-retry]'); await p.keyboard.press('Enter');
await p.waitForFunction(() => document.querySelector('[data-tafsir-text]').textContent.length > 5, { timeout: 15000 });
ok('tafsir retry succeeds, focus kept in panel', (await hidden('[data-tafsir-error]')) && (await p.evaluate(() => !!document.activeElement.closest('[data-panel]'))));
await close(p);

// locked storage
p = await open(390, 844, { before: lockStorage });
await p.click('[data-size-step="2"]'); await p.click('#ayah-2'); await p.click('[data-tool="bookmark"]');
const msg = await st(p, '[data-status]', (e) => e.textContent);
await p.click('[data-close]'); await p.evaluate(() => scrollTo(0, 600)); await wait(1200);
ok(`storage locked: no errors, message="${msg}"`, !p.errors.length, p.errors.join(' | '));
await close(p);

// motion
for (const value of ['reduce', 'no-preference']) {
  p = await open(390, 844, { before: (pg) => pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value }]) });
  const at = await p.evaluate(() => new Promise((res) => { document.querySelector('#ayah-1').click(); requestAnimationFrame(() => { const s = getComputedStyle(document.querySelector('[data-panel]')); res([s.opacity, s.transform, s.transitionDuration]); }); }));
  const still = at[0] === '1' && at[1] === 'none';
  ok(`panel motion with ${value}`, value === 'reduce' ? still : !still, at.join(' '));
  await close(p);
}
await browser.close();
