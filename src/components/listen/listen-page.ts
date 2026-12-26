// <listen-page>: اختيار القارئ والبحث وتشغيل السورة بضغطة واحدة.
import { onPlayerState, playerState, requestPlay } from '@/lib/player-bus';
import { normalizeText } from '@/lib/quran-normalize';
import { availableSurahs, findReciter, formatTime, playRequest, preferredReciter, surahUrl, type Reciter } from '@/lib/reciters';
import { read, write } from '@/lib/storage';

/** الهمزة المنفردة لا تُشترط: «الاسرا» تجد «الإسراء». */
const comparable = (text: string): string => normalizeText(text).replace(/[\u0670ء]/g, '');

class ListenPage extends HTMLElement {
  #listeners = new AbortController();
  #reciter!: Reciter;
  #rows: HTMLAnchorElement[] = [];

  connectedCallback() {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    this.#rows = Array.from(this.querySelectorAll<HTMLAnchorElement>('[data-surah-row]'));
    this.#choose(preferredReciter());

    this.addEventListener('change', (event) => this.#onChange(event), { signal });
    this.addEventListener('input', () => this.#filter(), { signal });
    this.addEventListener('click', (event) => this.#onClick(event), { signal });
    onPlayerState(() => this.#reflect(), signal);
    // المشغّل الباقي من الصفحة السابقة ينتقل بعد تركيب هذه الصفحة
    queueMicrotask(() => this.#reflect());
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }

  #choose(reciter: Reciter): void {
    this.#reciter = reciter;
    this.querySelector<HTMLInputElement>(`input[value="${reciter.id}"]`)!.checked = true;
    for (const note of this.querySelectorAll<HTMLElement>('[data-limit]')) {
      note.hidden = Number(note.dataset.limit) !== reciter.id;
    }
    this.#filter();
  }

  #onChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.name !== 'reciter') return;
    this.#choose(findReciter(Number(input.value)));
    write('reciter', this.#reciter.id);
    this.#reflect();
  }

  /** السور المتاحة للقارئ، ثم المطابقة للبحث بالاسم أو الرقم. */
  #filter(): void {
    const query = this.querySelector<HTMLInputElement>('[data-search]')!.value.trim();
    const wanted = comparable(query);
    const available = new Set(availableSurahs(this.#reciter));
    let shown = 0;
    for (const row of this.#rows) {
      const surah = Number(row.dataset.surahRow);
      const matches = !query || String(surah) === query || (wanted !== '' && comparable(row.dataset.name!).includes(wanted));
      const visible = available.has(surah) && matches;
      row.closest<HTMLElement>('[data-item]')!.hidden = !visible;
      if (!visible) continue;
      shown++;
      row.href = surahUrl(this.#reciter, surah);
    }
    this.querySelector<HTMLElement>('[data-empty]')!.hidden = shown > 0;
  }

  #onClick(event: MouseEvent): void {
    const target = event.target as Element;
    const resume = target.closest<HTMLElement>('[data-resume]');
    if (resume) return this.#resume();

    const row = target.closest<HTMLAnchorElement>('[data-surah-row]');
    // الفتح في تبويب جديد يبقى رابطًا عاديًا
    if (!row || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    requestPlay(playRequest(this.#reciter.id, Number(row.dataset.surahRow)));
  }

  #resume(): void {
    const saved = read('player');
    if (!saved) return;
    this.#choose(findReciter(saved.reciter));
    write('reciter', this.#reciter.id);
    requestPlay(playRequest(saved.reciter, saved.surah));
  }

  /** يظلل السورة الجارية، ويعرض المتابعة حين يكون المشغّل مغلقًا. */
  #reflect(): void {
    const state = playerState();
    for (const row of this.#rows) {
      const current = state?.reciter === this.#reciter.id && state.surah === Number(row.dataset.surahRow);
      if (current) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
      row.toggleAttribute('data-playing', current && state.playing);
    }
    this.#showResume(!state);
  }

  #showResume(closed: boolean): void {
    const button = this.querySelector<HTMLElement>('[data-resume]')!;
    const saved = read('player');
    const row = saved && this.#rows[saved.surah - 1];
    button.hidden = !closed || !saved || !row;
    if (button.hidden) return;
    button.querySelector('[data-resume-surah]')!.textContent = row!.dataset.name!;
    button.querySelector('[data-resume-reciter]')!.textContent = findReciter(saved!.reciter).name;
    button.querySelector('[data-resume-time]')!.textContent = saved!.time ? formatTime(saved!.time) : '';
  }
}

if (!customElements.get('listen-page')) customElements.define('listen-page', ListenPage);
