import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { clock } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { ConversationRow, MiniProfile } from '../lib/types';
import { IconGroup, IconSearch } from '../components/Icons';
import { Avatar, GroupAvatar, Spinner } from '../components/ui';

export default function Chats() {
  const { me, t, lang, profiles } = useApp();
  const nav = useNavigate();
  const { id: activeId } = useParams();
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [people, setPeople] = useState<Record<string, MiniProfile>>({});
  const [q, setQ] = useState('');
  const [found, setFound] = useState<MiniProfile[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('my_conversations');
    const list = (data as ConversationRow[]) ?? [];
    setPeople(await profiles(list.flatMap((r) => [r.other_id, r.last_sender]).filter(Boolean) as string[]));
    setRows(list);
  }, [profiles]);

  useEffect(() => {
    load();
    const ch = supabase.channel('chats-list')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_members' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  useEffect(() => {
    const term = q.trim().replace(/[%_,()]/g, '');
    if (!term) { setFound([]); return; }
    const id = window.setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('id, username, display_name, avatar_url')
        .or(`username.ilike.${term}%,display_name.ilike.${term}%`).neq('id', me!.id).limit(10);
      setFound((data as MiniProfile[]) ?? []);
    }, 250);
    return () => window.clearTimeout(id);
  }, [q, me]);

  const title = (r: ConversationRow) => (r.is_group ? r.name : displayName(people[r.other_id ?? '']));
  const preview = (r: ConversationRow) => {
    if (!r.last_kind) return t.startChat;
    const who = r.last_sender === me?.id ? t.you + ': ' : r.is_group && r.last_sender ? displayName(people[r.last_sender]) + ': ' : '';
    const body = r.last_kind === 'image' ? t.photo : r.last_kind === 'poll' ? t.poll : r.last_body ?? '';
    return who + body;
  };
  const term = q.trim().toLowerCase();
  const visible = (rows ?? []).filter((r) => !term || title(r).toLowerCase().includes(term));
  const known = new Set((rows ?? []).map((r) => r.other_id));

  return (
    <>
      <header className="bar big">
        <h1 className="h-title">{t.messages}</h1>
        <button className="btn outline" onClick={() => nav('/poruke/nova-grupa')}><IconGroup size={18} />{t.newGroup}</button>
      </header>
      <div className="scroll">
        <div className="search">
          <IconSearch size={18} />
          <label className="sr" htmlFor="trazi">{t.writeAnyonePh}</label>
          <input id="trazi" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.writeAnyonePh} autoComplete="off" />
        </div>
        {rows === null && <Spinner />}
        {visible.map((r) => (
          <button key={r.id} className={'card thread-row' + (r.id === activeId ? ' active' : '')} aria-current={r.id === activeId ? 'page' : undefined} onClick={() => nav(`/poruke/${r.id}`)}>
            {r.is_group ? <GroupAvatar name={r.name} /> : <Avatar p={people[r.other_id ?? '']} size={46} />}
            <span className="col grow min0">
              <span className="row between gap8">
                <span className="strong ellipsis">{title(r)}{r.is_group && <span className="chip">{r.member_count}</span>}</span>
                <span className="muted small nowrap">{clock(r.last_message_at, lang)}</span>
              </span>
              <span className="row between gap8">
                <span className={'ellipsis ' + (r.unread ? 'strong' : 'muted')}>{preview(r)}</span>
                {r.unread > 0 && <span className="count">{r.unread}</span>}
              </span>
            </span>
          </button>
        ))}
        {found.filter((p) => !known.has(p.id)).map((p) => (
          <button key={p.id} className="card thread-row" onClick={() => nav(`/dm/${p.id}`)}>
            <Avatar p={p} size={46} />
            <span className="col grow"><span className="strong">{displayName(p)}</span><span className="accent-text small">{t.startChat}</span></span>
          </button>
        ))}
        <p className="muted small">{t.anyoneNote}</p>
      </div>
    </>
  );
}
