// مؤقت النوم: موعد بالساعة لا عدّ تنازلي، لأن المتصفح يبطئ المؤقتات والشاشة مقفلة.
export class SleepTimer {
  #deadline = 0;
  #timer = 0;
  #expired: () => void;

  constructor(expired: () => void) {
    this.#expired = expired;
  }

  /** صفر: بلا مؤقت. */
  set(minutes: number): void {
    clearTimeout(this.#timer);
    this.#deadline = minutes ? Date.now() + minutes * 60_000 : 0;
    if (minutes) this.#timer = window.setTimeout(() => this.check(), minutes * 60_000);
  }

  /** يُنادى أيضًا مع تقدم الصوت. */
  check(): void {
    if (!this.#deadline || Date.now() < this.#deadline) return;
    this.set(0);
    this.#expired();
  }
}
