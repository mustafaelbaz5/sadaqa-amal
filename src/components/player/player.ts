// تشغيل السور: عنصر صوت واحد للموقع كله، فالضغط المتتابع لا يشغّل صوتين أبدًا.
import { claimAudio, onAudioClaimed } from '@/lib/audio-focus';
import { publishState, type PlayRequest } from '@/lib/player-bus';
import { findReciter, neighborSurah, surahUrl, type Reciter } from '@/lib/reciters';
import { write } from '@/lib/storage';
import { clearTrack, setActions, setPosition, setTrack } from './media-session';
import { SleepTimer } from './sleep-timer';
import { PlayerView } from './view';

const SAVE_EVERY_MS = 5000;
const SKIP_SECONDS = 10;

export class Player {
  #audio: HTMLAudioElement;
  #view: PlayerView;
  #names: string[];
  #sleep = new SleepTimer(() => {
    this.#audio.pause();
    this.#view.sleep(0);
  });
  #reciter!: Reciter;
  #surah = 1;
  /** آخر موضع معروف: يُحفظ، ومنه تكمل إعادة المحاولة */
  #time = 0;
  #savedAt = 0;
  #failed = false;
  #trigger: Element | null = null;

  /** `audio`: بدأ بالفعل تشغيل `first` من الضغطة نفسها. */
  constructor(host: HTMLElement, audio: HTMLAudioElement, first: PlayRequest) {
    this.#audio = audio;
    this.#view = new PlayerView(host);
    this.#names = host.dataset.names!.split('|');
    this.#bind(host);
    this.#adopt(first);
    // ربما وقعت الأحداث قبل وصول هذا الكود
    if (audio.error) this.#onError();
    else {
      if (!audio.paused) claimAudio('player');
      this.#view.loading(!audio.paused && audio.readyState < 3);
    }
    this.#view.progress(audio.currentTime || first.time, audio.duration);
    this.#publish();
  }

  /** ضغطة على سورة: إن كانت هي الحالية تتوقف أو تستأنف، وإلا تبدأ. */
  request(request: PlayRequest): void {
    const same = this.#view.open && request.reciter === this.#reciter.id && request.surah === this.#surah;
    if (same) return this.#toggle();
    this.#adopt(request);
    this.#load(request.time);
  }

  #adopt({ reciter, surah, time }: PlayRequest): void {
    this.#trigger = document.activeElement;
    this.#reciter = findReciter(reciter);
    this.#surah = surah;
    this.#time = time;
    this.#failed = false;
    this.#view.failed(false);
    this.#view.show();
    this.#showTrack();
    this.#save();
  }

  #showTrack(): void {
    const title = this.#names[this.#surah - 1];
    this.#view.track({
      title,
      reciter: this.#reciter.name,
      hasPrevious: neighborSurah(this.#reciter, this.#surah, -1) !== null,
      hasNext: neighborSurah(this.#reciter, this.#surah, 1) !== null,
    });
    setTrack(title, this.#reciter.name);
  }

  #load(time: number): void {
    this.#failed = false;
    this.#time = time;
    this.#view.failed(false);
    this.#view.loading(true);
    this.#view.progress(time, NaN);
    this.#audio.src = surahUrl(this.#reciter, this.#surah);
    this.#audio.currentTime = time;
    this.#play();
    this.#publish();
  }

  #play(): void {
    this.#audio.play().catch((error: DOMException) => {
      // منع التشغيل التلقائي ليس خطأ، والمقطوع بمقطع أحدث يُهمل. أخطاء الملف يلتقطها حدث error
      if (error.name === 'NotAllowedError') this.#view.loading(false);
    });
  }

  #toggle(): void {
    if (this.#failed) this.#load(this.#time);
    else if (this.#audio.paused) this.#play();
    else this.#audio.pause();
  }

  #step(step: 1 | -1): void {
    const surah = neighborSurah(this.#reciter, this.#surah, step);
    if (surah === null) return;
    this.#surah = surah;
    this.#time = 0;
    this.#showTrack();
    this.#load(0);
    this.#save();
  }

  #seek(time: number): void {
    if (this.#failed || !Number.isFinite(this.#audio.duration)) return;
    this.#audio.currentTime = Math.min(Math.max(time, 0), this.#audio.duration);
    this.#time = this.#audio.currentTime;
  }

  #close(): void {
    this.#save();
    this.#sleep.set(0);
    this.#view.sleep(0);
    this.#audio.pause();
    this.#audio.removeAttribute('src');
    this.#audio.load();
    const inside = this.#view.host.contains(document.activeElement);
    this.#view.hide();
    clearTrack();
    publishState(this.#view.host, null);
    if (inside && this.#trigger?.isConnected) (this.#trigger as HTMLElement).focus({ preventScroll: true });
  }

  #save(): void {
    this.#savedAt = Date.now();
    write('player', { reciter: this.#reciter.id, surah: this.#surah, time: Math.floor(this.#time) });
  }

  #publish(): void {
    const playing = !this.#audio.paused && !this.#failed;
    this.#view.playing(playing);
    publishState(this.#view.host, { reciter: this.#reciter.id, surah: this.#surah, playing });
  }

  #onTime(): void {
    // الملف الذي لم تصل بياناته بعد يعطي صفرًا لا يمحو الموضع المحفوظ
    if (this.#failed || !this.#audio.readyState) return;
    this.#time = this.#audio.currentTime;
    this.#view.progress(this.#time, this.#audio.duration);
    if (Date.now() - this.#savedAt >= SAVE_EVERY_MS) this.#save();
    this.#sleep.check();
  }

  #onEnded(): void {
    if (neighborSurah(this.#reciter, this.#surah, 1) !== null) return this.#step(1);
    this.#time = 0;
    this.#audio.currentTime = 0;
    this.#save();
    this.#publish();
  }

  #onError(): void {
    if (!this.#audio.getAttribute('src')) return;
    this.#failed = true;
    // المتصفح يبقيه «يعمل» بعد فشل الملف
    this.#audio.pause();
    this.#view.loading(false);
    this.#view.failed(true);
    this.#save();
    this.#publish();
  }

  #bind(host: HTMLElement): void {
    const audio = this.#audio;
    const on = (type: string, handle: () => void) => audio.addEventListener(type, handle);
    on('play', () => {
      claimAudio('player');
      this.#publish();
    });
    on('pause', () => {
      if (!audio.getAttribute('src')) return;
      this.#view.loading(false);
      this.#save();
      this.#publish();
    });
    on('waiting', () => this.#view.loading(true));
    on('playing', () => this.#view.loading(false));
    on('canplay', () => this.#view.loading(false));
    on('timeupdate', () => this.#onTime());
    on('durationchange', () => {
      this.#view.progress(this.#time, audio.duration);
      setPosition(audio);
    });
    on('seeked', () => setPosition(audio));
    on('ended', () => this.#onEnded());
    on('error', () => this.#onError());

    host.addEventListener('click', (event) => this.#onClick(event));
    host.addEventListener('input', (event) => this.#onSlide(event));
    host.addEventListener('change', (event) => this.#onChange(event));
    host.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.#view.expanded) return;
      event.preventDefault();
      this.#view.expand(false);
      host.querySelector<HTMLElement>('[data-expand]')!.focus();
    });

    onAudioClaimed('player', () => audio.pause());
    window.addEventListener('pagehide', () => this.#view.open && this.#save());
    document.addEventListener('astro:after-swap', () => this.#view.expand(false));

    setActions({
      play: () => this.#play(),
      pause: () => audio.pause(),
      stop: () => this.#close(),
      previoustrack: () => this.#step(-1),
      nexttrack: () => this.#step(1),
      seekbackward: (details) => this.#seek(audio.currentTime - (details.seekOffset ?? SKIP_SECONDS)),
      seekforward: (details) => this.#seek(audio.currentTime + (details.seekOffset ?? SKIP_SECONDS)),
      seekto: (details) => this.#seek(details.seekTime ?? audio.currentTime),
    });
  }

  #onClick(event: MouseEvent): void {
    const button = (event.target as Element).closest<HTMLElement>('button');
    if (!button) return;
    if (button.matches('[data-toggle]')) this.#toggle();
    else if (button.matches('[data-previous]')) this.#step(-1);
    else if (button.matches('[data-next]')) this.#step(1);
    else if (button.matches('[data-retry]')) this.#load(this.#time);
    else if (button.matches('[data-expand]')) this.#view.expand(!this.#view.expanded);
    else if (button.matches('[data-close]')) this.#close();
    else if (button.matches('[data-repeat]')) {
      this.#audio.loop = !this.#audio.loop;
      this.#view.repeat(this.#audio.loop);
    }
  }

  #onSlide(event: Event): void {
    const range = event.target as HTMLInputElement;
    if (!range.matches('[data-range]')) return;
    this.#view.seeking = true;
    this.#view.preview(Number(range.value), this.#audio.duration);
  }

  #onChange(event: Event): void {
    const field = event.target as HTMLInputElement | HTMLSelectElement;
    if (field.matches('[data-sleep]')) return this.#sleep.set(Number(field.value));
    if (!field.matches('[data-range]')) return;
    this.#view.seeking = false;
    this.#seek(Number(field.value));
  }
}
