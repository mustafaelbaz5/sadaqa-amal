// «شارك الموقع»: البطاقة وتحميلها المؤجل، وبكسلات الوجه، والمشاركة والنسخ، وبلا JS، وبلا دومين.
import { readFileSync } from 'node:fs';
import { CARD } from '../src/components/home/share/card.ts';
import { browser, close, lockStorage, ok, open, wait } from './lib.mjs';

const LARGE = /(haram-phone-1109|person-1109)\./;
const URL_LINK = '[data-link]';

const show = (page) =>
  page.evaluate(() => document.querySelector('home-share').scrollIntoView({ block: 'start', behavior: 'instant' }));
const click = (page, selector) => page.evaluate((s) => document.querySelector(`home-share ${s}`).click(), selector);
const ready = (page) =>
  page.waitForFunction(() => document.querySelector('home-share').dataset.state === 'ready', { timeout: 10_000 });
const visible = (page, selector) =>
  page.evaluate((s) => !!document.querySelector(`home-share ${s}`)?.checkVisibility({ visibilityProperty: true }), selector);
const prepared = async (size, options) => {
  const page = await open(size, options);
  await show(page);
  await ready(page);
  return page;
};

/** بديل لمشاركة النظام والحافظة. share: 'ok' أو 'cancel' أو 'none'. */
const fakeShare = (share, files = true) => (page) =>
  page.evaluateOnNewDocument(
    (mode, canFiles) => {
      window.shared = [];
      const run = async (data) => {
        window.shared.push(data);
        if (mode === 'cancel') throw new DOMException('cancelled', 'AbortError');
      };
      Object.defineProperty(navigator, 'share', { value: mode === 'none' ? undefined : run });
      Object.defineProperty(navigator, 'canShare', { value: mode === 'none' ? undefined : () => canFiles });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => (window.copied = text) } });
    },
    share,
    files,
  );

{
  const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  ok('no site: no QR', !/class="qr"|امسح الرمز|تحميل الرمز/.test(html));
  ok('no site: no localhost and no domain on the card', !/localhost|data-domain/.test(html));
}

// الطبقات الكبيرة لا تُطلب قبل الاقتراب (على الديسكتوب الـhero يستخدم نسخًا أخرى)
{
  const requested = [];
  const page = await open(1280, {
    before: (p) => p.on('request', (request) => LARGE.test(request.url()) && requested.push(request.url())),
  });
  ok('large layers are not loaded with the page', !requested.length, requested.join());
  const box = () =>
    page.evaluate(() => {
      // المساحة المحجوزة نفسها، لا حجمها أثناء حركة الـscroll
      const { offsetWidth, offsetHeight } = document.querySelector('home-share [data-preview]');
      return `${offsetWidth}x${offsetHeight}`;
    });
  await show(page);
  const before = await box();
  await ready(page);
  ok('near the section: both layers load', requested.length === 2, requested.join());
  ok('preview space is reserved before drawing', before === (await box()), `${before} ${await box()}`);

  const card = await page.evaluate(async (card) => {
    const canvas = document.querySelector('home-share canvas');
    const image = new Image();
    image.src = canvas.dataset.person;
    await image.decode();
    const alone = Object.assign(document.createElement('canvas'), { width: card.width, height: card.height });
    const scale = card.width / card.layer.width;
    alone.getContext('2d').drawImage(image, 0, card.photoTop, card.width, card.layer.personHeight * scale);
    // الوجه داخل طبقة الشخص (معتم كله): x من 380 إلى 620، وy من 460 إلى 800
    const x = Math.round(380 * scale);
    const y = Math.round(460 * scale + card.photoTop);
    const [w, h] = [Math.round(240 * scale), Math.round(340 * scale)];
    // قراءة واحدة لكل canvas
    const all = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const drawn = new Uint8ClampedArray(w * h * 4);
    for (let row = 0; row < h; row++) {
      const from = ((y + row) * card.width + x) * 4;
      drawn.set(all.subarray(from, from + w * 4), row * w * 4);
    }
    const source = alone.getContext('2d').getImageData(x, y, w, h).data;
    let diff = 0;
    let opaque = true;
    for (let i = 0; i < drawn.length; i++) {
      diff = Math.max(diff, Math.abs(drawn[i] - source[i]));
      if (i % 4 === 3 && source[i] !== 255) opaque = false;
    }
    const colors = new Set();
    for (let i = 0; i < all.length; i += 4 * 997) colors.add(`${all[i]},${all[i + 1]},${all[i + 2]}`);
    return { width: canvas.width, height: canvas.height, diff, opaque, colors: colors.size, faceBottom: y + h };
  }, CARD);
  ok('card is 1080x1350 and drawn', card.width === 1080 && card.height === 1350 && card.colors > 100, JSON.stringify(card));
  ok('face pixels equal the person layer', card.opaque && card.diff <= 2, card.diff);
  ok('fade starts below the face', card.faceBottom < CARD.fade.from, card.faceBottom);
  ok('1280 no errors', !page.errors.length, page.errors.join());
  await close(page);
}

// التحميل
{
  const page = await prepared(390);
  const file = await page.evaluate(async () => {
    let link;
    HTMLAnchorElement.prototype.click = function () {
      link = { href: this.href, name: this.download };
    };
    document.querySelector('home-share [data-download]').click();
    const blob = await (await fetch(link.href)).blob();
    const image = await createImageBitmap(blob);
    return { name: link.name, type: blob.type, size: blob.size, width: image.width, height: image.height };
  });
  ok(
    'download: a 1080x1350 JPEG with a Latin name',
    file.name === 'sadaqa-amal-card.jpg' && file.type === 'image/jpeg' && file.width === 1080 && file.height === 1350,
    JSON.stringify(file),
  );
  await close(page);
}

// فشل الصورة ثم الإعادة
{
  let failures = 1;
  const page = await open(1280, {
    before: async (p) => {
      await p.setRequestInterception(true);
      p.on('request', (request) =>
        request.url().includes('haram-phone-1109') && failures-- > 0 ? request.abort() : request.continue(),
      );
    },
  });
  await show(page);
  await page.waitForFunction(() => document.querySelector('home-share').dataset.state === 'failed');
  const failed = await page.evaluate(() => ({
    message: document.querySelector('home-share [data-card-status]').textContent,
    disabled: document.querySelector('home-share [data-download]').disabled,
  }));
  ok(
    'image failure: message, retry, no download',
    failed.message === 'تعذر تجهيز البطاقة.' && failed.disabled && (await visible(page, '[data-retry]')),
    JSON.stringify(failed),
  );
  await click(page, '[data-retry]');
  await ready(page);
  ok('retry succeeds', !(await visible(page, '[data-retry]')) && (await visible(page, 'canvas')));
  await close(page);
}

{
  const page = await prepared(390, { before: fakeShare('ok') });
  await click(page, URL_LINK);
  await click(page, '[data-send]');
  await wait(200);
  const shared = await page.evaluate(() => window.shared.map((d) => ({ ...d, files: d.files?.map((f) => f.name) })));
  ok(
    'share link: title, share description and address',
    shared[0]?.url === `${new URL(page.url()).origin}/` && shared[0].text.startsWith('صدقة جارية على روح') && !!shared[0].title,
    JSON.stringify(shared[0]),
  );
  ok('share card: sends the file', String(shared[1]?.files) === 'sadaqa-amal-card.jpg', JSON.stringify(shared[1]));
  await close(page);
}

{
  const page = await prepared(390, { before: fakeShare('cancel') });
  await click(page, URL_LINK);
  await click(page, '[data-send]');
  await wait(200);
  const copied = await page.evaluate(() => window.copied);
  ok('cancelled share: no error and nothing copied', !copied && !page.errors.length, page.errors.join());
  await close(page);
}

{
  const page = await prepared(390, { before: fakeShare('ok', false) });
  ok('files not shareable: no share card button', !(await visible(page, '[data-send]')));
  await close(page);
}

{
  const page = await prepared(390, { before: fakeShare('none') });
  ok('no system share: no share card button', !(await visible(page, '[data-send]')));
  await click(page, URL_LINK);
  await wait(200);
  const state = await page.evaluate(() => ({
    copied: window.copied,
    status: document.querySelector('home-share [data-status]').textContent,
  }));
  ok(
    'no system share: copies and confirms',
    state.copied?.endsWith(`\n${new URL(page.url()).origin}/`) && state.status === 'تم النسخ',
    JSON.stringify(state),
  );
  await close(page);
}

// بعد تنقل ClientRouter ذهابًا وإيابًا
{
  const page = await prepared(390, { before: fakeShare('ok') });
  for (const href of ['/tasbeeh', '/']) {
    await page.evaluate((to) => {
      const link = Object.assign(document.createElement('a'), { href: to });
      document.body.append(link);
      link.click();
    }, href);
    await page.waitForFunction((to) => location.pathname === to, {}, href);
    await wait(600);
  }
  await show(page);
  await ready(page);
  await page.evaluate(() => (window.shared = []));
  await click(page, URL_LINK);
  await wait(200);
  const count = await page.evaluate(() => window.shared.length);
  ok('after client navigation: card is ready and one share per press', count === 1 && !page.errors.length, `${count} ${page.errors}`);
  await close(page);
}

{
  const page = await open(390, { js: false });
  const state = await page.evaluate(() => {
    const root = document.querySelector('home-share');
    const seen = (s) => [...root.querySelectorAll(s)].filter((e) => e.checkVisibility()).length;
    return { text: seen('h2, .head p'), controls: seen('button, canvas'), height: Math.round(root.getBoundingClientRect().height) };
  });
  ok('no JS: heading and description only, no empty space', state.text === 2 && !state.controls && state.height < 250, JSON.stringify(state));
  await close(page);
}

{
  const page = await prepared(390, { before: lockStorage });
  ok('storage locked: card ready, no errors', !page.errors.length, page.errors.join());
  await close(page);
}

const loops = (page) =>
  page.evaluate(() =>
    document
      .querySelector('home-share')
      .getAnimations({ subtree: true })
      .filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime === Infinity)
      .map((a) => a.effect.target.className),
  );
{
  const page = await prepared(390);
  await wait(300);
  ok('one quiet loop, on the glow only', String(await loops(page)).startsWith('glow') && (await loops(page)).length === 1);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await wait(500);
  ok('and it pauses off screen', !(await loops(page)).length);
  await close(page);
}
{
  const page = await prepared(390, { reduce: true });
  await wait(300);
  ok('reduced motion: nothing loops', !(await loops(page)).length);
  await close(page);
}

for (const size of [320, 390, 1280]) {
  const page = await prepared(size, { before: fakeShare('ok'), touch: size !== 1280 });
  const layout = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll('home-share :is(a, button)')]
      .filter((e) => e.checkVisibility())
      .map((e) => e.getBoundingClientRect())
      .filter((box) => box.width < 44 || box.height < 44).length,
  }));
  ok(`${size} no sideways scroll, 44px targets`, layout.overflow <= 0 && !layout.small && !page.errors.length, JSON.stringify(layout));
  await close(page);
}

await browser.close();
