/** سطر مصدر الدعاء كما يُعرض ويُنسخ ويُرسم: الشرطة الطويلة (في content) تصير فاصلة. للمصدر وحده، لا لنص الدعاء. */
export const sourceLine = (source: string): string => source.replace(/\s*—\s*/g, '، ');
