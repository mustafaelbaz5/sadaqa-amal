// <home-daily-dua>: يعرض دعاء اليوم، وينسخه ويشاركه. يُستخدم مع ../DailyDua.astro.
import { createConfirm } from '@/lib/confirm';
import { dailyDuaIndex } from '@/lib/daily-dua';
import { copyText, SHARE_TITLE, shareText } from '@/lib/share';

class HomeDailyDua extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const items = [...this.querySelectorAll<HTMLElement>('[data-item]')];
    const copy = this.querySelector<HTMLButtonElement>('[data-copy]')!;
    const share = this.querySelector<HTMLButtonElement>('[data-share]')!;
    const confirm = createConfirm(this, signal);
    const text = () => this.querySelector('[data-item]:not([hidden]) [data-text]')!.textContent!.trim();

    const showToday = () => {
      const today = dailyDuaIndex(new Date(), items.length);
      items.forEach((item, index) => (item.hidden = index !== today));
    };
    showToday();
    // العودة للصفحة قد تكون في يوم آخر
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && showToday(), { signal });
    window.addEventListener('pageshow', showToday, { signal });

    copy.addEventListener('click', async () => confirm(copy, await copyText(text())), { signal });
    share.addEventListener(
      'click',
      // بلا مشاركة نظام ينسخ النص والرابط
      async () => confirm(share, await shareText({ title: SHARE_TITLE, text: text(), url: `${location.origin}/` })),
      { signal },
    );
  }

  disconnectedCallback(): void {
    this.#listeners.abort();
  }
}

if (!customElements.get('home-daily-dua')) customElements.define('home-daily-dua', HomeDailyDua);
