import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { photoToBase64 } from '../lib/image';
import { useStore } from '../lib/store';
import type { Macros } from '../types';

// ---------- icons (stroke SVG, inherit currentColor) ----------
const paths: Record<string, ReactNode> = {
  discover: <><rect x="5" y="3" width="14" height="18" rx="3" /><path d="M9 8h6" /></>,
  fridge: <><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M6 10h12M9 6v2M9 13v3" /></>,
  cart: <><path d="M3 4h2l2.4 11h10.2L20 8H6.2" /><circle cx="9" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /></>,
  book: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5" /></>,
  track: <path d="M3 12h4l3-7 4 14 3-7h4" />,
  back: <path d="M15 6l-6 6 6 6" />,
  next: <path d="M9 6l6 6-6 6" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>,
  cap: <><path d="M2 7l10-4 10 4-10 4z" /><path d="M6 9v5c0 2 3 3 6 3s6-1 6-3V9" /></>,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  check: <path d="M5 12l5 5 9-10" />,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  star: <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  search: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  barcode: <><path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12" /><path d="M2 4h3M19 4h3M2 20h3M19 20h3" strokeWidth={1.5} /></>,
  store: <><path d="M4 9l1.5-5h13L20 9" /><path d="M4 9v11h16V9" /><path d="M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3" /><path d="M10 20v-5h4v5" /></>,
  pencil: <><path d="M16 4l4 4L8 20H4v-4z" /><path d="M13 7l4 4" /></>
};

export function Icon({ name, size = 22, stroke = 2, fill = 'none', color }: { name: keyof typeof paths | string; size?: number; stroke?: number; fill?: string; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color ?? 'currentColor'} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

// ---------- tab bar ----------
export function TabBar() {
  const groceryCount = useStore((s) => s.grocery.filter((g) => !g.checked).length);
  const tabs = [
    { to: '/', label: 'Discover', icon: 'discover', end: true },
    { to: '/fridge', label: 'Fridge', icon: 'fridge' },
    { to: '/grocery', label: 'Grocery', icon: 'cart', badge: groceryCount },
    { to: '/cookbook', label: 'Cookbook', icon: 'book' },
    { to: '/track', label: 'Track', icon: 'track' }
  ];
  return (
    <nav className="tabbar" aria-label="Main">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon name={t.icon} />
          {t.label}
          {t.badge ? <span className="badge">{t.badge}</span> : null}
        </NavLink>
      ))}
    </nav>
  );
}

export function BackHeader({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="row">
      <button className="icon-btn" aria-label="Back" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}>
        <Icon name="back" size={20} stroke={2.2} />
      </button>
      <div className="grow">
        {sub && <div className="xs muted" style={{ fontWeight: 500 }}>{sub}</div>}
        <h1 className="h1" style={{ fontSize: 24 }}>{title}</h1>
      </div>
      {right}
    </div>
  );
}

// ---------- sheet (bottom modal) ----------
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        {title && (
          <div className="between">
            <h2 className="h2" style={{ fontSize: 20 }}>{title}</h2>
            <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

// ---------- photo capture ----------
export function PhotoButton({ label, onPhoto, className = 'btn dark block', disabled }: { label: ReactNode; onPhoto: (base64: string, url: string) => void; className?: string; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => ref.current?.click()}>{label}</button>
      <input
        ref={ref} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Take a photo"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try { const { base64, url } = await photoToBase64(f); setErr(''); onPhoto(base64, url); } catch (x) { setErr((x as Error).message); }
        }}
      />
      {err && <div className="xs tone-red">{err}</div>}
    </>
  );
}

export function AiSetupNote() {
  return (
    <div className="banner blue small">
      <b>Connect Claude to use the camera features</b>
      <span>Add your Claude API key in Settings. It stays on this phone.</span>
      <NavLink to="/settings" className="btn sm dark" style={{ alignSelf: 'flex-start' }}>Open Settings</NavLink>
    </div>
  );
}

// ---------- bits ----------
export function MacroGrid({ m, suffix = '' }: { m: Macros; suffix?: string }) {
  return (
    <div className="grid4">
      <div className="macro-cell mc-k"><b>{Math.round(m.kcal)}</b><span>kcal{suffix}</span></div>
      <div className="macro-cell mc-p"><b>{Math.round(m.p)}g</b><span>protein</span></div>
      <div className="macro-cell mc-c"><b>{Math.round(m.c)}g</b><span>carbs</span></div>
      <div className="macro-cell mc-f"><b>{Math.round(m.f)}g</b><span>fat</span></div>
    </div>
  );
}

export function Bar({ pct, color }: { pct: number; color?: string }) {
  return <div className="bar"><div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} /></div>;
}

export function Toast({ msg, onDone }: { msg: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2600); return () => clearTimeout(t); }, [msg, onDone]);
  return <div className="toast" role="status">{msg}</div>;
}

export function useToast() {
  const [msg, setMsg] = useState('');
  const node = msg ? <Toast msg={msg} onDone={() => setMsg('')} /> : null;
  return [node, setMsg] as const;
}

export function Thumb({ color, name }: { color: string; name: string }) {
  return <div className="thumb" style={{ background: color }} aria-hidden="true">{name.charAt(0)}</div>;
}

/** Read-only stars; supports halves (e.g. a 4.5 average). */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="row" style={{ gap: 1 }} role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} style={{ position: 'relative', width: size, height: size, display: 'inline-block' }}>
            <Icon name="star" size={size} stroke={1.6} color="#D9A23B" />
            {fill > 0 && <span style={{ position: 'absolute', inset: 0, width: `${fill * 100}%`, overflow: 'hidden' }}><Icon name="star" size={size} stroke={1.6} color="#D9A23B" fill="#F2B544" /></span>}
          </span>
        );
      })}
    </span>
  );
}

/** Tap-to-rate stars. */
export function StarInput({ value, onChange, size = 30 }: { value?: number; onChange: (n: number) => void; size?: number }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} className="icon-btn" style={{ borderRadius: 12, width: size + 18, height: size + 18 }} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={(value ?? 0) >= n} onClick={() => onChange(n)}>
          <Icon name="star" size={size - 6} stroke={1.8} color="var(--amber)" fill={n <= (value ?? 0) ? '#F2B544' : 'none'} />
        </button>
      ))}
    </div>
  );
}
