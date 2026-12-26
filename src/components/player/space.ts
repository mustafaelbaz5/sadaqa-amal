// يعلن ارتفاع المشغّل في --player-h، فتحجز الصفحات مكانه ولا يغطي شيئًا.
const root = document.documentElement;
let height = 0;

function apply(target: HTMLElement): void {
  target.toggleAttribute('data-player', height > 0);
  if (height) target.style.setProperty('--player-h', `${height}px`);
  else target.style.removeProperty('--player-h');
}

export function watchSpace(bar: HTMLElement): void {
  const measure = () => {
    height = bar.hidden ? 0 : Math.ceil(bar.offsetHeight + (parseFloat(getComputedStyle(bar).bottom) || 0));
    apply(root);
  };
  new ResizeObserver(measure).observe(bar);
  // التنقل يستبدل خصائص <html>، فننقلها للصفحة الجديدة
  document.addEventListener('astro:before-swap', (event) => apply(event.newDocument.documentElement));
}
