/** يفتح الحوار من trigger، وينفّذ onConfirm بعد الإغلاق عند [data-confirm] فقط. */
export function confirmWith(dialog: HTMLDialogElement, trigger: Element, onConfirm: () => void, signal: AbortSignal): void {
  trigger.addEventListener('click', () => dialog.showModal(), { signal });
  dialog.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element;
      if (target !== dialog && !target.closest('button')) return;
      dialog.close();
      if (target.closest('[data-confirm]')) onConfirm();
    },
    { signal },
  );
}
