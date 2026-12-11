import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { fetchUserPosts } from '../lib/posts';
import { postPhoto, publicUrl, supabase } from '../lib/supabase';
import type { Post, Profile } from '../lib/types';
import { IconBack, IconChat, IconClose, IconDots, IconGear, IconGrid, IconLines, IconPencil } from '../components/Icons';
import { PostCard } from '../components/PostCard';
import { Avatar, Spinner } from '../components/ui';

/** Da li je naslovna slika svetla tamo gde stoji tekst (donji levi deo). */
function imageTone(img: HTMLImageElement): 'light' | 'dark' {
  try {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 20;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    // object-fit: cover – ista slika kao na ekranu, umanjena.
    const box = img.getBoundingClientRect();
    const r = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight) || 1;
    const sw = box.width / r, sh = box.height / r;
    g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, 32, 20);
    const d = g.getImageData(0, 6, 24, 14).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    return sum / (d.length / 4) > 0.6 ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function ProfileScreen({ own = false }: { own?: boolean }) {
  const { me, t, toast } = useApp();
  const { username } = useParams();
  const nav = useNavigate();
  const [p, setP] = useState<Profile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tone, setTone] = useState<'light' | 'dark'>('dark');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [tab, setTab] = useState<'photos' | 'texts'>('photos');
  const [friendCount, setFriendCount] = useState(0);
  const [isFriend, setIsFriend] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [menu, setMenu] = useState(false);
  const [params] = useSearchParams();
  const [viewing, setViewing] = useState<string | null>(params.get('post'));

  const load = useCallback(async () => {
    if (!me) return;
    let prof: Profile | null = null;
    if (own) prof = me;
    else {
      const { data } = await supabase.from('profiles').select('*').eq('username', username).maybeSingle();
      prof = data as Profile | null;
      if (prof && prof.id === me.id) { nav('/profil', { replace: true }); return; }
    }
    if (!prof) { setNotFound(true); return; }
    setP(prof);
    const [{ count }, rel, blk, list] = await Promise.all([
      supabase.from('follows').select('followee_id', { count: 'exact', head: true }).eq('follower_id', prof.id),
      supabase.from('follows').select('followee_id').eq('follower_id', me.id).eq('followee_id', prof.id).maybeSingle(),
      supabase.from('blocks').select('blocked_id').eq('blocker_id', me.id).eq('blocked_id', prof.id).maybeSingle(),
      fetchUserPosts(prof.id, me.id).catch(() => [] as Post[])
    ]);
    setFriendCount(count ?? 0);
    setIsFriend(Boolean(rel.data));
    setBlocked(Boolean(blk.data));
    setPosts(list);
  }, [me, own, username, nav]);

  useEffect(() => { load(); }, [load]);

  if (notFound) return <><Header own={own} /><p className="muted center pad">{t.noOne}</p></>;
  if (!p || !me) return <><Header own={own} /><Spinner /></>;

  const photoPosts = (posts ?? []).filter((x) => x.photos.length);
  const textPosts = (posts ?? []).filter((x) => !x.photos.length);
  const cover = publicUrl('covers', p.cover_url);
  const line = ['@' + p.username, p.city].filter(Boolean).join(' · ');
  const viewed = posts?.find((x) => x.id === viewing) ?? null;
  const update = (np: Post) => setPosts((xs) => (xs ?? []).map((x) => (x.id === np.id ? np : x)));
  const removed = (id: string) => { setPosts((xs) => (xs ?? []).filter((x) => x.id !== id)); setViewing(null); };

  const toggleFriend = async () => {
    if (isFriend) await supabase.from('follows').delete().eq('follower_id', me.id).eq('followee_id', p.id);
    else await supabase.from('follows').insert({ follower_id: me.id, followee_id: p.id });
    setIsFriend(!isFriend);
  };
  const toggleBlock = async () => {
    setMenu(false);
    if (blocked) { await supabase.from('blocks').delete().eq('blocker_id', me.id).eq('blocked_id', p.id); setBlocked(false); return; }
    if (!window.confirm(t.blockConfirm)) return;
    await supabase.from('blocks').insert({ blocker_id: me.id, blocked_id: p.id });
    await supabase.from('follows').delete().eq('follower_id', me.id).eq('followee_id', p.id);
    setBlocked(true);
    setIsFriend(false);
  };
  const report = async () => {
    setMenu(false);
    await supabase.from('reports').insert({ reporter_id: me.id, target_type: 'profile', target_id: p.id });
    toast(t.reported);
  };

  return (
    <>
      <Header own={own} right={!own && (
        <div className="menu-wrap">
          <button className="sq" aria-label="Meni" aria-expanded={menu} onClick={() => setMenu(!menu)}><IconDots /></button>
          {menu && (
            <div className="menu">
              <button onClick={toggleBlock}>{blocked ? t.unblock : t.block}</button>
              <button onClick={report}>{t.report}</button>
            </div>
          )}
        </div>
      )} />
      <div className={'scroll' + (own ? '' : ' no-tabs')}>
        <section className={'hero' + (cover ? ' has-cover' : '') + (cover && tone === 'light' ? ' light' : '')}>
          {cover ? <><img className="hero-img" src={cover} alt="" crossOrigin="anonymous" onLoad={(e) => setTone(imageTone(e.currentTarget))} /><span className="hero-scrim" /></> : <><span className="c1" /><span className="c2" /></>}
          <div className="row gap14 rel">
            <Avatar p={p} size={64} radius={20} />
            <div className="col gap2">
              <span className="hero-name">{displayName(p)}</span>
              <span className="hero-sub">{line}</span>
            </div>
          </div>
          {p.bio && <p className="hero-bio rel">{p.bio}</p>}
          <span className="hero-sub rel">{friendCount} {t.friendsCount}</span>
        </section>

        {own ? (
          <button className="btn outline wide" onClick={() => nav('/profil/uredi')}><IconPencil size={16} />{t.editProfile}</button>
        ) : !blocked && (
          <div className="row gap8">
            <button className={'btn grow ' + (isFriend ? 'outline' : 'primary')} onClick={toggleFriend}>{isFriend ? t.isFriend : t.addFriend}</button>
            <button className="btn outline grow" onClick={() => nav(`/dm/${p.id}`)}><IconChat size={16} />{t.message}</button>
          </div>
        )}

        <div className="seg tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'photos'} className={tab === 'photos' ? 'on' : ''} onClick={() => setTab('photos')}><IconGrid size={16} />{t.photos} · {photoPosts.length}</button>
          <button role="tab" aria-selected={tab === 'texts'} className={tab === 'texts' ? 'on' : ''} onClick={() => setTab('texts')}><IconLines size={16} />{t.texts} · {textPosts.length}</button>
        </div>

        {posts === null && <Spinner />}
        {tab === 'photos' && posts && (photoPosts.length === 0
          ? <p className="muted center">{t.noPhotos}</p>
          : (
            <div className="grid3">
              {photoPosts.map((x) => (
                <button key={x.id} className="tile" onClick={() => setViewing(x.id)} aria-label={t.photo}>
                  <img src={postPhoto(x.photos[0], 's')} alt="" loading="lazy" decoding="async" />
                  {x.photos.length > 1 && <span className="tile-n">{x.photos.length}</span>}
                </button>
              ))}
            </div>
          ))}
        {tab === 'texts' && posts && (textPosts.length === 0
          ? <p className="muted center">{t.noTexts}</p>
          : textPosts.map((x) => <PostCard key={x.id} post={x} onChange={update} onDeleted={removed} showHeader={false} bigText />))}
      </div>

      {viewed && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="overlay-top"><button className="sq" aria-label={t.closePost} onClick={() => setViewing(null)}><IconClose size={18} /></button></div>
          <div className="overlay-body"><PostCard post={viewed} onChange={update} onDeleted={removed} /></div>
        </div>
      )}
    </>
  );
}

function Header({ own, right }: { own: boolean; right?: React.ReactNode }) {
  const { t } = useApp();
  const nav = useNavigate();
  if (own) {
    return (
      <header className="bar big">
        <h1 className="h-title">{t.profile}</h1>
        <button className="sq" aria-label={t.settings} onClick={() => nav('/podesavanja')}><IconGear /></button>
      </header>
    );
  }
  return (
    <header className="bar">
      <button className="sq" aria-label={t.back} onClick={() => nav(-1)}><IconBack /></button>
      <h1 className="bar-title">{t.profile}</h1>
      {right}
    </header>
  );
}
