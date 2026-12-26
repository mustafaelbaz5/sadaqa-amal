// صور صفحة الذكريات. تُخفى الصفحة وروابطها حتى توجد صورتان على الأقل (docs/08).
// للخادم ووقت الـbuild فقط.
const files = import.meta.glob<ImageMetadata>('/assets/photos/memories/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', {
  eager: true,
  import: 'default',
});

/** مرتبة باسم الملف. */
export const memories: ImageMetadata[] = Object.keys(files)
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  .map((path) => files[path]!);

export const hasMemories = memories.length >= 2;
