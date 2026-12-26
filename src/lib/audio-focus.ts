// مصدر صوت واحد في المرة (docs/02 OQ-10): من يبدأ يعلن، والباقي يتوقف.
export type AudioOwner = 'player' | 'ayah' | 'radio';

const EVENT = 'sa:audio';

export const claimAudio = (owner: AudioOwner): void => void document.dispatchEvent(new CustomEvent(EVENT, { detail: owner }));

export function onAudioClaimed(owner: AudioOwner, stop: () => void, signal?: AbortSignal): void {
  document.addEventListener(EVENT, (event) => (event as CustomEvent<AudioOwner>).detail !== owner && stop(), { signal });
}
