// أقسام الرئيسية: الحركة الدائمة وتوقفها، ثبات نصوص القرآن والدعاء، العمل بلا JS، وأزرار الدعاء.
import { browser, close, lockStorage, ok, open, wait } from './lib.mjs';

const AREAS = ['.ayah', 'quran-card', 'sky-card', 'bead-card', '.rows', '#dua', '.dedication'];
const show = (page, area) => page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), area);
const loops = (page, area) =>
  page.evaluate(
    (s) =>
      document
        .querySelector(s)
        .getAnimations({ subtree: true })
        .filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime === Infinity)
        .map((a) => a.animationName),
    area,
  );

for (const size of [390, 1280]) {
  const page = await open(size);
  for (const area of AREAS) {
    await show(page, area);
    await wait(1900); // المصحف يبدأ التقليب بعد أن يُفتح
    const running = await loops(page, area);
    ok(`${size} ${area} moves while on screen`, running.length > 0, running.join());
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await wait(500);
  const left = [];
  for (const area of AREAS.slice(1)) left.push(...(await loops(page, area)));
  ok(`${size} everything off screen is paused`, !left.length, left.join());
  const moving = await page.evaluate(() =>
    document
      .getAnimations()
      .map((a) => a.effect.target)
      .filter((e) => e.textContent.trim() && e.closest('.ayah, #dua') && !e.closest('button')).length,
  );
  ok(`${size} no motion on Quran or dua text`, moving === 0, moving);
  ok(`${size} no errors`, !page.errors.length, page.errors.join());
  await close(page);
}

{
  const page = await open(390, { reduce: true });
  const running = [];
  for (const area of AREAS) {
    await show(page, area);
    await wait(300);
    running.push(...(await loops(page, area)));
  }
  ok('reduced motion: nothing loops', !running.length, running.join());
  await close(page);
}

{
  const page = await open(390, { js: false });
  const links = await page.evaluate(() => [...document.querySelectorAll('.sections a')].filter((a) => a.getAttribute('href') && a.checkVisibility()).length);
  ok('no JS: section links still there', links >= 3, links);
  await close(page);
}

{
  const page = await open(390, { before: lockStorage });
  ok('storage locked: no errors', !page.errors.length, page.errors.join());
  await close(page);
}

for (const size of [320, 390]) {
  const page = await open(size, {
    before: (p) => p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } })),
  });
  const boxes = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('#dua .actions button')].map((b) => {
        const box = b.getBoundingClientRect();
        return [Math.round(box.width), Math.round(box.top + scrollY)];
      }),
    );
  await show(page, '#dua');
  await wait(300);
  const before = await boxes();
  await page.evaluate(() => document.querySelector('[data-copy]').click());
  await wait(400);
  ok(`${size} copy confirms without moving the buttons`, before.length > 0 && String(before) === String(await boxes()), before.join(' '));
  await close(page);
}

await browser.close();
