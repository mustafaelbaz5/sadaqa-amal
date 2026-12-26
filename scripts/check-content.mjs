// يتحقق من سلامة ملفات content/. الاستخدام: node scripts/check-content.mjs [--update]
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../content/', import.meta.url));
const lockPath = fileURLToPath(new URL('./content.lock.json', import.meta.url));
const read = (f) => JSON.parse(readFileSync(dir + f, 'utf8'));
const errors = [];
const expect = (ok, message) => { if (!ok) errors.push(message); };

const { surahs } = read('quran-hafs.json');
const ayahText = (s, a) => surahs[s - 1]?.ayahs[a - 1]?.text;
expect(surahs.length === 114, `عدد السور ${surahs.length} وليس 114`);
const total = surahs.reduce((sum, s) => sum + s.ayahs.length, 0);
expect(total === 6236, `عدد الآيات ${total} وليس 6236`);
for (const s of surahs) s.ayahs.forEach((a, i) => expect(a.n === i + 1 && a.text, `ترقيم خاطئ في ${s.n}:${i + 1}`));

for (const d of read('duas-quran.json')) expect(d.text === ayahText(d.surah, d.ayah), `دعاء قرآني لا يطابق المصحف: ${d.ref}`);
const { hero_ayah: hero } = read('fixed-texts.json');
expect(ayahText(hero.surah, hero.ayah)?.includes(hero.text), 'آية الرئيسية لا تطابق المصحف');

const hisn = new Map(read('adhkar-hisn-official.json').flatMap((c) => c.items.map((i) => [i.id, i.text])));
for (const d of read('duas-nabawi.json')) expect(hisn.get(d.hisn_id)?.includes(d.text) && d.source, `دعاء نبوي لا يطابق مصدره: ${d.id}`);

const hashes = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
  .map((f) => [f, createHash('sha256').update(readFileSync(dir + f)).digest('hex')]));
if (process.argv.includes('--update')) {
  if (!errors.length) writeFileSync(lockPath, JSON.stringify(hashes, null, 2) + '\n');
} else {
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  for (const f of new Set([...Object.keys(lock), ...Object.keys(hashes)])) expect(lock[f] === hashes[f], `تغيّر الملف: ${f}`);
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`المحتوى سليم: 114 سورة، ${total} آية، ${Object.keys(hashes).length} ملفًا`);
