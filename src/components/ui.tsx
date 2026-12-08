import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { publicUrl } from '../lib/supabase';
import { displayName, useApp } from '../lib/app';
import type { MiniProfile } from '../lib/types';
import { IconBack } from './Icons';

const TINTS = [
  ['#F6E2C4', '#E0533A'], ['#DCE1F4', '#2C3E9E'], ['#E6DDF5', '#B7A8E8'],
  ['#DDEBDF', '#8DB596'], ['#F7DCD5', '#F0B43C'], ['#E3E1DA', '#15161A']
];
function tint(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

export function Avatar({ p, size = 40, radius }: { p?: Pick<MiniProfile, 'id' | 'username' | 'display_name' | 'avatar_url'> | null; size?: number; radius?: number }) {
  const [bg, dot] = tint(p?.id ?? 'x');
  const url = publicUrl('avatars', p?.avatar_url);
  const r = radius ?? Math.round(size * 0.3);
  const d = Math.round(size * 0.5);
  return (
    <span className="avatar" style={{ width: size, height: size, borderRadius: r, background: bg, fontSize: Math.round(size * 0.38) }}>
      <span className="avatar-dot" style={{ width: d, height: d, right: -d / 2, top: -d / 2, background: dot }} />
      <span style={{ position: 'relative' }}>{displayName(p).charAt(0).toUpperCase()}</span>
      {url && <img src={url} alt="" />}
    </span>
  );
}

export function GroupAvatar({ name, size = 46 }: { name: string; size?: number }) {
  const d = Math.round(size * 0.5);
  return (
    <span className="avatar" style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), background: '#DCE1F4', fontSize: Math.round(size * 0.38) }}>
      <span className="avatar-dot" style={{ width: d, height: d, right: -d / 2, top: -d / 2, background: '#F0B43C' }} />
      <span style={{ position: 'relative' }}>{(name || 'G').charAt(0).toUpperCase()}</span>
    </span>
  );
}

export function BackHeader({ title, right, onBack }: { title?: ReactNode; right?: ReactNode; onBack?: () => void }) {
  const nav = useNavigate();
  const { t } = useApp();
  return (
    <header className="bar">
      <button className="sq" aria-label={t.back} onClick={() => (onBack ? onBack() : nav(-1))}><IconBack /></button>
      <h1 className="bar-title">{title}</h1>
      {right}
    </header>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Toggle({ on, label, desc, onChange }: { on: boolean; label: string; desc?: string; onChange: (v: boolean) => void }) {
  return (
    <button className="toggle-row" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="col"><span className="toggle-label">{label}</span>{desc && <span className="muted small">{desc}</span>}</span>
      <span className={'switch' + (on ? ' on' : '')}><span /></span>
    </button>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return htmlFor ? <label className="label" htmlFor={htmlFor}>{children}</label> : <span className="label">{children}</span>;
}

export function Toast() {
  const { toastText } = useApp();
  if (!toastText) return null;
  return <div className="toast" role="status">{toastText}</div>;
}

export function Spinner() {
  const { t } = useApp();
  return <p className="muted center pad">{t.loading}</p>;
}
