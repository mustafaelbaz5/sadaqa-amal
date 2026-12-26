// ما يراه الزائر في شريط المشغّل. بلا منطق تشغيل.
import { formatTime } from '@/lib/reciters';
import { reducedMotion } from '@/lib/motion';
import { watchSpace } from './space';

export interface Track {
  title: string;
  reciter: string;
  hasPrevious: boolean;
  hasNext: boolean;
}

const WIDE = '(min-width: 48rem)';
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

export class PlayerView {
  readonly host: HTMLElement;
  #bar: HTMLElement;
  #range: HTMLInputElement;
  #leaving?: Animation;
  /** الزائر يسحب المؤشر: لا يعيده تقدم الصوت */
  seeking = false;

  constructor(host: HTMLElement) {
    this.host = host;
    this.#bar = this.#find('bar');
    this.#range = this.#find<HTMLInputElement>('range');
    watchSpace(this.#bar);

    const wide = matchMedia(WIDE);
    const fit = () => {
      this.expand(false);
      // على العريض كل الأدوات ظاهرة
      this.#find<HTMLButtonElement>('expand').disabled = wide.matches;
    };
    wide.addEventListener('change', fit);
    fit();
  }

  #find<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.host.querySelector<T>(`[data-${name}]`)!;
  }

  get open(): boolean {
    return !this.#bar.hidden && !this.#leaving;
  }

  show(): void {
    if (this.open) return;
    this.#leaving?.cancel();
    this.#leaving = undefined;
    this.#bar.hidden = false;
    if (!reducedMotion()) {
      this.#bar.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 280, easing: EASE });
    }
  }

  hide(): void {
    this.expand(false);
    const done = () => {
      this.#bar.hidden = true;
      this.#leaving?.cancel();
      this.#leaving = undefined;
    };
    if (reducedMotion()) return done();
    this.#leaving = this.#bar.animate([{ transform: 'none' }, { transform: 'translateY(120%)' }], {
      duration: 180,
      easing: 'ease-out',
      fill: 'forwards',
    });
    this.#leaving.onfinish = done;
  }

  get expanded(): boolean {
    return this.host.hasAttribute('data-expanded');
  }

  expand(open: boolean): void {
    this.host.toggleAttribute('data-expanded', open);
    this.#find('expand').setAttribute('aria-expanded', String(open));
  }

  track({ title, reciter, hasPrevious, hasNext }: Track): void {
    this.#find('title').textContent = title;
    this.#find('reciter').textContent = reciter;
    this.#find<HTMLButtonElement>('previous').disabled = !hasPrevious;
    this.#find<HTMLButtonElement>('next').disabled = !hasNext;
  }

  playing(playing: boolean): void {
    const button = this.#find('toggle');
    button.toggleAttribute('data-playing', playing);
    button.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل');
  }

  loading(loading: boolean): void {
    this.#find('loading').hidden = !loading;
    this.#find('reciter').hidden = loading;
  }

  failed(failed: boolean): void {
    const error = this.#find('error');
    // زر الإعادة يختفي، فلا يضيع الـfocus
    if (!failed && error.contains(document.activeElement)) this.#find('toggle').focus({ preventScroll: true });
    error.hidden = !failed;
  }

  repeat(on: boolean): void {
    this.#find('repeat').setAttribute('aria-pressed', String(on));
  }

  sleep(minutes: number): void {
    this.#find<HTMLSelectElement>('sleep').value = String(minutes);
  }

  progress(time: number, duration: number): void {
    const known = Number.isFinite(duration) && duration > 0;
    this.#range.disabled = !known;
    this.#range.max = String(known ? Math.floor(duration) : 0);
    this.#find('duration').textContent = formatTime(duration);
    if (this.seeking) return;
    this.#range.value = String(Math.floor(time));
    this.preview(time, duration);
  }

  /** يعرض موضعًا، سواء من الصوت أو من سحب الزائر. */
  preview(time: number, duration: number): void {
    const ratio = duration > 0 ? Math.min(1, time / duration) : 0;
    this.#find('elapsed').textContent = formatTime(time);
    this.#range.setAttribute('aria-valuetext', `${formatTime(time)} من ${formatTime(duration)}`);
    this.#range.style.setProperty('--at', `${ratio * 100}%`);
    this.#find('line').style.transform = `scaleX(${ratio})`;
  }
}
