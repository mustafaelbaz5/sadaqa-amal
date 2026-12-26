// يشغّل Astro بإصدار Node مناسب: الإصدار الحالي إن كان يكفي، وإلا نسخة مستقلة في %LOCALAPPDATA%\Programs\node-v*.
// الاستخدام: node scripts/astro.mjs dev
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { engines } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const required = engines.node.replace('>=', '');

const parts = (version) => version.replace(/^v/, '').split('.').map(Number);
const compare = (a, b) => {
  const [x, y] = [parts(a), parts(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

function findNode() {
  if (compare(process.version, required) >= 0) return process.execPath;
  const programs = join(process.env.LOCALAPPDATA ?? '', 'Programs');
  if (!process.env.LOCALAPPDATA || !existsSync(programs)) return null;
  const found = readdirSync(programs)
    .map((name) => ({ version: /^node-v(\d+\.\d+\.\d+)$/.exec(name)?.[1], path: join(programs, name, 'node.exe') }))
    .filter(({ version, path }) => version && compare(version, required) >= 0 && existsSync(path))
    .sort((a, b) => compare(b.version, a.version));
  return found[0]?.path ?? null;
}

const node = findNode();
if (!node) {
  console.error(`المشروع يحتاج Node ${required} أو أحدث، والموجود ${process.version}.`);
  console.error('للتحديث على Windows: winget install OpenJS.NodeJS.22 ثم افتح terminal جديدًا.');
  process.exit(1);
}

const child = spawn(node, [join(root, 'node_modules/astro/bin/astro.mjs'), ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, PATH: `${dirname(node)}${delimiter}${process.env.PATH}` },
});
// Ctrl+C يصل إلى Astro مباشرة، وننتظره حتى يغلق
process.on('SIGINT', () => {});
child.on('exit', (code) => process.exit(code ?? 1));
