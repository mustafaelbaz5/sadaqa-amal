// صورة الدعاء 1080×1350: كحلي وذهبي، والنص بحجم يتسع له الإطار. يُستورد عند الضغط فقط.

export type DuaImage = { text: string } & ({ source: string } | { surah: string; ayah: number });

const WIDTH = 1080;
const HEIGHT = 1350;
const NIGHT = '#071A30';
const LAMP = '#E3B86C';
const IVORY = '#F6EBDA';
/** مساحة نص الدعاء داخل العقد. */
const BOX = { top: 250, bottom: 940, width: 840 };
const SIZE = { max: 76, min: 24 };

const QURAN = '"UthmanicHafs1Ver18"';
const DUA = '"Scheherazade New", serif';
const UI = '"Readex Pro Variable", sans-serif';
const TITLE = '"Aref Ruqaa", serif';

/** يرمي لو لم يُحمَّل الخط: الآية لا تُرسم بخط بديل أبدًا. */
async function loadFont(font: string, sample: string): Promise<void> {
  const faces = await document.fonts.load(font, sample);
  if (!faces.some((face) => face.status === 'loaded')) throw new Error(`font not loaded: ${font}`);
}

function wrap(context: CanvasRenderingContext2D, text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  // رقم الآية لا ينفصل عن آخر كلمة
  if (words.length > 1 && /^[٠-٩]+$/.test(words.at(-1)!)) words.splice(-2, 2, words.slice(-2).join(' '));
  const lines: string[] = [];
  for (const word of words) {
    const joined = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && context.measureText(joined).width <= BOX.width) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

/** أكبر حجم يتسع معه النص كله. */
function fit(context: CanvasRenderingContext2D, text: string, family: string, leading: number) {
  for (let size = SIZE.max; size >= SIZE.min; size -= 2) {
    context.font = `${size}px ${family}`;
    const lines = wrap(context, text);
    const fits = lines.length * size * leading <= BOX.bottom - BOX.top;
    if (fits && lines.every((line) => context.measureText(line).width <= BOX.width)) return { size, lines };
  }
  throw new Error('النص أطول من الصورة');
}

function frame(context: CanvasRenderingContext2D): void {
  context.fillStyle = NIGHT;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  // ليل أفتح خلف النص، ولمسة ذهبية عند قمة العقد وحدها (الذهبي الواسع فوق الكحلي يخضرّ)
  const glow = (y: number, radius: number, rgb: string, alpha: number) => {
    const gradient = context.createRadialGradient(WIDTH / 2, y, 0, WIDTH / 2, y, radius);
    gradient.addColorStop(0, `rgb(${rgb} / ${alpha})`);
    gradient.addColorStop(1, `rgb(${rgb} / 0)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, WIDTH, HEIGHT);
  };
  glow(200, 800, '18 54 95', 1);
  glow(36, 150, '227 184 108', 0.4);

  // عقدان متداخلان بقمة مدببة
  context.strokeStyle = LAMP;
  for (const [inset, width, alpha] of [[36, 3, 1], [56, 1.5, 0.5]] as const) {
    const [left, right, middle] = [inset, WIDTH - inset, WIDTH / 2];
    context.globalAlpha = alpha;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(left, HEIGHT - inset);
    context.lineTo(left, 260);
    context.bezierCurveTo(left, 110, middle - 200, 120 + inset / 2, middle, inset);
    context.bezierCurveTo(middle + 200, 120 + inset / 2, right, 110, right, 260);
    context.lineTo(right, HEIGHT - inset);
    context.closePath();
    context.stroke();
  }
  context.globalAlpha = 1;
}

/** خط رفيع يتوسطه معين. */
function divider(context: CanvasRenderingContext2D, y: number): void {
  context.fillStyle = LAMP;
  context.fillRect(WIDTH / 2 - 210, y, 180, 1.5);
  context.fillRect(WIDTH / 2 + 30, y, 180, 1.5);
  context.save();
  context.translate(WIDTH / 2, y);
  context.rotate(Math.PI / 4);
  context.fillRect(-7, -7, 14, 14);
  context.restore();
}

export async function drawDuaImage(dua: DuaImage): Promise<Blob> {
  const isQuran = 'surah' in dua;
  const family = isQuran ? QURAN : DUA;
  const credit = isQuran ? `الآية ${dua.ayah}` : dua.source;
  await Promise.all([
    loadFont(`48px ${family}`, dua.text),
    loadFont(`700 48px ${TITLE}`, 'صدقة جارية'),
    loadFont(`400 32px ${UI}`, credit),
  ]);

  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  const context = canvas.getContext('2d')!;
  context.direction = 'rtl';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  frame(context);

  const leading = isQuran ? 2 : 1.85;
  const { size, lines } = fit(context, dua.text, family, leading);
  context.font = `${size}px ${family}`;
  context.fillStyle = IVORY;
  const step = size * leading;
  const start = (BOX.top + BOX.bottom) / 2 - ((lines.length - 1) * step) / 2;
  lines.forEach((line, i) => context.fillText(line, WIDTH / 2, start + i * step));

  const write = (line: string, y: number, font: string, color: string) => {
    let px = Number(/(\d+)px/.exec(font)![1]);
    context.font = font;
    // سطر المصدر الطويل يُصغَّر حتى يتسع
    while (px > 18 && context.measureText(line).width > 900) context.font = font.replace(/\d+px/, `${(px -= 2)}px`);
    context.fillStyle = color;
    context.fillText(line, WIDTH / 2, y);
  };
  if (isQuran) {
    write(dua.surah, 992, `46px ${QURAN}`, LAMP);
    write(credit, 1056, `400 28px ${UI}`, LAMP);
  } else {
    write(credit, 1012, `400 30px ${UI}`, LAMP);
  }
  divider(context, 1102);
  write('صدقة جارية', 1180, `700 78px ${TITLE}`, LAMP);
  write('على روح الدكتورة أمل العوضي الديب، رحمها الله', 1262, `400 34px ${UI}`, IVORY);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('toBlob returned nothing');
  return blob;
}
