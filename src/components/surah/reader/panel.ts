// لوحة أدوات الآية: الفتح والإغلاق، رسالة الحالة، وإظهار الآية المختارة فوقها.
import { GAP, scrollIntoSpace } from './scroll';

const FEEDBACK_MS = 2500;

export class Panel {
  #host: HTMLElement;
  #selected: () => HTMLElement | null;
  #statusTimer = 0;

  constructor(host: HTMLElement, selected: () => HTMLElement | null) {
    this.#host = host;
    this.#selected = selected;
  }

  get #panel() {
    return this.#host.querySelector<HTMLElement>('[data-panel]')!;
  }

  open(title: string) {
    this.#host.querySelector('[data-panel-title]')!.textContent = title;
    this.say('');
    this.#panel.dataset.open = '';
    this.#host.querySelector<HTMLElement>('[data-tool="listen"]')!.focus({ preventScroll: true });
    this.reveal();
  }

  close() {
    delete this.#panel.dataset.open;
    this.#host.style.paddingBottom = '';
  }

  /** يمرر حتى تظهر الآية المختارة فوق اللوحة. لا يغيّر ترتيب الأسطر. */
  reveal() {
    const ayah = this.#selected();
    if (!ayah) return;
    const panel = this.#panel;
    // offsetHeight لا يتأثر بحركة الدخول
    const covered = panel.offsetHeight + parseFloat(getComputedStyle(panel).bottom);
    this.#host.style.paddingBottom = `${covered + GAP}px`;
    scrollIntoSpace(ayah, window.innerHeight - covered - GAP);
  }

  say(message: string) {
    clearTimeout(this.#statusTimer);
    this.#host.querySelector('[data-status]')!.textContent = message;
    if (message) this.#statusTimer = window.setTimeout(() => this.say(''), FEEDBACK_MS);
  }

  dispose() {
    clearTimeout(this.#statusTimer);
  }
}
