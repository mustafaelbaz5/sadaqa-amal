// <surah-listen>: زر «استماع» في رأس السورة، يشغّل السورة كاملة في مشغّل الموقع.
import { onPlayerState, playerState, requestPlay } from '@/lib/player-bus';
import { playRequest, preferredReciter } from '@/lib/reciters';

class SurahListen extends HTMLElement {
  #listeners = new AbortController();

  connectedCallback() {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const surah = Number(this.dataset.surah);
    const link = this.querySelector('a')!;
    link.setAttribute('role', 'button');

    const play = () => requestPlay(playRequest(preferredReciter().id, surah));
    link.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        play();
      },
      { signal },
    );
    link.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== ' ') return;
        event.preventDefault();
        play();
      },
      { signal },
    );

    const reflect = () => {
      const state = playerState();
      const playing = state?.surah === surah && state.playing;
      link.toggleAttribute('data-playing', playing);
      link.querySelector('[data-label]')!.textContent = playing ? 'إيقاف' : 'استماع';
    };
    onPlayerState(reflect, signal);
    queueMicrotask(reflect);
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }
}

if (!customElements.get('surah-listen')) customElements.define('surah-listen', SurahListen);
