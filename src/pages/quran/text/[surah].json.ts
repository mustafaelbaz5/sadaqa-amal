// نص آيات سورة واحدة كما في content/، لعرض نتائج البحث.
import { getSurah, surahs } from '@/lib/content';

export const getStaticPaths = () => surahs.map((surah) => ({ params: { surah: String(surah.n) } }));

export const GET = ({ params }: { params: { surah: string } }) =>
  new Response(JSON.stringify(getSurah(Number(params.surah)).ayahs.map((ayah) => ayah.text)), {
    headers: { 'Content-Type': 'application/json' },
  });
