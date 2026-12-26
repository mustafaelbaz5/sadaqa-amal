// التنقل كما في docs/05 والمسارات كما في docs/03
import { hasMemories } from './memories';

const items = [
  { label: 'الرئيسية', href: '/' },
  {
    label: 'القرآن',
    children: [
      { label: 'قراءة', href: '/quran' },
      { label: 'استماع', href: '/listen' },
      { label: 'إذاعة', href: '/radio' },
      { label: 'ختمتي', href: '/khatma' },
    ],
  },
  { label: 'الأدعية', href: '/duas' },
  {
    label: 'الأذكار',
    children: [
      { label: 'الأذكار', href: '/adhkar' },
      { label: 'المسبحة', href: '/tasbeeh' },
      { label: 'وردي', href: '/wird' },
    ],
  },
  { label: 'الذكريات', href: '/memories' },
  { label: 'أبواب الخير', href: '/charity' },
] as const;

export const nav = items.filter((item) => hasMemories || !('href' in item && item.href === '/memories'));
