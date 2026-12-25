// التفسير الميسر: يُطلب عند أول فتح ويبقى في الذاكرة.

const cache = new Map<number, Promise<string[]>>();
const TIMEOUT_MS = 15_000;

interface ApiAyah {
  numberInSurah: number;
  text: string;
}

async function request(surah: number, count: number): Promise<string[]> {
  const response = await fetch(`https://api.alquran.cloud/v1/surah/${surah}/ar.muyassar`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`tafsir ${response.status}`);
  const body = (await response.json()) as { data?: { number?: number; ayahs?: Partial<ApiAyah>[] } };
  const ayahs = body.data?.ayahs;
  const valid =
    body.data?.number === surah &&
    Array.isArray(ayahs) &&
    ayahs.length === count &&
    ayahs.every((a, i) => a.numberInSurah === i + 1 && typeof a.text === 'string' && a.text.trim() !== '');
  if (!valid) throw new Error('tafsir shape');
  return (ayahs as ApiAyah[]).map((a) => a.text);
}

export function loadTafsir(surah: number, count: number): Promise<string[]> {
  let pending = cache.get(surah);
  if (!pending) {
    pending = request(surah, count);
    cache.set(surah, pending);
    pending.catch(() => cache.delete(surah));
  }
  return pending;
}
