// بوابة خط المصحف: لا تظهر أي آية (.font-quran) قبل تحميل خط المجمع فعلًا.

const FAMILY = 'UthmanicHafs1Ver18';
/** نفس الرابط في @font-face داخل global.css */
export const QURAN_FONT_URL =
  'https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2';

export const QURAN_FONT_READY_CLASS = 'quran-font-ready';
const SAMPLE = 'بِسْمِ ٱللَّهِ';
const SLOW_MS = 600;
const TIMEOUT_MS = 20_000;

type NoticeState = 'none' | 'loading' | 'failed';

let attempt: Promise<void> | null = null;
let hasFailed = false;

function showNotice(state: NoticeState): void {
  const notice = document.querySelector<HTMLElement>('[data-font-notice]');
  if (!notice) return;
  notice.dataset.state = state;
}

async function loadFace(): Promise<boolean> {
  if (!hasFailed) {
    const faces = await document.fonts.load(`28px "${FAMILY}"`, SAMPLE);
    return faces.length > 0 && faces.every((face) => face.status === 'loaded');
  }
  // وجه @font-face الفاشل لا يُعاد طلبه، لذلك ننشئ وجهًا جديدًا
  const face = new FontFace(FAMILY, `url("${QURAN_FONT_URL}") format("woff2")`);
  await face.load();
  document.fonts.add(face);
  return face.status === 'loaded';
}

async function load(): Promise<void> {
  const slow = setTimeout(() => showNotice('loading'), SLOW_MS);
  const timeout = new Promise<false>((resolve) => setTimeout(resolve, TIMEOUT_MS, false));
  const ok = await Promise.race([loadFace().catch(() => false), timeout]);
  clearTimeout(slow);

  hasFailed = !ok;
  if (ok) document.documentElement.classList.add(QURAN_FONT_READY_CLASS);
  showNotice(!ok && needsFont() ? 'failed' : 'none');
}

const needsFont = () => document.querySelector('.font-quran') !== null;

/** استدعها بعد إضافة نص .font-quran من المتصفح في صفحة لم يكن فيها. */
export function ensureQuranFont(): void {
  if (!needsFont() || document.documentElement.classList.contains(QURAN_FONT_READY_CLASS)) return;
  attempt ??= load().finally(() => {
    attempt = null;
  });
}

export function initQuranFontGate(): void {
  document.addEventListener('astro:page-load', ensureQuranFont);
  document.addEventListener('click', (event) => {
    if (!(event.target as Element).closest('[data-font-retry]')) return;
    showNotice('loading');
    ensureQuranFont();
  });
}
