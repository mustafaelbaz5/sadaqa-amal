// <home-share>: يشارك رابط الموقع، ويجهّز البطاقة التذكارية عند الاقتراب منها. يُستخدم مع ../Share.astro.
import { createConfirm } from '@/lib/confirm';
import { SHARE_TITLE, shareText } from '@/lib/share';
import { drawCard } from './card';

/** «وصف المشاركة» من docs/05. */
const SHARE_TEXT = 'صدقة جارية على روح الدكتورة أمل: قرآن وأذكار وأدعية. شاركنا الدعاء لها.';
const FILE_NAME = 'sadaqa-amal-card.jpg';
const QUALITY = 0.94;
/** المسافة قبل ظهور القسم التي يبدأ عندها تجهيز البطاقة. */
const NEAR = '600px';
/** مهلة قبل تحرير رابط التنزيل: بعض المتصفحات تقرأ الملف بعد الضغط بقليل. */
const REVOKE_MS = 10_000;

class HomeShare extends HTMLElement {
  #listeners = new AbortController();
  #observer?: IntersectionObserver;
  #file?: File;

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const confirm = createConfirm(this, signal);
    const on = (selector: string, handler: (button: HTMLButtonElement) => void) => {
      const button = this.querySelector<HTMLButtonElement>(selector)!;
      button.addEventListener('click', () => handler(button), { signal });
    };

    on('[data-link]', async (button) =>
      confirm(button, await shareText({ title: SHARE_TITLE, text: SHARE_TEXT, url: `${location.origin}/` })),
    );
    on('[data-download]', () => this.#download());
    on('[data-send]', () => void this.#send());
    on('[data-retry]', () => void this.#prepare());

    // صورة البطاقة كبيرة: لا تُطلب إلا قرب القسم
    this.#observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.#observer?.disconnect();
        void this.#prepare();
      },
      { rootMargin: NEAR },
    );
    this.#observer.observe(this.querySelector('[data-preview]')!);
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
    this.#observer?.disconnect();
  }

  async #prepare(): Promise<void> {
    const { signal } = this.#listeners;
    const canvas = this.querySelector('canvas')!;
    const { haram, person, domain } = canvas.dataset;
    this.#setState('loading');
    try {
      await drawCard(canvas, { haram: haram!, person: person!, domain });
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
      if (!blob) throw new Error('toBlob returned nothing');
      if (signal.aborted) return;
      // الملف جاهز قبل الضغط: المشاركة يجب أن تبدأ مع ضغطة الزائر مباشرة
      this.#file = new File([blob], FILE_NAME, { type: blob.type });
      this.#setState('ready');
    } catch {
      if (!signal.aborted) this.#setState('failed');
    }
  }

  #setState(state: 'loading' | 'ready' | 'failed'): void {
    this.dataset.state = state;
    const ready = state === 'ready';
    this.querySelector<HTMLButtonElement>('[data-download]')!.disabled = !ready;
    this.querySelector<HTMLButtonElement>('[data-send]')!.hidden = !(
      ready && navigator.canShare?.({ files: [this.#file!] })
    );
    this.querySelector('[data-card-status]')!.textContent =
      state === 'loading' ? 'جارٍ تجهيز البطاقة' : state === 'failed' ? 'تعذر تجهيز البطاقة.' : '';
    this.querySelector<HTMLButtonElement>('[data-retry]')!.hidden = state !== 'failed';
  }

  #download(): void {
    const url = URL.createObjectURL(this.#file!);
    Object.assign(document.createElement('a'), { href: url, download: FILE_NAME }).click();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
  }

  async #send(): Promise<void> {
    try {
      await navigator.share({ files: [this.#file!] });
    } catch (error) {
      // إلغاء الزائر ليس خطأ؛ وأي رفض آخر يبقى له «تحميل البطاقة»
      if (!(error instanceof DOMException)) throw error;
    }
  }
}

if (!customElements.get('home-share')) customElements.define('home-share', HomeShare);
