import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui';

type Controls = { stop: () => void };

async function reader() {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

/** Reads a barcode from a still photo (fallback when the live camera isn't available). */
export async function decodeBarcodeImage(url: string): Promise<string> {
  const r = await reader();
  const result = await r.decodeFromImageUrl(url);
  return result.getText();
}

/** Live camera barcode scanner with photo and typing fallbacks. */
export function BarcodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const photo = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'starting' | 'live' | 'nocamera'>('starting');
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    let controls: Controls | undefined;
    let done = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
        const r = await reader();
        controls = await r.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (result, _e, c) => {
          if (result && !done) { done = true; c.stop(); navigator.vibrate?.(60); onCode(result.getText()); }
        });
        if (done) controls.stop(); else setStatus('live');
      } catch {
        setStatus('nocamera');
      }
    })();
    return () => { done = true; controls?.stop(); };
  }, [onCode]);

  const fromPhoto = async (f: File | undefined) => {
    if (!f) return;
    setErr('');
    const url = URL.createObjectURL(f);
    try { onCode(await decodeBarcodeImage(url)); } catch { setErr('Couldn’t find a barcode in that photo. Get closer, fill the frame with the barcode, or type the number.'); }
    finally { URL.revokeObjectURL(url); }
  };

  return (
    <div className="col">
      {status !== 'nocamera' ? (
        <div style={{ position: 'relative', borderRadius: 20, overflow: 'hidden', background: '#111', aspectRatio: '4 / 3' }}>
          <video ref={video} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div aria-hidden="true" style={{ position: 'absolute', left: '12%', right: '12%', top: '38%', height: '24%', border: '3px solid rgba(255,255,255,.9)', borderRadius: 14, boxShadow: '0 0 0 999px rgba(0,0,0,.25)' }} />
          <div style={{ position: 'absolute', bottom: 10, left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: 13, fontWeight: 600 }}>
            {status === 'starting' ? 'Starting camera…' : 'Point at the barcode'}
          </div>
        </div>
      ) : (
        <div className="banner amber small">The live camera isn’t available here. Take a photo of the barcode, or type its number.</div>
      )}
      <button className="btn" onClick={() => photo.current?.click()}><Icon name="camera" size={18} /> Photo of the barcode</button>
      <input ref={photo} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Photo of a barcode" onChange={(e) => { fromPhoto(e.target.files?.[0]); e.target.value = ''; }} />
      {err && <div className="small tone-red">{err}</div>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) onCode(typed.replace(/\D/g, '')); }}>
        <input className="input grow" inputMode="numeric" placeholder="Or type the number under the barcode" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Barcode number" />
        <button className="btn dark" disabled={typed.replace(/\D/g, '').length < 6}>Look up</button>
      </form>
    </div>
  );
}
