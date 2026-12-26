// حالة المسبحة: منطق خالص بلا DOM، وقراءة القيم المحفوظة بعد التحقق من منطقيتها.
import { read, type StorageShapes } from '@/lib/storage';

export type Tasbeeh = StorageShapes['tasbeeh'];

export const TARGETS: readonly (number | null)[] = [33, 100, null];
export const CUSTOM_MAX = 80;

export const cleanDhikr = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, CUSTOM_MAX).trim();

export const isComplete = ({ count, target }: Tasbeeh) => target !== null && count === target;

/** بعد الاكتمال تبدأ الضغطة التالية دورة جديدة. */
export const increment = (state: Tasbeeh): Tasbeeh => ({
  ...state,
  count: isComplete(state) ? 1 : state.count + 1,
});

export const decrement = (state: Tasbeeh): Tasbeeh => ({ ...state, count: Math.max(0, state.count - 1) });

/** العد يبقى، وما زاد على الهدف الجديد يصير موضعه في الدورة الحالية. */
export const withTarget = (state: Tasbeeh, target: number | null): Tasbeeh => ({
  ...state,
  target,
  count: target !== null && state.count > target ? ((state.count - 1) % target) + 1 : state.count,
});

/** تغيير الذكر يبدأ العد من صفر. */
export const withDhikr = (state: Tasbeeh, dhikr: string): Tasbeeh =>
  dhikr === state.dhikr ? state : { ...state, dhikr, count: 0 };

export function restore(presets: string[]): Tasbeeh {
  const fallback: Tasbeeh = { dhikr: presets[0]!, count: 0, target: 33, custom: null };
  const saved = read('tasbeeh');
  if (!saved) return fallback;
  const { dhikr, count, target, custom } = saved;
  const sane =
    Number.isSafeInteger(count) &&
    count >= 0 &&
    TARGETS.includes(target) &&
    (target === null || count <= target) &&
    (custom === null || (custom !== '' && custom === cleanDhikr(custom))) &&
    (presets.includes(dhikr) || dhikr === custom);
  return sane ? saved : fallback;
}
