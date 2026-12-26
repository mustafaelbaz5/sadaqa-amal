// عنصر <quran-tabs>: نمط tabs بتفعيل تلقائي. الأسهم باتجاه RTL، وHome وEnd.
class QuranTabs extends HTMLElement {
  connectedCallback() {
    const tabs = Array.from(this.querySelectorAll<HTMLElement>('[role="tab"]'));
    const select = (tab: HTMLElement) => {
      for (const other of tabs) {
        const active = other === tab;
        other.setAttribute('aria-selected', String(active));
        other.tabIndex = active ? 0 : -1;
        this.querySelector<HTMLElement>(`#${other.getAttribute('aria-controls')}`)!.hidden = !active;
      }
    };

    for (const panel of this.querySelectorAll('[data-tab-panel]')) {
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', panel.id.replace('panel-', 'tab-'));
    }
    select(tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') ?? tabs[0]);

    this.onclick = (event) => {
      const tab = (event.target as Element).closest<HTMLElement>('[role="tab"]');
      if (tab) select(tab);
    };
    this.onkeydown = (event) => {
      const i = tabs.indexOf(event.target as HTMLElement);
      if (i < 0) return;
      const to = { ArrowLeft: i + 1, ArrowRight: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      const tab = tabs[(to + tabs.length) % tabs.length];
      select(tab);
      tab.focus();
    };
  }
}

if (!customElements.get('quran-tabs')) customElements.define('quran-tabs', QuranTabs);
