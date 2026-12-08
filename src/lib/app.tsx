import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { dictionaries, type Dict, type Lang } from './i18n';
import type { MiniProfile, Profile } from './types';

interface AppState {
  session: Session | null;
  me: Profile | null;
  ready: boolean;
  lang: Lang;
  t: Dict;
  setLang: (l: Lang) => void;
  refreshMe: () => Promise<void>;
  unreadChats: number;
  unreadNotifs: number;
  refreshCounts: () => Promise<void>;
  profiles: (ids: string[]) => Promise<Record<string, MiniProfile>>;
  toast: (text: string) => void;
  toastText: string | null;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
}

const LANG_KEY = 'hejo.lang';
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'sr' || saved === 'en') return saved;
  } catch { /* prazno */ }
  return navigator.language?.toLowerCase().startsWith('sr') ? 'sr' : 'en';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [unreadChats, setUnreadChats] = useState(0);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [toastText, setToastText] = useState<string | null>(null);
  const cache = useRef<Record<string, MiniProfile>>({});
  const toastTimer = useRef<number | undefined>(undefined);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(LANG_KEY, l); } catch { /* prazno */ }
    document.documentElement.lang = l;
  }, []);

  const refreshMe = useCallback(async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) { setMe(null); return; }
    const { data } = await supabase.from('profiles').select('*').eq('id', u.user.id).single();
    if (data) {
      setMe(data as Profile);
      cache.current[data.id] = data as Profile;
    }
  }, []);

  const refreshCounts = useCallback(async () => {
    const { data: convs } = await supabase.rpc('my_conversations');
    setUnreadChats(((convs as { unread: number }[] | null) ?? []).filter((c) => c.unread > 0).length);
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false);
    setUnreadNotifs(count ?? 0);
  }, []);

  const profiles = useCallback(async (ids: string[]) => {
    const missing = [...new Set(ids)].filter((id) => id && !cache.current[id]);
    if (missing.length) {
      const { data } = await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', missing);
      for (const p of (data as MiniProfile[] | null) ?? []) cache.current[p.id] = p;
    }
    const out: Record<string, MiniProfile> = {};
    for (const id of ids) if (cache.current[id]) out[id] = cache.current[id];
    return out;
  }, []);

  const toast = useCallback((text: string) => {
    setToastText(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastText(null), 2600);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setMe(null); return; }
    refreshMe();
    refreshCounts();
    const ch = supabase
      .channel('counts-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${session.user.id}` }, () => refreshCounts())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => refreshCounts())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [session, refreshMe, refreshCounts]);

  // Jezik iz profila ima prednost kad se korisnik prijavi.
  useEffect(() => { if (me?.lang && me.lang !== lang) setLang(me.lang); }, [me?.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<AppState>(() => ({
    session, me, ready, lang, t: dictionaries[lang], setLang, refreshMe,
    unreadChats, unreadNotifs, refreshCounts, profiles, toast, toastText
  }), [session, me, ready, lang, setLang, refreshMe, unreadChats, unreadNotifs, refreshCounts, profiles, toast, toastText]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function displayName(p: Pick<MiniProfile, 'display_name' | 'username'> | undefined | null): string {
  if (!p) return '…';
  return p.display_name?.trim() || p.username;
}
