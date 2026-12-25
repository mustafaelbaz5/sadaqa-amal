// هندسة المسبحة: حبات على خيط بيضاوي، وبينها فراغ تعبره حبة واحدة كل مرة
export const COUNT = 18;
export const FIRST_GAP = 12;
const GAP_SLOTS = 2;
const START = 19;
const STEP = (360 - 2 * START) / (COUNT - 1 + GAP_SLOTS);

/** الزاوية صفر أسفل الخيط، وتزيد مع اتجاه عقارب الساعة. */
export function pointAt(degrees: number): { x: number; y: number } {
  const radians = (degrees * Math.PI) / 180;
  return { x: 80 - 58 * Math.sin(radians), y: 82 + 68 * Math.cos(radians) };
}

export function angleOf(bead: number, gap: number): number {
  return START + STEP * (bead < gap ? bead : bead + GAP_SLOTS);
}
