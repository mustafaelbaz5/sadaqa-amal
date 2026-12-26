// قراءة وكتابة تقدّم الزائر محليًا (docs/03). لا ترمي أخطاء أبدًا، حتى لو التخزين مقفول.

export interface AyahPosition {
  surah: number;
  ayah: number;
}

export interface StorageShapes {
  lastRead: AyahPosition;
  bookmark: AyahPosition;
  /** done: أرقام الأجزاء. start: ناتج localDateKey(). */
  khatma: { done: number[]; start: string; targetDays: number | null };
  adhkar: { date: string; counts: Record<string, number> };
  /** target: null يعني مفتوح. custom: الذكر الذي كتبه الزائر. */
  tasbeeh: { dhikr: string; count: number; target: number | null; custom: string | null };
  wird: { date: string; done: string[] };
  /** reciter: قيمة id من reciters.json. time: بالثواني. */
  player: { reciter: number; surah: number; time: number };
  /** القارئ المختار، ولو لم يشغّل الزائر شيئًا بعد. */
  reciter: number;
}

export type StorageKey = keyof StorageShapes;

type Check = (v: unknown) => boolean;

const num: Check = (v) => typeof v === 'number' && Number.isFinite(v);
const str: Check = (v) => typeof v === 'string';
const orNull = (check: Check): Check => (v) => v === null || check(v);
const list = (check: Check): Check => (v) => Array.isArray(v) && v.every(check);
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const record = (check: Check): Check => (v) => isObject(v) && Object.values(v).every(check);
const shape = (fields: Record<string, Check>): Check => (v) =>
  isObject(v) && Object.entries(fields).every(([name, check]) => check(v[name]));

const position = shape({ surah: num, ayah: num });

const validators: Record<StorageKey, Check> = {
  lastRead: position,
  bookmark: position,
  khatma: shape({ done: list(num), start: str, targetDays: orNull(num) }),
  adhkar: shape({ date: str, counts: record(num) }),
  tasbeeh: shape({ dhikr: str, count: num, target: orNull(num), custom: orNull(str) }),
  wird: shape({ date: str, done: list(str) }),
  player: shape({ reciter: num, surah: num, time: num }),
  reciter: num,
};

const PREFIX = 'sa:';

export function read<K extends StorageKey>(key: K): StorageShapes[K] | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    return validators[key](value) ? (value as StorageShapes[K]) : null;
  } catch {
    return null;
  }
}

/** يعيد false لو تعذر الحفظ. */
export function write<K extends StorageKey>(key: K, value: StorageShapes[K]): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key: StorageKey): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // التخزين مقفول: لا يوجد ما يُحذف
  }
}

/** «مسح تقدمي»: يحذف كل مفاتيح الموقع. */
export function clearProgress(): void {
  (Object.keys(validators) as StorageKey[]).forEach(remove);
}

/** تاريخ اليوم YYYY-MM-DD بتوقيت الجهاز. */
export function localDateKey(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
