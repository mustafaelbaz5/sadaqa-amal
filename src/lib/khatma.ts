// منطق الختمة وتواريخها، بلا DOM ولا تخزين. التاريخ دائمًا ناتج localDateKey().
import type { StorageShapes } from './storage';

export type Khatma = StorageShapes['khatma'];

export const JUZ_COUNT = 30;
/** مدد الهدف بالأيام؛ null يعني بلا مدة. */
export const TARGETS = [null, 30, 60] as const;

const isJuz = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= JUZ_COUNT;

/** المحفوظ بعد تنقيته من التكرار والأرقام الخارجة، أو ختمة فارغة. */
export function khatmaOf(saved: Khatma | null, today: string): Khatma {
  if (!saved) return { done: [], start: today, targetDays: null };
  return { ...saved, done: [...new Set(saved.done.filter(isJuz))] };
}

export function toggleJuz(khatma: Khatma, juz: number): Khatma {
  if (!isJuz(juz)) return khatma;
  const done = khatma.done.includes(juz) ? khatma.done.filter((n) => n !== juz) : [...khatma.done, juz];
  return { ...khatma, done };
}

/** اختيار المدة قبل تعليم أي جزء يبدأ العد من اليوم. */
export function withTarget(khatma: Khatma, targetDays: number | null, today: string): Khatma {
  return { ...khatma, targetDays, start: khatma.done.length ? khatma.start : today };
}

/** ختمة جديدة بنفس المدة. */
export const restart = (khatma: Khatma, today: string): Khatma => ({ done: [], start: today, targetDays: khatma.targetDays });

const dayIndex = (key: string): number => {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year!, month! - 1, day) / 86_400_000;
};

/** «اليوم 4 من 30»: يبدأ من 1 ولا يتجاوز المدة. null بلا مدة. */
export function dayNumber({ start, targetDays }: Khatma, today: string): number | null {
  if (targetDays === null) return null;
  const passed = dayIndex(today) - dayIndex(start);
  return Math.min(targetDays, Math.max(1, Number.isFinite(passed) ? passed + 1 : 1));
}
