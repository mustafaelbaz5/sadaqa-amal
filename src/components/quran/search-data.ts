// تحميل فهرس البحث ونصوص السور عند الطلب، مع الاحتفاظ بها طوال الزيارة. الفاشل يُعاد طلبه.
import type { AyahIndex } from '@/lib/quran-search';

const cache = new Map<string, Promise<unknown>>();

function load<T>(url: string): Promise<T> {
  let request = cache.get(url);
  if (!request) {
    request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response.json();
    });
    request.catch(() => cache.delete(url));
    cache.set(url, request);
  }
  return request as Promise<T>;
}

let index: Promise<AyahIndex> | null = null;

export function loadIndex(): Promise<AyahIndex> {
  index ??= load<string[]>('/quran/search-index.json').then((surahs) => surahs.map((surah) => surah.split('\n')));
  index.catch(() => (index = null));
  return index;
}

/** نص آيات السورة كما في content/ */
export const loadSurahText = (surah: number): Promise<string[]> => load(`/quran/text/${surah}.json`);
