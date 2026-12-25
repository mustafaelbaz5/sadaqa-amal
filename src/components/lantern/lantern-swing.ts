// بندول مخمّد للفانوس المعلّق. يُستخدم مع ./HangingLantern.astro.
// يدير غلافًا واحدًا ([data-sway]) يضم السلسلة والفانوس وضوءه حول نقطة التعليق.

import { reducedMotion } from '@/lib/motion';

const MAX = 16; // أقصى ميل بالدرجات
const STEP = 1 / 120;
const STIFFNESS = 12; // دورة نحو 1.8 ثانية
const DAMPING = 1.4;
const PUSH = 24; // درجة/ثانية لكل nudge(1)
const DRAG_SLOP = 8;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export class LanternSwing extends HTMLElement {
  #listeners = new AbortController();
  #frame = 0;
  #last = 0;
  #pending = 0;
  #angle = 0;
  #speed = 0;
  #drag: { id: number; x: number; y: number; angle: number; reach: number; at: number; moved: boolean } | null = null;
  #dragged = false;

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const grip = this.querySelector<HTMLElement>('[data-grip]')!;

    grip.addEventListener('pointerdown', (event) => this.#grab(event, grip), { signal });
    grip.addEventListener('pointermove', (event) => this.#move(event), { signal });
    grip.addEventListener('pointerup', (event) => this.#release(event), { signal });
    grip.addEventListener('pointercancel', (event) => this.#release(event), { signal });
    grip.addEventListener('lostpointercapture', (event) => this.#release(event), { signal });
    // السحب ليس ضغطة: نوقف click قبل أن يصل لمستمعي الصفحة
    grip.addEventListener(
      'click',
      (event) => {
        if (this.#dragged) event.stopPropagation();
        else {
          const box = grip.getBoundingClientRect();
          this.nudge(event.clientX < box.x + box.width / 2 ? -0.3 : 0.3);
        }
        this.#dragged = false;
      },
      { signal },
    );
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
    this.#rest();
    this.#drag = null;
  }

  /** دفعة: الإشارة هي الاتجاه، و1 تعني ميلًا نحو 5 درجات. */
  nudge(strength: number): void {
    if (reducedMotion()) return;
    this.#speed += strength * PUSH;
    this.#run();
  }

  #grab(event: PointerEvent, grip: HTMLElement): void {
    if (this.#drag || event.button !== 0) return;
    this.#dragged = false;
    grip.setPointerCapture(event.pointerId);
    this.#drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      angle: this.#angle,
      reach: this.offsetHeight * 0.6,
      at: event.timeStamp,
      moved: false,
    };
  }

  #move(event: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.hypot(dx, event.clientY - drag.y) < DRAG_SLOP) return;
      drag.moved = this.#dragged = true;
      this.#speed = 0;
    }
    if (reducedMotion()) return;
    // الدوران الموجب يحرك أسفل الفانوس يسارًا، فنعكس الإزاحة
    const angle = clamp(drag.angle - (Math.atan(dx / drag.reach) * 180) / Math.PI, MAX);
    const seconds = Math.max(event.timeStamp - drag.at, 8) / 1000;
    this.#speed = clamp((this.#speed + (angle - this.#angle) / seconds) / 2, 60);
    this.#angle = angle;
    drag.at = event.timeStamp;
    this.#run();
  }

  #release(event: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.id) return;
    this.#drag = null;
    // توقف الإصبع قبل الرفع: لا سرعة
    if (drag.moved && event.timeStamp - drag.at > 80) this.#speed = 0;
  }

  #run(): void {
    if (this.#frame) return;
    this.#last = performance.now();
    this.#pending = 0;
    this.dataset.swinging = '';
    this.#frame = requestAnimationFrame(this.#tick);
  }

  #tick = (now: number): void => {
    this.#pending += clamp((now - this.#last) / 1000, 0.05);
    this.#last = now;
    for (; this.#pending >= STEP; this.#pending -= STEP) this.#advance();

    const still =
      !this.#drag?.moved &&
      Math.abs(this.#angle) < 0.05 &&
      Math.abs(this.#speed) < 0.2;
    if (still) {
      this.#rest();
      return;
    }
    this.#draw();
    this.#frame = requestAnimationFrame(this.#tick);
  };

  #advance(): void {
    if (this.#drag?.moved) return;
    this.#speed -= (STIFFNESS * this.#angle + DAMPING * this.#speed) * STEP;
    this.#angle += this.#speed * STEP;
    if (Math.abs(this.#angle) > MAX) {
      this.#angle = clamp(this.#angle, MAX);
      this.#speed = 0;
    }
  }

  #draw(): void {
    this.#turn(`rotate(${this.#angle.toFixed(3)}deg)`);
  }

  #rest(): void {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#angle = this.#speed = 0;
    this.#turn('');
    delete this.dataset.swinging;
  }

  #turn(transform: string): void {
    this.querySelector<HTMLElement>('[data-sway]')!.style.transform = transform;
  }
}

if (!customElements.get('lantern-swing')) customElements.define('lantern-swing', LanternSwing);

declare global {
  interface HTMLElementTagNameMap {
    'lantern-swing': LanternSwing;
  }
}
