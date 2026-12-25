// <tasbeeh-board>: العد، والأدوات، ونوافذ الاختيار.
import '@/lib/lamp-light';
import '@/lib/lantern-swing';
import { write } from '@/lib/storage';
import { cleanDhikr, decrement, increment, isComplete, restore, withDhikr, withTarget, type Tasbeeh } from './state';

const VIBRATE_KEY = 'sa:tasbeeh-vibrate';

function readVibrate(): boolean {
  try {
    return sessionStorage.getItem(VIBRATE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveVibrate(on: boolean): void {
  try {
    sessionStorage.setItem(VIBRATE_KEY, on ? '1' : '0');
  } catch {
    // التخزين مقفول: يبقى الاختيار حتى مغادرة الصفحة
  }
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const onArc = (angle: number) => `rotate(${angle}deg) translateY(var(--bead-r))`;

class TasbeehBoard extends HTMLElement {
  #side = 1;
  #sliding?: Animation;
  #listeners = new AbortController();
  #state!: Tasbeeh;
  #vibrate = false;

  #find<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.querySelector<T>(`[data-${name}]`)!;
  }

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const presets = Array.from(this.querySelectorAll<HTMLElement>('[data-preset]'), (b) => b.textContent!.trim());
    this.#state = restore(presets);

    const tap = this.#find('tap');
    tap.addEventListener('click', () => this.#count(), { signal });
    // الضغط فوق الفانوس تسبيحة أيضًا (السحب لا يصل هنا)، والفانوس دفع نفسه
    this.querySelector('lantern-swing')!.addEventListener('click', () => this.#count(false), { signal });
    // الضغط المطوّل على Enter أو Space لا يعد
    tap.addEventListener(
      'keydown',
      (event) => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
      },
      { signal },
    );

    this.#find('undo').addEventListener(
      'click',
      () => {
        const changed = this.#state.count > 0;
        this.#update(decrement(this.#state));
        if (changed) this.#slide(-1);
      },
      { signal },
    );
    this.#wireDialogs(signal);
    this.#wireChoices(signal);
    this.#wireVibrate(signal);

    // ارتفاع ما فوق اللوحة (الرأس)، لتملأ ما تبقى من الشاشة
    const measure = () => this.style.setProperty('--header-h', `${this.getBoundingClientRect().top + scrollY}px`);
    measure();
    window.addEventListener('resize', measure, { signal });

    this.#render();
    this.dataset.ready = '';
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
    delete this.dataset.ready;
  }

  #wireDialogs(signal: AbortSignal): void {
    this.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((opener) => {
      const dialog = this.#find<HTMLDialogElement>(`dialog="${opener.dataset.open}"`);
      opener.addEventListener(
        'click',
        () => {
          this.#closeCustomForm();
          dialog.showModal();
          dialog.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
        },
        { signal },
      );
      dialog.addEventListener('close', () => opener.focus({ preventScroll: true }), { signal });
      // الضغط على الخلفية أو زر الإلغاء يغلق
      dialog.addEventListener(
        'click',
        (event) => {
          const target = event.target as Element;
          if (target === dialog || target.closest('[data-close]')) dialog.close();
        },
        { signal },
      );
    });
  }

  #wireChoices(signal: AbortSignal): void {
    this.#find('dhikr-list').addEventListener(
      'click',
      (event) => {
        const choice = (event.target as Element).closest<HTMLElement>('[data-choice]');
        if (choice) this.#choose(withDhikr(this.#state, choice.textContent!.trim()));
      },
      { signal },
    );

    this.querySelectorAll<HTMLButtonElement>('[data-target]').forEach((button) =>
      button.addEventListener(
        'click',
        () => this.#choose(withTarget(this.#state, Number(button.dataset.target) || null)),
        { signal },
      ),
    );

    const form = this.#find<HTMLFormElement>('custom-form');
    const input = this.#find<HTMLInputElement>('custom-input');
    this.#find('custom-open').addEventListener(
      'click',
      () => {
        this.#find('custom-open').hidden = true;
        form.hidden = false;
        input.value = this.#state.custom ?? '';
        input.focus();
      },
      { signal },
    );
    form.addEventListener(
      'submit',
      (event) => {
        event.preventDefault();
        const text = cleanDhikr(input.value);
        if (!text) {
          input.value = '';
          input.reportValidity();
          return;
        }
        const isPreset = Array.from(this.querySelectorAll('[data-preset]')).some((b) => b.textContent!.trim() === text);
        const next = withDhikr(this.#state, text);
        this.#choose(isPreset ? next : { ...next, custom: text });
      },
      { signal },
    );

    this.#find('reset-confirm').addEventListener('click', () => this.#choose({ ...this.#state, count: 0 }), { signal });
  }

  #wireVibrate(signal: AbortSignal): void {
    if (typeof navigator.vibrate !== 'function') return;
    this.#vibrate = readVibrate();
    this.#find('vibrate-row').hidden = false;
    const box = this.#find<HTMLInputElement>('vibrate');
    box.checked = this.#vibrate;
    box.addEventListener(
      'change',
      () => {
        this.#vibrate = box.checked;
        saveVibrate(box.checked);
      },
      { signal },
    );
  }

  #closeCustomForm(): void {
    this.#find('custom-form').hidden = true;
    this.#find('custom-open').hidden = false;
  }

  #choose(next: Tasbeeh): void {
    this.#update(next);
    this.querySelectorAll('dialog[open]').forEach((dialog) => (dialog as HTMLDialogElement).close());
  }

  #count(push = true): void {
    this.#update(increment(this.#state));
    this.#slide(1);
    this.#passBead();
    this.#side = -this.#side;
    const lamp = this.querySelector('lamp-light')!;
    const swing = this.querySelector('lantern-swing')!;
    if (!isComplete(this.#state)) {
      lamp.pulse();
      if (push) swing.nudge(0.4 * this.#side);
      return;
    }
    swing.nudge(1.6 * this.#side);
    lamp.bloom();
    this.#find('announce').textContent = 'تم';
    if (this.#vibrate) navigator.vibrate?.(200);
  }

  /** انزلاق الرقم بعد أن تغير. الجديد يلغي السابق فلا تتراكم الحركات. */
  #slide(from: 1 | -1): void {
    this.#sliding?.cancel();
    if (reducedMotion()) return;
    this.#sliding = this.#find('count').animate(
      [
        { transform: `translateY(${from * 0.22}em)`, opacity: 0.3 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 140, easing: 'ease-out' },
    );
  }

  /** كل حبة تأخذ مكان التي قبلها، فتعبر واحدة الفراغ. */
  #passBead(): void {
    if (reducedMotion()) return;
    const beads = Array.from(this.querySelectorAll<HTMLElement>('[data-bead]'));
    const angles = beads.map((bead) => Number(bead.dataset.bead));
    beads.forEach((bead, i) => {
      bead.getAnimations().forEach((animation) => animation.cancel());
      bead.animate(
        [
          { transform: onArc(angles[i - 1] ?? angles[0] - 6), opacity: i ? 1 : 0 },
          { transform: onArc(angles[i]), opacity: 1 },
        ],
        { duration: 220, easing: 'ease-in-out' },
      );
    });
  }

  #update(next: Tasbeeh): void {
    this.#state = next;
    this.#render();
    write('tasbeeh', next);
  }

  #render(): void {
    const { dhikr, count, target, custom } = this.#state;
    const complete = isComplete(this.#state);

    this.#find('count').textContent = String(count);
    this.#find('of').hidden = target === null;
    this.#find('of-value').textContent = String(target ?? '');
    this.#find('dhikr').textContent = dhikr;
    this.#find('dhikr').toggleAttribute('data-long', dhikr.length > 30);
    this.#find('target-value').textContent = String(target ?? 'مفتوح');
    this.#find('undo').setAttribute('aria-disabled', String(count === 0));
    this.toggleAttribute('data-complete', complete);
    this.toggleAttribute('data-started', count > 0);
    if (!complete) this.#find('announce').textContent = '';
    // الضوء يشتد مع التقدم نحو الهدف
    this.style.setProperty('--light', String(target === null ? 0.9 : 0.78 + 0.22 * (count / target)));

    const item = this.#find('custom-item');
    item.hidden = custom === null;
    item.querySelector('[data-choice]')!.textContent = custom ?? '';
    this.querySelectorAll('[data-choice]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.textContent!.trim() === dhikr)),
    );
    this.querySelectorAll<HTMLElement>('[data-target]').forEach((b) =>
      b.setAttribute('aria-pressed', String((Number(b.dataset.target) || null) === target)),
    );
  }
}

if (!customElements.get('tasbeeh-board')) customElements.define('tasbeeh-board', TasbeehBoard);
