// <photo-gallery>: عرض الصور في <dialog>. يُستخدم مع ./Gallery.astro.
const SWIPE = 50; // أقل مسافة أفقية تُحسب سحبًا

class PhotoGallery extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback() {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const links = Array.from(this.querySelectorAll<HTMLAnchorElement>('li a'));
    const dialog = this.querySelector('dialog')!;
    const image = dialog.querySelector<HTMLImageElement>('[data-shown]')!;
    const stage = dialog.querySelector<HTMLElement>('[data-stage]')!;
    const counter = dialog.querySelector('[data-counter]')!;
    let index = 0;
    let opener: HTMLAnchorElement | undefined;
    let start: { x: number; y: number } | undefined;

    const show = (next: number) => {
      index = (next + links.length) % links.length;
      image.src = links[index]!.href;
      counter.textContent = `صورة ${index + 1} من ${links.length}`;
    };
    const step = (by: number) => show(index + by);

    links.forEach((link, i) =>
      link.addEventListener(
        'click',
        (event) => {
          // فتح في تبويب جديد يبقى كما يتوقعه الزائر
          if (event.ctrlKey || event.metaKey || event.shiftKey) return;
          event.preventDefault();
          opener = link;
          show(i);
          dialog.showModal();
        },
        { signal },
      ),
    );
    dialog.querySelector('[data-prev]')!.addEventListener('click', () => step(-1), { signal });
    dialog.querySelector('[data-next]')!.addEventListener('click', () => step(1), { signal });
    dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close(), { signal });
    dialog.addEventListener('close', () => opener?.focus(), { signal });
    dialog.addEventListener(
      'keydown',
      (event) => {
        // من اليمين إلى اليسار: السهم الأيسر للتالية
        if (event.key === 'ArrowLeft') step(1);
        else if (event.key === 'ArrowRight') step(-1);
        else return;
        event.preventDefault();
      },
      { signal },
    );
    stage.addEventListener(
      'pointerdown',
      (event) => {
        start = event.isPrimary ? { x: event.clientX, y: event.clientY } : undefined;
      },
      { signal },
    );
    stage.addEventListener(
      'pointerup',
      (event) => {
        if (!start) return;
        const x = event.clientX - start.x;
        const y = event.clientY - start.y;
        start = undefined;
        // التالية على اليسار، فالسحب نحو اليمين يأتي بها
        if (Math.abs(x) >= SWIPE && Math.abs(x) > Math.abs(y)) step(x > 0 ? 1 : -1);
      },
      { signal },
    );
    stage.addEventListener('pointercancel', () => (start = undefined), { signal });
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }
}

if (!customElements.get('photo-gallery')) customElements.define('photo-gallery', PhotoGallery);
