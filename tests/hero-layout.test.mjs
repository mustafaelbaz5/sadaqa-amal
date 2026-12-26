// تخطيط الـhero في كل المقاسات، ووجه الدكتورة لا يُرسم فوقه شيء.
import { browser, close, ok, open, wait } from './lib.mjs';

/** أكبر فرق بين بكسلات صورتين. 1 من 255 تقريب ألوان من الـGPU. */
const difference = (page, a, b) =>
  page.evaluate(
    async (sources) => {
      const [one, two] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      return one.reduce((max, value, i) => Math.max(max, Math.abs(value - two[i])), 0);
    },
    [a, b],
  );

for (const k of ['320', '360', '390', '430', '768', '820', '844', '1024', '1280', '1440', '1920', '2560']) {
  const p = await open(k, {});
  await wait(2400);
  const m = await p.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const person = r('[data-person]'), plate = r('[data-plate]'), lamp = r('lamp-light'), brand = r('.brand'), words = r('.words h1'), cta = [...document.querySelectorAll('.cta .action')].map((e) => e.getBoundingClientRect());
    const at = (x, y) => [Math.round(person.x + person.width * x), Math.round(person.y + person.height * y)];
    const head = { l: at(320 / 1109, 340 / 1419), r: at(665 / 1109, 340 / 1419) };
    const sh = { l: at(150 / 1109, 0.72), r: at(1045 / 1109, 0.9) };
    return {
      match: Math.abs(person.x - plate.x) < 0.5 && Math.abs(person.y - plate.y) < 0.5 && Math.abs(person.height - plate.height) < 0.5,
      frame: `${Math.round(person.width)}x${Math.round(person.height)}@${Math.round(person.x)},${Math.round(person.y)}`,
      headTop: head.l[1], headX: `${head.l[0]}-${head.r[0]}`, shoulders: `${sh.l[0]}-${sh.r[0]}`, chinY: at(0, 805 / 1419)[1],
      inView: person.x >= 0 && person.y >= 0 && person.right <= innerWidth + 0.5 && sh.r[0] <= innerWidth,
      lamp: [lamp.x, lamp.y, lamp.right, lamp.bottom].map(Math.round).join(' '),
      lampClear: lamp.x > head.r[0] && lamp.right <= innerWidth && !(lamp.right > words.x && lamp.bottom > words.y && lamp.x < words.right),
      chainClear: [...document.querySelectorAll('.site-header a, .site-header button')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()).every((r) => !r.width || lamp.x + lamp.width * 0.4 > r.right || lamp.x + lamp.width * 0.6 < r.x || lamp.y > r.bottom && innerWidth < 1000),
      brandClear: !(lamp.x < brand.right && lamp.right > brand.x && lamp.y < brand.bottom),
      h1Top: Math.round(words.y),
      ctaBottom: Math.round(Math.max(...cta.map((c) => c.bottom))), ctaRight: Math.round(Math.max(...cta.map((c) => c.right))), ctaLeft: Math.round(Math.min(...cta.map((c) => c.x))),
      targets: [...document.querySelectorAll('.hero a, .hero button')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()).filter((b) => b.height < 43.9 || b.width < 43.9).length,
      vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth,
    };
  });
  ok(`${k} layers aligned, no hscroll, targets>=44`, m.match && m.sw <= m.vw && !m.targets);
  ok(`${k} lamp below site name`, m.brandClear);
  ok(`${k} chain never crosses the menu`, m.chainClear);
  ok(`${k} photo inside viewport, lamp clear`, m.inView && m.lampClear);
  ok(`${k} buttons in first screen`, m.ctaBottom <= m.vh && m.ctaLeft >= 0 && m.ctaRight <= m.vw, `${m.ctaBottom}/${m.vh}`);

  // الوجه: بكسلاته مع الضوء والتعتيم = بدونها
  const clip = await p.evaluate(() => { const r = document.querySelector('[data-person]').getBoundingClientRect(); const n = Math.round; return { x: n(r.x + r.width * 0.33), y: n(r.y + r.height * 0.3), width: n(r.width * 0.23), height: n(r.height * 0.25) }; });
  const t1 = await p.screenshot({ clip, encoding: 'base64' });
  await wait(2350);
  const t2 = await p.screenshot({ clip, encoding: 'base64' });
  // أقصى إضاءة: كل ما يتحرك ظاهر بأقصى شدته
  await p.addStyleTag({ content: '.light,.light::before,.sweep span,.spark,[data-flare],.mote,.shine{opacity:1!important}.spark{transform:translate(' + Math.round(clip.x + clip.width / 2) + 'px,' + Math.round(clip.y + clip.height / 2) + 'px) scale(3)!important}' });
  await wait(200);
  const lit = await p.screenshot({ clip, encoding: 'base64' });
  await p.addStyleTag({ content: '.veil,.floor,.lights,.sweep,.lamp,.spark{display:none!important}' });
  await wait(200);
  const bare = await p.screenshot({ clip, encoding: 'base64' });
  const far = await Promise.all([t2, lit, bare].map((shot) => difference(p, t1, shot)));
  ok(`${k} nothing drawn over the face`, far.every((value) => value <= 1), far.join());
  ok(`${k} no errors`, !p.errors.length, p.errors.join(' | '));
  await close(p);
}
await browser.close();
