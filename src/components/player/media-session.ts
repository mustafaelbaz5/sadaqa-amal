// عنوان المقطع وأزرار شاشة القفل والسماعة.
type Actions = Partial<Record<MediaSessionAction, MediaSessionActionHandler>>;

const supported = () => 'mediaSession' in navigator;

export function setActions(actions: Actions): void {
  if (!supported()) return;
  for (const [name, handler] of Object.entries(actions)) {
    try {
      navigator.mediaSession.setActionHandler(name as MediaSessionAction, handler);
    } catch {
      // المتصفح لا يعرف هذا الزر
    }
  }
}

export function setTrack(title: string, artist: string): void {
  if (!supported()) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: 'صدقة جارية' });
}

export function clearTrack(): void {
  if (supported()) navigator.mediaSession.metadata = null;
}

export function setPosition(audio: HTMLAudioElement): void {
  if (!supported() || !Number.isFinite(audio.duration)) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: audio.duration,
      position: Math.min(audio.currentTime, audio.duration),
      playbackRate: audio.playbackRate,
    });
  } catch {
    // قيم غير مقبولة أثناء تبديل الملف
  }
}
