// الآيات داخل نصوص الأذكار تُستبدل بنص المصحف من quran-hafs.json. لوقت الـbuild فقط.
// أي مقطع لا يُطابق المصحف مرة واحدة بالضبط يوقف الـbuild، فلا يظهر نص خاطئ.
import { getSurah, surahs } from './content';

export interface Segment {
  quran: boolean;
  text: string;
}

/** [السورة، من آية، إلى آية] */
type Ref = [surah: number, from: number, to: number];

/** مواضع لا تُحدَّد بالبحث: «الم» تتكرر، وآيات آل عمران تُثبَّت صراحة. */
const BRACKETED: Record<string, Ref> = { 'h:4': [3, 190, 200], 'h:110': [32, 1, 1] };
/** أذكار نصها كله سورة، بلا أقواس. */
const WHOLE: Record<string, Ref> = { 's:4': [112, 1, 4], 's:5': [113, 1, 5], 's:6': [114, 1, 6] };

/** هيكل الحروف للمقارنة فقط: يتجاوز اختلاف الرسم العثماني عن الإملائي. */
const skeleton = (text: string): string =>
  text
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u063f\u0641-\u064a]/g, '')
    .replace(/[اويءؤئ]/g, '');

interface Word {
  ayah: number;
  /** موضعه في نص الآية. */
  start: number;
  end: number;
  key: string;
  first: boolean;
  last: boolean;
}

/** كلمات السورة التي لها حروف (رقم الآية وعلامات الوقف المنفصلة ليست منها). */
function wordsOf(surah: number, from = 1, to = Infinity): Word[] {
  return getSurah(surah)
    .ayahs.filter((ayah) => ayah.n >= from && ayah.n <= to)
    .flatMap((ayah) => {
      const words = [...ayah.text.matchAll(/\S+/g)]
        .map((m) => ({ ayah: ayah.n, start: m.index, end: m.index + m[0].length, key: skeleton(m[0]), first: false, last: false }))
        .filter((word) => word.key);
      words[0]!.first = true;
      words.at(-1)!.last = true;
      return words;
    });
}

const corpus = surahs.map((surah) => {
  const words = wordsOf(surah.n);
  let key = '';
  const starts = new Map<number, number>();
  const ends = new Map<number, number>();
  words.forEach((word, i) => {
    starts.set(key.length, i);
    key += word.key;
    ends.set(key.length, i);
  });
  return { surah: surah.n, words, key, starts, ends };
});

/** نص المصحف حرفيًا من الكلمة الأولى للأخيرة؛ رقم الآية يظهر حين تنتهي آيتها في المقطع. */
function slice(surah: number, words: Word[]): string {
  return [...new Set(words.map((word) => word.ayah))]
    .map((n) => {
      const { text } = getSurah(surah).ayahs[n - 1]!;
      const own = words.filter((word) => word.ayah === n);
      const [head, tail] = [own[0]!, own.at(-1)!];
      return text.slice(head.first ? 0 : head.start, tail.last ? text.length : tail.end);
    })
    .join(' ');
}

function fromRef([surah, from, to]: Ref, source: string): string {
  const words = wordsOf(surah, from, to);
  // المصحف يكتب «الَّيۡلِ» بلام واحدة، فتُطوى اللامات المتتالية عند التحقق من موضع مُثبَّت
  const fold = (key: string) => key.replace(/ل+/g, 'ل');
  if (fold(words.map((word) => word.key).join('')) !== fold(skeleton(source)))
    throw new Error(`النص لا يطابق الآيات ${surah}:${from}-${to}: ${source.slice(0, 80)}`);
  return slice(surah, words);
}

function find(source: string): string {
  const needle = skeleton(source);
  const matches: { surah: number; words: Word[] }[] = [];
  for (const { surah, words, key, starts, ends } of corpus) {
    for (let at = key.indexOf(needle); needle && at !== -1; at = key.indexOf(needle, at + 1)) {
      const from = starts.get(at);
      const to = ends.get(at + needle.length);
      // على حدود كلمات المصحف فقط
      if (from !== undefined && to !== undefined) matches.push({ surah, words: words.slice(from, to + 1) });
    }
  }
  if (matches.length !== 1)
    throw new Error(`مقطع قرآني في الأذكار طابق المصحف ${matches.length} مرة بدل مرة واحدة: ${source.slice(0, 80)}`);
  return slice(matches[0]!.surah, matches[0]!.words);
}

/** key: ‏h:رقم الذكر في حصن المسلم، أو s:ترتيبه في أذكار الصباح والمساء. */
export function quoteParts(text: string, key: string): Segment[] {
  const whole = WHOLE[key];
  if (whole) return [{ quran: true, text: fromRef(whole, text) }];
  const ref = BRACKETED[key];
  // المواضع الفردية في ناتج split هي ما بين القوسين
  return text.split(/﴿([^﴾]*)﴾/).map((part, i) =>
    i % 2 ? { quran: true, text: ref ? fromRef(ref, part) : find(part) } : { quran: false, text: part },
  );
}
