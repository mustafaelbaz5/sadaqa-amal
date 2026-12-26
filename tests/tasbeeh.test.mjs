// المسبحة: العد والحفظ والتراجع والنوافذ ولوحة المفاتيح والمقاسات والتخزين التالف أو المقفول.
import { browser, lockStorage, ok, open as openPage, wait } from './lib.mjs';

/** يفتح المسبحة، وبحالة محفوظة معينة إن طُلبت. */
async function open({ w = 390, h = 844, pre, state, url = '/tasbeeh' } = {}) {
  const p = await openPage([w, h], { url, before: pre });
  if (state === undefined) return p;
  await p.evaluate((s) => localStorage.setItem('sa:tasbeeh', typeof s === 'string' ? s : JSON.stringify(s)), state);
  await p.reload({ waitUntil: 'networkidle0' });
  return p;
}
const text = (p, s) => p.$eval(s, (e) => e.textContent.trim());
const count = async (p) => Number(await text(p, '[data-count]'));
// الفانوس فوق زر العد: ضغطة حقيقية في مركز الزر (p.click يرفض العنصر المغطى)
const press = async (p) => { const q = await (await p.$('[data-tap]')).boundingBox(); await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); };
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sa:tasbeeh')));
const focused = (p, s) => p.evaluate((s) => document.activeElement?.matches(s), s);
const key = async (p, sel, k = 'Enter') => { await p.focus(sel); await p.keyboard.press(k); };
const watch = (p) => p.evaluate(() => {
  window.said = [];
  const live = document.querySelector('[data-announce]');
  new MutationObserver(() => live.textContent && window.said.push(live.textContent)).observe(live, { childList: true });
});
const base = { dhikr: 'سبحان الله', count: 0, target: 33, custom: null };

{ const p = await open({ state: { ...base, target: null } });
  const box = await (await p.$('[data-tap]')).boundingBox();
  await Promise.all(Array.from({ length: 50 }, () => p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)));
  ok('50 rapid mouse clicks = 50', await count(p) === 50, await count(p));
  ok('open target hides "من"', await p.$eval('[data-of]', (e) => getComputedStyle(e).visibility === 'hidden'));
  await p.reload({ waitUntil: 'networkidle0' });
  ok('50 survives reload', await count(p) === 50 && (await saved(p)).count === 50);
  await p.evaluate(() => { const t = document.querySelector('[data-tap]'); for (let i = 0; i < 50; i++) t.click(); });
  ok('50 synchronous clicks', await count(p) === 100, await count(p));
  ok('no errors', !p.errors.length, p.errors.join()); }

{ const p = await open({ state: base }); await watch(p);
  await p.focus('[data-tap]');
  for (let i = 0; i < 16; i++) await p.keyboard.press('Space');
  for (let i = 0; i < 17; i++) await p.keyboard.press('Enter');
  ok('33 by Space+Enter', await count(p) === 33, await count(p));
  ok('announced once', JSON.stringify(await p.evaluate(() => window.said)) === '["تم"]', await p.evaluate(() => window.said.join()));
  ok('bloom state', await p.$eval('lamp-light', (e) => e.dataset.state) === 'bloom');
  await p.keyboard.press('Enter');
  ok('34th press shows 1', await count(p) === 1 && await text(p, '[data-announce]') === '');
  await p.keyboard.down('Enter'); for (let i = 0; i < 5; i++) await p.keyboard.down('Enter'); await p.keyboard.up('Enter');
  ok('held Enter counts once', await count(p) === 2, await count(p));
  await p.keyboard.down('Space'); for (let i = 0; i < 5; i++) await p.keyboard.down('Space'); await p.keyboard.up('Space');
  ok('held Space counts once', await count(p) === 3, await count(p));

  await key(p, '[data-undo]'); await p.keyboard.press('Enter'); await p.keyboard.press('Space');
  ok('undo by keyboard to 0', await count(p) === 0);
  await p.keyboard.press('Enter');
  ok('undo stays at 0, disabled, focus kept', await count(p) === 0 && await focused(p, '[data-undo][aria-disabled=true]'));

  for (let i = 0; i < 5; i++) await p.$eval('[data-tap]', (e) => e.click());
  await key(p, '[data-open=reset]');
  ok('reset dialog, focus on cancel', await focused(p, '[data-dialog=reset] [data-close]'));
  await p.keyboard.press('Escape');
  ok('Escape cancels, focus back', await count(p) === 5 && await focused(p, '[data-open=reset]'));
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  ok('cancel button keeps count', await count(p) === 5 && await focused(p, '[data-open=reset]'));
  await p.keyboard.press('Enter'); await key(p, '[data-reset-confirm]');
  ok('confirm resets, focus back', await count(p) === 0 && (await saved(p)).count === 0 && await focused(p, '[data-open=reset]'));

  for (let i = 0; i < 40; i++) await p.$eval('[data-tap]', (e) => e.click());
  await key(p, '[data-open=target]'); await key(p, '[data-target="100"]');
  ok('target 100 keeps count', await count(p) === 7 && (await saved(p)).target === 100 && await focused(p, '[data-open=target]'), await count(p));
  for (let i = 0; i < 33; i++) await p.$eval('[data-tap]', (e) => e.click());
  await p.keyboard.press('Enter'); await key(p, '[data-target="open"]');
  ok('target open keeps 40', await count(p) === 40 && (await saved(p)).target === null);
  await p.keyboard.press('Enter'); await key(p, '[data-target="33"]');
  ok('40 -> target 33 shows cycle position 7', await count(p) === 7, await count(p));

  await key(p, '[data-open=dhikr]'); await key(p, '[data-custom-open]');
  ok('custom field focused', await focused(p, '[data-custom-input]'));
  await p.keyboard.type('   '); await p.keyboard.press('Enter');
  ok('empty custom not saved', await p.$eval('[data-dialog=dhikr]', (e) => e.open) && (await saved(p)).custom === null);
  await p.keyboard.type('<img src=x onerror=alert(1)> ذكر'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter');
  ok('custom saved as text, count 0', await text(p, '[data-dhikr]') === '<img src=x onerror=alert(1)> ذكر' && await count(p) === 0 && !(await p.$('tasbeeh-board img[src=x]')) && await focused(p, '[data-open=dhikr]'));
  await p.reload({ waitUntil: 'networkidle0' });
  ok('custom restored', await text(p, '[data-dhikr]') === '<img src=x onerror=alert(1)> ذكر');
  await key(p, '[data-open=dhikr]');
  await p.keyboard.press('Escape');
  ok('picker Escape, focus back', await focused(p, '[data-open=dhikr]'));
  await p.$eval('[data-tap]', (e) => e.click());
  await p.keyboard.press('Enter'); await p.focus('[data-preset]'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter');
  ok('preset by keyboard resets count', await text(p, '[data-dhikr]') === 'الحمد لله' && await count(p) === 0);
  ok('custom stays in list', (await saved(p)).custom !== null);
  await key(p, '[data-open=dhikr]'); await key(p, '[data-custom-open]');
  await p.$eval('[data-custom-input]', (e) => (e.value = ''));
  await p.keyboard.type('ا'.repeat(200)); await p.keyboard.press('Enter');
  ok('custom capped at 80', (await text(p, '[data-dhikr]')).length === 80);
  ok('long custom: no x-scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  ok('no errors', !p.errors.length, p.errors.join()); }

for (const [w, h] of [[1280, 800], [390, 844], [320, 568]]) {
  const p = await open({ w, h, state: { ...base, count: 27 } });
  const r = await p.evaluate(() => {
    const rect = (s) => document.querySelector(s).getBoundingClientRect();
    const parts = ['tasbeeh-board lamp-light', '.dhikr', '.readout', '.tools'].map(rect);
    const overlaps = parts.slice(1).filter((q, i) => q.top < parts[i].bottom - 0.5).length;
    const outside = [...document.querySelectorAll('body *')].filter((e) => {
      if (e.closest('.glows, .glow-flare, dialog, .sr-only, .skip-link, .font-notice') || e.matches('.glow')) return false;
      const q = e.getBoundingClientRect();
      return q.width && (q.left < -0.5 || q.right > innerWidth + 0.5);
    }).map((e) => e.tagName + '.' + e.getAttribute('class'));
    const small = [...document.querySelectorAll('tasbeeh-board button')].map((e) => e.getBoundingClientRect())
      .filter((q) => q.width && (q.width < 44 || q.height < 44)).length;
    return { overlaps, outside, small, scroll: document.documentElement.scrollWidth, tools: rect('.tools').bottom, footer: rect('.site-footer').top };
  });
  ok(`${w}x${h} no x-scroll, nothing outside`, r.scroll <= w && !r.outside.length, r.scroll + ' ' + r.outside.join());
  ok(`${w}x${h} no overlap, targets >= 44`, !r.overlaps && !r.small, `overlaps=${r.overlaps} small=${r.small}`);
  if (h > 600) ok(`${w}x${h} tools inside fold, footer below`, r.tools <= h && r.footer >= h);
  for (const name of ['dhikr', 'target', 'reset']) {
    await p.$eval(`[data-open=${name}]`, (e) => e.click()); await wait(300);
    const d = await p.evaluate((n) => {
      const el = document.querySelector(`[data-dialog=${n}]`);
      const q = el.getBoundingClientRect();
      const small = [...el.querySelectorAll('button, label, input:not([type])')].map((e) => e.getBoundingClientRect()).filter((s) => s.width && (s.width < 44 || s.height < 44)).length;
      return { inside: q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight + 0.5 && el.scrollWidth <= el.clientWidth, small };
    }, name);
    ok(`${w}x${h} dialog ${name} fits, targets >= 44`, d.inside && !d.small, JSON.stringify(d));
    await p.keyboard.press('Escape');
  }
}

{ const p = await open({ pre: lockStorage });
  for (let i = 0; i < 3; i++) await press(p);
  await p.click('[data-open=target]'); await p.click('[data-vibrate]'); await p.click('[data-target="100"]');
  ok('storage blocked: counts, no errors', await count(p) === 3 && !p.errors.length, p.errors.join()); }

for (const [name, bad] of [['bad json', '{x'], ['negative', { ...base, count: -4 }], ['float', { ...base, count: 2.5 }], ['target 7', { ...base, target: 7 }], ['over target', { ...base, count: 50 }], ['unknown dhikr', { ...base, dhikr: 'x', count: 3 }], ['empty custom', { ...base, dhikr: '', custom: '' }], ['string count', { ...base, count: '5' }]]) {
  const p = await open({ state: bad });
  ok(`corrupt (${name}) -> default`, await count(p) === 0 && await text(p, '[data-dhikr]') === 'سبحان الله' && await text(p, '[data-target-value]') === '33' && !p.errors.length, p.errors.join());
}

{ const p = await open({ state: { ...base, count: 31 }, pre: (p) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]) });
  const anims = () => p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 1).length);
  await press(p); const a = await anims(); await press(p); const b2 = await anims();
  ok('reduced motion: counts, no animation', await count(p) === 33 && !a && !b2, `${a} ${b2}`); }

{ const p = await open({ state: { ...base, count: 32 } });
  await p.evaluate(() => { window.buzz = 0; navigator.vibrate = () => ++window.buzz; });
  ok('vibrate off by default', !(await p.$eval('[data-vibrate]', (e) => e.checked)));
  await press(p);
  ok('no vibration when off', await p.evaluate(() => window.buzz) === 0);
  await p.click('[data-open=target]'); await key(p, '[data-vibrate]', 'Space'); await p.keyboard.press('Escape');
  for (let i = 0; i < 33; i++) await p.$eval('[data-tap]', (e) => e.click());
  ok('vibrates once per completion when on', await p.evaluate(() => window.buzz) === 1 && await p.evaluate(() => sessionStorage.getItem('sa:tasbeeh-vibrate')) === '1');
  const q = await open({ pre: (p) => p.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'vibrate', { value: undefined })) });
  ok('vibrate row hidden without API', await q.$eval('[data-vibrate-row]', (e) => e.hidden)); }

{ const p = await open({ url: '/' });
  const go = async (href) => { await p.$eval(`a[href="${href}"]`, (e) => e.click()); await p.waitForFunction((h) => location.pathname.replace(/\/$/, '') === h.replace(/\/$/, ''), {}, href); await wait(500); };
  await p.evaluate(() => (window.same = true));
  await go('/tasbeeh'); await press(p);
  await go('/'); await go('/tasbeeh'); await press(p);
  ok('ClientRouter: works after navigation, no double count', await count(p) === 2 && await p.evaluate(() => window.same === true), await count(p));
  ok('no errors', !p.errors.length, p.errors.join()); }
for (const [w, h] of [[1280, 800], [390, 844], [320, 568]]) {
  const p = await open({ w, h, state: { ...base, target: 100 } });
  const spots = await p.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const mid = (q) => [q.x + q.width / 2, q.y + q.height / 2];
    const stage = r('.stage');
    return {
      lantern: mid(r('tasbeeh-board lamp-light')), number: mid(r('[data-count]')), of: mid(r('[data-of]')),
      'side right': [stage.right - 8, stage.y + stage.height / 2], 'side left': [stage.left + 8, stage.y + stage.height / 2],
      'beside dhikr': [stage.left + 12, mid(r('.dhikr'))[1]], 'under header': [stage.left + stage.width / 2, stage.top + 6],
    };
  });
  const missed = [];
  for (const [name, [x, y]] of Object.entries(spots)) {
    const before = await count(p);
    await p.mouse.click(x, y);
    if (await count(p) !== before + 1) missed.push(name);
  }
  ok(`${w}x${h} lantern, number, side space all count`, !missed.length, missed.join());
  const before = await count(p);
  await p.click('.dhikr');
  ok(`${w}x${h} dhikr press opens picker, no count`, await p.$eval('[data-dialog=dhikr]', (e) => e.open) && await count(p) === before && !(await p.$('button button')));
  const gap = await p.evaluate(() => Math.abs(document.querySelector('tasbeeh-board').getBoundingClientRect().top - document.querySelector('.site-header').getBoundingClientRect().bottom));
  ok(`${w}x${h} board starts at header line, --header-h measured`, gap < 0.5 && await p.$eval('tasbeeh-board', (e) => e.style.getPropertyValue('--header-h') !== ''));
}
// الشاشة العريضة: «سبّح» و«تم» بعيدتان عن الحبات، والصفحة شاشة واحدة، بالمشغّل وبدونه
for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900]]) {
  for (const player of [0, 90]) {
    const p = await open({ w, h, state: base });
    if (player) await p.evaluate((px) => document.documentElement.style.setProperty('--player-h', `${px}px`), player);
    await wait(100);
    const r = await p.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const texts = ['.cue-start', '.cue-done', '[data-of]'].map(rect);
      const hits = [...document.querySelectorAll('[data-bead]')].filter((bead) => texts.some((t) => meets(t, bead.getBoundingClientRect()))).length;
      return { hits, tools: rect('.tools').bottom, lantern: rect('tasbeeh-board lamp-light').bottom, dhikr: rect('.dhikr').top };
    });
    ok(`${w}x${h} player ${player}: cue clear of the beads, one screen`, !r.hits && r.tools <= h - player && r.lantern <= r.dhikr + 0.5, JSON.stringify(r));
  }
}
await browser.close();
