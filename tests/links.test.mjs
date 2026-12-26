// كل صفحات dist: كل رابط داخلي يفتح صفحة موجودة، وكل #قسم موجود فيها، وعنوان واحد لكل صفحة. بلا متصفح.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { browser, ok } from './lib.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const pages = new Map(
  readdirSync(dist, { recursive: true })
    .filter((file) => file.endsWith('.html'))
    .map((file) => file.replaceAll('\\', '/'))
    .map((file) => [`/${file.replace(/(index)?\.html$/, '').replace(/\/$/, '')}`, readFileSync(dist + file, 'utf8')]),
);
const ids = new Map([...pages].map(([path, html]) => [path, new Set(Array.from(html.matchAll(/\sid="([^"]+)"/g), (m) => m[1]))]));

const broken = new Set();
const insecure = new Set();
let checked = 0;
for (const [path, html] of pages) {
  for (const [, raw] of html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)) {
    const href = raw.replaceAll('&amp;', '&');
    if (href.startsWith('data:')) continue;
    const url = new URL(href, `http://site${path}`);
    if (url.host !== 'site') {
      if (url.protocol !== 'https:') insecure.add(href);
      continue;
    }
    checked += 1;
    const target = decodeURI(url.pathname).replace(/(.)\/$/, '$1');
    const id = decodeURIComponent(url.hash.slice(1));
    if (pages.has(target) ? id && !ids.get(target).has(id) : !existsSync(dist + target)) broken.add(`${path} -> ${href}`);
  }
}
ok(`${checked} internal links in ${pages.size} pages all open`, broken.size === 0, [...broken].slice(0, 20).join(' | '));
ok('external links use https', insecure.size === 0, [...insecure].join());

const every = (name, check) => {
  const bad = [...pages].filter(([, html]) => !check(html)).map(([path]) => path);
  ok(name, bad.length === 0, bad.slice(0, 10).join());
};
every('every page has exactly one h1', (html) => html.match(/<h1[\s>]/g)?.length === 1);
every('every page is Arabic and RTL', (html) => /<html[^>]*lang="ar"[^>]*dir="rtl"/.test(html));
every('every page has a description', (html) => /<meta name="description" content="[^"]{20,}/.test(html));
every('every image has alt text', (html) => [...html.matchAll(/<img\s[^>]*>/g)].every(([tag]) => /\salt(=|\s|>)/.test(tag)));
const titles = [...pages].map(([, html]) => /<title>([^<]+)/.exec(html)?.[1]);
ok('page titles are unique', new Set(titles).size === titles.length, titles.filter((t, i) => titles.indexOf(t) !== i).join(' | '));
await browser.close();
