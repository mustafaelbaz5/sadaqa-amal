// سلوك صفحة السورة: اختيار الآية وأدواتها، حجم الخط، موضع القراءة، ورابط الآية.
import { copyText, shareText } from '@/lib/share';
import { read, remove, write } from '@/lib/storage';
import { AyahAudio, type AudioState } from '@/lib/surah-audio';
import { loadTafsir } from '@/lib/surah-tafsir';

const SIZE_KEY = 'sa:quranSize';
const SIZE_MIN = 22;
const SIZE_MAX = 44;
const SIZE_DEFAULT = 28;
const GAP = 12;
/** أقل عرض للسطر (بوحدة حجم الخط) يحتمل الـjustify بلا فراغات واسعة */
const JUSTIFY_MIN_EM = 10;
const FONT_READY = 'quran-font-ready';
const FEEDBACK_MS = 2500;

class SurahReader extends HTMLElement {
  #listeners = new AbortController();
  #observers: { disconnect(): void }[] = [];
  #audio = new AyahAudio((state) => this.#showAudio(state));
  #selected: HTMLElement | null = null;
  #size = SIZE_DEFAULT;
  #statusTimer = 0;
  #readTimer = 0;
  #pendingRead = 0;

  connectedCallback() {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;

    this.#restoreSize();
    this.#restoreBookmark();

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
    window.addEventListener('hashchange', () => this.#showTarget(), { signal });
    window.addEventListener(
      'resize',
      () => {
        this.#alignLines();
        this.#reveal();
      },
      { signal },
    );

    this.#trackReading(signal);
    this.#whenFontReady(() => this.#showTarget());
  }

  disconnectedCallback() {
    this.#saveRead();
    this.#listeners.abort();
    this.#observers.forEach((observer) => observer.disconnect());
    this.#observers = [];
    this.#audio.stop();
    clearTimeout(this.#statusTimer);
    this.#selected = null;
  }

  get #surah() {
    return Number(this.dataset.surah);
  }

  get #ayahs() {
    return Array.from(this.querySelectorAll<HTMLElement>('.ayah'));
  }

  #part<T extends HTMLElement = HTMLElement>(selector: string): T {
    return this.querySelector<T>(selector)!;
  }

  #ayah(n: number) {
    return this.querySelector<HTMLElement>(`.ayah[data-ayah="${n}"]`);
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
    if (step) return this.#setSize(this.#size + Number(step.dataset.sizeStep));
    if (target.closest('[data-close]')) return this.#close();
    if (target.closest('[data-audio-retry]')) return this.#listen();
    if (target.closest('[data-tafsir-retry]')) return void this.#showTafsir();

    switch (target.closest<HTMLElement>('[data-tool]')?.dataset.tool) {
      case 'listen':
        return this.#audio.active ? this.#audio.stop() : this.#listen();
      case 'tafsir':
        return this.#toggleTafsir();
      case 'bookmark':
        return this.#toggleBookmark();
      case 'copy':
        return void this.#copy();
      case 'share':
        return void this.#share();
    }
  }

  #onAyahKey(event: KeyboardEvent) {
    const ayah = (event.target as Element).closest<HTMLElement>('.ayah');
    if (!ayah || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    if (!event.repeat) this.#select(ayah);
  }

  // ---------- اللوحة ----------

  #select(ayah: HTMLElement) {
    this.#clearSelection();
    this.#ayahs.forEach((a) => delete a.dataset.selected);
    this.#selected = ayah;
    ayah.dataset.selected = '';
    ayah.setAttribute('aria-expanded', 'true');

    this.#part('[data-panel-title]').textContent = `الآية ${ayah.dataset.ayah}`;
    this.#resetPanel();
    this.#part('[data-tool="bookmark"]').setAttribute('aria-pressed', String('bookmarked' in ayah.dataset));
    this.#part('[data-panel]').dataset.open = '';
    this.#part('[data-tool="listen"]').focus({ preventScroll: true });
    this.#reveal();
  }

  #close() {
    const ayah = this.#selected;
    if (!ayah) return;
    this.#clearSelection();
    delete this.#part('[data-panel]').dataset.open;
    this.style.paddingBottom = '';
    ayah.focus({ preventScroll: true });
  }

  #clearSelection() {
    this.#audio.stop();
    if (!this.#selected) return;
    delete this.#selected.dataset.selected;
    this.#selected.setAttribute('aria-expanded', 'false');
    this.#selected = null;
  }

  #resetPanel() {
    this.#say('');
    this.#part('[data-tafsir]').hidden = true;
    this.#part('[data-tool="tafsir"]').setAttribute('aria-expanded', 'false');
  }

  /** يمرر حتى تظهر الآية المختارة فوق اللوحة. لا يغيّر ترتيب الأسطر. */
  #reveal() {
    const ayah = this.#selected;
    if (!ayah) return;
    const panel = this.#part('[data-panel]');
    // offsetHeight لا يتأثر بحركة الدخول
    const covered = panel.offsetHeight + parseFloat(getComputedStyle(panel).bottom);
    this.style.paddingBottom = `${covered + GAP}px`;
    this.#scrollIntoSpace(ayah, window.innerHeight - covered - GAP);
  }

  #scrollIntoSpace(ayah: HTMLElement, bottom: number) {
    const rect = ayah.getBoundingClientRect();
    if (rect.top >= GAP && rect.bottom <= bottom) return;
    // آية أطول من المساحة: يظهر أولها
    const offset = rect.height > bottom - GAP ? GAP : (GAP + bottom - rect.height) / 2;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: rect.top - offset, behavior: still ? 'instant' : 'smooth' });
  }

  #say(message: string) {
    clearTimeout(this.#statusTimer);
    this.#part('[data-status]').textContent = message;
    if (message) this.#statusTimer = window.setTimeout(() => this.#say(''), FEEDBACK_MS);
  }

  // ---------- الأدوات ----------

  #listen() {
    if (this.#selected) this.#audio.play(this.#surah, Number(this.#selected.dataset.ayah));
  }

  #showAudio(state: AudioState) {
    const button = this.querySelector<HTMLElement>('[data-tool="listen"]');
    if (!button) return;
    const playing = state === 'playing';
    button.toggleAttribute('data-playing', playing);
    button.querySelector('[data-label]')!.textContent = playing ? 'إيقاف' : 'استماع';

    const error = this.#part('[data-audio-error]');
    const failed = state === 'failed';
    // زر الإعادة يختفي عند الضغط، فلا يضيع الـfocus
    if (!failed && error.contains(document.activeElement)) button.focus({ preventScroll: true });
    if (error.hidden === failed) {
      error.hidden = !failed;
      this.#reveal();
    }
  }

  #toggleTafsir() {
    const section = this.#part('[data-tafsir]');
    section.hidden = !section.hidden;
    this.#part('[data-tool="tafsir"]').setAttribute('aria-expanded', String(!section.hidden));
    if (section.hidden) this.#reveal();
    else void this.#showTafsir();
  }

  async #showTafsir() {
    const ayah = this.#selected;
    if (!ayah) return;
    const section = this.#part('[data-tafsir]');
    const text = this.#part('[data-tafsir-text]');
    const error = this.#part('[data-tafsir-error]');
    if (error.contains(document.activeElement)) section.focus({ preventScroll: true });
    error.hidden = true;
    text.textContent = '…';
    section.setAttribute('aria-busy', 'true');
    section.scrollTop = 0;
    this.#reveal();

    let result: string | null = null;
    try {
      const all = await loadTafsir(this.#surah, this.#ayahs.length);
      result = all[Number(ayah.dataset.ayah) - 1];
    } catch {
      result = null;
    }
    // تغيرت الآية أو الصفحة أثناء التحميل
    if (this.#selected !== ayah) return;
    section.removeAttribute('aria-busy');
    text.textContent = result ?? '';
    error.hidden = result !== null;
    this.#reveal();
  }

  #toggleBookmark() {
    const ayah = this.#selected;
    if (!ayah) return;
    const marked = 'bookmarked' in ayah.dataset;
    if (marked) {
      remove('bookmark');
      this.#mark(null);
      this.#say('');
    } else {
      const saved = write('bookmark', { surah: this.#surah, ayah: Number(ayah.dataset.ayah) });
      this.#mark(ayah);
      this.#say(saved ? 'حُفظت العلامة' : '');
    }
    this.#part('[data-tool="bookmark"]').setAttribute('aria-pressed', String(!marked));
  }

  #mark(target: HTMLElement | null) {
    for (const ayah of this.#ayahs) {
      ayah.toggleAttribute('data-bookmarked', ayah === target);
      if (ayah === target) ayah.setAttribute('aria-describedby', 'bookmark-note');
      else ayah.removeAttribute('aria-describedby');
    }
  }

  #restoreBookmark() {
    const saved = read('bookmark');
    this.#mark(saved?.surah === this.#surah ? this.#ayah(saved.ayah) : null);
  }

  /** نص الآية كما في الصفحة، ثم اسم السورة ورقم الآية. */
  #quote(ayah: HTMLElement) {
    const name = this.querySelector('h1')!.textContent;
    return `${ayah.textContent}\n${name}، الآية ${ayah.dataset.ayah}`;
  }

  async #copy() {
    if (!this.#selected) return;
    const result = await copyText(this.#quote(this.#selected));
    this.#say(result === 'copied' ? 'تم النسخ' : '');
  }

  async #share() {
    const ayah = this.#selected;
    if (!ayah) return;
    const url = `${location.origin}${location.pathname}#${ayah.id}`;
    const result = await shareText({ text: this.#quote(ayah), url });
    this.#say(result === 'copied' ? 'تم النسخ' : '');
  }

  // ---------- حجم الخط ----------

  #restoreSize() {
    let stored = 0;
    try {
      stored = Number(sessionStorage.getItem(SIZE_KEY));
    } catch {
      // التخزين مقفول: الحجم الافتراضي
    }
    this.#applySize(stored || SIZE_DEFAULT);
  }

  #setSize(size: number) {
    // ثبّت موضع ما يقرأه الزائر أثناء تغيّر الأسطر
    const anchor = this.#selected ?? this.#ayahs.find((a) => a.getBoundingClientRect().bottom > 0);
    const before = anchor?.getBoundingClientRect().top ?? 0;
    this.#applySize(size);
    if (anchor && before < window.innerHeight && window.scrollY > 0) {
      window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
    }
    try {
      sessionStorage.setItem(SIZE_KEY, String(this.#size));
    } catch {
      // التخزين مقفول: يبقى الحجم لهذه الصفحة
    }
    this.#reveal();
  }

  #applySize(size: number) {
    this.#size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, size));
    for (const element of this.querySelectorAll<HTMLElement>('.mushaf .type-quran')) {
      element.style.setProperty('--quran-size', `${this.#size}px`);
    }
    this.#alignLines();
    const buttons = Array.from(this.querySelectorAll<HTMLButtonElement>('[data-size-step]'));
    const focused = buttons.find((b) => b === document.activeElement);
    for (const button of buttons) {
      button.disabled = Number(button.dataset.sizeStep) < 0 ? this.#size <= SIZE_MIN : this.#size >= SIZE_MAX;
    }
    if (focused?.disabled) buttons.find((b) => !b.disabled)?.focus({ preventScroll: true });
  }

  #alignLines() {
    const lines = this.#part('[data-ayahs]');
    lines.toggleAttribute('data-narrow', lines.clientWidth < this.#size * JUSTIFY_MIN_EM);
  }

  // ---------- موضع القراءة ورابط الآية ----------

  #trackReading(signal: AbortSignal) {
    const inBand = new Set<number>();
    let scrolled = false;
    const schedule = () => {
      if (!scrolled || inBand.size === 0) return;
      this.#pendingRead = Math.min(...inBand);
      clearTimeout(this.#readTimer);
      this.#readTimer = window.setTimeout(() => this.#saveRead(), 800);
    };
    // شريط القراءة: من ربع الشاشة إلى منتصفها تقريبًا
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const n = Number((entry.target as HTMLElement).dataset.ayah);
          if (entry.isIntersecting) inBand.add(n);
          else inBand.delete(n);
        }
        schedule();
      },
      { rootMargin: '-25% 0px -55% 0px' },
    );
    this.#ayahs.forEach((ayah) => observer.observe(ayah));
    this.#observers.push(observer);
    window.addEventListener(
      'scroll',
      () => {
        if (scrolled) return;
        scrolled = true;
        schedule();
      },
      { signal, passive: true },
    );
    window.addEventListener('pagehide', () => this.#saveRead(), { signal });
  }

  #saveRead() {
    clearTimeout(this.#readTimer);
    if (!this.#pendingRead) return;
    write('lastRead', { surah: this.#surah, ayah: this.#pendingRead });
    this.#pendingRead = 0;
  }

  /** قبل تحميل خط المصحف تختلف الأسطر، فلا نمرر قبله. */
  #whenFontReady(run: () => void) {
    const root = document.documentElement;
    if (root.classList.contains(FONT_READY)) return void requestAnimationFrame(run);
    const observer = new MutationObserver(() => {
      if (!root.classList.contains(FONT_READY)) return;
      observer.disconnect();
      requestAnimationFrame(run);
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    this.#observers.push(observer);
  }

  /** `#ayah-N` يمرر إلى الآية ويظللها بلا فتح الأدوات. */
  #showTarget() {
    const n = /^#ayah-(\d+)$/.exec(location.hash)?.[1];
    const ayah = n ? this.#ayah(Number(n)) : null;
    if (!ayah) return;
    this.#close();
    this.#ayahs.forEach((a) => a.toggleAttribute('data-selected', a === ayah));
    this.#scrollIntoSpace(ayah, window.innerHeight - GAP);
    ayah.focus({ preventScroll: true });
  }
}

if (!customElements.get('surah-reader')) customElements.define('surah-reader', SurahReader);
