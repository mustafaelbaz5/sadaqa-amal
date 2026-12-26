/** عنوان مشاركة النظام: اسم الموقع من docs/05. */
export const SHARE_TITLE = 'صدقة جارية — الدكتورة أمل العوضي الديب';

export type CopyResult = 'copied' | 'failed';
export type ShareResult = 'shared' | 'cancelled' | CopyResult;

export interface ShareContent {
  title?: string;
  text?: string;
  url?: string;
}

export async function copyText(text: string): Promise<CopyResult> {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** مشاركة النظام إن وُجدت، وإلا نسخ النص والرابط. */
export async function shareText(content: ShareContent): Promise<ShareResult> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(content);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  return copyText([content.text, content.url].filter(Boolean).join('\n'));
}
