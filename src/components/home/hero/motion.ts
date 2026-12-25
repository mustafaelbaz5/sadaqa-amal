// حركة الـhero: توقيت الفانوس في الافتتاحية، عمق الطبقات مع المؤشر والتمرير، وضوء «ادعُ لها».
// كل شيء يتوقف عند السكون. تتحرك transform وopacity فقط.
import '@/lib/lamp-light';
import '@/lib/lantern-swing';

const LAMP_AT = 800;
const INTRO_END = 2400;
const SCROLL_AFTER = 750; // يُرى الضوء وهو يصعد قبل أن يبدأ التمرير
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const PARALLAX = '(min-width: 48rem) and (min-aspect-ratio: 1/1) and (hover: hover) and (pointer: fine)';

class HomeHero extends HTMLElement {
  #listeners = new AbortController();
  #timers: number[] = [];
  #running: Animation[] = [];
  #frame = 0;
  #aim = { x: 0, y: 0 };
  #now = { x: 0, y: 0 };
  #pointerX = 0;

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    this.#light();
    this.querySelector('[data-pray]')?.addEventListener('click', (event) => this.#pray(event as MouseEvent), { signal });
    if (reducedMotion()) return;
    addEventListener('scroll', () => this.#run(), { signal, passive: true });
    this.addEventListener('pointermove', (event) => this.#follow(event), { signal });
    this.addEventListener('pointerleave', () => this.#rest(), { signal });
    this.#run();
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
    this.#timers.forEach(clearTimeout);
    this.#running.forEach((animation) => animation.cancel());
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
  }

  #light(): void {
    const lamp = this.querySelector('lamp-light')!;
    // بعد تنقل ClientRouter يتصل هذا العنصر قبل ترقية ابنه
    customElements.upgrade(lamp);
    if (this.dataset.intro !== 'play') {
      lamp.dataset.state = 'lit';
      return;
    }
    this.#timers.push(
      window.setTimeout(() => void lamp.ignite(), LAMP_AT),
      window.setTimeout(() => delete this.dataset.intro, INTRO_END),
    );
  }

  #follow(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    this.#nudge(event);
    if (!matchMedia(PARALLAX).matches) return;
    const box = this.getBoundingClientRect();
    this.#aim.x = (event.clientX - box.x) / box.width - 0.5;
    this.#aim.y = (event.clientY - box.y) / box.height - 0.5;
    this.#run();
  }

  /** مؤشر يمر قرب الفانوس يدفعه في اتجاه حركته. */
  #nudge(event: PointerEvent): void {
    const moved = event.clientX - this.#pointerX;
    this.#pointerX = event.clientX;
    const swing = this.querySelector('lantern-swing')!;
    const box = swing.getBoundingClientRect();
    const near =
      Math.abs(event.clientX - (box.x + box.width / 2)) < box.width &&
      event.clientY > box.y &&
      event.clientY < box.bottom;
    // الدوران الموجب يحرك أسفل الفانوس يسارًا
    if (near && Math.abs(moved) < 60) swing.nudge(-moved * 0.006);
  }

  #rest(): void {
    this.#aim = { x: 0, y: 0 };
    this.#run();
  }

  #run(): void {
    this.#frame ||= requestAnimationFrame(this.#tick);
  }

  #tick = (): void => {
    this.#frame = 0;
    const dx = this.#aim.x - this.#now.x;
    const dy = this.#aim.y - this.#now.y;
    const settled = Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001;
    this.#now.x = settled ? this.#aim.x : this.#now.x + dx * 0.08;
    this.#now.y = settled ? this.#aim.y : this.#now.y + dy * 0.08;
    this.#draw();
    if (!settled) this.#run();
  };

  #draw(): void {
    const { x, y } = this.#now; // من -0.5 إلى 0.5
    const height = this.offsetHeight;
    const scrolled = Math.min(Math.max(scrollY, 0), height);
    const plateX = -x * 28; // ±14px
    const plateY = -y * 16;
    // تكبير بقدر الإزاحة فقط حتى لا تنكشف حافة، وصفر في السكون
    const cover = Math.max((2 * Math.abs(plateX)) / this.offsetWidth, (2 * Math.abs(plateY)) / height);
    const scale = 1 + cover + (scrolled / height) * 0.04;
    const plate = this.querySelector<HTMLElement>('[data-plate]')!;
    plate.style.transformOrigin = `${this.offsetWidth / 2}px ${height / 2}px`;
    plate.style.transform =
      x || y || scrolled ? `translate3d(${plateX}px, ${plateY + scrolled * 0.22}px, 0) scale(${scale})` : '';
    this.querySelector<HTMLElement>('[data-person]')!.style.transform =
      x || y ? `translate3d(${-x * 10}px, ${-y * 6}px, 0)` : '';
    const lamp = this.querySelector<HTMLElement>('[data-lamp]')!;
    lamp.style.setProperty('--shift-x', `${(x * 18).toFixed(2)}px`);
    lamp.style.setProperty('--shift-y', `${(y * 8 + scrolled * 0.08).toFixed(2)}px`);
  }

  #pray(event: MouseEvent): void {
    const target = document.getElementById('dua');
    if (!target || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    history.replaceState(history.state, '', '#dua');
    target.focus({ preventScroll: true });
    if (reducedMotion()) {
      target.scrollIntoView({ block: 'start' });
      return;
    }
    this.querySelector('lamp-light')?.bloom();
    const rising = this.#release();
    const go = () => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      target.querySelector('[data-arrival]')?.animate(
        [
          { opacity: 0, transform: 'scale(0.6)' },
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(1.1)' },
        ],
        { duration: 500, delay: 300, easing: 'ease-out' },
      );
    };
    if (!rising) return go();
    const timer = window.setTimeout(go, SCROLL_AFTER);
    this.#timers.push(timer);
    // لو بدأ الزائر يمرر بنفسه لا نسحبه
    for (const type of ['wheel', 'touchstart'])
      addEventListener(type, () => clearTimeout(timer), { once: true, passive: true, signal: this.#listeners.signal });
  }

  /** ضوء ينفصل من الفانوس وينضم إلى لمبة في الحرم فوقه، بعيدًا عن الوجه. */
  #release(): boolean {
    const spark = this.querySelector<HTMLElement>('[data-spark]')!;
    const origin = this.getBoundingClientRect();
    const lamp = this.querySelector('lamp-light')!.getBoundingClientRect();
    const face = this.querySelector('[data-person]')!.getBoundingClientRect();
    const from = { x: lamp.x + lamp.width / 2 - origin.x, y: lamp.y + lamp.height * 0.6 - origin.y };
    let best: { el: Element; x: number; y: number; far: number } | undefined;
    for (const el of this.querySelectorAll('[data-light]')) {
      const box = el.getBoundingClientRect();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2 - origin.y;
      if (x < face.x + face.width * 0.7 || x > innerWidth - 8 || y < 8 || y > from.y - 60) continue;
      const far = Math.hypot(x - origin.x - from.x - 60, from.y - y - 260);
      if (!best || far < best.far) best = { el, x: x - origin.x, y, far };
    }
    if (!best) return false;
    const at = (x: number, y: number, scale: number) => `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    this.#running = [
      spark.animate(
        [
          { opacity: 0, transform: at(from.x, from.y, 0.6) },
          { opacity: 1, transform: at(from.x, from.y - 14, 1.2), offset: 0.15 },
          { opacity: 1, transform: at((from.x + best.x) / 2 + 18, (from.y + best.y) / 2, 0.9), offset: 0.6 },
          { opacity: 0, transform: at(best.x, best.y, 0.5) },
        ],
        { duration: 850, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
      ),
      best.el.animate(
        [{ opacity: 0 }, { opacity: 1, transform: 'scale(2.4)', offset: 0.3 }, { opacity: 0 }],
        { duration: 700, delay: 650 },
      ),
    ];
    return true;
  }
}

if (!customElements.get('home-hero')) customElements.define('home-hero', HomeHero);
