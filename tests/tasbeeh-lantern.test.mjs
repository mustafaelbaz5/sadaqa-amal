// الفانوس المتأرجح في المسبحة: السحب، حد الميل، السكون، اللمس، والتقليل.
import { browser, ok, open as openPage, wait } from './lib.mjs';

const open = ({ w = 390, h = 844, url = '/tasbeeh', ...rest } = {}) => openPage([w, h], { url, ...rest });
const count = (p) => p.$eval('[data-count]', (e) => Number(e.textContent));
// ميل الفانوس بالدرجات من مصفوفة التحويل
const tilt = (p) => p.$eval('tasbeeh-board lantern-swing [data-sway]', (e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return Math.atan2(m.b, m.a) * 180 / Math.PI; });
const swinging = (p) => p.$eval('lantern-swing', (e) => e.hasAttribute('data-swinging'));
const grip = async (p) => { const q = await (await p.$('[data-grip]')).boundingBox(); return [q.x + q.width / 2, q.y + q.height * 0.6]; };
const scrollW = (p) => p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);

{ const p = await open();
  await p.evaluate(() => localStorage.setItem('sa:tasbeeh', JSON.stringify({ dhikr: 'سبحان الله', count: 0, target: null, custom: null }))); await p.reload({ waitUntil: 'networkidle0' });
  const [x, y] = await grip(p);
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 60, y, { steps: 8 }); await wait(60);
  const t = await tilt(p);
  ok('drag 60px tilts lantern (bottom follows pointer)', t < -5 && t >= -16.01, t.toFixed(1));
  await p.mouse.up();
  ok('drag 60px does not count', await count(p) === 0, await count(p));
  const seen = [];
  for (let i = 0; i < 12; i++) { await wait(150); seen.push(await tilt(p)); }
  ok('release swings to both sides, within 16', Math.max(...seen) > 1 && Math.min(...seen) < -1 && seen.every((v) => Math.abs(v) <= 16.01), seen.map((v) => v.toFixed(1)).join(' '));
  const start = Date.now();
  await p.waitForFunction(() => !document.querySelector('lantern-swing').hasAttribute('data-swinging'), { timeout: 15000 });
  ok('loop stops at rest', true, `after ${((Date.now() - start) / 1000 + 1.8).toFixed(1)}s`);
  const frames = await p.evaluate(async () => { let n = 0; const real = window.requestAnimationFrame; window.requestAnimationFrame = (f) => (n++, real(f)); await new Promise((r) => setTimeout(r, 500)); window.requestAnimationFrame = real; return n; });
  ok('no rAF calls at rest, transforms cleared', frames === 0 && await p.$eval('lantern-swing', (e) => [...e.querySelectorAll('*')].every((c) => !c.style.transform)), frames);
  await p.mouse.click(x, y);
  ok('press on lantern counts exactly 1', await count(p) === 1, await count(p));
  ok('press pushes it', await swinging(p));
  await p.mouse.down(); await p.mouse.move(x + 5, y); await p.mouse.up();
  ok('press with 5px wobble counts 1', await count(p) === 2, await count(p));
  await p.mouse.down(); await p.mouse.move(x + 40, y, { steps: 4 }); await p.mouse.move(x, y, { steps: 4 }); await p.mouse.up();
  ok('drag out and back does not count', await count(p) === 2, await count(p));
  await Promise.all(Array.from({ length: 50 }, () => p.mouse.click(x, y)));
  ok('50 rapid presses on lantern = 50', await count(p) === 52, await count(p));
  ok('slides do not pile up', await p.evaluate(() => document.querySelector('[data-count]').getAnimations().length <= 1 && [...document.querySelectorAll('[data-bead]')].every((e) => e.getAnimations().length <= 1)));
  await wait(400);
  ok('tilt stays within 16 after rapid taps', Math.abs(await tilt(p)) <= 16);
  ok('grip hidden from AT, not focusable', await p.$eval('lantern-swing', (e) => e.getAttribute('aria-hidden') === 'true' && !e.querySelector('button,a,[tabindex]')));
  ok('no errors', !p.errors.length, p.errors.join()); }

for (const [w, h] of [[390, 844], [320, 568]]) {
  const p = await open({ w, h });
  const [x, y] = await grip(p);
  for (const dx of [300, -300]) {
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y, { steps: 6 }); await wait(400);
    const [sw, iw] = await scrollW(p);
    ok(`${w} max tilt ${dx > 0 ? 'right' : 'left'}: no x-scroll`, sw <= iw && Math.abs(Math.abs(await tilt(p)) - 16) < 0.1, `${sw}/${iw} ${(await tilt(p)).toFixed(1)}`);
    await p.mouse.up();
  }
  ok(`${w} no count from drags`, await count(p) === 0);
}

{ const p = await open({ touch: true });
  const [x, y] = await grip(p);
  const cdp = await p.createCDPSession();
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await touch('touchStart', [{ x, y }]);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: x + i * 10, y }]); await wait(20); }
  await wait(60);
  const t = await tilt(p);
  await touch('touchEnd', []);
  ok('touch horizontal drag tilts, no count', t < -5 && await count(p) === 0, t.toFixed(1));
  await wait(100);
  await p.touchscreen.tap(x, y); await wait(100);
  ok('touch tap counts 1', await count(p) === 1, await count(p));
  ok('grip pan-y', await p.$eval('[data-grip]', (e) => getComputedStyle(e).touchAction) === 'pan-y');
  ok('no errors', !p.errors.length, p.errors.join()); }

{ const p = await open({ reduce: true });
  const [x, y] = await grip(p);
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 80, y, { steps: 5 }); await wait(100);
  const a = await tilt(p); await p.mouse.up();
  await p.mouse.click(x, y); await p.mouse.click(x, y);
  ok('reduced motion: no swing, counts', a === 0 && await tilt(p) === 0 && !(await swinging(p)) && await count(p) === 2, `${a} ${await count(p)}`);
  ok('reduced motion: no slide or bead animation', await p.evaluate(() => !document.querySelector('[data-count]').getAnimations().length && !document.querySelector('[data-bead]').getAnimations().length)); }

{ const p = await open({ url: '/' });
  const go = async (href) => { await p.$eval(`a[href="${href}"]`, (e) => e.click()); await p.waitForFunction((h) => location.pathname.replace(/\/$/, '') === h.replace(/\/$/, ''), {}, href); await wait(500); };
  ok('home renders lantern', !!(await p.$('home-hero lantern-swing [data-sway]')));
  await go('/tasbeeh');
  const [x, y] = await grip(p);
  await p.mouse.click(x, y);
  await p.evaluate(() => (window.old = document.querySelector('lantern-swing')));
  await go('/');
  await wait(200);
  ok('loop stopped on leaving page', await p.evaluate(() => !window.old.hasAttribute('data-swinging')));
  await go('/tasbeeh');
  const before = await count(p);
  await p.mouse.click(x, y);
  ok('after navigation: lantern press counts 1', await count(p) === before + 1);
  ok('no errors', !p.errors.length, p.errors.join()); }
await browser.close();
