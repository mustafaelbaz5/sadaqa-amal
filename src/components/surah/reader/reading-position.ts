// آخر آية وصل إليها القارئ (lastRead). تتوقف وتحفظ عند إلغاء الـsignal.
import { write } from '@/lib/storage';

const SAVE_DELAY_MS = 800;

export function trackReading(surah: number, ayahs: HTMLElement[], signal: AbortSignal): void {
  const inBand = new Set<number>();
  let scrolled = false;
  let pending = 0;
  let timer = 0;

  const save = () => {
    clearTimeout(timer);
    if (!pending) return;
    write('lastRead', { surah, ayah: pending });
    pending = 0;
  };
  const schedule = () => {
    if (!scrolled || inBand.size === 0) return;
    pending = Math.min(...inBand);
    clearTimeout(timer);
    timer = window.setTimeout(save, SAVE_DELAY_MS);
  };

  // شريط القراءة: من ربع الشاشة إلى منتصفها تقريبًا
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const n = Number((entry.target as HTMLElement).dataset.ayah);
        if (entry.isIntersecting) inBand.add(n);
        else inBand.delete(n);
      }
      schedule();
    },
    { rootMargin: '-25% 0px -55% 0px' },
  );
  ayahs.forEach((ayah) => observer.observe(ayah));

  window.addEventListener(
    'scroll',
    () => {
      if (scrolled) return;
      scrolled = true;
      schedule();
    },
    { signal, passive: true },
  );
  window.addEventListener('pagehide', save, { signal });
  signal.addEventListener('abort', () => {
    save();
    observer.disconnect();
  });
}
