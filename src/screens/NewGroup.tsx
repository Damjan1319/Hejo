import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { myFriendIds } from '../lib/posts';
import { supabase } from '../lib/supabase';
import type { MiniProfile } from '../lib/types';
import { IconCheck, IconSearch } from '../components/Icons';
import { Avatar, Label } from '../components/ui';

export default function NewGroup() {
  const { me, t, toast, profiles } = useApp();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const [list, setList] = useState<MiniProfile[]>([]);
  const [sel, setSel] = useState<Record<string, MiniProfile>>({});
  const [busy, setBusy] = useState(false);

  // Bez pretrage: prikaži ljude koje si dodao/la.
  useEffect(() => {
    if (!me) return;
    const term = q.trim().replace(/[%_,()]/g, '');
    const id = window.setTimeout(async () => {
      if (!term) {
        const ids = await myFriendIds(me.id);
        setList(Object.values(await profiles(ids)));
        return;
      }
      const { data } = await supabase.from('profiles').select('id, username, display_name, avatar_url')
        .or(`username.ilike.${term}%,display_name.ilike.${term}%`).neq('id', me.id).limit(20);
      setList((data as MiniProfile[]) ?? []);
    }, 250);
    return () => window.clearTimeout(id);
  }, [q, me, profiles]);

  const count = Object.keys(sel).length;
  const ok = name.trim() && count > 0 && !busy;
  const toggle = (p: MiniProfile) => setSel((s) => { const n = { ...s }; if (n[p.id]) delete n[p.id]; else n[p.id] = p; return n; });
  const create = async () => {
    if (!ok) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('create_group', { group_name: name.trim(), member_ids: Object.keys(sel) });
    setBusy(false);
    if (error || !data) return toast(t.error);
    nav(`/poruke/${data}`, { replace: true });
  };
  const shown = [...Object.values(sel).filter((p) => !list.some((x) => x.id === p.id)), ...list];

  return (
    <>
      <header className="bar">
        <button className="linkish muted" onClick={() => nav(-1)}>{t.cancel}</button>
        <h1 className="bar-title center">{t.newGroup}</h1>
        <button className="btn primary" disabled={!ok} onClick={create}>{t.create}</button>
      </header>
      <div className="scroll no-tabs">
        <div className="field">
          <Label htmlFor="g-ime">{t.groupName}</Label>
          <input id="g-ime" className="input" maxLength={40} value={name} placeholder={t.groupNamePh} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="row between"><span className="label">{t.chooseMembers}</span><span className="muted small">{count} {t.selected}</span></div>
        <div className="search">
          <IconSearch size={18} />
          <label className="sr" htmlFor="g-trazi">{t.searchPeople}</label>
          <input id="g-trazi" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPeople} autoComplete="off" />
        </div>
        {shown.length > 0 && <div className="card list">
          {shown.map((p) => (
            <button key={p.id} className="list-row" role="checkbox" aria-checked={Boolean(sel[p.id])} onClick={() => toggle(p)}>
              <Avatar p={p} size={40} />
              <span className="col grow"><span className="strong">{displayName(p)}</span><span className="muted small">@{p.username}</span></span>
              <span className={'check' + (sel[p.id] ? ' on' : '')}>{sel[p.id] && <IconCheck size={14} />}</span>
            </button>
          ))}
        </div>}
        <p className="muted small">{t.inviteNote}</p>
      </div>
    </>
  );
}
