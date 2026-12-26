// تباين نصوص الـhero والرأس مع أسوأ بكسل خلفها فعلًا.
import { browser, close, ok, open, wait } from './lib.mjs';

for (const k of ['320', '360', '390', '768', '820', '844', '1024', '1440', '1920', '2560']) {
  const p = await open(k, { reduce: true });
  await wait(300);
  const items = await p.evaluate(() =>
    [...document.querySelectorAll('h1, .under, .under .name, .brand-title, .brand-name, .site-header .items > li > a, .site-header .group-toggle, .toggle, .cta .pray')]
      .filter((e) => e.checkVisibility() && e.getBoundingClientRect().width)
      .map((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        const rects = e.matches('.toggle') ? [e.querySelector('.glyph').getBoundingClientRect()] : [...range.getClientRects()];
        return { name: e.className || e.tagName, color: getComputedStyle(e).color, large: e.tagName === 'H1' || e.matches('.brand-title'), rects: rects.filter((r) => r.width > 2).map((r) => [r.x, r.y, r.width, r.height]) };
      }),
  );
  await p.addStyleTag({ content: '.words h1,.under,.under *,.site-header a,.site-header button,.site-header a *,.cta .action{color:transparent!important;text-shadow:none!important}.glyph,.shine,.site-header .mark{visibility:hidden}' });
  await wait(250);
  const shot = 'data:image/png;base64,' + (await p.screenshot({ encoding: 'base64' }));
  const result = await p.evaluate(async (shot, items) => {
    const img = new Image();
    img.src = shot;
    await img.decode();
    const canvas = new OffscreenCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const lum = (r, g, b) => [r, g, b].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const dpr = devicePixelRatio;
    return items.map((item) => {
      const fg = lum(...item.color.match(/[\d.]+/g).slice(0, 3).map(Number));
      let worst = 99;
      for (const [x, y, w, h] of item.rects) {
        const data = ctx.getImageData(x * dpr, y * dpr, w * dpr, h * dpr).data;
        for (let i = 0; i < data.length; i += 4) {
          const bg = lum(data[i], data[i + 1], data[i + 2]);
          worst = Math.min(worst, (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05));
        }
      }
      return [item.name.split(' ')[0], +worst.toFixed(1), item.large ? 3 : 4.5];
    });
  }, shot, items);
  ok(`${k} contrast`, result.every(([, v, need]) => v >= need), result.map(([n, v]) => `${n}=${v}`).join(' '));
  await close(p);
}
await browser.close();
