// صفحتا /listen و/radio. بلا إنترنت: ملفات الصوت صمت مولَّد.
import { browser, close, ok, open, wait } from './lib.mjs';

function silence(seconds) {
  const data = 8000 * seconds;
  const file = Buffer.alloc(44 + data, 128);
  file.write('RIFF', 0);
  file.writeUInt32LE(36 + data, 4);
  file.write('WAVEfmt ', 8);
  [16, 0x00010001, 8000, 8000, 0x00080001].forEach((v, i) => file.writeUInt32LE(v, 16 + i * 4));
  file.write('data', 36);
  file.writeUInt32LE(data, 40);
  return file;
}
const file = silence(60);

const fake = async (page) => {
  page.external = [];
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = request.url();
    if (!url.endsWith('.mp3')) return request.continue();
    page.external.push(url);
    request.respond({ status: 200, headers: { 'content-type': 'audio/wav', 'accept-ranges': 'bytes', 'cache-control': 'no-store' }, body: file });
  });
  await page.evaluateOnNewDocument(() => {
    const Native = window.Audio;
    window.__audios = [];
    window.Audio = function () {
      const audio = new Native();
      window.__audios.push(audio);
      return audio;
    };
  });
};

const rows = (page) =>
  page.$$eval('[data-item]', (items) => items.filter((e) => !e.hidden).map((e) => Number(e.querySelector('a').dataset.surahRow)));
const src = (page) => page.evaluate(() => __audios[0]?.src ?? '');
// الصوت يبدأ قبل وصول كود المشغّل، فننتظر الاثنين
const waitPlaying = (page) =>
  page.waitForFunction(() => __audios.some((a) => !a.paused && a.currentTime > 0) && document.querySelector('site-player').dataset.playing === 'true', { timeout: 8000 });
const row = (page, n) => page.$eval(`[data-surah-row="${n}"]`, (e) => ({ current: e.getAttribute('aria-current'), playing: e.hasAttribute('data-playing'), wave: getComputedStyle(e.querySelector('.wave i')).animationPlayState, name: getComputedStyle(e.querySelector('.wave i')).animationName }));
const small = (page) =>
  page.$$eval('main :is(a, button, input:not([type=radio]), summary, label)', (all) =>
    all
      .filter((e) => e.checkVisibility({ visibilityProperty: true }))
      .map((e) => [e.getBoundingClientRect(), e.textContent.trim().slice(0, 20)])
      .filter(([box]) => box.width && (box.width < 43.5 || box.height < 43.5))
      .map(([, name]) => name),
  );
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

let p = await open(390, { url: '/listen', before: fake });
ok('nothing saved: resume card and its heading hidden', await p.$eval('[data-resume]', (e) => !e.checkVisibility() && !e.previousElementSibling.checkVisibility()));
ok('no audio before a press', !p.external.length && (await p.evaluate(() => __audios.length)) === 0);
ok('9 reciters, 114 surahs', (await p.$$('input[name="reciter"]')).length === 9 && (await rows(p)).length === 114);

// ---------- البحث ----------
await p.type('[data-search]', 'الاسرا');
ok('search by name without hamza or harakat', (await rows(p)).join() === '17', (await rows(p)).join());
await p.$eval('[data-search]', (e) => ((e.value = 'زززز'), e.dispatchEvent(new Event('input', { bubbles: true }))));
ok('no results message', !(await rows(p)).length && !(await p.$eval('[data-empty]', (e) => e.hidden)));
await p.$eval('[data-search]', (e) => ((e.value = ''), e.dispatchEvent(new Event('input', { bubbles: true }))));

// ---------- محمد رفعت ----------
await p.click('input[value="241"] + span').catch(() => p.click('input[value="241"]'));
const list = await rows(p);
ok('Refaat: his 31 surahs only, with the note', list.length === 31 && !list.includes(67) && list[1] === 10 && (await p.$eval('[data-limit="241"]', (e) => !e.hidden && e.textContent.includes('31'))));
await p.click('[data-surah-row="1"]');
await waitPlaying(p);
ok('one press plays with the chosen reciter', (await src(p)).endsWith('muhammad-refaat/r1/001.mp3'));
await p.click('site-player [data-expand]');
await p.click('site-player [data-next]');
await wait(500);
ok('next skips surahs he does not have', (await src(p)).endsWith('/010.mp3') && (await row(p, 10)).current === 'true' && (await row(p, 1)).current === null);

// ---------- السورة الجارية ----------
await waitPlaying(p);
let state = await row(p, 10);
ok('current surah: moving sound bars', state.playing && state.wave === 'running' && state.name !== 'none', JSON.stringify(state));
await p.click('[data-surah-row="10"]');
await wait(300);
state = await row(p, 10);
ok('pressing it again pauses, bars stop', !state.playing && state.wave === 'paused' && (await p.evaluate(() => __audios[0].paused)));
await p.click('[data-surah-row="10"]');
await wait(300);
await p.evaluate(() => document.documentElement.setAttribute('data-still', ''));
ok('stop-motion stops the bars while playing', (await row(p, 10)).wave === 'paused' && !(await p.evaluate(() => __audios[0].paused)));
ok('390: 44px targets, no sideways scroll', !(await small(p)).length && (await overflow(p)) <= 0, (await small(p)).join());

// ---------- القارئ محفوظ ----------
await p.reload({ waitUntil: 'networkidle0' });
ok('chosen reciter is remembered', (await p.$eval('input[value="241"]', (e) => e.checked)) && (await rows(p)).length === 31);
ok('resume card has a visible heading', await p.$eval('[data-resume]', (e) => e.previousElementSibling.textContent === 'تابع الاستماع' && e.previousElementSibling.checkVisibility()));
ok('resume card shows surah and reciter', await p.$eval('[data-resume]', (e) => !e.hidden && e.textContent.includes('محمد رفعت')));

// ---------- لوحة المفاتيح ----------
await p.focus('input[value="241"]');
await p.keyboard.press('ArrowDown');
ok('arrows change reciter', !(await p.$eval('input[value="241"]', (e) => e.checked)));
await p.focus('[data-surah-row="12"]');
await p.keyboard.press('Enter');
await waitPlaying(p);
ok('Enter on a surah plays it', (await src(p)).endsWith('/012.mp3') && !(await src(p)).includes('refaat'));
ok('no page errors', !p.errors.length, p.errors.join(' | '));
await close(p);

// ---------- 320 وتقليل الحركة ----------
p = await open(320, { url: '/listen', before: fake, touch: true, reduce: true });
await p.click('[data-surah-row="2"]');
await waitPlaying(p);
ok('320: 44px targets, no sideways scroll', !(await small(p)).length && (await overflow(p)) <= 0, (await small(p)).join());
ok('reduced motion: still bars', (await row(p, 2)).name === 'none');
await close(p);

// ---------- بلا JavaScript ----------
p = await open(390, { url: '/listen', js: false });
const links = await p.$$eval('[data-surah-row]', (all) => all.map((a) => a.href));
ok('no JS: direct mp3 links', links.length === 114 && links[66].endsWith('/067.mp3'), links[66]);
ok('no JS: other reciters listed, no dead controls', (await p.$$('details')).length === 8 && (await p.$$eval('fieldset, [role=search], [data-resume], site-player [data-bar]', (all) => all.every((e) => !e.checkVisibility()))));
await close(p);

// ---------- الإذاعة ----------
const MASPERO = 'https://www.maspero.eg/stream/7';
p = await open(390, { url: '/listen', before: fake });
await p.click('[data-surah-row="3"]');
await waitPlaying(p);
await p.evaluate(() => Object.assign(document.body.appendChild(document.createElement('a')), { href: '/radio' }).click());
await p.waitForSelector('[data-radio]');
await wait(600);
ok('recitation keeps playing on /radio', await p.evaluate(() => !__audios[0].paused));
ok('radio opens Maspero in a new tab, nothing embedded', await p.$eval('[data-radio]', (a, url) => a.href === url && a.target === '_blank' && !document.querySelector('iframe'), MASPERO));
ok('390: 44px targets, no sideways scroll', !(await small(p)).length && (await overflow(p)) <= 0, (await small(p)).join());
// الضغطة نفسها بلا فتح التبويب الخارجي
await p.evaluate(() => {
  document.addEventListener('click', (event) => event.preventDefault(), { once: true });
  document.querySelector('[data-radio]').click();
});
await wait(200);
ok('opening the radio pauses the recitation', await p.evaluate(() => __audios[0].paused));
ok('no page errors', !p.errors.length, p.errors.join(' | '));
await close(p);

p = await open(320, { url: '/radio', js: false });
ok('radio without JS: the link works, no overflow', (await p.$eval('[data-radio]', (a, url) => a.checkVisibility() && a.href === url, MASPERO)) && (await overflow(p)) <= 0);
await close(p);
await browser.close();
