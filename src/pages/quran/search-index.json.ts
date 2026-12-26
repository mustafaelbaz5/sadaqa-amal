// فهرس البحث: نص مطبّع للمقارنة فقط، سورة في كل عنصر وآية في كل سطر. يُطلب عند أول تركيز في حقل البحث.
import { surahs } from '@/lib/content';
import { normalizeText } from '@/lib/quran-normalize';

export const GET = () =>
  new Response(JSON.stringify(surahs.map((surah) => surah.ayahs.map((ayah) => normalizeText(ayah.text)).join('\n'))), {
    headers: { 'Content-Type': 'application/json' },
  });
