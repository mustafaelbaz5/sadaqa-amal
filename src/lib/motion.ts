/** الزائر طلب تقليل الحركة من إعدادات جهازه. */
export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
