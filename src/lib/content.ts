// للخادم ووقت الـbuild فقط: لا تستورده من كود يعمل في المتصفح، لأن quran-hafs.json حجمه 1.6MB.
import adhkarChaptersJson from '@content/adhkar-hisn-official.json';
import adhkarIndexJson from '@content/adhkar-index.json';
import adhkarSeenJson from '@content/adhkar-seen.json';
import charitiesJson from '@content/charities.json';
import duasDeceasedJson from '@content/duas-deceased.json';
import duasNabawiJson from '@content/duas-nabawi.json';
import duasQuranJson from '@content/duas-quran.json';
import fatwasJson from '@content/fatwas.json';
import fixedTextsJson from '@content/fixed-texts.json';
import quranJson from '@content/quran-hafs.json';
import recitersJson from '@content/reciters.json';
import tasbeehJson from '@content/tasbeeh.json';

export const surahs = quranJson.surahs;
export type Surah = (typeof surahs)[number];

export function getSurah(n: number): Surah {
  const surah = surahs[n - 1];
  if (!surah) throw new Error(`لا توجد سورة برقم ${n}`);
  return surah;
}

export const duasDeceased = duasDeceasedJson;
export const duasQuran = duasQuranJson;
export const duasNabawi = duasNabawiJson;
export const fixedTexts = fixedTextsJson;
export const fatwas = fatwasJson;
export const reciters = recitersJson;
export const charities = charitiesJson;
export const tasbeeh = tasbeehJson;
export const adhkarIndex = adhkarIndexJson;
export const adhkarChapters = adhkarChaptersJson;
export const adhkarSeen = adhkarSeenJson;
