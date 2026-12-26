// القراء من content/reciters.json (ملف صغير، يصلح للمتصفح).
import recitersJson from '@content/reciters.json';
import type { PlayRequest } from './player-bus';
import { read } from './storage';

export interface Reciter {
  id: number;
  name: string;
  server: string;
  surahs: 'all' | number[];
}

export const reciters = recitersJson as Reciter[];

const SURAH_COUNT = 114;
const ALL = Array.from({ length: SURAH_COUNT }, (_, i) => i + 1);

export const findReciter = (id: number | null | undefined): Reciter => reciters.find((r) => r.id === id) ?? reciters[0];

export const availableSurahs = (reciter: Reciter): number[] => (reciter.surahs === 'all' ? ALL : reciter.surahs);

/** السورة المتاحة التالية (1) أو السابقة (-1) لهذا القارئ، أو null عند الطرف. */
export function neighborSurah(reciter: Reciter, surah: number, step: 1 | -1): number | null {
  const list = availableSurahs(reciter);
  const found = step === 1 ? list.find((n) => n > surah) : list.findLast((n) => n < surah);
  return found ?? null;
}

export const surahUrl = (reciter: Reciter, surah: number): string => `${reciter.server}${String(surah).padStart(3, '0')}.mp3`;

export const preferredReciter = (): Reciter => findReciter(read('reciter') ?? read('player')?.reciter);

/** طلب تشغيل سورة: يكمل من الموضع المحفوظ لو كانت هي المحفوظة، ولو لم تكن متاحة للقارئ يقرؤها القارئ الأول. */
export function playRequest(reciterId: number, surah: number): PlayRequest {
  const chosen = findReciter(reciterId);
  const reciter = availableSurahs(chosen).includes(surah) ? chosen : reciters[0];
  const saved = read('player');
  const time = saved?.reciter === reciter.id && saved.surah === surah ? saved.time : 0;
  return { reciter: reciter.id, surah, src: surahUrl(reciter, surah), time };
}

export function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}
