// علامة القارئ: آية واحدة محفوظة على الجهاز، وزرها في اللوحة.
import { read, remove, write } from '@/lib/storage';

export class Bookmark {
  #surah: number;
  #ayahs: HTMLElement[];
  #button: HTMLElement;

  constructor(surah: number, ayahs: HTMLElement[], button: HTMLElement) {
    this.#surah = surah;
    this.#ayahs = ayahs;
    this.#button = button;
  }

  restore() {
    const saved = read('bookmark');
    const target = saved?.surah === this.#surah ? this.#ayahs.find((a) => Number(a.dataset.ayah) === saved.ayah) : null;
    this.#mark(target ?? null);
  }

  /** يضبط حالة الزر على الآية المختارة. */
  reflect(ayah: HTMLElement) {
    this.#button.setAttribute('aria-pressed', String('bookmarked' in ayah.dataset));
  }

  /** يعيد رسالة الحالة، أو نصًا فارغًا. */
  toggle(ayah: HTMLElement): string {
    let message = '';
    if ('bookmarked' in ayah.dataset) {
      remove('bookmark');
      this.#mark(null);
    } else {
      const saved = write('bookmark', { surah: this.#surah, ayah: Number(ayah.dataset.ayah) });
      this.#mark(ayah);
      if (saved) message = 'حُفظت العلامة';
    }
    this.reflect(ayah);
    return message;
  }

  #mark(target: HTMLElement | null) {
    for (const ayah of this.#ayahs) {
      ayah.toggleAttribute('data-bookmarked', ayah === target);
      if (ayah === target) ayah.setAttribute('aria-describedby', 'bookmark-note');
      else ayah.removeAttribute('aria-describedby');
    }
  }
}
