// الرسائل بين الصفحات والمشغّل. خفيف عمدًا: كود المشغّل نفسه يُحمَّل عند أول تشغيل.

export interface PlayRequest {
  reciter: number;
  surah: number;
  /** رابط الملف، حتى يبدأ الصوت مع ضغطة الزائر نفسها قبل تحميل كود المشغّل. */
  src: string;
  /** بالثواني. */
  time: number;
}

export interface PlayerState {
  reciter: number;
  surah: number;
  playing: boolean;
}

const PLAY = 'sa:play';
const STATE = 'sa:player-state';

export const requestPlay = (request: PlayRequest): void => void document.dispatchEvent(new CustomEvent(PLAY, { detail: request }));

export const onPlayRequest = (handle: (request: PlayRequest) => void): void =>
  document.addEventListener(PLAY, (event) => handle((event as CustomEvent<PlayRequest>).detail));

/** الحالة تُكتب على العنصر الباقي بين الصفحات، فتقرؤها أي صفحة جديدة. null: المشغّل مغلق. */
export function publishState(host: HTMLElement, state: PlayerState | null): void {
  if (state) {
    host.dataset.reciter = String(state.reciter);
    host.dataset.surah = String(state.surah);
    host.dataset.playing = String(state.playing);
  } else {
    delete host.dataset.reciter;
    delete host.dataset.surah;
    delete host.dataset.playing;
  }
  document.dispatchEvent(new CustomEvent(STATE));
}

export function playerState(): PlayerState | null {
  const data = document.querySelector<HTMLElement>('site-player')?.dataset;
  if (!data?.surah) return null;
  return { reciter: Number(data.reciter), surah: Number(data.surah), playing: data.playing === 'true' };
}

export const onPlayerState = (handle: () => void, signal: AbortSignal): void =>
  document.addEventListener(STATE, handle, { signal });
