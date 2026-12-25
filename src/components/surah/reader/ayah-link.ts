// رابط الآية `#ayah-N`: عند فتح الصفحة، وعند تغيّر الـhash.
const FONT_READY = 'quran-font-ready';

export function followAyahLink(ayahs: HTMLElement[], show: (ayah: HTMLElement) => void, signal: AbortSignal): void {
  const follow = () => {
    const n = /^#ayah-(\d+)$/.exec(location.hash)?.[1];
    const ayah = n ? ayahs.find((a) => Number(a.dataset.ayah) === Number(n)) : undefined;
    if (ayah) show(ayah);
  };
  window.addEventListener('hashchange', follow, { signal });
  whenFontReady(follow, signal);
}

/** قبل تحميل خط المصحف تختلف الأسطر، فلا نمرر قبله. */
function whenFontReady(run: () => void, signal: AbortSignal): void {
  const root = document.documentElement;
  if (root.classList.contains(FONT_READY)) return void requestAnimationFrame(run);
  const observer = new MutationObserver(() => {
    if (!root.classList.contains(FONT_READY)) return;
    observer.disconnect();
    requestAnimationFrame(run);
  });
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  signal.addEventListener('abort', () => observer.disconnect());
}
