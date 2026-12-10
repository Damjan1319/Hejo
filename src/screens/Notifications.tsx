import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { relTime } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { MiniProfile, Notification } from '../lib/types';
import { IconChat, IconHeart, IconUser } from '../components/Icons';
import { myFriendIds } from '../lib/posts';
import { Avatar, BackHeader, Spinner } from '../components/ui';

interface InviteInfo { name: string; members: string[]; myStatus: 'invited' | 'active' | 'gone' }

export default function Notifications() {
  const { me, t, lang, profiles, refreshCounts, toast } = useApp();
  const nav = useNavigate();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [people, setPeople] = useState<Record<string, MiniProfile>>({});
  const [invites, setInvites] = useState<Record<string, InviteInfo>>({});
  const [unseen, setUnseen] = useState<Set<string>>(new Set());
  const [friends, setFriends] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!me) return;
    const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
    const list = (data as Notification[]) ?? [];
    const convIds = [...new Set(list.filter((n) => n.type === 'invite' && n.conversation_id).map((n) => n.conversation_id!))];
    const info: Record<string, InviteInfo> = {};
    let memberIds: string[] = [];
    if (convIds.length) {
      const [{ data: convs }, { data: mems }] = await Promise.all([
        supabase.from('conversations').select('id, name').in('id', convIds),
        supabase.from('conversation_members').select('conversation_id, user_id, status').in('conversation_id', convIds)
      ]);
      for (const cid of convIds) {
        const ms = ((mems as { conversation_id: string; user_id: string; status: string }[]) ?? []).filter((m) => m.conversation_id === cid);
        const mine = ms.find((m) => m.user_id === me.id);
        info[cid] = {
          name: ((convs as { id: string; name: string }[]) ?? []).find((c) => c.id === cid)?.name ?? '',
          members: ms.filter((m) => m.user_id !== me.id).map((m) => m.user_id),
          myStatus: mine ? (mine.status as 'invited' | 'active') : 'gone'
        };
        memberIds = memberIds.concat(info[cid].members);
      }
    }
    setPeople(await profiles([...list.map((n) => n.actor_id).filter(Boolean) as string[], ...memberIds]));
    setFriends(new Set(await myFriendIds(me.id)));
    setInvites(info);
    setItems(list);
    setUnseen(new Set(list.filter((n) => !n.read).map((n) => n.id)));
    if (list.some((n) => !n.read)) {
      await supabase.from('notifications').update({ read: true }).eq('user_id', me.id).eq('read', false);
      refreshCounts();
    }
  }, [me, profiles, refreshCounts]);

  useEffect(() => { load(); }, [load]);

  const respond = async (convId: string, accept: boolean) => {
    const { error } = await supabase.rpc('respond_invite', { conv: convId, accept });
    if (error) return toast(t.error);
    setInvites((x) => ({ ...x, [convId]: { ...x[convId], myStatus: accept ? 'active' : 'gone' } }));
    refreshCounts();
  };

  const addBack = async (id: string) => {
    if (!me) return;
    const { error } = await supabase.from('follows').insert({ follower_id: me.id, followee_id: id });
    if (error) return toast(t.error);
    setFriends((f) => new Set(f).add(id));
  };

  const inviteList = (items ?? []).filter((n) => n.type === 'invite' && n.conversation_id && invites[n.conversation_id]);
  const activity = (items ?? []).filter((n) => n.type !== 'invite');

  return (
    <>
      <BackHeader title={t.notifications} />
      <div className="scroll no-tabs">
        {items === null && <Spinner />}
        {items?.length === 0 && <p className="muted center">{t.noNotifs}</p>}
        {inviteList.length > 0 && <span className="label">{t.invites}</span>}
        {inviteList.map((n) => {
          const inv = invites[n.conversation_id!];
          return (
            <div key={n.id} className="card pad16 col gap12">
              <div className="row gap12">
                <Avatar p={people[n.actor_id ?? '']} size={44} />
                <p className="m0"><b>{displayName(people[n.actor_id ?? ''])}</b> {t.addedYou} <b>{inv.name}</b></p>
              </div>
              <div className="members-box">
                <span className="small strong muted">{inv.members.length + 1} {t.members}</span>
                <div className="chips">
                  {inv.members.map((id) => (
                    <span key={id} className="member-chip"><Avatar p={people[id]} size={22} radius={7} />{displayName(people[id])}</span>
                  ))}
                  <span className="member-chip"><Avatar p={me} size={22} radius={7} />{t.you}</span>
                </div>
              </div>
              {inv.myStatus === 'invited' && (
                <div className="row gap8">
                  <button className="btn outline grow" onClick={() => respond(n.conversation_id!, false)}>{t.decline}</button>
                  <button className="btn primary grow" onClick={() => respond(n.conversation_id!, true)}>{t.accept}</button>
                </div>
              )}
              {inv.myStatus === 'active' && <button className="btn dark" onClick={() => nav(`/poruke/${n.conversation_id}`)}>{t.messages}</button>}
              {inv.myStatus === 'gone' && <span className="muted small">{t.decline} ✓</span>}
            </div>
          );
        })}
        {activity.length > 0 && <span className="label">{t.activity}</span>}
        {activity.length > 0 && (
          <div className="card list">
            {activity.map((n) => {
              const actor = people[n.actor_id ?? ''];
              const open = () => (n.type === 'follow' ? actor && nav(`/u/${actor.username}`) : n.post_id && nav(`/profil?post=${n.post_id}`));
              return (
                <div key={n.id} className="list-row">
                  <button className="row gap12 grow min0 linkish-row" onClick={open}>
                    <span className="rel">
                      <Avatar p={actor} size={42} />
                      <span className={'mini-badge ' + n.type}>
                        {n.type === 'like' ? <IconHeart size={10} filled /> : n.type === 'follow' ? <IconUser size={10} /> : <IconChat size={10} />}
                      </span>
                    </span>
                    <span className="col grow min0">
                      <span><b>{displayName(actor)}</b> {n.type === 'like' ? t.likedYour : n.type === 'follow' ? t.followedYou : t.commentedYour}</span>
                      <span className="muted small">{relTime(n.created_at, t, lang)}</span>
                    </span>
                  </button>
                  {n.type === 'follow' && n.actor_id && !friends.has(n.actor_id) && (
                    <button className="btn primary small-btn" onClick={() => addBack(n.actor_id!)}>{t.addBack}</button>
                  )}
                  {unseen.has(n.id) && <span className="dot" />}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
