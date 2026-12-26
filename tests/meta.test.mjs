// معاينة الرابط (Open Graph): كل أنواع الصفحات بلا دومين، ثم build مستقل بـSITE_URL. يحتاج npm run build بلا SITE_URL.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { browser, ok, origin } from './lib.mjs';

await browser.close();

const PAGES = ['/', '/quran', '/quran/67', '/listen', '/radio', '/khatma', '/duas', '/adhkar', '/adhkar/evening', '/tasbeeh', '/wird', '/charity', '/sources'];
const bytes = async (url) => Buffer.from(await (await fetch(origin + url)).arrayBuffer());

/** وسوم <head>: الاسم أو property ← القيمة، وcanonical وapple-touch-icon من <link> */
function head(html) {
  const tags = {};
  const source = html.slice(0, html.indexOf('</head>'));
  for (const [, key, value] of source.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)) tags[key] = value;
  for (const [, rel, href] of source.matchAll(/<link rel="(canonical|apple-touch-icon)" href="([^"]*)"/g)) tags[rel] = href;
  tags.title = source.match(/<title>([^<]*)<\/title>/)?.[1];
  return tags;
}

const ABSOLUTE = ['canonical', 'og:url', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:image'];
const common = (tags) =>
  tags['og:title'] === tags.title &&
  tags['og:description'] === tags.description &&
  tags['og:type'] === 'website' &&
  tags['og:locale'] === 'ar_EG' &&
  tags['og:site_name'] === 'صدقة جارية — الدكتورة أمل العوضي الديب' &&
  tags['twitter:card'] === 'summary_large_image' &&
  tags['apple-touch-icon'] === '/apple-touch-icon.png';

// ---------- بلا دومين ----------
{
  const bad = [];
  for (const path of [...PAGES, '/404']) {
    const tags = head((await bytes(path)).toString());
    const leaked = ABSOLUTE.filter((key) => key in tags);
    const robots = tags.robots === 'noindex';
    if (!common(tags) || leaked.length || robots !== (path === '/404')) bad.push(`${path} ${leaked.join()}`);
  }
  ok('every page type: share tags, no canonical or image without SITE_URL, 404 alone noindex', !bad.length, bad.join(' | '));

  const jpg = await bytes('/og.jpg');
  // مقاس JPEG من علامة SOF0 أو SOF2
  let at = 2;
  while (at < jpg.length && jpg[at + 1] !== 0xc0 && jpg[at + 1] !== 0xc2) at += 2 + jpg.readUInt16BE(at + 2);
  const size = [jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)].join('x');
  ok('og.jpg is 1200x630 under 250KB', size === '1200x630' && jpg.length < 250 * 1024, `${size} ${jpg.length}`);
  const png = await bytes('/apple-touch-icon.png');
  ok('apple-touch-icon is a 180x180 PNG', png.toString('latin1', 1, 4) === 'PNG' && png.readUInt32BE(16) === 180 && png.readUInt32BE(20) === 180);
}

// ---------- بدومين ----------
{
  // داخل المشروع حتى تجد ملفات الـprerender حزمها، وخارج dist الذي تقرؤه باقي الفحوص
  const out = new URL('../node_modules/.site-url-build/', import.meta.url);
  const root = fileURLToPath(new URL('../', import.meta.url));
  try {
    execFileSync(process.execPath, ['scripts/astro.mjs', 'build', '--outDir', fileURLToPath(out)], {
      cwd: root,
      env: { ...process.env, SITE_URL: 'https://example.com' },
      stdio: 'pipe',
    });
    const bad = [];
    for (const path of [...PAGES, '/404']) {
      const file = path === '/404' ? '404.html' : `.${path}${path.endsWith('/') ? '' : '/'}index.html`;
      const tags = head(readFileSync(new URL(file, out), 'utf8'));
      const url = `https://example.com${path === '/' ? '/' : `${path}/`}`;
      const addressed = path === '/404' ? !tags.canonical && !tags['og:url'] : tags.canonical === url && tags['og:url'] === url;
      const image = tags['og:image'] === 'https://example.com/og.jpg' && tags['twitter:image'] === tags['og:image'];
      if (!common(tags) || !addressed || !image || tags['og:image:width'] !== '1200' || tags['og:image:height'] !== '630' || !tags['og:image:alt'])
        bad.push(`${path} ${tags.canonical} ${tags['og:image']}`);
    }
    ok('SITE_URL build: absolute canonical, og:url and image; 404 without canonical', !bad.length, bad.join(' | '));
    ok('og:image file is in that output', existsSync(new URL('og.jpg', out)));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
