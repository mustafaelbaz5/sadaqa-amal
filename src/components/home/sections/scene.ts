// يبدأ المشهد حين يصعد إلى الشاشة، مرة واحدة
export function onceSeen(target: Element, signal: AbortSignal, run: () => void): void {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      run();
    },
    { rootMargin: '0px 0px -35% 0px' },
  );
  observer.observe(target);
  signal.addEventListener('abort', () => observer.disconnect());
}
