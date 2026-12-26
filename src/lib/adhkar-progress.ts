// عدّادات أذكار اليوم في sa:adhkar. تتجدد مع تغير التاريخ، وتبقى في الذاكرة لو التخزين مقفول.
import { localDateKey, read, write, type StorageShapes } from './storage';

type Progress = StorageShapes['adhkar'];

let memory: Progress = { date: '', counts: {} };
let unsaved = false;

function readable(): boolean {
  try {
    localStorage.getItem('sa:adhkar');
    return true;
  } catch {
    return false;
  }
}

function today(): Progress {
  const date = localDateKey();
  // المحفوظ هو المرجع (قد يغيّره تبويب آخر أو «مسح تقدمي»)، إلا إن تعذر الحفظ
  const saved = !unsaved && readable() ? read('adhkar') : memory;
  memory = saved?.date === date ? saved : { date, counts: {} };
  return memory;
}

export const countOf = (key: string): number => today().counts[key] ?? 0;

export function setCounts(values: Record<string, number>): void {
  const progress = today();
  Object.assign(progress.counts, values);
  unsaved = !write('adhkar', progress);
}
