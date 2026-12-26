// عنصر <quran-search>: الكتابة والنتائج. المطابقة في lib/quran-search.
import { searchAyahs, searchSurahs, type AyahHit } from '@/lib/quran-search';
import { loadIndex, loadSurahText } from './search-data';

const PAGE = 20;
const DELAY_MS = 120;
const PARAM = 'q';
/** أطول قطعة عمل متصلة قبل ترك المتصفح يرسم ويستقبل الكتابة */
const SLICE_MS = 10;

const breathe = () => new Promise((resolve) => setTimeout(resolve));

/** يشغّل البحث على دفعات. يعيد null لو ألغاه بحث أحدث. */
async function inSlices<T>(work: Generator<void, T>, stale: () => boolean): Promise<T | null> {
  let started = performance.now();
  for (let step = work.next(); ; step = work.next()) {
    if (step.done) return step.value;
    if (performance.now() - started < SLICE_MS) continue;
    await breathe();
    if (stale()) return null;
    started = performance.now();
  }
}

/** ما يُعاد عند الرجوع، محفوظًا في history.state لمدخل الصفحة نفسه (يعمل والتخزين مقفول) */
interface Place {
  q: string;
  shown: number;
  y: number;
}

interface Surah {
  name: string;
  short: string;
}

class QuranSearch extends HTMLElement {
  #input!: HTMLInputElement;
  #surahs: Surah[] = [];
  #hits: AyahHit[] = [];
  #shown = 0;
  /** يتغير مع كل بحث، فتُهمل نتيجة وصلت متأخرة */
  #run = 0;
  #timer = 0;
  /** موضع ينتظر ظهور النتائج */
  #restore: Place | null = null;
  #listening = new AbortController();

  connectedCallback() {
    this.#input = this.querySelector('[data-input]')!;
    this.#surahs = Array.from(document.querySelectorAll<HTMLElement>('[data-surah-row]'), (row) => ({
      name: row.dataset.name!,
      short: row.querySelector('[data-short-name]')!.textContent!,
    }));

    this.#input.onfocus = () => void loadIndex().catch(() => {});
    this.#input.oninput = () => {
      this.#restore = null;
      clearTimeout(this.#timer);
      this.#timer = window.setTimeout(() => this.#search(), DELAY_MS);
    };
    this.onclick = (event) => {
      const target = event.target as Element;
      if (target.closest('[data-retry]')) void this.#search();
      if (target.closest('[data-more]')) void this.#more(true);
      if (target.closest('a')) this.#save();
    };
    this.#listening = new AbortController();
    for (const type of ['scrollend', 'pagehide'])
      addEventListener(type, () => this.#save(), { signal: this.#listening.signal });

    // الرجوع من نتيجة يعيد البحث نفسه، بعدد ما ظهر وموضع التمرير. يُقرأ هنا قبل أي تمرير يكتب فوقه
    this.#restore = history.state?.search ?? null;
    this.#input.value = new URLSearchParams(location.search).get(PARAM) ?? '';
    if (this.#input.value) void this.#search();
  }

  disconnectedCallback() {
    clearTimeout(this.#timer);
    this.#listening.abort();
    this.#run++;
  }

  #save() {
    const q = this.#input.value.trim();
    // عند الرجوع يتغير العنوان قبل تبديل الصفحة: لا نكتب فوق مدخل غير مدخلنا
    if (this.#restore || !q || new URLSearchParams(location.search).get(PARAM) !== q) return;
    history.replaceState({ ...history.state, search: { q, shown: this.#shown, y: scrollY } satisfies Place }, '');
  }

  #state(state: 'loading' | 'empty' | 'failed' | null) {
    for (const element of this.querySelectorAll<HTMLElement>('[data-state]')) element.hidden = element.dataset.state !== state;
  }

  #remember(query: string) {
    const url = new URL(location.href);
    if (query) url.searchParams.set(PARAM, query);
    else url.searchParams.delete(PARAM);
    history.replaceState(history.state, '', url);
  }

  #clear() {
    this.#hits = [];
    this.#shown = 0;
    for (const section of this.querySelectorAll<HTMLElement>('section')) section.hidden = true;
    for (const list of this.querySelectorAll('ul, ol')) list.replaceChildren();
    this.querySelector('[data-summary]')!.textContent = '';
  }

  async #search() {
    const run = ++this.#run;
    const query = this.#input.value.trim();
    const browse = document.querySelector<HTMLElement>('[data-browse]')!;
    this.#remember(query);
    browse.hidden = query !== '';
    if (!query) {
      this.#clear();
      return this.#state(null);
    }

    const slow = setTimeout(() => this.#state('loading'), 150);
    try {
      const index = await loadIndex();
      if (run !== this.#run) return;
      const surahs = searchSurahs(this.#surahs.map((surah) => surah.name), query);
      const hits = await inSlices(searchAyahs(index, query), () => run !== this.#run);
      if (!hits) return;
      this.#clear();
      this.#hits = hits;
      this.#showSurahs(surahs);
      this.#state(surahs.length || hits.length ? null : 'empty');
      const summary = [surahs.length && `سور ${surahs.length}`, hits.length && `آيات ${hits.length}`];
      this.querySelector('[data-summary]')!.textContent = summary.filter(Boolean).join('، ');
      const place = this.#restore?.q === query ? this.#restore : null;
      await this.#more(false, Math.max(PAGE, place?.shown ?? 0));
      // لو تعذرت الآيات يبقى الموضع حتى تنجح الإعادة
      if (run !== this.#run || (hits.length && !this.#shown)) return;
      this.#restore = null;
      if (place) await this.#scrollBack(place.y, run);
    } catch {
      if (run === this.#run) this.#state('failed');
    } finally {
      clearTimeout(slow);
    }
  }

  /** بعد رسم النتائج ووصول خطوطها، وبعد تمرير ClientRouter الذي سبقها على صفحة أقصر */
  async #scrollBack(top: number, run: number) {
    await new Promise(requestAnimationFrame);
    await document.fonts.ready;
    if (run === this.#run) scrollTo({ top, behavior: 'instant' });
  }

  #clone(template: string) {
    return this.querySelector<HTMLTemplateElement>(template)!.content.firstElementChild!.cloneNode(true) as HTMLElement;
  }

  #showSurahs(surahs: number[]) {
    const section = this.querySelector<HTMLElement>('[data-surah-results]')!;
    section.hidden = surahs.length === 0;
    section.querySelector('[data-total]')!.textContent = String(surahs.length);
    section.querySelector('ul')!.replaceChildren(
      ...surahs.map((n) => {
        const item = this.#clone('[data-surah-template]');
        item.querySelector('a')!.href = `/quran/${n}`;
        item.querySelector('[data-name]')!.textContent = this.#surahs[n - 1].short;
        return item;
      }),
    );
  }

  /** يضيف الدفعة التالية من الآيات بنصها الأصلي. */
  async #more(focus: boolean, count = PAGE) {
    const run = this.#run;
    const section = this.querySelector<HTMLElement>('[data-ayah-results]')!;
    const button = section.querySelector<HTMLButtonElement>('[data-more]')!;
    const next = this.#hits.slice(this.#shown, this.#shown + count);
    if (!next.length || button.disabled) return;

    button.disabled = true;
    try {
      const texts = await Promise.all(next.map((hit) => loadSurahText(hit.surah)));
      if (run !== this.#run) return;
      const items = next.map((hit, i) => {
        const item = this.#clone('[data-ayah-template]');
        item.querySelector('a')!.href = `/quran/${hit.surah}#ayah-${hit.ayah}`;
        item.querySelector('[data-text]')!.textContent = texts[i][hit.ayah - 1];
        item.querySelector('[data-name]')!.textContent = this.#surahs[hit.surah - 1].name;
        item.querySelector('[data-ayah-label]')!.textContent = `الآية ${hit.ayah}`;
        return item;
      });
      section.querySelector('ol')!.append(...items);
      this.#shown += next.length;
      section.hidden = false;
      section.querySelector('[data-total]')!.textContent = String(this.#hits.length);
      button.hidden = this.#shown >= this.#hits.length;
      this.#state(null);
      this.#save();
      if (focus) items[0].querySelector('a')!.focus();
    } catch {
      if (run === this.#run) this.#state('failed');
    } finally {
      button.disabled = false;
    }
  }
}

if (!customElements.get('quran-search')) customElements.define('quran-search', QuranSearch);
