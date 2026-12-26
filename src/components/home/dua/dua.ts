// <home-dua>: النص الأصلي، والنسخ، والمشاركة. يُستخدم مع ../Dua.astro.
import { createConfirm } from '@/lib/confirm';
import { copyText, SHARE_TITLE, shareText } from '@/lib/share';
import { followPointer } from './pointer-light';

class HomeDua extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const text = this.querySelector('[data-dua]')!.textContent!.trim();
    const toggle = this.querySelector<HTMLButtonElement>('[data-toggle]')!;
    const panel = this.querySelector<HTMLElement>('.original')!;
    const copy = this.querySelector<HTMLButtonElement>('[data-copy]')!;
    const share = this.querySelector<HTMLButtonElement>('[data-share]')!;
    const confirm = createConfirm(this, signal);

    toggle.addEventListener(
      'click',
      () => toggle.setAttribute('aria-expanded', String(panel.toggleAttribute('data-open'))),
      { signal },
    );
    copy.addEventListener('click', async () => confirm(copy, await copyText(text)), { signal });
    share.addEventListener(
      'click',
      async () => {
        const result = await shareText({
          title: SHARE_TITLE,
          text,
          url: `${location.origin}/`,
        });
        // بلا مشاركة نظام ينسخ النص والرابط
        confirm(share, result);
      },
      { signal },
    );
    followPointer(this.querySelector<HTMLElement>('.dua')!, this.querySelector<HTMLElement>('[data-warm]')!, signal);
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
  }
}

if (!customElements.get('home-dua')) customElements.define('home-dua', HomeDua);
