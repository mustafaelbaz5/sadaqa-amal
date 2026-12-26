// البحث في أسماء السور ونص الآيات. منطق نقي بلا DOM.
import { DAGGER, HAMZA, normalizeQuery, normalizeText } from './quran-normalize';

/** أقل عدد حروف للبحث في نص الآيات. حرف واحد يطابق المصحف كله تقريبًا. */
export const MIN_AYAH_LETTERS = 2;

/** سطر لكل آية بعد التطبيع، لكل سورة بترتيب المصحف. */
export type AyahIndex = string[][];

export interface AyahHit {
  surah: number;
  ayah: number;
}

/** ما قد يوجد في المصحف بين حرفين ولا يكتبه الزائر */
const MARKS = `[${DAGGER}${HAMZA}]*`;
/** نفسه بلا الهمزة: للكلمة المطابقة كما هي */
const DAGGER_ONLY = `${DAGGER}?`;
/** الألف المكتوبة تقابل في المصحف ألفًا أو خنجرية، وقد تسبقها واو أو ياء: الصلوٰة، التورىٰة */
const ALIF = `(?:ا|[وي]?${DAGGER})`;

/** نمط يطابق الإملاء المعتاد على رسم المصحف. between: ما يُتجاوز بين الحروف. */
function toPattern(query: string, between = MARKS): string {
  return query
    .split(' ')
    .map((word, i, words) => {
      const letters = Array.from(word, (letter, at) => {
        if (letter === 'ا') return ALIF;
        // الليل واللاتي والذين بلام واحدة في المصحف
        return letter === 'ل' && /^ل(ي|ات|ذ)/.test(word.slice(at + 1)) ? 'ل?' : letter;
      });
      // «يا أيها» و«ها أنتم» كلمة واحدة في المصحف
      const space = i === words.length - 1 ? '' : word === 'يا' || word === 'ها' ? `${between} ?` : `${between} `;
      return between + letters.join(between) + space;
    })
    .join('');
}

const wholeWord = (pattern: string, between: string) => new RegExp(`(?:^| )${pattern}${between}(?= |$)`);

/** الآيات المطابقة: الكلمة كما هي، ثم الكلمة بفارق همزة، ثم جزء من كلمة. وكل مجموعة بترتيب المصحف.
 *  generator يتوقف بعد كل سورة ليقسّم المستدعي العمل فلا تتأخر الكتابة. */
export function* searchAyahs(index: AyahIndex, query: string): Generator<void, AyahHit[]> {
  const clean = normalizeQuery(query);
  if (clean.replaceAll(' ', '').length < MIN_AYAH_LETTERS) return [];
  const pattern = toPattern(clean);
  const partial = new RegExp(pattern);
  const whole = wholeWord(pattern, MARKS);
  const exact = wholeWord(toPattern(clean, DAGGER_ONLY), DAGGER_ONLY);

  const tiers: AyahHit[][] = [[], [], []];
  for (const [s, ayahs] of index.entries()) {
    for (const [a, text] of ayahs.entries()) {
      if (partial.test(text)) tiers[exact.test(text) ? 0 : whole.test(text) ? 1 : 2].push({ surah: s + 1, ayah: a + 1 });
    }
    yield;
  }
  return tiers.flat();
}

const bareName = (text: string) => text.replace(/^سوره /, '');

/** أرقام السور التي يحوي اسمها ما كتبه الزائر. names: أسماء content/ بترتيب المصحف. */
export function searchSurahs(names: string[], query: string): number[] {
  const clean = bareName(normalizeQuery(query));
  if (!clean) return [];
  const pattern = toPattern(clean);
  // الحرف الواحد لا يطابق إلا الاسم كاملًا: ص، ق
  const match = new RegExp(clean.length < MIN_AYAH_LETTERS ? `^${pattern}${MARKS}$` : pattern);
  return names.flatMap((name, i) => (match.test(bareName(normalizeText(name))) ? [i + 1] : []));
}
