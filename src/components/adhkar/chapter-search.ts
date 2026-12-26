// <chapter-search>: يخفي الأبواب التي لا يطابق عنوانها البحث.
import { searchKey } from '@/lib/arabic';

class ChapterSearch extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const input = this.querySelector('input')!;
    const rows = [...this.querySelectorAll('li')].map((row) => ({ row, key: searchKey(row.textContent!) }));
    const filter = () => {
      const query = searchKey(input.value);
      let found = 0;
      for (const { row, key } of rows) {
        row.hidden = !key.includes(query);
        if (!row.hidden) found += 1;
      }
      this.querySelector('[data-empty]')!.textContent = found ? '' : 'لا توجد نتائج. جرّب كلمة أقصر.';
    };
    input.addEventListener('input', filter, { signal: this.#listeners.signal });
    // الرجوع للصفحة قد يعيد كتابة الحقل
    filter();
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
  }
}

if (!customElements.get('chapter-search')) customElements.define('chapter-search', ChapterSearch);
