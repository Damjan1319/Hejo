import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Dict } from '../lib/i18n';

export type HState = 'empty' | 'bad' | 'checking' | 'taken' | 'free' | 'same' | 'offline';
const RX = /^[a-z0-9._]{3,20}$/;

/** Proverava korisničko ime dok korisnik kuca (sa malim zakašnjenjem). */
export function useUsernameCheck(value: string, active = true, current?: string) {
  const [state, setState] = useState<HState>('empty');

  useEffect(() => {
    if (!active) return;
    if (!value) return setState('empty');
    if (current && value === current) return setState('same');
    if (!RX.test(value)) return setState('bad');
    setState('checking');
    const id = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc('username_available', { u: value });
      if (error) console.error('username_available', error);
      setState(error ? 'offline' : data ? 'free' : 'taken');
    }, 350);
    return () => window.clearTimeout(id);
  }, [value, active, current]);

  const cls = state === 'free' ? 'ok' : state === 'taken' || state === 'bad' || state === 'offline' ? 'bad' : '';
  const msg = (t: Dict) =>
    state === 'free' ? '✓ ' + t.hFree : state === 'taken' ? t.hTaken : state === 'bad' ? t.hRules : state === 'offline' ? t.hOffline : state === 'checking' ? '…' : t.hInfo;
  return { state, cls, msg, ok: state === 'free' || state === 'same' };
}
