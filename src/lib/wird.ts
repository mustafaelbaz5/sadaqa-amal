// بنود الورد (docs/05) ومنطق تجددها اليومي، بلا DOM ولا تخزين.
import type { StorageShapes } from './storage';

export type Wird = StorageShapes['wird'];

export const WIRD_ITEMS = [
  { id: 'morning', label: 'أذكار الصباح', href: '/adhkar/morning' },
  { id: 'quran', label: 'ورد قرآني: صفحتان على الأقل', href: '/quran' },
  { id: 'tasbeeh', label: '100 تسبيحة', href: '/tasbeeh' },
  { id: 'evening', label: 'أذكار المساء', href: '/adhkar/evening' },
  { id: 'dua', label: 'دعاء للدكتورة أمل', href: '/duas' },
] as const;

const known = new Set<string>(WIRD_ITEMS.map((item) => item.id));

/** ورد اليوم: المحفوظ من يوم آخر لا يُحسب. */
export function wirdOf(saved: Wird | null, today: string): Wird {
  const done = saved?.date === today ? [...new Set(saved.done.filter((id) => known.has(id)))] : [];
  return { date: today, done };
}

export function markWird(wird: Wird, id: string, done: boolean): Wird {
  if (!known.has(id)) return wird;
  const rest = wird.done.filter((item) => item !== id);
  return { ...wird, done: done ? [...rest, id] : rest };
}
