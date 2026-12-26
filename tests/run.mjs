// يخدم dist/ محليًا ويشغّل كل ملفات tests/*.test.mjs، ثم يخرج بـ1 إن فشل فحص.
// الاستخدام: npm test ، أو npm test -- hero لتشغيل ما في اسمه hero فقط.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, '../dist');
const AT_ONCE = 4; // أكثر من هذا يبطئ الجهاز فتختل فحوص التوقيت

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

const isFile = (path) => existsSync(path) && statSync(path).isFile();

const server = createServer((request, response) => {
  const path = normalize(join(dist, decodeURIComponent(new URL(request.url, 'http://localhost').pathname)));
  const file = path.startsWith(dist + sep) && [path, `${path}.html`, join(path, 'index.html')].find(isFile);
  if (!file) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});

function run(file) {
  return new Promise((resolve) => {
    const started = Date.now();
    let output = '';
    const child = spawn(process.execPath, [join(here, file)], {
      env: { ...process.env, TEST_ORIGIN: `http://localhost:${server.address().port}` },
    });
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('exit', (code) => {
      const passed = output.match(/^PASS/gm)?.length ?? 0;
      const failed = output.match(/^FAIL.*/gm) ?? [];
      const good = code === 0 && passed > 0;
      console.log(`${good ? '✓' : '✗'} ${file}: ${passed} PASS, ${failed.length} FAIL (${((Date.now() - started) / 1000).toFixed(0)}s)`);
      if (!good) console.log(failed.length ? failed.join('\n') : output);
      resolve(good);
    });
  });
}

if (!existsSync(dist)) {
  console.error('لا يوجد dist/. شغّل npm run build أولًا.');
  process.exit(1);
}
await new Promise((resolve) => server.listen(0, resolve));
const filter = process.argv[2] ?? '';
const queue = readdirSync(here).filter((name) => name.endsWith('.test.mjs') && name.includes(filter));
const results = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    while (queue.length) results.push(await run(queue.shift()));
  }),
);
server.close();
process.exit(results.length && results.every(Boolean) ? 0 : 1);
