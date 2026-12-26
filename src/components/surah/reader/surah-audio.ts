// صوت آية واحدة: عنصر Audio واحد للصفحة، ولا يبدأ إلا بضغطة.

import { claimAudio, onAudioClaimed } from '@/lib/audio-focus';

export type AudioState = 'idle' | 'playing' | 'failed';

const pad = (n: number) => String(n).padStart(3, '0');

export class AyahAudio {
  #audio: HTMLAudioElement | null = null;
  #onChange: (state: AudioState) => void;
  #focus: AbortController | null = null;

  constructor(onChange: (state: AudioState) => void) {
    this.#onChange = onChange;
  }

  play(surah: number, ayah: number): void {
    this.#release();
    const audio = new Audio(`https://everyayah.com/data/Alafasy_128kbps/${pad(surah)}${pad(ayah)}.mp3`);
    this.#audio = audio;
    claimAudio('ayah');
    this.#focus = new AbortController();
    onAudioClaimed('ayah', () => this.stop(), this.#focus.signal);
    const report = (state: AudioState) => {
      // تجاهل أحداث مقطع استُبدل
      if (this.#audio !== audio) return;
      if (state !== 'playing') this.#release();
      this.#onChange(state);
    };
    audio.addEventListener('ended', () => report('idle'));
    audio.addEventListener('error', () => report('failed'));
    // إيقاف من خارج الصفحة (سماعة أو شاشة القفل)
    audio.addEventListener('pause', () => !audio.ended && report('idle'));
    report('playing');
    audio.play().catch(() => report('failed'));
  }

  stop(): void {
    this.#release();
    this.#onChange('idle');
  }

  get active(): boolean {
    return this.#audio !== null;
  }

  #release(): void {
    const audio = this.#audio;
    this.#audio = null;
    this.#focus?.abort();
    if (!audio) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
}
