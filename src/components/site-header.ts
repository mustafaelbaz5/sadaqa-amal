// <site-header>: قائمة الموبايل وقوائم المجموعات. يُستخدم مع ./Header.astro.
class SiteHeader extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback() {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const menu = this.querySelector<HTMLButtonElement>('[data-menu-toggle]')!;
    const nav = this.querySelector('nav')!;
    const groups = Array.from(this.querySelectorAll<HTMLButtonElement>('[data-group-toggle]'));

    const setMenu = (open: boolean) => {
      menu.setAttribute('aria-expanded', String(open));
      menu.querySelector('[data-menu-label]')!.textContent = open ? 'إغلاق القائمة' : 'القائمة';
      nav.toggleAttribute('data-open', open);
    };
    const openGroup = (target: HTMLButtonElement | null) =>
      groups.forEach((group) => group.setAttribute('aria-expanded', String(group === target)));

    menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'), { signal });
    groups.forEach((group) =>
      group.addEventListener(
        'click',
        () => openGroup(group.getAttribute('aria-expanded') === 'true' ? null : group),
        { signal },
      ),
    );

    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        const group = groups.find((g) => g.getAttribute('aria-expanded') === 'true');
        if (group) {
          openGroup(null);
          group.focus();
        } else if (menu.getAttribute('aria-expanded') === 'true') {
          setMenu(false);
          menu.focus();
        }
      },
      { signal },
    );
    document.addEventListener(
      'click',
      (event) => {
        if (!(event.target as Element).closest('.group')) openGroup(null);
      },
      { signal },
    );
    this.addEventListener(
      'focusout',
      (event) => {
        const next = event.relatedTarget as Node | null;
        if (next && !groups.some((g) => g.parentElement!.contains(next))) openGroup(null);
      },
      { signal },
    );
    matchMedia('(min-width: 64rem)').addEventListener(
      'change',
      () => {
        setMenu(false);
        openGroup(null);
      },
      { signal },
    );
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }
}

if (!customElements.get('site-header')) customElements.define('site-header', SiteHeader);
