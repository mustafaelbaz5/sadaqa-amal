import { reducedMotion } from '@/lib/motion';

export const GAP = 12;

/** يمرر حتى تقع الآية بين أعلى الشاشة و`bottom`، ولا يفعل شيئًا لو كانت ظاهرة. */
export function scrollIntoSpace(ayah: HTMLElement, bottom: number): void {
  const rect = ayah.getBoundingClientRect();
  if (rect.top >= GAP && rect.bottom <= bottom) return;
  // آية أطول من المساحة: يظهر أولها
  const offset = rect.height > bottom - GAP ? GAP : (GAP + bottom - rect.height) / 2;
  const top = rect.top - offset;
  // البعيد يُفتح مكانه مباشرة: المرور على آلاف الأسطر يؤخر القراءة
  const far = Math.abs(top) > window.innerHeight * 2;
  window.scrollBy({ top, behavior: far || reducedMotion() ? 'instant' : 'smooth' });
}
