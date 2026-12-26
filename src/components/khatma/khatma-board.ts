// <khatma-board>: تعليم الأجزاء ومدة الختمة وبدء ختمة جديدة.
import { confirmWith } from '@/lib/confirm-dialog';
import { dayNumber, JUZ_COUNT, khatmaOf, restart, toggleJuz, withTarget, type Khatma } from '@/lib/khatma';
import { khatmaState } from '@/lib/local-state';
import { reducedMotion } from '@/lib/motion';
import { onReturn } from '@/lib/on-return';
import { localDateKey } from '@/lib/storage';

const current = (): Khatma => khatmaOf(khatmaState.load(), localDateKey());

class KhatmaBoard extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;

    this.addEventListener(
      'click',
      (event) => {
        const juz = (event.target as Element).closest<HTMLElement>('[data-juz]')?.dataset.juz;
        if (juz) this.#toggle(Number(juz));
      },
      { signal },
    );
    this.addEventListener(
      'change',
      (event) => {
        const { value } = event.target as HTMLInputElement;
        this.#save(withTarget(current(), Number(value) || null, localDateKey()));
      },
      { signal },
    );
    confirmWith(this.querySelector('dialog')!, this.querySelector('[data-new]')!, () => this.#restart(), signal);
    onReturn(() => this.#render(), signal);

    this.querySelectorAll<HTMLButtonElement>('[data-juz]').forEach((button) => (button.disabled = false));
    this.#render();
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
  }

  #save(khatma: Khatma): void {
    khatmaState.save(khatma);
    this.#render();
  }

  #toggle(juz: number): void {
    const next = toggleJuz(current(), juz);
    const completed = next.done.length === JUZ_COUNT;
    this.toggleAttribute('data-just', completed);
    this.#save(next);
    this.#say(completed ? 'أتممت ختمتك' : `تم ${next.done.length} من ${JUZ_COUNT}`);
    if (completed)
      this.querySelector('[data-complete]')!.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'instant' : 'smooth' });
  }

  #restart(): void {
    this.removeAttribute('data-just');
    this.#save(restart(current(), localDateKey()));
    this.#say(`تم 0 من ${JUZ_COUNT}`);
    // زر «ختمة جديدة» يختفي، فلا يضيع موضع الكيبورد
    this.querySelector<HTMLElement>('[data-juz="1"]')!.focus();
  }

  #say(text: string): void {
    this.querySelector('[data-announce]')!.textContent = text;
  }

  #render(): void {
    const khatma = current();
    const count = khatma.done.length;
    const day = dayNumber(khatma, localDateKey());
    this.querySelectorAll<HTMLElement>('[data-juz]').forEach((button) =>
      button.setAttribute('aria-pressed', String(khatma.done.includes(Number(button.dataset.juz)))),
    );
    this.querySelectorAll<HTMLInputElement>('input[type="radio"]').forEach(
      (radio) => (radio.checked = (Number(radio.value) || null) === khatma.targetDays),
    );
    this.querySelector('[data-count]')!.textContent = String(count);
    this.querySelector('[data-day]')!.textContent = day === null ? '' : `اليوم ${day} من ${khatma.targetDays}`;
    this.style.setProperty('--lit', String(count / JUZ_COUNT));
    this.toggleAttribute('data-empty', count === 0);
    this.toggleAttribute('data-finished', count === JUZ_COUNT);
  }
}

if (!customElements.get('khatma-board')) customElements.define('khatma-board', KhatmaBoard);
