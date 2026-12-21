/**
 * Pulls evenly spaced still frames out of a video file (e.g. a screen recording of a reel),
 * so Claude can see the cooking steps. Audio isn't used.
 */
export async function videoFrames(file: File, count = 6, max = 768): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  const once = (ev: string, ms = 8000) => new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Couldn’t read that video. Try screenshots instead.')), ms);
    video.addEventListener(ev, () => { clearTimeout(t); resolve(); }, { once: true });
    video.addEventListener('error', () => { clearTimeout(t); reject(new Error('That video format isn’t supported. Try screenshots instead.')); }, { once: true });
  });
  try {
    video.load();
    await once('loadeddata');
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
    const scale = Math.min(1, max / Math.max(video.videoWidth || max, video.videoHeight || max));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((video.videoWidth || max) * scale);
    canvas.height = Math.round((video.videoHeight || max) * scale);
    const ctx = canvas.getContext('2d')!;
    const frames: string[] = [];
    for (let i = 0; i < count; i++) {
      video.currentTime = Math.min(duration - 0.05, duration * (0.08 + (0.84 * i) / Math.max(1, count - 1)));
      await once('seeked');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.72).split(',')[1]);
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}
