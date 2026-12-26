// الجزء الذي يُحمَّل مع كل صفحة: ينتظر أول طلب تشغيل، وعندها فقط يُنشأ الصوت ويُحمَّل كود المشغّل.
import { onPlayRequest, type PlayRequest } from '@/lib/player-bus';
import type { Player } from './player';

let audio: HTMLAudioElement | undefined;
let player: Player | undefined;
let loading = false;
let pending: PlayRequest;

/** يبدأ الصوت داخل ضغطة الزائر نفسها، فلا يمنعه المتصفح. */
function start(element: HTMLAudioElement, request: PlayRequest): void {
  element.src = request.src;
  element.currentTime = request.time;
  element.play().catch(() => {});
}

onPlayRequest((request) => {
  if (player) return player.request(request);
  audio ??= new Audio();
  pending = request;
  start(audio, request);
  if (loading) return;
  loading = true;
  import('./player')
    .then(({ Player }) => {
      player = new Player(document.querySelector<HTMLElement>('site-player')!, audio!, pending);
    })
    .catch(() => audio?.pause())
    .finally(() => (loading = false));
});
