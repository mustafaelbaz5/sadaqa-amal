// بيانات فهرس المصحف، تُشتق وقت الـbuild فقط (content.ts لا يُستورد في المتصفح).
import { surahs, type Surah } from './content';

/** «30 آية»، ومن 3 إلى 10 «آيات». */
export const ayahCount = (n: number): string => `${n} ${n >= 3 && n <= 10 ? 'آيات' : 'آية'}`;

/** الاسم بلا كلمة «سورة»، لقائمة عنوانها «السور». */
export const shortName = (surah: Surah): string => surah.name.slice(surah.name.indexOf(' ') + 1);

/** أول آية في كل جزء. */
export const juzStarts = surahs
  .flatMap((surah) => surah.ayahs.map((ayah) => ({ juz: ayah.juz, surah, ayah: ayah.n })))
  .filter((entry, i, all) => entry.juz !== all[i - 1]?.juz);
