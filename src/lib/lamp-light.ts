// ضوء الفانوس. يُستخدم مع components/Lantern.astro.
// تتحرك opacity وtransform فقط. مع reduced motion تظهر الحالة النهائية مباشرة.

export type LampState = 'igniting' | 'lit' | 'pulse' | 'bloom';

const SESSION_KEY = 'sa:lit';

function wasIgnited(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) !== null;
  } catch {
    return false;
  }
}

function markIgnited(): void {
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // التخزين مقفول: قد تتكرر افتتاحية الضوء
  }
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class LampLight extends HTMLElement {
  #running: Animation[] = [];

  connectedCallback(): void {
    // مع data-opening يبقى الفانوس مطفأ حتى تستدعي الصفحة ignite()
    if (!this.hasAttribute('data-opening')) this.#setState('lit');
  }

  disconnectedCallback(): void {
    this.#stop();
  }

  /** افتتاحية مرة واحدة في الجلسة (1400ms). تعيد false لو لم تُعرض الحركة. */
  async ignite(): Promise<boolean> {
    if (reducedMotion() || wasIgnited()) {
      this.#stop();
      this.#setState('lit');
      return false;
    }
    markIgnited();
    const level = Number(getComputedStyle(this).getPropertyValue('--light') || 1);
    const rise = [0, 0.4, 0.22, 0.75, 1].map((part, i) => ({
      opacity: part * level,
      offset: [0, 0.2, 0.3, 0.62, 1][i],
    }));
    await this.#play('igniting', 1400, [
      ['[data-lit]', rise],
      ['[data-glow]', [{ transform: 'scale(0.55)' }, { transform: 'scale(1)' }]],
      ['[data-flame]', [{ transform: 'scale(0.2)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }]],
    ]);
    return true;
  }

  /** ومضة 160ms. الاستدعاء الجديد يلغي السابق ولا يُصطف خلفه. */
  pulse(): void {
    void this.#play('pulse', 160, [
      ['[data-flare]', [{ opacity: 0 }, { opacity: 0.85, offset: 0.35 }, { opacity: 0 }]],
      ['[data-glow]', [{ transform: 'scale(1)' }, { transform: 'scale(1.06)', offset: 0.35 }, { transform: 'scale(1)' }]],
      ['[data-flame]', [{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: 0.35 }, { transform: 'scale(1)' }]],
    ]);
  }

  /** يتسع الضوء ثم يهدأ (900ms). */
  bloom(): void {
    void this.#play('bloom', 900, [
      ['[data-flare]', [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }]],
      ['[data-glow]', [{ transform: 'scale(1)' }, { transform: 'scale(1.28)', offset: 0.35 }, { transform: 'scale(1)' }]],
      ['[data-flame]', [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.25 }, { transform: 'scale(1)' }]],
    ]);
  }

  #setState(state: LampState): void {
    this.dataset.state = state;
  }

  #stop(): void {
    this.#running.forEach((animation) => animation.cancel());
    this.#running = [];
  }

  async #play(state: LampState, duration: number, tracks: [string, Keyframe[]][]): Promise<void> {
    this.#stop();
    if (reducedMotion()) {
      this.#setState('lit');
      return;
    }
    this.#setState(state);
    const running = tracks.flatMap(([selector, frames]) =>
      Array.from(this.querySelectorAll(selector), (element) =>
        element.animate(frames, { duration, easing: 'ease-out' }),
      ),
    );
    this.#running = running;
    await Promise.allSettled(running.map((animation) => animation.finished));
    if (this.#running === running) this.#setState('lit');
  }
}

if (!customElements.get('lamp-light')) customElements.define('lamp-light', LampLight);

declare global {
  interface HTMLElementTagNameMap {
    'lamp-light': LampLight;
  }
}
