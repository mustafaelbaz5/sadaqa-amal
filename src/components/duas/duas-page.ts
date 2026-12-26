// <duas-page>: التبويبات، ولكل دعاء: النص الأصلي، نسخ، مشاركة، تحميل صورة.
import { createConfirm } from '@/lib/confirm';
import { copyText, SHARE_TITLE, shareText } from '@/lib/share';
import { initTabs } from './tabs';

class DuasPage extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    initTabs(this, signal);
    const confirm = createConfirm(this, signal);

    this.addEventListener(
      'click',
      async (event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>('button');
        const entry = button?.closest<HTMLElement>('[data-entry]');
        if (!button || !entry) return;
        const text = entry.querySelector('[data-text]')!.textContent!.trim();
        const quoted = `${text}\n${entry.dataset.credit}`;

        if (button.matches('[data-toggle]')) {
          const open = entry.querySelector('[data-original]')!.toggleAttribute('data-open');
          button.setAttribute('aria-expanded', String(open));
        } else if (button.matches('[data-copy]')) {
          confirm(button, await copyText(quoted));
        } else if (button.matches('[data-share]')) {
          const url = `${location.origin}/duas#${entry.closest('[data-panel]')!.id}`;
          confirm(button, await shareText({ title: SHARE_TITLE, text: quoted, url }));
        } else if (button.matches('[data-image]')) {
          await this.#image(button, entry, text);
        }
      },
      { signal },
    );
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
  }

  async #image(button: HTMLButtonElement, entry: HTMLElement, text: string): Promise<void> {
    if (button.getAttribute('aria-busy') === 'true') return;
    const status = entry.querySelector('[data-image-status]')!;
    const surah = entry.querySelector('[data-surah]')?.textContent;
    button.setAttribute('aria-busy', 'true');
    status.textContent = 'جارٍ تجهيز الصورة';
    try {
      // منطق الرسم لا يُحمَّل إلا عند أول طلب
      const { drawDuaImage } = await import('./image');
      const blob = await drawDuaImage({
        text,
        ...(surah
          ? { surah, ayah: Number(entry.querySelector<HTMLElement>('[data-ayah]')!.dataset.ayah) }
          : { source: entry.dataset.credit! }),
      });
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement('a'), { href: url, download: `dua-${entry.dataset.entry}.png` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      status.textContent = '';
    } catch {
      status.textContent = 'تعذر تجهيز الصورة.';
    } finally {
      button.removeAttribute('aria-busy');
    }
  }
}

if (!customElements.get('duas-page')) customElements.define('duas-page', DuasPage);
