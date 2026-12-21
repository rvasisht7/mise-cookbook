import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AiSetupNote, BackHeader, Icon, MacroGrid } from '../components/ui';
import { aiReady, importFrom, importFromLink, linkImportAvailable } from '../lib/claude';
import { recipeMacros } from '../lib/core';
import { photoToBase64 } from '../lib/image';
import { useStore } from '../lib/store';
import { videoFrames } from '../lib/video';
import type { Recipe } from '../types';

type Media = { kind: 'photos' | 'video'; frames: string[]; previews: string[]; label: string };

export default function Import() {
  const loc = useLocation();
  const shared = new URLSearchParams(loc.search).get('url') ?? new URLSearchParams(loc.hash.split('?')[1] ?? '').get('url') ?? '';
  const [url, setUrl] = useState(shared);
  const [text, setText] = useState('');
  const [media, setMedia] = useState<Media | null>(null);
  const [busy, setBusy] = useState<string>('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Recipe | null>(null);
  const photosRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const s = useStore();
  const nav = useNavigate();
  const ready = aiReady();

  const run = async (what: 'link' | 'media' | 'text') => {
    setError('');
    try {
      if (what === 'link') {
        setBusy(/instagram|tiktok|youtu|facebook|pin/i.test(url) ? 'Reading the post…' : 'Reading the page…');
        setDraft(await importFromLink(url.trim()));
      } else if (what === 'media' && media) {
        setBusy(`Watching the ${media.kind === 'video' ? 'video' : 'screenshots'}…`);
        setDraft(await importFrom({ images: media.frames, text: [url && `Link: ${url}`, text && `Caption or notes: ${text}`].filter(Boolean).join('\n'), sourceNote: url || (media.kind === 'video' ? 'a screen recording' : 'screenshots'), social: true }));
      } else {
        setBusy('Reading the recipe…');
        setDraft(await importFrom({ text, sourceNote: url || undefined }));
      }
    } catch (e) { setError((e as Error).message); }
    setBusy('');
  };

  // opened from a share shortcut with ?url=…: start right away
  useEffect(() => {
    if (shared && ready && linkImportAvailable()) run('link');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setError('');
    const list = [...files].slice(0, 8);
    const out = await Promise.all(list.map((f) => photoToBase64(f, 1024, 0.78)));
    setMedia({ kind: 'photos', frames: out.map((o) => o.base64), previews: out.map((o) => o.url), label: `${out.length} screenshot${out.length === 1 ? '' : 's'}` });
  };
  const pickVideo = async (file: File | undefined) => {
    if (!file) return;
    setError(''); setBusy('Pulling frames from the video…');
    try {
      const frames = await videoFrames(file, 6);
      setMedia({ kind: 'video', frames, previews: frames.map((f) => `data:image/jpeg;base64,${f}`), label: `${frames.length} frames from your video` });
    } catch (e) { setError((e as Error).message); }
    setBusy('');
  };

  if (draft) {
    const m = recipeMacros(draft);
    const unknown = draft.ingredients.filter((l) => l.custom).length;
    return (
      <div className="screen no-tabs">
        <BackHeader title={draft.name} sub={`${draft.cuisine} · ${draft.course} · ${draft.servings} servings · ${draft.timeMin} min`} />
        {draft.source === 'ai' && (
          <div className="banner amber small"><b>Claude filled in the recipe</b>The post didn’t list ingredients and amounts, so Claude wrote them from what it showed. Give it a read before you cook.</div>
        )}
        <div className="card">
          <div className="xs muted" style={{ marginBottom: -6 }}>Per serving</div>
          <MacroGrid m={m} />
          {unknown > 0 && <div className="xs muted">{unknown} ingredient{unknown === 1 ? '' : 's'} didn’t match the nutrition table, so their nutrition is an AI estimate.</div>}
          <div className="small">Needs: {draft.equipment.join(', ') || 'no cooking'}</div>
        </div>
        <div className="card">
          <h2 className="h2">Ingredients</h2>
          {draft.ingredients.map((l, i) => <div key={i} className="small">• {l.text}{l.custom ? <span className="muted"> (estimate)</span> : null}</div>)}
        </div>
        <div className="card">
          <h2 className="h2">Steps</h2>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="col small">{draft.steps.map((st, i) => <li key={i}><b>{st.title}.</b> {st.text}</li>)}</ol>
        </div>
        <div className="bottom-bar">
          <button className="btn" onClick={() => setDraft(null)}>Back</button>
          <button className="btn primary" onClick={() => { s.set({ myRecipes: [...s.myRecipes, draft], saved: s.saved.includes(draft.id) ? s.saved : [draft.id, ...s.saved] }); nav(`/recipe/${draft.id}`); }}>Save to Cookbook</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen no-tabs">
      <BackHeader title="Add a recipe" />
      {!ready && <AiSetupNote />}

      <section className="card">
        <h2 className="h2">From a link</h2>
        <div className="small muted">A recipe website, or an Instagram, TikTok or YouTube post. If the post doesn’t list the ingredients, Claude writes the recipe from what it shows.</div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (url.trim()) run('link'); }}>
          <input className="input grow" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a link" aria-label="Recipe link" />
          <button className="btn dark" disabled={!ready || !url.trim() || !!busy || !linkImportAvailable()}>Import</button>
        </form>
        {!linkImportAvailable() && <div className="xs muted">Link import needs the Opus server (see the setup guide). Screenshots and pasted text work now.</div>}
      </section>

      <section className="card">
        <h2 className="h2">From the reel itself</h2>
        <div className="small muted">If the link doesn’t work (private posts, or the caption has no recipe), use screenshots of the steps or a screen recording of the reel. The video’s sound isn’t used, so add any spoken amounts as a note.</div>
        <div className="grid2">
          <button className="btn" onClick={() => photosRef.current?.click()} disabled={!ready}><Icon name="camera" size={18} /> Screenshots</button>
          <button className="btn" onClick={() => videoRef.current?.click()} disabled={!ready}><Icon name="discover" size={18} /> Screen recording</button>
        </div>
        <input ref={photosRef} type="file" accept="image/*" multiple className="sr-only" aria-label="Choose screenshots" onChange={(e) => { pickPhotos(e.target.files); e.target.value = ''; }} />
        <input ref={videoRef} type="file" accept="video/*" className="sr-only" aria-label="Choose a video" onChange={(e) => { pickVideo(e.target.files?.[0]); e.target.value = ''; }} />
        {media && (
          <>
            <div className="row" style={{ gap: 6, overflowX: 'auto' }}>
              {media.previews.map((p, i) => <img key={i} src={p} alt={`Frame ${i + 1}`} style={{ width: 64, height: 96, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }} />)}
            </div>
            <div className="xs muted">{media.label}</div>
            <textarea className="input" style={{ minHeight: 70 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Optional: paste the caption, or note amounts said out loud" aria-label="Caption or notes" />
            <button className="btn primary" disabled={!!busy} onClick={() => run('media')}>Make the recipe</button>
          </>
        )}
      </section>

      {!media && (
        <section className="card">
          <h2 className="h2">Paste text</h2>
          <textarea className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="A recipe, a caption, or rough notes like “mom’s dal: 1 cup lentils, onion, garlic…”" style={{ minHeight: 140 }} aria-label="Recipe text" />
          <button className="btn dark" disabled={!ready || text.trim().length < 20 || !!busy} onClick={() => run('text')}>Turn into a recipe</button>
        </section>
      )}

      {busy && <div className="card row"><span className="spinner dark" /><span className="small">{busy}</span></div>}
      {error && <div className="banner red small">{error}</div>}
    </div>
  );
}
