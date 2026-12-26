// أبواب الأذكار من content، لوقت الـbuild فقط (يستورد content.ts).
import { adhkarChapters, adhkarIndex, adhkarSeen } from './content';

export interface Dhikr {
  id: string;
  text: string;
  /** أعداد الخطوات بالترتيب؛ ذكر العدد الواحد خطوة واحدة. */
  steps: number[];
  countNote?: string;
  source?: string;
}

export interface Chapter {
  slug: string;
  title: string;
  featured: boolean;
  items: Dhikr[];
}

const countSteps: Record<string, number[] | undefined> = adhkarIndex.count_steps;
const hidden: number[] = adhkarIndex.hide_chapters;

const fromHisn = (id: number): Dhikr[] =>
  adhkarChapters
    .find((chapter) => chapter.id === id)!
    .items.map((item) => ({ id: String(item.id), text: item.text, steps: countSteps[item.id] ?? [item.repeat] }));

const fromSeen = (types: number[]): Dhikr[] =>
  adhkarSeen
    .filter((item) => types.includes(item.type))
    .map((item) => ({
      id: String(item.order),
      text: item.content,
      steps: [item.count],
      countNote: item.count_description,
      source: item.source,
    }));

const featured: Chapter[] = adhkarIndex.featured.map((entry) => ({
  slug: entry.slug,
  title: entry.title,
  featured: true,
  items: entry.chapter === undefined ? fromSeen(entry.types!) : fromHisn(entry.chapter),
}));

/** رابط كل باب من أبواب حصن المسلم الظاهرة؛ المميز منها يفتح صفحته المميزة. */
export const hisnLinks = adhkarChapters
  .filter((chapter) => !hidden.includes(chapter.id))
  .map(({ id, title }) => ({
    id,
    title,
    slug: adhkarIndex.featured.find((entry) => entry.chapter === id)?.slug ?? String(id),
  }));

/** كل صفحات الأبواب بترتيب «الباب التالي»: المميزة ثم الباقي. */
export const chapters: Chapter[] = [
  ...featured,
  ...hisnLinks
    .filter(({ id, slug }) => slug === String(id))
    .map(({ id, slug, title }) => ({ slug, title, featured: false, items: fromHisn(id) })),
];
