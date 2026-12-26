/** الزائر قد يعود للصفحة المفتوحة في يوم آخر، أو بعد تغييرها من تبويب آخر. */
export function onReturn(update: () => void, signal: AbortSignal): void {
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && update(), { signal });
  for (const type of ['pageshow', 'focus', 'storage']) window.addEventListener(type, update, { signal });
}
