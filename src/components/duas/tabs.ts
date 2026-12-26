// تبويبات الأدعية. بلا JS روابط قفز عادية وكل الأقسام ظاهرة؛ ومع JS نمط tabs والقسم في الـhash.
export function initTabs(root: HTMLElement, signal: AbortSignal): void {
  const list = root.querySelector<HTMLElement>('[data-tabs]')!;
  const tabs = [...list.querySelectorAll<HTMLAnchorElement>('[data-tab]')];
  const ids = tabs.map((tab) => tab.hash.slice(1));
  const panels = ids.map((id) => root.querySelector<HTMLElement>(`#${id}`)!);
  let current = 0;

  list.setAttribute('role', 'tablist');
  tabs.forEach((tab, i) => {
    tab.parentElement!.setAttribute('role', 'presentation');
    tab.id = `tab-${ids[i]}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', ids[i]!);
    panels[i]!.setAttribute('role', 'tabpanel');
    panels[i]!.setAttribute('aria-labelledby', tab.id);
  });

  const select = (index: number) => {
    current = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i]!.hidden = i !== index;
    });
  };
  const choose = (index: number) => {
    select(index);
    // نحافظ على history.state الذي يعتمد عليه ClientRouter
    history.replaceState(history.state, '', `#${ids[index]}`);
  };
  const fromHash = () => select(Math.max(0, ids.indexOf(location.hash.slice(1))));

  list.addEventListener(
    'click',
    (event) => {
      const tab = (event.target as Element).closest<HTMLAnchorElement>('[data-tab]');
      if (!tab) return;
      event.preventDefault();
      choose(tabs.indexOf(tab));
    },
    { signal },
  );
  list.addEventListener(
    'keydown',
    (event) => {
      // الصفحة RTL: السهم الأيسر هو التالي
      const next: Record<string, number> = {
        ArrowLeft: current + 1,
        ArrowRight: current - 1,
        Home: 0,
        End: tabs.length - 1,
        ' ': current,
      };
      const index = next[event.key];
      if (index === undefined) return;
      event.preventDefault();
      choose((index + tabs.length) % tabs.length);
      tabs[current]!.focus();
    },
    { signal },
  );
  window.addEventListener('hashchange', fromHash, { signal });
  fromHash();
}
