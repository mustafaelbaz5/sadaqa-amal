// عنصر <surah-reader>: دورة الحياة، ربط الأحداث، واختيار الآية.
import { AudioControl } from './audio-control';
import { followAyahLink } from './ayah-link';
import { Bookmark } from './bookmark';
import { Panel } from './panel';
import { copyAyah, shareAyah } from './quote';
import { trackReading } from './reading-position';
import { GAP, scrollIntoSpace } from './scroll';
import { TafsirView } from './tafsir-view';
import { TextSize } from './text-size';

class SurahReader extends HTMLElement {
  #listeners = new AbortController();
  #selected: HTMLElement | null = null;
  #ayahs: HTMLElement[] = [];
  #panel!: Panel;
  #audio!: AudioControl;
  #tafsir!: TafsirView;
  #bookmark!: Bookmark;
  #textSize!: TextSize;

  connectedCallback() {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    this.#createParts();

    this.#textSize.restore();
    this.#bookmark.restore();

    this.addEventListener('click', (event) => this.#onClick(event), { signal });
    this.addEventListener('keydown', (event) => this.#onAyahKey(event), { signal });
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !this.#selected) return;
        event.preventDefault();
        this.#close();
      },
      { signal },
    );
    // على الموبايل يتغير ارتفاع الشاشة مع شريط المتصفح أثناء التمرير: لا نعيد القارئ للآية إلا بتغيّر العرض
    let width = window.innerWidth;
    window.addEventListener(
      'resize',
      () => {
        if (window.innerWidth === width) return;
        width = window.innerWidth;
        this.#panel.reveal();
      },
      { signal },
    );
    this.#textSize.watchWidth(signal);

    trackReading(this.#surah, this.#ayahs, signal);
    followAyahLink(this.#ayahs, (ayah) => this.#highlight(ayah), signal);
  }

  disconnectedCallback() {
    this.#listeners.abort();
    this.#audio.stop();
    this.#panel.dispose();
    this.#selected = null;
  }

  get #surah() {
    return Number(this.dataset.surah);
  }

  #createParts() {
    this.#ayahs = Array.from(this.querySelectorAll<HTMLElement>('.ayah'));
    const selected = () => this.#selected;
    const resized = () => this.#panel.reveal();
    this.#panel = new Panel(this, selected);
    this.#audio = new AudioControl(this, resized);
    this.#tafsir = new TafsirView(this, { surah: this.#surah, count: this.#ayahs.length, selected, resized });
    this.#bookmark = new Bookmark(this.#surah, this.#ayahs, this.querySelector<HTMLElement>('[data-tool="bookmark"]')!);
    this.#textSize = new TextSize(
      this,
      () => this.#selected ?? this.#ayahs.find((a) => a.getBoundingClientRect().bottom > 0),
    );
  }

  // ---------- الأحداث ----------

  #onClick(event: MouseEvent) {
    const target = event.target as Element;
    const ayah = target.closest<HTMLElement>('.ayah');
    if (ayah) {
      // تحديد النص بالماوس لا يفتح الأدوات
      if (!window.getSelection()?.isCollapsed) return;
      if (ayah === this.#selected) this.#close();
      else this.#select(ayah);
      return;
    }

    const step = target.closest<HTMLButtonElement>('[data-size-step]');
    if (step) {
      this.#textSize.step(Number(step.dataset.sizeStep));
      return this.#panel.reveal();
    }
    if (target.closest('[data-close]')) return this.#close();
    if (target.closest('[data-audio-retry]')) return this.#listen();
    if (target.closest('[data-tafsir-retry]')) return void this.#tafsir.load();

    const tool = target.closest<HTMLElement>('[data-tool]')?.dataset.tool;
    if (tool) void this.#runTool(tool);
  }

  async #runTool(tool: string) {
    if (tool === 'listen') return this.#audio.active ? this.#audio.stop() : this.#listen();
    if (tool === 'tafsir') return this.#tafsir.toggle();

    const ayah = this.#selected;
    if (!ayah) return;
    const name = this.querySelector('h1')!.textContent!;
    if (tool === 'bookmark') this.#panel.say(this.#bookmark.toggle(ayah));
    if (tool === 'copy') this.#panel.say(await copyAyah(ayah, name));
    if (tool === 'share') this.#panel.say(await shareAyah(ayah, name));
  }

  #onAyahKey(event: KeyboardEvent) {
    const ayah = (event.target as Element).closest<HTMLElement>('.ayah');
    if (!ayah || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    if (!event.repeat) this.#select(ayah);
  }

  #listen() {
    if (this.#selected) this.#audio.play(this.#surah, Number(this.#selected.dataset.ayah));
  }

  // ---------- اختيار الآية ----------

  #select(ayah: HTMLElement) {
    this.#clearSelection();
    this.#ayahs.forEach((a) => delete a.dataset.selected);
    this.#selected = ayah;
    ayah.dataset.selected = '';
    ayah.setAttribute('aria-expanded', 'true');

    this.#tafsir.close();
    this.#bookmark.reflect(ayah);
    this.#panel.open(`الآية ${ayah.dataset.ayah}`);
  }

  #close() {
    const ayah = this.#selected;
    if (!ayah) return;
    this.#clearSelection();
    this.#panel.close();
    ayah.focus({ preventScroll: true });
  }

  #clearSelection() {
    this.#audio.stop();
    if (!this.#selected) return;
    delete this.#selected.dataset.selected;
    this.#selected.setAttribute('aria-expanded', 'false');
    this.#selected = null;
  }

  /** رابط الآية يمرر إليها ويظللها بلا فتح الأدوات. */
  #highlight(ayah: HTMLElement) {
    this.#close();
    this.#ayahs.forEach((a) => a.toggleAttribute('data-selected', a === ayah));
    scrollIntoSpace(ayah, window.innerHeight - GAP);
    ayah.focus({ preventScroll: true });
  }
}

if (!customElements.get('surah-reader')) customElements.define('surah-reader', SurahReader);
