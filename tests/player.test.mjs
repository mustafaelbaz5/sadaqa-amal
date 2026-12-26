// مشغّل التلاوات: الاستمرار بين الصفحات، الاستئناف، التالي، التكرار، مؤقت النوم، الأخطاء، مصدر واحد، ومكانه من الصفحة.
// بلا إنترنت: كل ملف صوت يُستبدل بصمت مولَّد هنا.
import { browser, close, lockStorage, ok, open, wait } from './lib.mjs';

/** WAV صامت: 8kHz أحادي 8-bit. */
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

const net = { seconds: 60, block: false };

/** يعترض ملفات الصوت ويتجسس على عناصر Audio. */
const fake = async (page) => {
  page.mp3 = [];
  page.scripts = [];
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = request.url();
    if (request.resourceType() === 'script') page.scripts.push(url);
    if (!url.endsWith('.mp3')) return request.continue();
    page.mp3.push(url);
    if (net.block) return request.abort();
    const file = silence(net.seconds);
    const from = Number(/bytes=(\d+)-/.exec(request.headers().range ?? '')?.[1] ?? 0);
    request.respond({
      status: request.headers().range ? 206 : 200,
      headers: { 'content-type': 'audio/wav', 'accept-ranges': 'bytes', 'cache-control': 'no-store', 'content-range': `bytes ${from}-${file.length - 1}/${file.length}` },
      body: file.subarray(from),
    });
  });
  await page.evaluateOnNewDocument(() => {
    const Native = window.Audio;
    window.__audios = [];
    window.Audio = function (src) {
      const audio = src ? new Native(src) : new Native();
      window.__audios.push(audio);
      return audio;
    };
    window.__offset = 0;
    const now = Date.now;
    Date.now = () => now() + window.__offset;
  });
};

const audio = (page, read) => page.evaluate(`((a) => (${read}))(window.__audios[0])`);
const playing = (page) => page.evaluate(() => __audios.filter((a) => !a.paused).length);
// اسم السورة في المصحف مشكول: نقارنه بلا تشكيل
const bare = (text) => text.replace(/[^\u0621-\u064A /\u0671]/g, '').replace(/\u0671/g, 'ا');
const title = async (page) => bare(await page.$eval('site-player [data-title]', (e) => e.textContent));
const shown = (page) => page.$eval('site-player [data-bar]', (e) => !e.hidden);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sa:player')));
// الصوت يبدأ قبل وصول كود المشغّل، فننتظر الاثنين
const waitPlaying = (page) =>
  page.waitForFunction(() => __audios.some((a) => !a.paused && a.currentTime > 0) && document.querySelector('site-player').dataset.playing === 'true', { timeout: 8000 });
const waitSurah = (page, n) => page.waitForFunction((n) => document.querySelector('site-player').dataset.surah === n, { timeout: 8000 }, String(n));
const go = async (page, path) => {
  await page.evaluate((path) => {
    const link = Object.assign(document.createElement('a'), { href: path });
    document.body.append(link);
    link.click();
  }, path);
  await page.waitForFunction((path) => location.pathname === path, {}, path);
  await wait(500);
};
/** لا يتقاطع أي من العناصر مع شريط المشغّل. */
const covered = (page, selector) =>
  page.evaluate((selector) => {
    const bar = document.querySelector('site-player [data-bar]').getBoundingClientRect();
    return [...document.querySelectorAll(selector)]
      .filter((e) => e.checkVisibility({ visibilityProperty: true }))
      .filter((e) => {
        const box = e.getBoundingClientRect();
        return box.height && box.bottom > bar.top + 1 && box.top < bar.bottom && box.right > bar.left && box.left < bar.right;
      })
      .map((e) => e.getAttribute('class') || e.textContent.trim().slice(0, 20));
  }, selector);
const small = (page) =>
  page.$$eval('site-player :is(button, select, input)', (all) =>
    all
      .filter((e) => e.checkVisibility() && !e.disabled)
      .filter((e) => e.getBoundingClientRect().width < 43.5 || e.getBoundingClientRect().height < 43.5)
      .map((e) => e.outerHTML.slice(0, 60)),
  );
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// ---------- قبل الضغط لا شيء ----------
let p = await open(390, { before: fake });
ok('nothing before first play: no audio, no player code, bar hidden', !p.mp3.length && !(await shown(p)) && (await p.evaluate(() => __audios.length)) === 0 && !p.scripts.some((u) => /\/player\./.test(u)));

// ---------- من السورة، ثم بين الصفحات ----------
await go(p, '/quran/67');
await p.click('surah-listen a');
await waitPlaying(p);
ok('surah head button plays the whole surah', p.mp3.some((u) => u.endsWith('/067.mp3')) && (await title(p)) === 'سورة الملك' && (await p.$eval('surah-listen [data-label]', (e) => e.textContent)) === 'إيقاف');
await p.evaluate(() => (window.__marker = 1));
const t0 = await audio(p, 'a.currentTime');
await go(p, '/');
await go(p, '/tasbeeh');
const after = await p.evaluate(() => ({ marker: window.__marker, audios: __audios.length, time: __audios[0].currentTime, paused: __audios[0].paused }));
ok('same audio element keeps playing across pages', after.marker === 1 && after.audios === 1 && !after.paused && after.time > t0 + 0.5 && (await shown(p)), JSON.stringify(after));
ok('space reserved on new page', await p.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--player-h')) > 50));
const media = await p.evaluate(() => [navigator.mediaSession.metadata?.title, navigator.mediaSession.metadata?.artist]);
ok('media session title + reciter', bare(media[0]) === 'سورة الملك' && media[1].length > 3, media.join(' / '));

// ---------- مكانه من الصفحة ----------
ok('390 tasbeeh: compact bar covers no control', !(await covered(p, '.board .tools button, .board .dhikr, .board .count')).length, (await covered(p, '.board .tools button, .board .dhikr, .board .count')).join());
ok('390 compact: 44px targets, no sideways scroll', !(await small(p)).length && (await overflow(p)) <= 0, (await small(p)).join());
await p.click('site-player [data-expand]');
await wait(400);
ok('390 expanded: tools visible, tasbeeh still clear', (await p.$eval('site-player [data-sleep]', (e) => e.checkVisibility())) && !(await covered(p, '.board .tools button, .board .count')).length && !(await small(p)).length, (await small(p)).join());

// ---------- لوحة المفاتيح ----------
await p.focus('site-player [data-toggle]');
await p.keyboard.press('Space');
await wait(200);
ok('keyboard pauses', (await audio(p, 'a.paused')) === true && (await p.$eval('site-player [data-toggle]', (e) => e.getAttribute('aria-label'))) === 'تشغيل');
await p.focus('site-player [data-range]');
const k0 = await audio(p, 'a.currentTime');
await p.keyboard.press('ArrowLeft');
await p.keyboard.press('ArrowLeft');
const k1 = await audio(p, 'a.currentTime');
await p.keyboard.press('ArrowRight');
const k2 = await audio(p, 'a.currentTime');
ok('range: RTL arrows seek', k1 > k0 + 4 && k2 < k1, [k0, k1, k2].join());
await p.keyboard.press('Escape');
ok('Escape collapses and keeps focus in player', await p.evaluate(() => !document.querySelector('site-player').hasAttribute('data-expanded') && document.activeElement.matches('[data-expand]')));

// ---------- الحفظ والاستئناف ----------
await audio(p, '(a.currentTime = 22)');
await wait(300);
await p.reload({ waitUntil: 'networkidle0' });
ok('saved on pagehide, closed after reload', (await saved(p)).surah === 67 && (await saved(p)).time >= 22 && !(await shown(p)));
await go(p, '/listen');
await p.click('[data-resume]');
await waitPlaying(p);
ok('resume from /listen with one press', (await title(p)) === 'سورة الملك' && (await audio(p, 'a.currentTime')) >= 22 && (await p.$eval('[data-resume]', (e) => e.hidden)));

// ---------- التالي المتكرر ----------
await p.click('site-player [data-expand]');
for (let i = 0; i < 5; i++) await p.click('site-player [data-next]');
await waitSurah(p, 72);
await waitPlaying(p);
ok('five fast "next": surah 72, one sound only', (await playing(p)) === 1 && (await p.evaluate(() => __audios.length)) === 1 && (await audio(p, 'a.src')).endsWith('/072.mp3'));
await p.click('site-player [data-previous]');
ok('previous', (await title(p)).length > 0 && (await audio(p, 'a.src')).endsWith('/071.mp3'));

// ---------- التكرار والتالي التلقائي ----------
// سورة لم تُحمَّل من قبل، حتى لا يعيدها المتصفح من ذاكرته بطولها السابق
net.seconds = 2;
await p.click('site-player [data-next]');
await p.click('site-player [data-next]');
await p.click('site-player [data-repeat]');
await wait(3500);
ok('repeat keeps the surah', (await audio(p, 'a.loop && !a.paused && a.src')).endsWith('/073.mp3'));
await p.click('site-player [data-repeat]');
await waitSurah(p, 74);
ok('next surah starts by itself', (await audio(p, 'a.src')).endsWith('/074.mp3'));

// ---------- مؤقت النوم ----------
net.seconds = 60;
await p.click('site-player [data-next]');
await waitPlaying(p);
await p.select('site-player [data-sleep]', '15');
await p.evaluate(() => (window.__offset = 14 * 60000));
await wait(700);
const before15 = await audio(p, 'a.paused');
await p.evaluate(() => (window.__offset = 16 * 60000));
await wait(700);
ok('sleep timer pauses at its time and resets', !before15 && (await audio(p, 'a.paused')) && (await p.$eval('site-player [data-sleep]', (e) => e.value)) === '0');

// ---------- الإغلاق وآخر سورة ----------
await p.click('site-player [data-close]');
await wait(500);
ok('close hides, stops and frees the space', !(await shown(p)) && (await playing(p)) === 0 && (await p.evaluate(() => !document.documentElement.style.getPropertyValue('--player-h'))) && (await saved(p)).surah === 75);
net.seconds = 2;
await p.evaluate(() => document.querySelector('[data-surah-row="114"]').click());
await waitSurah(p, 114);
await wait(3500);
ok('after 114 it stops, next disabled', (await playing(p)) === 0 && (await audio(p, 'a.src')).endsWith('/114.mp3') && (await p.$eval('site-player [data-next]', (e) => e.disabled)) && (await saved(p)).time === 0);
net.seconds = 60;
ok('no page errors', !p.errors.length, p.errors.join(' | '));
await close(p);

// ---------- مصدر واحد ----------
p = await open(390, { url: '/quran/67', before: fake });
await p.click('surah-listen a');
await waitPlaying(p);
await p.evaluate(() => document.querySelector('#ayah-3').click());
await p.click('[data-tool="listen"]');
await wait(900);
ok('ayah audio pauses the player', (await audio(p, 'a.paused')) && (await playing(p)) === 1);
await wait(300);
const panelCovered = await covered(p, '[data-panel] button');
ok('390 ayah panel sits above the player', !panelCovered.length, panelCovered.join());
await p.click('site-player [data-toggle]');
await wait(900);
ok('player stops the ayah audio', !(await audio(p, 'a.paused')) && (await playing(p)) === 1 && (await p.$eval('[data-tool="listen"] [data-label]', (e) => e.textContent)) === 'استماع');
await close(p);

// ---------- 320 ----------
p = await open(320, { url: '/quran/67', before: fake, touch: true });
await p.click('surah-listen a');
await waitPlaying(p);
for (const path of ['/tasbeeh', '/quran/67', '/listen', '/']) {
  await go(p, path);
  await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await wait(300);
  for (const expanded of [false, true]) {
    if (expanded) await p.click('site-player [data-expand]');
    await wait(400);
    await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await wait(200);
    const under = await covered(p, '.board .tools button, footer a, footer button, .surahs li:last-child a, main nav a');
    ok(`320 ${path} ${expanded ? 'expanded' : 'compact'}: page end clear, 44px, no sideways scroll`, !under.length && !(await small(p)).length && (await overflow(p)) <= 0, [...under, ...(await small(p))].join());
  }
}
await close(p);

// ---------- انقطاع ثم إعادة ----------
p = await open(390, {
  url: '/listen',
  before: async (page) => {
    await fake(page);
    await page.evaluateOnNewDocument(() => localStorage.setItem('sa:player', '{"reciter":51,"surah":2,"time":31}'));
  },
});
net.block = true;
await p.click('[data-resume]');
await p.waitForSelector('site-player [data-error]:not([hidden])', { timeout: 8000 });
ok('missing file: message, position kept, page works', (await saved(p)).time === 31 && (await p.$eval('site-player [data-error]', (e) => e.textContent.includes('تعذر تشغيل الصوت.'))) && (await playing(p)) === 0);
net.block = false;
await p.click('site-player [data-retry]');
await waitPlaying(p);
ok('retry continues from the same position', (await audio(p, 'a.currentTime')) >= 31 && (await p.$eval('site-player [data-error]', (e) => e.hidden)));
await close(p);

// ---------- تخزين مقفول وتقليل الحركة ----------
p = await open(390, {
  url: '/quran/67',
  reduce: true,
  before: async (page) => {
    await fake(page);
    await lockStorage(page);
  },
});
await p.click('surah-listen a');
await p.waitForSelector('site-player [data-bar]:not([hidden])');
ok('reduced motion: bar appears without animation', await p.evaluate(() => !document.querySelector('site-player').getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 1)));
await waitPlaying(p);
ok('locked storage still plays, no errors', (await playing(p)) === 1 && !p.errors.length, p.errors.join(' | '));
await close(p);
await browser.close();
