// التنقل كما في docs/05 والمسارات كما في docs/03
export const nav = [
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
  { label: 'أبواب الخير', href: '/charity' },
] as const;

/** مسار الصفحة كما يُكتب في الروابط: بلا .html ولا شرطة أخيرة. */
export const pagePath = (url: URL): string => url.pathname.replace(/(index)?\.html$/, '').replace(/(.)\/$/, '$1');

/** قيمة aria-current للرابط: الصفحة نفسها، أو قسمها. */
export const currentMark = (path: string, href: string): 'page' | 'true' | undefined => {
  if (path === href) return 'page';
  return href !== '/' && path.startsWith(`${href}/`) ? 'true' : undefined;
};

/** مجموعة التنقل التي تنتمي إليها الصفحة، إن وجدت. */
export const groupOf = (path: string) => {
  for (const item of nav) if ('children' in item && item.children.some((child) => child.href === path)) return item;
};
