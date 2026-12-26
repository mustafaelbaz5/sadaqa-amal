// حجم خط المصحف: الحدود، الحفظ في الجلسة، ومحاذاة الأسطر.
const SIZE_KEY = 'sa:quranSize';
const SIZE_MIN = 22;
const SIZE_MAX = 44;
const SIZE_DEFAULT = 28;
/** أقل عرض للسطر (بوحدة حجم الخط) يحتمل الـjustify بلا فراغات واسعة */
const JUSTIFY_MIN_EM = 10;

export class TextSize {
  #host: HTMLElement;
  #anchor: () => HTMLElement | undefined;
  #size = SIZE_DEFAULT;

  /** `anchor`: الآية التي يقرأها الزائر، ليبقى موضعها ثابتًا عند تغيير الحجم. */
  constructor(host: HTMLElement, anchor: () => HTMLElement | undefined) {
    this.#host = host;
    this.#anchor = anchor;
  }

  restore() {
    let stored = 0;
    try {
      stored = Number(sessionStorage.getItem(SIZE_KEY));
    } catch {
      // التخزين مقفول: الحجم الافتراضي
    }
    // المحاذاة أول مرة يقوم بها watchWidth
    this.#apply(stored || SIZE_DEFAULT);
  }

  step(delta: number) {
    // ثبّت موضع ما يقرأه الزائر أثناء تغيّر الأسطر
    const anchor = this.#anchor();
    const before = anchor?.getBoundingClientRect().top ?? 0;
    this.#apply(this.#size + delta);
    this.#alignLines();
    if (anchor && before < window.innerHeight && window.scrollY > 0) {
      window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
    }
    try {
      sessionStorage.setItem(SIZE_KEY, String(this.#size));
    } catch {
      // التخزين مقفول: يبقى الحجم لهذه الصفحة
    }
  }

  /** يعيد المحاذاة عند تغيّر العرض. الـobserver يقرأ بعد الـlayout فلا يفرضه عند التحميل. */
  watchWidth(signal: AbortSignal) {
    const observer = new ResizeObserver(() => this.#alignLines());
    observer.observe(this.#host.querySelector('[data-ayahs]')!);
    signal.addEventListener('abort', () => observer.disconnect());
  }

  #alignLines() {
    const lines = this.#host.querySelector<HTMLElement>('[data-ayahs]')!;
    lines.toggleAttribute('data-narrow', lines.clientWidth < this.#size * JUSTIFY_MIN_EM);
  }

  #apply(size: number) {
    this.#size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, size));
    for (const element of this.#host.querySelectorAll<HTMLElement>('.mushaf .type-quran')) {
      element.style.setProperty('--quran-size', `${this.#size}px`);
    }
    const buttons = Array.from(this.#host.querySelectorAll<HTMLButtonElement>('[data-size-step]'));
    const focused = buttons.find((b) => b === document.activeElement);
    for (const button of buttons) {
      button.disabled = Number(button.dataset.sizeStep) < 0 ? this.#size <= SIZE_MIN : this.#size >= SIZE_MAX;
    }
    if (focused?.disabled) buttons.find((b) => !b.disabled)?.focus({ preventScroll: true });
  }
}
