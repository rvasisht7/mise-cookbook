/** Shrinks a photo to at most `max` px on the long side and returns base64 JPEG (no data: prefix). */
export async function photoToBase64(file: File, max = 1280, quality = 0.82): Promise<{ base64: string; url: string }> {
  const url = URL.createObjectURL(file);
  const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Couldn’t read that photo.'));
    im.src = url;
  });
  const scale = Math.min(1, max / Math.max(imgEl.naturalWidth, imgEl.naturalHeight));
  const w = Math.round(imgEl.naturalWidth * scale);
  const h = Math.round(imgEl.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(imgEl, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return { base64: dataUrl.split(',')[1], url };
}
