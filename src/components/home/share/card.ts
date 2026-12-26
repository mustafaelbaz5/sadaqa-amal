// البطاقة التذكارية: رسم على canvas من طبقتي الصورة نفسيهما. مستقلة عن الصفحة، وكل المقاسات والمواضع هنا.

export const CARD = {
  width: 1080,
  height: 1350,
  /** أبعاد طبقة الشخص؛ طبقة الحرم أطول منها من أعلى بـharamTop (كما في hero/Scene.astro). */
  layer: { width: 1109, personHeight: 1419, haramHeight: 1699, haramTop: 280 },
  /** موضع أعلى الصورة في البطاقة. سالب: يرفع الوجه ليتسع النص تحته (فوق الرأس سماء فقط). */
  photoTop: -70,
  /** تعتيم أعلى الخلفية، خلف الشخص. */
  topVeil: 200,
  /** الذوبان في الليل: يبدأ تحت الذقن (عند نحو 720) ويكتمل قبل النص. */
  fade: { from: 780, solid: 1010 },
  text: {
    title: { text: 'صدقة جارية', y: 1104, font: '700 138px "Aref Ruqaa"', color: '#E3B86C' },
    intro: { text: 'على روح الدكتورة', y: 1194, font: '400 38px "Readex Pro Variable"', color: '#F6EBDA' },
    name: { text: 'أمل العوضي الديب، رحمها الله', y: 1258, font: '600 48px "Readex Pro Variable"', color: '#F6EBDA' },
    domain: { y: 1318, font: '400 28px "Readex Pro Variable"', color: '#A9B6C8' },
  },
} as const;

const NIGHT = '7 26 48';
const night = (alpha: number) => `rgb(${NIGHT} / ${alpha})`;

export interface CardSources {
  haram: string;
  person: string;
  /** يظهر أسفل البطاقة لو حُدِّد دومين الموقع. */
  domain?: string;
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function fadeBand(context: CanvasRenderingContext2D, top: number, bottom: number, stops: [number, number][]): void {
  const gradient = context.createLinearGradient(0, top, 0, bottom);
  for (const [at, alpha] of stops) gradient.addColorStop(at, night(alpha));
  context.fillStyle = gradient;
  context.fillRect(0, top, CARD.width, bottom - top);
}

export async function drawCard(canvas: HTMLCanvasElement, { haram, person, domain }: CardSources): Promise<void> {
  const { width, height, layer, photoTop, topVeil, fade, text } = CARD;
  const lines = [text.title, text.intro, text.name, ...(domain ? [{ ...text.domain, text: domain }] : [])];
  const [haramImage, personImage] = await Promise.all([
    loadImage(haram),
    loadImage(person),
    ...lines.map((line) => document.fonts.load(line.font, line.text)),
  ] as const);

  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const scale = width / layer.width;

  context.fillStyle = night(1);
  context.fillRect(0, 0, width, height);
  context.drawImage(haramImage, 0, photoTop - layer.haramTop * scale, width, layer.haramHeight * scale);
  fadeBand(context, 0, topVeil, [[0, 0.92], [1, 0]]);
  // الشخص كما هو: بلا فلتر ولا قص، ولا يُرسم فوقه إلا الذوبان السفلي
  context.drawImage(personImage, 0, photoTop, width, layer.personHeight * scale);
  fadeBand(context, fade.from, fade.solid, [[0, 0], [0.55, 0.65], [1, 1]]);
  context.fillStyle = night(1);
  context.fillRect(0, fade.solid, width, height - fade.solid);

  context.direction = 'rtl';
  context.textAlign = 'center';
  for (const line of lines) {
    context.font = line.font;
    context.fillStyle = line.color;
    // الدومين لاتيني: اتجاهه من اليسار
    context.direction = line.y === text.domain.y ? 'ltr' : 'rtl';
    context.fillText(line.text, width / 2, line.y);
  }
}
