import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { backgroundFor, BACKGROUNDS } from '../lib/chat';
import { clock } from '../lib/i18n';
import { IMAGE_ACCEPT, prepareImage, preparePhotoSet, randomName } from '../lib/image';
import { uploadPhotoSet } from '../lib/upload';
import { chatImageUrl, supabase, variant } from '../lib/supabase';
import type { Message, MiniProfile } from '../lib/types';
import { IconBack, IconCamera, IconDots, IconImage, IconPlus, IconPoll, IconSend } from '../components/Icons';
import { Avatar, GroupAvatar, Spinner } from '../components/ui';

interface Conv { id: string; is_group: boolean; name: string }
interface Member { user_id: string; status: string; background: string | null }
type Votes = Record<string, { option_index: number; user_id: string }[]>;

function ChatImage({ path, className }: { path: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { chatImageUrl(variant(path, 'm')).then((u) => u ?? chatImageUrl(path)).then(setUrl); }, [path]);
  return url ? <img className={className} src={url} alt="" /> : <span className={className + ' img-wait'} />;
}

export default function Thread({ embedded = false }: { embedded?: boolean }) {
  const { id } = useParams();
  const { me, t, lang, toast, profiles, refreshCounts } = useApp();
  const nav = useNavigate();
  const [conv, setConv] = useState<Conv | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [people, setPeople] = useState<Record<string, MiniProfile>>({});
  const [msgs, setMsgs] = useState<Message[] | null>(null);
  const [votes, setVotes] = useState<Votes>({});
  const [text, setText] = useState('');
  const [panel, setPanel] = useState<'none' | 'attach' | 'poll' | 'bg'>('none');
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState(['', '']);
  const [menu, setMenu] = useState(false);
  const [bgUrl, setBgUrl] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const mine = members.find((m) => m.user_id === me?.id);
  const others = members.filter((m) => m.user_id !== me?.id && m.status === 'active');

  const loadVotes = useCallback(async (list: Message[]) => {
    const ids = list.filter((m) => m.kind === 'poll').map((m) => m.id);
    if (!ids.length) return setVotes({});
    const { data } = await supabase.from('poll_votes').select('message_id, option_index, user_id').in('message_id', ids);
    const v: Votes = {};
    for (const r of (data as { message_id: string; option_index: number; user_id: string }[]) ?? []) (v[r.message_id] ||= []).push(r);
    setVotes(v);
  }, []);

  const load = useCallback(async () => {
    if (!id) return;
    const [{ data: c }, { data: mem }, { data: m }] = await Promise.all([
      supabase.from('conversations').select('id, is_group, name').eq('id', id).maybeSingle(),
      supabase.from('conversation_members').select('user_id, status, background').eq('conversation_id', id),
      supabase.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: true }).limit(300)
    ]);
    if (!c) { nav('/poruke', { replace: true }); return; }
    setConv(c as Conv);
    const memList = (mem as Member[]) ?? [];
    setMembers(memList);
    setPeople(await profiles(memList.map((x) => x.user_id)));
    const list = (m as Message[]) ?? [];
    setMsgs(list);
    loadVotes(list);
    await supabase.rpc('mark_read', { conv: id });
    refreshCounts();
  }, [id, nav, profiles, loadVotes, refreshCounts]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!id) return;
    const ch = supabase.channel('thread-' + id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (payload) => {
        const m = payload.new as Message;
        setMsgs((xs) => (xs && !xs.some((x) => x.id === m.id) ? [...xs, m] : xs));
        supabase.rpc('mark_read', { conv: id }).then(() => refreshCounts());
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' }, () => setMsgs((xs) => { if (xs) loadVotes(xs); return xs; }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, loadVotes, refreshCounts]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs?.length]);

  const bg = mine?.background ?? 'none';
  useEffect(() => {
    if (bg.startsWith('img:')) chatImageUrl(bg.slice(4)).then(setBgUrl);
    else setBgUrl(null);
  }, [bg]);

  if (!me || !conv || msgs === null) return <><header className="bar"><button className="sq" aria-label={t.back} onClick={() => nav('/poruke')}><IconBack /></button></header><Spinner /></>;

  const insert = async (row: Partial<Message>) => {
    const { data, error } = await supabase.from('messages').insert({ conversation_id: conv.id, sender_id: me.id, ...row }).select('*').single();
    if (error) { toast(t.error); return; }
    setMsgs((xs) => (xs && !xs.some((x) => x.id === (data as Message).id) ? [...xs, data as Message] : xs));
  };
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    await insert({ kind: 'text', body });
  };
  const sendPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setPanel('none');
    if (!file) return;
    toast(t.processing);
    try {
      const path = await uploadPhotoSet('chat', conv.id, await preparePhotoSet(file));
      await insert({ kind: 'image', image_path: path });
    } catch { toast(t.photoError); }
  };
  const sendPoll = async () => {
    const question = pollQ.trim();
    const options = pollOpts.map((o) => o.trim()).filter(Boolean);
    if (!question || options.length < 2) return;
    await insert({ kind: 'poll', poll: { question, options } });
    setPollQ(''); setPollOpts(['', '']); setPanel('none');
  };
  const vote = async (m: Message, opt: number) => {
    const { error } = await supabase.rpc('vote_poll', { msg: m.id, opt });
    if (error) return toast(t.error);
    loadVotes(msgs);
  };
  const setBg = async (key: string) => {
    await supabase.rpc('set_chat_background', { conv: conv.id, bg: key });
    setMembers((ms) => ms.map((x) => (x.user_id === me.id ? { ...x, background: key } : x)));
  };
  const ownBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const blob = await prepareImage(file, 2048);
      const path = `${conv.id}/bg-${me.id.slice(0, 8)}-${randomName()}`;
      const { error } = await supabase.storage.from('chat').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (error) throw error;
      await setBg('img:' + path);
      setPanel('none');
    } catch { toast(t.photoError); }
  };
  const leave = async () => {
    setMenu(false);
    await supabase.rpc('leave_conversation', { conv: conv.id });
    nav('/poruke', { replace: true });
  };

  const other = !conv.is_group ? people[others[0]?.user_id ?? ''] : undefined;
  const preset = backgroundFor(bg.startsWith('img:') ? 'none' : bg);
  const bgStyle: React.CSSProperties = bgUrl ? { backgroundImage: `url("${bgUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: preset.css };
  const pollOk = pollQ.trim() && pollOpts.filter((o) => o.trim()).length >= 2;

  return (
    <div className="thread">
      <header className="bar line">
        {!embedded && <button className="sq" aria-label={t.back} onClick={() => nav('/poruke')}><IconBack /></button>}
        <button className="author grow min0" onClick={() => other && nav(`/u/${other.username}`)}>
          {conv.is_group ? <GroupAvatar name={conv.name} size={40} /> : <Avatar p={other} size={40} />}
          <span className="col min0">
            <span className="strong ellipsis">{conv.is_group ? conv.name : displayName(other)}</span>
            <span className="muted small ellipsis">
              {conv.is_group ? [...others.map((m) => displayName(people[m.user_id])), t.you].join(', ') : other ? '@' + other.username : ''}
            </span>
          </span>
        </button>
        <button className="sq" aria-label={t.chatBg} onClick={() => setPanel(panel === 'bg' ? 'none' : 'bg')}><IconImage /></button>
        {conv.is_group && (
          <div className="menu-wrap">
            <button className="sq" aria-label="Meni" onClick={() => setMenu(!menu)}><IconDots /></button>
            {menu && <div className="menu"><button onClick={leave}>{t.leaveGroup}</button></div>}
          </div>
        )}
      </header>

      <div className="messages" style={bgStyle}>
        {msgs.length === 0 && <p className="pill-note">{t.chatStart}</p>}
        {msgs.map((m) => {
          const own = m.sender_id === me.id;
          const sender = m.sender_id ? people[m.sender_id] : undefined;
          const v = votes[m.id] ?? [];
          return (
            <div key={m.id} className={'msg ' + (own ? 'own' : 'theirs')}>
              {conv.is_group && !own && <span className="pill-note small">{displayName(sender)}</span>}
              {m.kind === 'text' && <p className="bubble">{m.body}</p>}
              {m.kind === 'image' && m.image_path && <ChatImage path={m.image_path} className="msg-img" />}
              {m.kind === 'poll' && m.poll && (
                <div className="poll">
                  <span className="label row gap6"><IconPoll size={13} />{t.poll}</span>
                  <span className="strong">{m.poll.question}</span>
                  {m.poll.options.map((o, i) => {
                    const n = v.filter((x) => x.option_index === i).length;
                    const pct = v.length ? Math.round((n / v.length) * 100) : 0;
                    const mineVote = v.some((x) => x.user_id === me.id && x.option_index === i);
                    return (
                      <button key={i} className={'poll-opt' + (mineVote ? ' mine' : '')} aria-pressed={mineVote} onClick={() => vote(m, i)}>
                        <span className="poll-fill" style={{ width: pct + '%' }} />
                        <span className="poll-row"><span>{o}</span><span className="strong">{n}</span></span>
                      </button>
                    );
                  })}
                  <span className="muted small">{v.length} {t.votes}</span>
                </div>
              )}
              <span className="pill-note tiny">{clock(m.created_at, lang)}</span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {panel === 'poll' && (
        <div className="card pad14 col gap8 composer-card">
          <label className="label" htmlFor="p-q">{t.poll}</label>
          <input id="p-q" className="input strong" value={pollQ} maxLength={200} placeholder={t.pollQPh} onChange={(e) => setPollQ(e.target.value)} />
          {pollOpts.map((o, i) => (
            <input key={i} className="input" aria-label={`${t.option} ${i + 1}`} value={o} maxLength={80} placeholder={`${t.option} ${i + 1}`}
              onChange={(e) => setPollOpts((xs) => xs.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
          {pollOpts.length < 4 && <button className="btn soft small-btn" onClick={() => setPollOpts((xs) => [...xs, ''])}>+ {t.addOption}</button>}
          <div className="row gap8">
            <button className="btn outline grow" onClick={() => setPanel('none')}>{t.cancel}</button>
            <button className="btn primary grow" disabled={!pollOk} onClick={sendPoll}>{t.sendPoll}</button>
          </div>
        </div>
      )}
      {panel === 'attach' && (
        <div className="row gap8 attach">
          <label htmlFor="chat-foto" className="btn outline grow"><IconImage size={18} />{t.photo}</label>
          <button className="btn outline grow" onClick={() => setPanel('poll')}><IconPoll size={18} />{t.poll}</button>
        </div>
      )}
      <input id="chat-foto" type="file" accept={IMAGE_ACCEPT} className="sr" onChange={sendPhoto} />

      <div className="composer">
        <button className={'sq' + (panel === 'attach' ? ' dark' : '')} aria-label={t.attach} aria-expanded={panel === 'attach'}
          onClick={() => setPanel(panel === 'attach' ? 'none' : 'attach')}><IconPlus /></button>
        <label className="sr" htmlFor="poruka">{t.message}</label>
        <input id="poruka" className="input grow" value={text} maxLength={4000} placeholder={t.messagePh}
          onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
        <button className="sq primary" aria-label={t.send} onClick={send}><IconSend /></button>
      </div>

      {panel === 'bg' && (
        <div className="sheet-wrap" onClick={() => setPanel('none')}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t.chatBg}>
            <div className="row between"><h2 className="h2">{t.chatBg}</h2><button className="btn dark" onClick={() => setPanel('none')}>{t.done}</button></div>
            <div className="grid3 gap8">
              {BACKGROUNDS.map((b) => (
                <button key={b.key} className="bg-tile" aria-pressed={bg === b.key} onClick={() => setBg(b.key)}>
                  <span className={'bg-prev' + (bg === b.key ? ' on' : '')} style={{ background: b.css }} />
                  <span className="small">{b.label(t)}</span>
                </button>
              ))}
            </div>
            <label htmlFor="chat-bg" className="btn outline wide"><IconCamera size={18} />{t.ownPhoto}</label>
            <input id="chat-bg" type="file" accept={IMAGE_ACCEPT} className="sr" onChange={ownBg} />
          </div>
        </div>
      )}
    </div>
  );
}
