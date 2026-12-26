/** ضوء دافئ يلحق بالمؤشر على الديسكتوب. تتوقف الحلقة حين يصل أو يخرج القسم من الشاشة. */
export function followPointer(section: HTMLElement, light: HTMLElement, signal: AbortSignal): void {
  if (!matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  let x = 0;
  let y = 0;
  let targetX = 0;
  let targetY = 0;
  let frame = 0;
  let visible = true;

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const step = () => {
    x += (targetX - x) * 0.08;
    y += (targetY - y) * 0.08;
    light.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.5 ? requestAnimationFrame(step) : 0;
  };

  section.addEventListener(
    'pointermove',
    (event) => {
      const box = section.getBoundingClientRect();
      targetX = event.clientX - box.left;
      targetY = event.clientY - box.top;
      if (!light.hasAttribute('data-on')) {
        x = targetX;
        y = targetY;
        light.setAttribute('data-on', '');
      }
      if (!frame && visible) frame = requestAnimationFrame(step);
    },
    { signal },
  );
  section.addEventListener('pointerleave', () => light.removeAttribute('data-on'), { signal });

  const observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (!visible) stop();
  });
  observer.observe(section);
  signal.addEventListener('abort', () => {
    stop();
    observer.disconnect();
  });
}
