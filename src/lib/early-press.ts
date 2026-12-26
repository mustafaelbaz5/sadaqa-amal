// أثناء حركة الانتقال بين الصفحات لا يصل الضغط إلى عناصر الصفحة الجديدة، فتضيع ضغطة المستعجل.
// هنا: الضغطة تنهي الحركة فورًا، ثم تصل إلى ما تحتها.
let running: ViewTransition | null = null;
let early = false;

document.addEventListener('astro:before-swap', ({ viewTransition }) => {
  running = viewTransition;
  void viewTransition.finished.finally(() => {
    if (running === viewTransition) running = null;
  });
});

document.addEventListener('pointerdown', () => {
  early = running !== null;
  running?.skipTransition();
});

document.addEventListener('click', (event) => {
  if (!early) return;
  early = false;
  if (event.target !== document.documentElement) return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  if (target instanceof HTMLElement && target !== document.documentElement) target.click();
});
