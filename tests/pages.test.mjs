// كل صفحة في كل مقاس: لا تمرير أفقي، أهداف اللمس 44px، لا نص مقطوع، لا أخطاء، وزر إيقاف الحركة يوقف كل شيء.
import { browser, close, ok, open, SIZES, wait } from './lib.mjs';

const PAGES = ['/', '/tasbeeh', '/quran/67', '/charity'];

const inspect = () => {
  const width = document.documentElement.clientWidth;
  const visible = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, .skip-link, .font-notice');
  const name = (e) => `${e.tagName}.${e.getAttribute('class') ?? ''} ${e.textContent.trim().slice(0, 20)}`;
  const small = [...document.querySelectorAll('a, button, input, summary')].filter(visible).filter((e) => {
    const box = e.getBoundingClientRect();
    return box.width && (box.width < 43.5 || box.height < 43.5);
  });
  const clipped = [...document.querySelectorAll('body *')].filter((e) => {
    if (e.children.length || !e.textContent.trim() || !visible(e)) return false;
    const box = e.getBoundingClientRect();
    const style = getComputedStyle(e);
    const cut = style.display !== 'inline' && style.overflow !== 'visible' && e.scrollWidth > e.clientWidth + 1;
    return box.left < -1 || box.right > width + 1 || cut;
  });
  return { overflow: document.documentElement.scrollWidth - width, small: small.map(name), clipped: clipped.map(name) };
};

for (const size of [...Object.keys(SIZES), [640, 400]]) {
  for (const url of PAGES) {
    const page = await open(size, { url, touch: (SIZES[size] ?? size)[0] < 1100 });
    const { overflow, small, clipped } = await page.evaluate(inspect);
    ok(`${size} ${url}`, overflow <= 0 && !small.length && !clipped.length && !page.errors.length, JSON.stringify({ overflow, small, clipped, errors: page.errors }));
    await close(page);
  }
}

for (const url of PAGES) {
  const page = await open(390, { url });
  await page.evaluate(() => document.querySelector('[data-motion-toggle]').click());
  await wait(500);
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime === Infinity)
      .map((a) => a.animationName),
  );
  ok(`${url} visitor button stops every loop`, !running.length, running.join());
  await close(page);
}
await browser.close();
