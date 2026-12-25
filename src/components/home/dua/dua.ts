// <home-dua>: النص الأصلي، والنسخ، والمشاركة. يُستخدم مع ../Dua.astro.
import { copyText, shareText, type CopyResult, type ShareResult } from '@/lib/share';
import { followPointer } from './pointer-light';

class HomeDua extends HTMLElement {
  #listeners = new AbortController();
  #timer = 0;

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const text = this.querySelector('[data-dua]')!.textContent!.trim();
    const toggle = this.querySelector<HTMLButtonElement>('[data-toggle]')!;
    const panel = this.querySelector<HTMLElement>('.original')!;
    const copy = this.querySelector<HTMLButtonElement>('[data-copy]')!;
    const share = this.querySelector<HTMLButtonElement>('[data-share]')!;

    toggle.addEventListener(
      'click',
      () => toggle.setAttribute('aria-expanded', String(panel.toggleAttribute('data-open'))),
      { signal },
    );
    copy.addEventListener('click', async () => this.#confirm(copy, await copyText(text)), { signal });
    share.addEventListener(
      'click',
      async () => {
        const result = await shareText({
          title: 'صدقة جارية — الدكتورة أمل العوضي الديب',
          text,
          url: `${location.origin}/`,
        });
        // بلا مشاركة نظام ينسخ النص والرابط
        this.#confirm(share, result);
      },
      { signal },
    );
    followPointer(this.querySelector<HTMLElement>('.dua')!, this.querySelector<HTMLElement>('[data-warm]')!, signal);
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
    clearTimeout(this.#timer);
  }

  #confirm(button: HTMLButtonElement, result: CopyResult | ShareResult): void {
    if (result !== 'copied') return;
    const status = this.querySelector('[data-status]')!;
    clearTimeout(this.#timer);
    this.#reset();
    button.dataset.done = '';
    status.textContent = 'تم النسخ';
    this.#timer = window.setTimeout(() => {
      this.#reset();
      status.textContent = '';
    }, 2000);
  }

  #reset(): void {
    this.querySelectorAll('[data-done]').forEach((button) => button.removeAttribute('data-done'));
  }
}

if (!customElements.get('home-dua')) customElements.define('home-dua', HomeDua);
