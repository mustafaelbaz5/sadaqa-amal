// على اللمس لا يوجد hover: يبدأ المشهد مرة واحدة حين يصل إلى منتصف الشاشة
export function onceAtMiddle(target: Element, signal: AbortSignal, run: () => void): void {
  if (!matchMedia('(hover: none)').matches) return;
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      run();
    },
    { rootMargin: '-45% 0px -45% 0px' },
  );
  observer.observe(target);
  signal.addEventListener('abort', () => observer.disconnect());
}
