// هندسة الفانوس: كل وجه من المنشور السداسي يُرسم في إحداثيات (u, v)
// ثم يُسقط على شكله الرباعي، فتأتي الزخارف بمنظور صحيح.

type Point = [number, number];
type Quad = [Point, Point, Point, Point]; // أعلى يسار، أعلى يمين، أسفل يمين، أسفل يسار

const front: Quad = [[67, 170], [133, 170], [126, 302], [74, 302]];
const left: Quad = [[37, 178], [67, 170], [74, 302], [51, 294]];
const right: Quad = [[133, 170], [163, 178], [149, 294], [126, 302]];
const faces = [
  { quad: left, side: true },
  { quad: right, side: true },
  { quad: front, side: false },
];

const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const map = ([tl, tr, br, bl]: Quad, u: number, v: number) => mix(mix(tl, tr, u), mix(bl, br, u), v);
const line = (q: Quad, uv: Point[]) =>
  uv.map(([u, v], i) => `${i ? 'L' : 'M'}${map(q, u, v).map((n) => n.toFixed(2)).join(' ')}`).join('');
const shape = (q: Quad, uv: Point[]) => `${line(q, uv)}Z`;

// نجمة ثمانية
const star = (u: number, v: number, ru: number, rv: number, inner = 0.6): Point[] =>
  Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    const r = i % 2 ? inner : 1;
    return [u + Math.cos(angle) * ru * r, v + Math.sin(angle) * rv * r];
  });

// عقد مدبب
const curve = (a: Point, c: Point, b: Point): Point[] =>
  Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return mix(mix(a, c, t), mix(c, b, t), t);
  });
const arch: Point[] = [
  [0.12, 0.79],
  ...curve([0.12, 0.34], [0.12, 0.15], [0.5, 0.055]),
  ...curve([0.5, 0.055], [0.88, 0.15], [0.88, 0.34]),
  [0.88, 0.79],
];
const whole: Point[] = [[0, 0], [1, 0], [1, 1], [0, 1]];

export const panes = faces.map(({ quad, side }) => ({
  side,
  glass: shape(quad, whole),
  // الصفيحة المخرمة حول العقد وأسفله
  plate: shape(quad, whole) + shape(quad, arch),
  arch: shape(quad, arch),
  holes: [
    shape(quad, star(0.14, 0.085, 0.085, 0.043)),
    shape(quad, star(0.86, 0.085, 0.085, 0.043)),
    ...[0.19, 0.5, 0.81].map((u) => shape(quad, star(u, 0.895, 0.125, 0.062, 0.62))),
    ...[0.345, 0.655].flatMap((u) => [
      shape(quad, [[u, 0.828], [u + 0.04, 0.85], [u, 0.872], [u - 0.04, 0.85]]),
      shape(quad, [[u, 0.918], [u + 0.04, 0.94], [u, 0.962], [u - 0.04, 0.94]]),
    ]),
  ].join(''),
  // أسلاك النحاس على الزجاج
  cames: side
    ? [
        line(quad, [[0.12, 0.3], [0.88, 0.55], [0.12, 0.79]]),
        line(quad, [[0.88, 0.3], [0.12, 0.55], [0.88, 0.79]]),
        line(quad, [[0.5, 0.06], [0.88, 0.3]]),
        line(quad, [[0.5, 0.06], [0.12, 0.3]]),
      ].join('')
    : [
        shape(quad, star(0.5, 0.52, 0.36, 0.175, 0.76)),
        line(quad, [[0.5, 0.06], [0.5, 0.345]]),
        line(quad, [[0.5, 0.695], [0.5, 0.79]]),
        line(quad, [[0.12, 0.3], [0.245, 0.396]]),
        line(quad, [[0.88, 0.3], [0.755, 0.396]]),
        line(quad, [[0.12, 0.74], [0.245, 0.644]]),
        line(quad, [[0.88, 0.74], [0.755, 0.644]]),
      ].join(''),
}));

// القوائم الأربع عند حواف المنشور
export const posts: [Point, Point][] = [
  [left[0], left[3]],
  [front[0], front[3]],
  [front[1], front[2]],
  [right[1], right[2]],
];

// أسنان مدلاة تحت الطوق العلوي
const teeth = ([a, b]: [Point, Point], count: number) =>
  Array.from({ length: count }, (_, i) => {
    const p = mix(a, b, i / count);
    const q = mix(a, b, (i + 1) / count);
    const m = mix(a, b, (i + 0.5) / count);
    return `M${p[0]} ${p[1]}Q${m[0]} ${m[1] + 2} ${m[0]} ${m[1] + 6.5}Q${m[0]} ${m[1] + 2} ${q[0]} ${q[1]}Z`;
  }).join('');
export const valance =
  teeth([[24, 165], [62, 157]], 5) + teeth([[62, 157], [138, 157]], 9) + teeth([[138, 157], [176, 165]], 5);

export const domeHoles: Point[] = [[63, 133.5], [76, 129.5], [91.5, 127.5], [108.5, 127.5], [124, 129.5], [137, 133.5]];
