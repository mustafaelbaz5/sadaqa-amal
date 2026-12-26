// نسخ الآية ومشاركتها. كل دالة تعيد رسالة الحالة، أو نصًا فارغًا.
import { copyText, shareText, type ShareResult } from '@/lib/share';

/** نص الآية كما في الصفحة، ثم اسم السورة ورقم الآية. */
const quote = (ayah: HTMLElement, surahName: string) => `${ayah.textContent}\n${surahName}، الآية ${ayah.dataset.ayah}`;

const message = (result: ShareResult) => (result === 'copied' ? 'تم النسخ' : '');

export async function copyAyah(ayah: HTMLElement, surahName: string): Promise<string> {
  return message(await copyText(quote(ayah, surahName)));
}

export async function shareAyah(ayah: HTMLElement, surahName: string): Promise<string> {
  const url = `${location.origin}${location.pathname}#${ayah.id}`;
  return message(await shareText({ text: quote(ayah, surahName), url }));
}
