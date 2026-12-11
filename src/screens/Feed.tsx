import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { fetchFeed, startOfToday } from '../lib/posts';
import { supabase } from '../lib/supabase';
import type { MiniProfile, Post } from '../lib/types';
import { IconBell, IconDown, IconSearch, Logo } from '../components/Icons';
import { PostCard } from '../components/PostCard';
import { Avatar, Spinner } from '../components/ui';
import { QuietDay } from '../components/QuietDay';

const PAGE = 20;

// Feed se pamti dok je aplikacija otvorena: povratak na Feed je trenutan, a nove objave stižu u pozadini.
const cache: { meId: string | null; today: Post[] | null } = { meId: null, today: null };

export default function Feed() {
  const { me, t, unreadNotifs } = useApp();
  const nav = useNavigate();
  const [today, setTodayState] = useState<Post[] | null>(() => (cache.meId === me?.id ? cache.today : null));
  const setToday = (v: Post[] | null | ((x: Post[] | null) => Post[] | null)) =>
    setTodayState((prev) => {
      const next = typeof v === 'function' ? v(prev) : v;
      cache.meId = me?.id ?? null;
      cache.today = next;
      return next;
    });
  const [older, setOlder] = useState<Post[]>([]);
  const [olderOpen, setOlderOpen] = useState(false);
  const [noMore, setNoMore] = useState(false);
  const [loadingOld, setLoadingOld] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<MiniProfile[] | null>(null);
  const [peek, setPeek] = useState<Post[] | null>(null);

  // Kad je danas prazno: ko se od tvojih javljao ranije.
  useEffect(() => {
    if (!me || today?.length !== 0 || peek) return;
    fetchFeed(me.id, { before: startOfToday(), limit: 8 }).then((v) => setPeek(v.filter((p) => p.author_id !== me.id))).catch(() => setPeek([]));
  }, [me, today, peek]);

  useEffect(() => {
    if (!me) return;
    fetchFeed(me.id, { since: startOfToday() }).then((v) => setToday(v)).catch(() => setToday((x) => x ?? []));
  }, [me]);

  useEffect(() => {
    const term = q.trim().replace(/[%_,()]/g, '');
    if (!term) { setResults(null); return; }
    const id = window.setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('id, username, display_name, avatar_url')
        .or(`username.ilike.${term}%,display_name.ilike.${term}%`).neq('id', me!.id).limit(15);
      setResults((data as MiniProfile[]) ?? []);
    }, 250);
    return () => window.clearTimeout(id);
  }, [q, me]);

  const loadOlder = async () => {
    if (!me || loadingOld) return;
    setOlderOpen(true);
    setLoadingOld(true);
    const before = older.length ? older[older.length - 1].created_at : startOfToday();
    const rows = await fetchFeed(me.id, { before, limit: PAGE }).catch(() => []);
    setOlder((o) => [...o, ...rows]);
    if (rows.length < PAGE) setNoMore(true);
    setLoadingOld(false);
  };

  const update = (list: 'today' | 'older') => (p: Post) => {
    const swap = (xs: Post[]) => xs.map((x) => (x.id === p.id ? p : x));
    if (list === 'today') setToday((xs) => swap(xs ?? []));
    else setOlder((xs) => swap(xs));
  };
  const removed = (id: string) => { setToday((xs) => (xs ?? []).filter((x) => x.id !== id)); setOlder((xs) => xs.filter((x) => x.id !== id)); };

  return (
    <>
      <header className="bar big mobile-only">
        <div className="row gap8"><Logo /><span className="wordmark">hejo</span></div>
        <button className="sq rel" aria-label={t.notifications} onClick={() => nav('/obavestenja')}>
          <IconBell />
          {unreadNotifs > 0 && <span className="badge">{unreadNotifs}</span>}
        </button>
      </header>
      <div className="scroll">
        <h1 className="h-title desktop-only">{t.feed}</h1>
        <div className="search">
          <IconSearch size={18} />
          <label className="sr" htmlFor="ljudi">{t.findPh}</label>
          <input id="ljudi" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.findPh} autoComplete="off" />
        </div>
        {results && (
          <div className="card list">
            {results.map((p) => (
              <button key={p.id} className="list-row" onClick={() => nav(`/u/${p.username}`)}>
                <Avatar p={p} size={40} />
                <span className="col"><span className="strong">{displayName(p)}</span><span className="muted small">@{p.username}</span></span>
              </button>
            ))}
            {results.length === 0 && <p className="muted pad">{t.noOne}</p>}
          </div>
        )}
        <p className="label">{t.today}</p>
        {today === null && <Spinner />}
        {today?.length === 0 && (
          <QuietDay earlier={peek} onEarlier={() => { if (!olderOpen) loadOlder(); window.setTimeout(() => document.getElementById('ranije')?.scrollIntoView({ behavior: 'smooth' }), 50); }}
            onFind={() => document.getElementById('ljudi')?.focus()} />
        )}
        {today?.map((p, i) => <PostCard key={p.id} post={p} onChange={update('today')} onDeleted={removed} priority={i === 0} />)}
        <div className="divider"><span />{t.allToday}<span /></div>
        {!olderOpen && <button className="btn pill center-self" onClick={loadOlder}><IconDown size={16} />{t.loadEarlier}</button>}
        {olderOpen && (
          <>
            <p className="label" id="ranije">{t.earlier}</p>
            {older.map((p) => <PostCard key={p.id} post={p} onChange={update('older')} onDeleted={removed} />)}
            {loadingOld && <Spinner />}
            {!loadingOld && !noMore && <button className="btn pill center-self" onClick={loadOlder}><IconDown size={16} />{t.loadEarlier}</button>}
            {noMore && <p className="muted center small">{t.noMore}</p>}
          </>
        )}
      </div>
    </>
  );
}
