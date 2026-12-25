// قسم التفسير داخل اللوحة: الفتح، التحميل، والخطأ.
import { loadTafsir } from './surah-tafsir';

interface Context {
  surah: number;
  /** عدد آيات السورة، للتحقق من الاستجابة. */
  count: number;
  selected: () => HTMLElement | null;
  /** تغيّر ارتفاع اللوحة. */
  resized: () => void;
}

export class TafsirView {
  #host: HTMLElement;
  #context: Context;

  constructor(host: HTMLElement, context: Context) {
    this.#host = host;
    this.#context = context;
  }

  #part(selector: string) {
    return this.#host.querySelector<HTMLElement>(selector)!;
  }

  #setOpen(open: boolean) {
    this.#part('[data-tafsir]').hidden = !open;
    this.#part('[data-tool="tafsir"]').setAttribute('aria-expanded', String(open));
  }

  close() {
    this.#setOpen(false);
  }

  toggle() {
    const open = Boolean(this.#part('[data-tafsir]').hidden);
    this.#setOpen(open);
    if (open) void this.load();
    else this.#context.resized();
  }

  async load() {
    const { surah, count, selected, resized } = this.#context;
    const ayah = selected();
    if (!ayah) return;
    const section = this.#part('[data-tafsir]');
    const text = this.#part('[data-tafsir-text]');
    const error = this.#part('[data-tafsir-error]');
    if (error.contains(document.activeElement)) section.focus({ preventScroll: true });
    error.hidden = true;
    text.textContent = '…';
    section.setAttribute('aria-busy', 'true');
    section.scrollTop = 0;
    resized();

    let result: string | null = null;
    try {
      const all = await loadTafsir(surah, count);
      result = all[Number(ayah.dataset.ayah) - 1];
    } catch {
      result = null;
    }
    // تغيرت الآية أو الصفحة أثناء التحميل
    if (selected() !== ayah) return;
    section.removeAttribute('aria-busy');
    text.textContent = result ?? '';
    error.hidden = result !== null;
    resized();
  }
}
