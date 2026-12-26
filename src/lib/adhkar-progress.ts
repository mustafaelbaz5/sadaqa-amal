// عدّادات أذكار اليوم في sa:adhkar. تتجدد مع تغير التاريخ.
import { adhkarState } from './local-state';
import { localDateKey, type StorageShapes } from './storage';

function today(): StorageShapes['adhkar'] {
  const date = localDateKey();
  const saved = adhkarState.load();
  return saved?.date === date ? saved : { date, counts: {} };
}

export const countOf = (key: string): number => today().counts[key] ?? 0;

export function setCounts(values: Record<string, number>): void {
  const { date, counts } = today();
  adhkarState.save({ date, counts: { ...counts, ...values } });
}
