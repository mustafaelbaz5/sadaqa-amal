// تأكيد النسخ لأزرار ../components/ConfirmAction.astro.
import type { CopyResult, ShareResult } from './share';

const SHOWN_MS = 2000;

/**
 * root: العنصر الذي يضم الأزرار ومعها منطقة [data-status] بـaria-live.
 * الدالة الناتجة تعرض «تم النسخ» على الزر لو كانت النتيجة نسخًا، وتلغي المؤقت مع signal.
 */
export function createConfirm(root: HTMLElement, signal: AbortSignal) {
  let timer = 0;
  signal.addEventListener('abort', () => clearTimeout(timer));
  const reset = () => root.querySelectorAll('[data-done]').forEach((button) => button.removeAttribute('data-done'));

  return (button: HTMLButtonElement, result: CopyResult | ShareResult): void => {
    if (result !== 'copied') return;
    const status = root.querySelector('[data-status]')!;
    clearTimeout(timer);
    reset();
    button.dataset.done = '';
    status.textContent = 'تم النسخ';
    timer = window.setTimeout(() => {
      reset();
      status.textContent = '';
    }, SHOWN_MS);
  };
}
