// حركة الـhero: الافتتاحية، «ادعُ لها»، عمق المؤشر، الحركة الدائمة وإيقافها، لوحة المفاتيح، والتقليل.
import { browser, close, lockStorage, ok, open, wait } from './lib.mjs';

const state = (p) => p.evaluate(() => [document.querySelector('lamp-light').dataset.state, document.querySelector('.hero').dataset.intro ?? '-', document.querySelector('home-hero').getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && a.timeline === document.timeline && a.effect.getComputedTiming().endTime !== Infinity).length]);

for (const k of ['390', '1280']) {
  const p = await open(k);
  // إعادة من البداية: تنقل جديد بعد تحميل الصور في الكاش
  await p.evaluate(() => sessionStorage.removeItem('sa:lit'));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await wait(1900);
  const end = await state(p);
  ok(`${k} intro ends clean`, end.join() === 'lit,-,0', end.join());
  await p.reload({ waitUntil: 'networkidle0' });
  const again = await state(p);
  ok(`${k} intro once per session`, again.join() === 'lit,-,0', again.join());
  await close(p);
}

{ // pray
  for (const k of ['390', '1280']) {
    const p = await open(k);
    await wait(2700);
    await p.click('[data-pray]');
    await wait(1700);
    const top = await p.evaluate(() => Math.round(document.getElementById('dua').getBoundingClientRect().top));
    ok(`${k} pray: focus, hash, scrolled`, await p.evaluate(() => document.activeElement.id === 'dua' && location.hash === '#dua') && Math.abs(top) < 3, String(top));
    // مسار الضوء: كل عيناته يمين الوجه
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await wait(200);
    const path = await p.evaluate(() => {
      document.querySelector('[data-pray]').click();
      const spark = document.querySelector('[data-spark]');
      const a = spark.getAnimations()[0];
      if (!a) return null;
      a.pause();
      const face = document.querySelector('[data-person]').getBoundingClientRect();
      const xs = [], ys = [];
      for (let t = 0; t < 845; t += 28) { a.currentTime = t; const r = spark.getBoundingClientRect(); xs.push(r.x + r.width / 2); ys.push(r.y + r.height / 2); }
      return { minX: Math.round(Math.min(...xs)), faceRight: Math.round(face.x + face.width * 0.6), from: [Math.round(xs[0]), Math.round(ys[0])], to: [Math.round(xs.at(-1)), Math.round(ys.at(-1))] };
    });
    ok(`${k} spark found, never crosses the face`, path && path.minX > path.faceRight, JSON.stringify(path));
    await close(p);
  }
}

{ // parallax + drag + nudge
  const p = await open('1280');
  await wait(2700);
  const t = () => p.evaluate(() => ['[data-plate]', '[data-person]'].map((s) => getComputedStyle(document.querySelector(s)).transform));
  ok('rest: no transforms', (await t()).join() === 'none,none', (await t()).join());
  await p.mouse.move(30, 780, { steps: 4 });
  await wait(1500);
  const moved = await t();
  const edges = await p.evaluate(() => { const r = document.querySelector('[data-plate]').getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map((v) => +v.toFixed(1)); });
  ok('pointer: plate covers edges', edges[0] <= 0.05 && edges[1] <= 0.05 && edges[2] >= 1280 && edges[3] >= 799.9, edges.join() + ' | ' + moved.join(' '));

  await p.mouse.move(1250, 40, { steps: 4 });
  await wait(1500);
  const edges2 = await p.evaluate(() => { const r = document.querySelector('[data-plate]').getBoundingClientRect(); return [r.x, r.y].map((v) => +v.toFixed(1)); });
  ok('pointer other side: covers', edges2.every((v) => v <= 0.05), edges2.join());
  const idle = await p.evaluate(() => new Promise((done) => { let n = 0; const o = new MutationObserver((m) => (n += m.length)); o.observe(document.querySelector('.hero'), { attributes: true, subtree: true }); setTimeout(() => done(n), 800); }));
  ok('rAF stops when still', idle === 0, String(idle));
  const shift = await p.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('[data-person]')).transform); return [m.e, m.f]; });
  ok('pointer: person moves at most 5px', Math.abs(shift[0]) <= 5 && Math.abs(shift[1]) <= 5, shift.join());
  const box = await (await p.$('lantern-swing [data-grip]')).boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 8 });
  const dragged = await p.evaluate(() => document.querySelector('lantern-swing [data-sway]').style.transform);
  await p.mouse.up();
  ok('drag swings lantern', /rotate\(-/.test(dragged), dragged);
  await wait(9000);
  await p.mouse.move(box.x - 40, box.y + 100);
  await p.mouse.move(box.x + 30, box.y + 100, { steps: 6 });
  await wait(120);
  ok('nearby pointer nudges', await p.evaluate(() => 'swinging' in document.querySelector('lantern-swing').dataset));
  await p.mouse.move(1000, 750);
  await p.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
  await wait(1500);
  const sc = await t();
  ok('scroll: no transforms', sc.join() === 'none,none', sc.join(' '));
  ok('no page errors', !p.errors.length, p.errors.join(' | '));
  await close(p);
}

{ // الحركة الدائمة: تعمل ظاهرة، وتقف خارج الشاشة وبزر الزائر
  for (const k of ['390', '1280']) {
    const p = await open(k);
    await wait(2200);
    const names = () => p.evaluate(() => [...new Set(document.querySelector('home-hero').getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && a.timeline === document.timeline).map((a) => a.animationName))].sort().join());
    const on = await names();
    ok(`${k} loops running`, on === 'hero-breathe,hero-flicker,hero-rise,hero-shine,hero-shine-text,hero-sway,hero-sweep,hero-twinkle', on);
    await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await wait(500);
    ok(`${k} paused off screen`, (await names()) === '', await names());
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await wait(500);
    await p.evaluate(() => document.querySelector('[data-motion-toggle]')?.click());
    await wait(300);
    ok(`${k} paused by visitor button`, (await names()) === '', await names());
    await close(p);
  }
}

{ // keyboard + ClientRouter
  const p = await open('1280');
  await wait(2700);
  const order = [];
  for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); order.push(await p.evaluate(() => document.activeElement.textContent.trim().slice(0, 14) + (getComputedStyle(document.activeElement).outlineStyle === 'none' ? '(no ring)' : ''))); }
  ok('focus ring on every stop', !order.some((name) => name.includes('(no ring)')), order.join(' > '));
  await p.focus('[data-pray]'); await p.keyboard.press('Enter'); await wait(1900);
  ok('Enter on pray', await p.evaluate(() => document.activeElement.id === 'dua'));
  await p.evaluate(() => { window.__same = 1; scrollTo({ top: 0, behavior: 'instant' }); });
  await p.click('.cta a[href="/quran/67"]'); await wait(1200);
  await p.click('.brand'); await wait(1500);
  const s = await state(p);
  ok('ClientRouter round trip', await p.evaluate(() => window.__same === 1) && s.join() === 'lit,-,0', s.join());
  await p.click('[data-pray]'); await wait(80);
  ok('after return: pray works once', await p.evaluate(() => document.querySelector('[data-spark]').getAnimations().length === 1));
  ok('after return: header overlay', await p.evaluate(() => getComputedStyle(document.querySelector('.site-header')).position === 'absolute'));
  await close(p);
}

{ // reduced motion, no JS, locked storage
  let p = await open('390', { reduce: true });
  let s = await state(p);
  ok('reduced motion: final, no animations', s.join() === 'lit,-,0', s.join());
  const still = await p.evaluate(() => [document.getAnimations().filter((a) => a.playState === 'running').length, getComputedStyle(document.querySelector('.light'), '::before').opacity, [...document.querySelectorAll('.mote')].map((m) => getComputedStyle(m).opacity).join(''), getComputedStyle(document.querySelector('.sweep span')).opacity]);
  ok('reduced motion: lights 0.35, no motes, no sweep', still.join('|') === '0|0.35|000000000|0', still.join('|'));
  await p.click('[data-pray]'); await wait(50);
  ok('reduced motion: jumps, no spark', await p.evaluate(() => Math.abs(document.getElementById('dua').getBoundingClientRect().top) < 3 && !document.querySelector('[data-spark]').getAnimations().length));
  p = await open('390', { before: lockStorage });
  s = await state(p);
  ok('storage locked: final at once', s.join() === 'lit,-,0' && !p.errors.length, s.join() + p.errors.join());
  for (const k of ['390', '1280']) {
    p = await open(k, { js: false });
    await wait(400);
    ok(`${k} no JS: visible + lamp lit`, await p.evaluate(() => getComputedStyle(document.querySelector('lamp-light [data-lit]')).opacity === '1' && getComputedStyle(document.querySelector('h1')).opacity === '1'));

  }
}
await browser.close();
