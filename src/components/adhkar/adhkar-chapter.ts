// <adhkar-chapter>: عدّ أذكار الباب، وتقدمه، وإعادة العد.
import { countOf, setCounts } from '@/lib/adhkar-progress';

interface Item {
  element: HTMLElement;
  key: string;
  steps: number[];
  total: number;
}

/** الخطوة الحالية وموضعه فيها؛ عند حد الخطوة يبقى الرقم مكتملًا حتى الضغطة التالية. */
function position(steps: number[], count: number) {
  let step = 0;
  let inside = count;
  while (step < steps.length - 1 && inside > steps[step]!) inside -= steps[step++]!;
  return { step, inside };
}

class AdhkarChapter extends HTMLElement {
  #listeners = new AbortController();
  #items: Item[] = [];

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    this.#items = [...this.querySelectorAll<HTMLElement>('[data-item]')].map((element) => {
      const steps = element.dataset.steps!.split(',').map(Number);
      return {
        element,
        key: `${this.dataset.slug}:${element.dataset.item}`,
        steps,
        total: steps.reduce((sum, step) => sum + step, 0),
      };
    });

    for (const item of this.#items) {
      const tap = item.element.querySelector<HTMLButtonElement>('[data-tap]')!;
      tap.addEventListener('click', () => this.#count(item), { signal });
      // الضغط المطوّل على Enter أو Space لا يعد
      tap.addEventListener(
        'keydown',
        (event) => {
          if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
        },
        { signal },
      );
    }

    const dialog = this.querySelector('dialog')!;
    this.querySelector('[data-reset]')!.addEventListener('click', () => dialog.showModal(), { signal });
    dialog.addEventListener(
      'click',
      (event) => {
        const target = event.target as Element;
        if (target.closest('[data-confirm]')) this.#reset();
        if (target === dialog || target.closest('button')) dialog.close();
      },
      { signal },
    );

    // العودة للصفحة قد تكون في يوم آخر
    const render = () => this.#render();
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render(), { signal });
    window.addEventListener('pageshow', render, { signal });
    render();
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
  }

  #read({ key, total }: Item): number {
    return Math.min(total, Math.max(0, Math.floor(countOf(key))));
  }

  #count(item: Item): void {
    const count = this.#read(item);
    this.#say('');
    if (count >= item.total) return this.#render();
    setCounts({ [item.key]: count + 1 });
    this.#render();
    if (count + 1 < item.total) return;
    item.element.dataset.just = '';
    this.#say(this.hasAttribute('data-finished') ? 'اكتمل الباب' : 'تم');
  }

  #reset(): void {
    setCounts(Object.fromEntries(this.#items.map((item) => [item.key, 0])));
    this.#items.forEach((item) => delete item.element.dataset.just);
    this.#say('');
    this.#render();
  }

  #say(text: string): void {
    this.querySelector('[data-announce]')!.textContent = text;
  }

  #render(): void {
    let completed = 0;
    for (const item of this.#items) {
      const { element, steps, total } = item;
      const count = this.#read(item);
      const { step, inside } = position(steps, count);
      const done = count === total;
      if (done) completed += 1;
      element.toggleAttribute('data-complete', done);
      if (!done) delete element.dataset.just;
      element.style.setProperty('--fill', String(done ? 1 : inside / steps[step]!));
      element.querySelector('[data-count]')!.textContent = String(inside);
      element.querySelector('[data-of]')!.textContent = String(steps[step]);
      element.querySelector('[data-tap]')!.setAttribute('aria-disabled', String(done));
      element.querySelectorAll('[data-step-list] li').forEach((li, i) => {
        li.toggleAttribute('data-past', done || i < step);
        li.toggleAttribute('data-current', !done && i === step);
      });
    }
    this.querySelector('[data-completed]')!.textContent = String(completed);
    this.style.setProperty('--progress', String(completed / this.#items.length));
    this.toggleAttribute('data-finished', completed === this.#items.length);
  }
}

if (!customElements.get('adhkar-chapter')) customElements.define('adhkar-chapter', AdhkarChapter);
