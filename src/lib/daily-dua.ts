// «دعاء اليوم» (docs/03): دالة خالصة، بلا DOM، تعمل في المتصفح وفي الفحوص.
const DAY_MS = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 0, 1);

/** رقم الدعاء ليوم date بتوقيت الجهاز. من أجزاء التاريخ المحلي فلا يؤثر التوقيت الصيفي. */
export function dailyDuaIndex(date: Date, length: number): number {
  const days = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - FIRST_DAY) / DAY_MS;
  return ((days % length) + length) % length;
}
