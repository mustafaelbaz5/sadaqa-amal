// زر الاستماع ورسالة تعذر الصوت في اللوحة.
import { AyahAudio, type AudioState } from './surah-audio';

export class AudioControl {
  #host: HTMLElement;
  #resized: () => void;
  #audio = new AyahAudio((state) => this.#show(state));

  /** `resized`: ظهرت رسالة الخطأ أو اختفت فتغيّر ارتفاع اللوحة. */
  constructor(host: HTMLElement, resized: () => void) {
    this.#host = host;
    this.#resized = resized;
  }

  get active() {
    return this.#audio.active;
  }

  play(surah: number, ayah: number) {
    this.#audio.play(surah, ayah);
  }

  stop() {
    this.#audio.stop();
  }

  #show(state: AudioState) {
    const button = this.#host.querySelector<HTMLElement>('[data-tool="listen"]');
    if (!button) return;
    const playing = state === 'playing';
    button.toggleAttribute('data-playing', playing);
    button.querySelector('[data-label]')!.textContent = playing ? 'إيقاف' : 'استماع';

    const error = this.#host.querySelector<HTMLElement>('[data-audio-error]')!;
    const failed = state === 'failed';
    // زر الإعادة يختفي عند الضغط، فلا يضيع الـfocus
    if (!failed && error.contains(document.activeElement)) button.focus({ preventScroll: true });
    if (error.hidden === failed) {
      error.hidden = !failed;
      this.#resized();
    }
  }
}
