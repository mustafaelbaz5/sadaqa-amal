// القراءة: صفحات السور الـ114، الفهرس، التبويبان، البحث، المدخلان، وبلا JavaScript. يحتاج إنترنت (خط المصحف).
import { readFileSync } from 'node:fs';
import { browser, close, lockStorage, ok, open as openPage, origin, wait } from './lib.mjs';

const { surahs } = JSON.parse(readFileSync(new URL('../content/quran-hafs.json', import.meta.url)));
const text = (surah, ayah) => surahs[surah - 1].ayahs[ayah - 1].text;

const fontReady = (page) => page.waitForFunction(() => document.documentElement.classList.contains('quran-font-ready'), { timeout: 20000 });
const open = async (size, options) => {
  const page = await openPage(size, { url: '/quran', ...options });
  if (options?.js !== false) await fontReady(page);
  return page;
};
const get = async (url) => {
  const response = await fetch(origin + url);
  return { status: response.status, body: await response.text() };
};

// ---------- صفحات السور ونصها، بلا متصفح ----------
{
  const bad = { status: [], text: [], nav: [], basmala: [], json: [] };
  let total = 0;
  await Promise.all(
    surahs.map(async (surah) => {
      const [page, json] = await Promise.all([get(`/quran/${surah.n}`), get(`/quran/text/${surah.n}.json`)]);
      if (page.status !== 200) bad.status.push(surah.n);
      const found = [...page.body.matchAll(/id="ayah-(\d+)"[^>]*>([^<]*)<\/span>/g)];
      total += found.length;
      if (found.length !== surah.ayahs.length || found.some((m, i) => Number(m[1]) !== i + 1 || m[2] !== surah.ayahs[i].text))
        bad.text.push(surah.n);
      const links = [...page.body.matchAll(/<a[^>]*href="\/quran\/(\d+)" rel="(prev|next)"[\s\S]*?class="name font-quran"[^>]*>([^<]*)</g)]
        .map((m) => `${m[2]} ${m[1]} ${m[3]}`);
      const expected = [['prev', surah.n - 1], ['next', surah.n + 1]]
        .filter(([, n]) => surahs[n - 1])
        .map(([rel, n]) => `${rel} ${n} ${surahs[n - 1].name}`);
      if (links.join() !== expected.join() || !/href="\/quran"[^>]*>كل السور</.test(page.body)) bad.nav.push(surah.n);
      if (page.body.includes('data-basmala') === (surah.n === 1 || surah.n === 9)) bad.basmala.push(surah.n);
      if (json.status !== 200 || json.body !== JSON.stringify(surah.ayahs.map((a) => a.text))) bad.json.push(surah.n);
    }),
  );
  ok('114 surah pages answer 200', !bad.status.length, bad.status.join());
  ok(`ayahs ${total} literal to content/`, total === 6236 && !bad.text.length, bad.text.join());
  ok('prev/next names, order and both ends', !bad.nav.length, bad.nav.join());
  ok('basmala line everywhere except 1 and 9', !bad.basmala.length, bad.basmala.join());
  ok('search text files literal to content/', !bad.json.length, bad.json.join());
}

// ---------- الفهرس والتبويبان ----------
let p = await open(390);
{
  const rows = await p.$$eval('#panel-surahs a', (a) => a.map((x) => x.getAttribute('href')));
  const juz = await p.$$eval('#panel-juz a', (a) => a.map((x) => x.getAttribute('href')));
  ok('114 surahs in order', rows.join() === surahs.map((s) => `/quran/${s.n}`).join());
  ok('30 juz open their first ayah', juz.length === 30 && juz[0] === '/quran/1#ayah-1' && juz[1] === '/quran/2#ayah-142' && juz[29] === '/quran/78#ayah-1');
  ok('no saved entries without storage', (await p.$$eval('[data-resume]', (a) => a.filter((x) => x.checkVisibility()).length)) === 0);

  const state = () =>
    p.evaluate(() => [
      document.activeElement.id,
      [...document.querySelectorAll('[role="tab"]')].map((t) => `${t.getAttribute('aria-selected')}:${t.tabIndex}`).join(),
      [...document.querySelectorAll('[role="tabpanel"]')].map((e) => e.hidden).join(),
    ].join(' '));
  await p.focus('#tab-surahs');
  const seen = [await state()];
  for (const key of ['ArrowLeft', 'ArrowRight', 'End', 'Home']) {
    await p.keyboard.press(key);
    seen.push(await state());
  }
  const first = 'tab-surahs true:0,false:-1 false,true';
  const second = 'tab-juz false:-1,true:0 true,false';
  ok('tabs by keyboard (RTL arrows, Home, End)', seen.join('|') === [first, second, first, second, first].join('|'), seen.join(' | '));
  await p.keyboard.press('Tab');
  const focus = await p.evaluate(() => [document.activeElement.getAttribute('href'), getComputedStyle(document.activeElement).outlineStyle]);
  ok('Tab goes from tabs into the list with visible focus', focus.join() === '/quran/1,solid', focus.join());
}

// ---------- البحث ----------
const search = async (query) => {
  await p.$eval('[data-input]', (input, value) => {
    document.querySelector('[data-summary]').textContent = '…';
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, query);
  await p.waitForFunction(() => {
    const summary = document.querySelector('[data-summary]').textContent;
    return summary !== '…' ? !summary.includes('آيات') || !!document.querySelector('[data-ayah-results] li') : !document.querySelector('[data-state="empty"]').hidden;
  });
  return p.evaluate(() => ({
    ayahs: [...document.querySelectorAll('a.ayah')].map((a) => [a.getAttribute('href'), a.querySelector('[data-text]').textContent]),
    surahs: [...document.querySelectorAll('a.surah')].map((a) => a.getAttribute('href')),
    total: Number(document.querySelector('[data-ayah-results] [data-total]').textContent),
    empty: !document.querySelector('[data-state="empty"]').hidden,
    more: document.querySelector('[data-more]').checkVisibility(),
    browse: document.querySelector('[data-browse]').checkVisibility(),
  }));
};
{
  const asked = [];
  p.on('request', (r) => /search-index|\/quran\/text\//.test(r.url()) && asked.push(r.url()));
  ok('no search data before focus', !asked.length);
  await p.focus('[data-input]');
  await wait(500);
  ok('index requested on first focus only', asked.length === 1 && asked[0].endsWith('search-index.json'), asked.join());

  // [ما يكتبه الزائر، آية يجب أن تكون ضمن أول 20]
  const cases = [
    ['الرحمن', '1#ayah-1'],
    ['الرَّحْمَٰنِ', '1#ayah-1'],
    ['الصلاة', '2#ayah-3'],
    ['ملك يوم الدين', '1#ayah-4'],
    ['مالك يوم الدين', '1#ayah-4'],
    ['يا أيها الذين آمنوا', '2#ayah-104'],
    ['السماوات', '2#ayah-33'],
    ['ابراهيم', '2#ayah-124'],
    ['الليل', '2#ayah-164'],
    ['قل هو الله احد', '112#ayah-1'],
  ];
  const wrong = [];
  for (const [query, expected] of cases) {
    const found = await search(query);
    const literal = found.ayahs.every(([href, shown]) => shown === text(...href.match(/\d+/g).map(Number)));
    if (!literal || !found.ayahs.some(([href]) => href === `/quran/${expected}`)) wrong.push(query);
  }
  ok('spelling variants find the ayah, shown text literal', !wrong.length, wrong.join('، '));

  let found = await search('يس');
  ok('يس: the surah, and 36:1 first', found.surahs.join() === '/quran/36' && found.ayahs[0][0] === '/quran/36#ayah-1' && !found.browse);
  found = await search('سورة الكهف');
  ok('surah by name', found.surahs.join() === '/quran/18');

  found = await search('الرحمن');
  ok(`first 20 of ${found.total}, then more`, found.ayahs.length === 20 && found.total > 40 && found.more);
  await p.focus('[data-more]');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('a.ayah').length === 40);
  ok('more appends and focuses the first new result', await p.evaluate(() => document.activeElement === document.querySelectorAll('a.ayah')[20]));

  found = await search('ظظظ');
  ok('no results message', found.empty && !found.ayahs.length);
  await p.$eval('[data-input]', (input) => { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(300);
  ok('clearing brings the index back', await p.evaluate(() => document.querySelector('[data-browse]').checkVisibility() && !location.search));

  // النتيجة تفتح الآية، والرجوع يعيد البحث
  await search('قل هو الله احد');
  await p.click('a.ayah');
  await p.waitForSelector('#ayah-1[data-selected]');
  ok('result opens the ayah', await p.evaluate(() => location.pathname + location.hash) === '/quran/112#ayah-1');
  await p.evaluate(() => history.back());
  await p.waitForSelector('a.ayah');
  ok('back restores the search', await p.$eval('[data-input]', (e) => e.value) === 'قل هو الله احد' && !p.errors.length, p.errors.join(' | '));
}
await close(p);

// تعذر تحميل الفهرس ثم الإعادة
{
  let block = true;
  p = await open(390, {
    before: async (page) => {
      await page.setRequestInterception(true);
      page.on('request', (r) => (block && r.url().includes('search-index') ? r.abort() : r.continue()));
    },
  });
  await p.type('[data-input]', 'الرحمن');
  await p.waitForSelector('[data-state="failed"]:not([hidden])');
  block = false;
  await p.click('[data-retry]');
  await p.waitForSelector('a.ayah');
  ok('index failure shows retry, retry works', await p.$eval('[data-state="failed"]', (e) => e.hidden));
  await close(p);
}

// ---------- الرجوع يعيد عدد النتائج وموضع التمرير ----------
for (const [label, before] of [['', undefined], ['locked storage: ', lockStorage]]) {
  p = await open(390, { before });
  const shown = () => p.$$eval('a.ayah', (a) => a.length);
  const restored = async (name, top) => {
    await p.waitForFunction(() => document.querySelectorAll('a.ayah').length >= 40);
    await wait(800);
    const seen = [await shown(), Math.round(await p.evaluate(() => scrollY))];
    ok(`${label}${name} restores 40 results and the scroll position`, seen[0] === 40 && Math.abs(seen[1] - top) <= 4, `${seen} expected 40,${top}`);
  };
  await search('الرحمن');
  await p.click('[data-more]');
  await p.waitForFunction(() => document.querySelectorAll('a.ayah').length === 40);
  const leave = async () => {
    await p.$$eval('a.ayah', (a) => a[30].scrollIntoView({ block: 'center', behavior: 'instant' }));
    await wait(300);
    const top = Math.round(await p.evaluate(() => scrollY));
    await p.$$eval('a.ayah', (a) => a[30].click());
    await p.waitForSelector('[data-selected]');
    return top;
  };
  let top = await leave();
  await p.evaluate(() => history.back());
  await restored('in-site back', top);

  await p.reload({ waitUntil: 'networkidle0' });
  await restored('reload', top);

  // تحميل كامل ثم رجوع
  await p.goto(`${origin}/quran/1`, { waitUntil: 'networkidle0' });
  await p.goBack({ waitUntil: 'networkidle0' });
  await restored('back from a full load', top);

  await search('الله');
  ok(`${label}a new query starts at 20 again`, (await shown()) === 20);
  ok(`${label}no errors while restoring`, !p.errors.length, p.errors.join(' | '));
  await close(p);
}

// ---------- المدخلان ----------
{
  p = await open(390, {
    before: (page) => page.evaluateOnNewDocument(() => {
      localStorage.setItem('sa:lastRead', '{"surah":2,"ayah":255}');
      localStorage.setItem('sa:bookmark', '{"surah":67,"ayah":4}');
    }),
  });
  const entries = await p.$$eval('[data-resume]', (a) => a.map((x) => `${x.getAttribute('href')} ${x.checkVisibility()} ${x.textContent.replace(/\s+/g, ' ').trim()}`));
  ok(
    'continue and bookmark entries',
    entries[0] === `/quran/2#ayah-255 true تابع القراءة${surahs[1].name} الآية 255` && entries[1] === `/quran/67#ayah-4 true علامتك${surahs[66].name} الآية 4`,
    entries.join(' | '),
  );
  await p.click('[data-resume="lastRead"]');
  await p.waitForSelector('#ayah-255[data-selected]', { timeout: 10000 });
  await wait(1200);
  const at = await p.$eval('#ayah-255', (e) => [e.getBoundingClientRect().top, document.activeElement === e]);
  ok('entry opens the ayah itself (long surah)', at[0] >= 0 && at[0] < 500 && at[1], at.join());
  await p.click('#ayah-255');
  await p.waitForSelector('[data-panel][data-open]');
  await p.click('[data-tool="bookmark"]');
  ok('tools and bookmark work in surah 2', (await p.evaluate(() => localStorage.getItem('sa:bookmark'))) === '{"surah":2,"ayah":255}' && !p.errors.length, p.errors.join(' | '));
  await close(p);

  p = await open(390, { before: (page) => page.evaluateOnNewDocument(() => localStorage.setItem('sa:lastRead', '{"surah":200,"ayah":1}')) });
  ok('impossible saved position is ignored', (await p.$eval('[data-resume="lastRead"]', (e) => !e.checkVisibility())) && !p.errors.length);
  await close(p);
  p = await open(390, { before: lockStorage });
  ok('locked storage: index works', !p.errors.length && (await p.$$('#panel-surahs a')).length === 114, p.errors.join());
  await close(p);
}

// ---------- بلا JavaScript ----------
{
  p = await open(390, { js: false });
  const seen = await p.evaluate(() => [
    [...document.querySelectorAll('#panel-surahs a')].filter((a) => a.checkVisibility()).length,
    [...document.querySelectorAll('#panel-juz a')].filter((a) => a.checkVisibility()).length,
    [...document.querySelectorAll('h2')].filter((h) => h.checkVisibility() && h.offsetWidth > 1 && /السور|الأجزاء/.test(h.textContent)).length,
    [...document.querySelectorAll('[role="tab"], [data-input], [data-resume]')].filter((e) => e.checkVisibility()).length,
  ]);
  ok('no JS: both lists with headings, no dead controls', seen.join() === '114,30,2,0', seen.join());
  await p.goto(`${origin}/quran/108`);
  ok('no JS: surah text visible', await p.$eval('#ayah-1', (e) => e.checkVisibility({ visibilityProperty: true })));
  await close(p);
}

// ---------- المقاسات ----------
const inspect = () => {
  const width = document.documentElement.clientWidth;
  const small = [...document.querySelectorAll('main a, main button:not([role="button"]), main input')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }))
    .filter((e) => {
      const box = e.getBoundingClientRect();
      // الحقل نفسه داخل إطاره
      return box.width && (box.width < 43.5 || box.height < 43.5);
    })
    .map((e) => e.outerHTML.slice(0, 60));
  return { overflow: document.documentElement.scrollWidth - width, small };
};
for (const size of [320, 390, 1280]) {
  const results = [];
  const check = async (name) => {
    const { overflow, small } = await p.evaluate(inspect);
    if (overflow > 0 || small.length) results.push({ name, overflow, small: small.slice(0, 3) });
  };
  p = await open(size, { before: (page) => page.evaluateOnNewDocument(() => localStorage.setItem('sa:bookmark', '{"surah":3,"ayah":200}')) });
  await check('surahs');
  await p.click('#tab-juz');
  await check('juz');
  await search('يس');
  await check('search');
  for (const n of [1, 2, 9, 108, 114]) {
    await p.goto(`${origin}/quran/${n}`, { waitUntil: 'load' });
    await fontReady(p);
    await check(n);
  }
  ok(`${size}: no horizontal scroll, targets >= 44, no errors`, !results.length && !p.errors.length, JSON.stringify(results) + p.errors.join());
  await close(p);
}
await browser.close();
