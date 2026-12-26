// <wird-list>: إنجاز ورد اليوم يدويًا، وتجدده، و«مسح تقدمي».
import { confirmWith } from '@/lib/confirm-dialog';
import { adhkarState, khatmaState, wirdState } from '@/lib/local-state';
import { onReturn } from '@/lib/on-return';
import { clearProgress, localDateKey } from '@/lib/storage';
import { markWird, WIRD_ITEMS, wirdOf, type Wird } from '@/lib/wird';

const current = (): Wird => wirdOf(wirdState.load(), localDateKey());

class WirdList extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;

    this.addEventListener('change', (event) => this.#mark(event.target as HTMLInputElement), { signal });
    confirmWith(this.querySelector('dialog')!, this.querySelector('[data-clear]')!, () => this.#clear(), signal);
    onReturn(() => this.#render(), signal);
    this.#render();
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
  }

  #mark({ dataset, checked }: HTMLInputElement): void {
    const next = markWird(current(), dataset.wird!, checked);
    const completed = next.done.length === WIRD_ITEMS.length;
    wirdState.save(next);
    this.toggleAttribute('data-just', completed);
    this.#render();
    this.#say(completed ? 'اكتمل ورد اليوم' : `تم ${next.done.length} من ${WIRD_ITEMS.length}`);
  }

  #clear(): void {
    clearProgress();
    adhkarState.forget();
    khatmaState.forget();
    wirdState.forget();
    this.removeAttribute('data-just');
    this.#render();
    this.#say('');
    this.querySelector('[data-cleared]')!.textContent = 'مُسح تقدمك.';
  }

  #say(text: string): void {
    this.querySelector('[data-announce]')!.textContent = text;
    this.querySelector('[data-cleared]')!.textContent = '';
  }

  #render(): void {
    const { done } = current();
    this.querySelectorAll<HTMLInputElement>('[data-wird]').forEach((box) => (box.checked = done.includes(box.dataset.wird!)));
    this.querySelector('[data-count]')!.textContent = String(done.length);
    this.style.setProperty('--lit', String(done.length / WIRD_ITEMS.length));
    this.toggleAttribute('data-finished', done.length === WIRD_ITEMS.length);
  }
}

if (!customElements.get('wird-list')) customElements.define('wird-list', WirdList);
