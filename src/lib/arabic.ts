// توحيد النص للمقارنة في البحث فقط؛ المعروض دائمًا هو النص الأصلي (docs/03).
export const searchKey = (text: string): string =>
  text
    .normalize('NFKC') // بعض العناوين فيها أشكال عرض مدمجة
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[ئى]/g, 'ي')
    .replace(/ء/g, '')
    .replace(/\s+/g, ' ')
    .trim();
