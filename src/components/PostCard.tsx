import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { displayName, useApp } from '../lib/app';
import { relTime } from '../lib/i18n';
import { fetchComments, toggleLike } from '../lib/posts';
import { allVariants, postPhoto, supabase } from '../lib/supabase';
import type { Comment, Post } from '../lib/types';
import { IconCamera, IconChat, IconDots, IconHeart } from './Icons';
import { Avatar } from './ui';

export function PostCard({ post, onChange, onDeleted, showHeader = true, bigText = false, priority = false }: {
  post: Post;
  onChange: (p: Post) => void;
  onDeleted?: (id: string) => void;
  showHeader?: boolean;
  bigText?: boolean;
  /** Prva objava u feedu: slika se učitava odmah, ne čeka skrolovanje. */
  priority?: boolean;
}) {
  const { me, t, lang, toast } = useApp();
  const nav = useNavigate();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState<{ key: number; liked: boolean } | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  if (!me) return null;
  const mine = post.author_id === me.id;
  const photos = post.photos;

  const like = async () => {
    onChange({ ...post, liked: !post.liked, like_count: post.like_count + (post.liked ? -1 : 1) });
    await toggleLike(post, me.id);
  };
  // Dupli dodir na sliku: prvi put lajk, sledeći put povlači lajk.
  const onPhotoTap = (e: React.PointerEvent) => {
    const now = Date.now();
    const prev = lastTap.current;
    if (prev && now - prev.t < 320 && Math.abs(e.clientX - prev.x) < 30 && Math.abs(e.clientY - prev.y) < 30) {
      lastTap.current = null;
      setBurst({ key: now, liked: !post.liked });
      like();
    } else {
      lastTap.current = { t: now, x: e.clientX, y: e.clientY };
    }
  };
  const toggleComments = async () => {
    const next = !open;
    setOpen(next);
    if (next && comments === null) setComments(await fetchComments(post.id));
  };
  const sendComment = async () => {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    const { error } = await supabase.from('comments').insert({ post_id: post.id, author_id: me.id, body });
    setBusy(false);
    if (error) return toast(t.error);
    setDraft('');
    setComments(await fetchComments(post.id));
    onChange({ ...post, comment_count: post.comment_count + 1 });
  };
  const deleteComment = async (c: Comment) => {
    await supabase.from('comments').delete().eq('id', c.id);
    setComments((cs) => (cs ?? []).filter((x) => x.id !== c.id));
    onChange({ ...post, comment_count: Math.max(0, post.comment_count - 1) });
  };
  const remove = async () => {
    setMenu(false);
    await supabase.from('posts').delete().eq('id', post.id);
    if (post.photos.length) await supabase.storage.from('posts').remove(post.photos.flatMap(allVariants));
    onDeleted?.(post.id);
  };
  const report = async () => {
    setMenu(false);
    await supabase.from('reports').insert({ reporter_id: me.id, target_type: 'post', target_id: post.id });
    toast(t.reported);
  };
  const openProfile = () => nav(post.author_id === me.id ? '/profil' : `/u/${post.author?.username ?? post.author_id}`);

  return (
    <article className="card post">
      <div className="post-top" style={{ paddingBottom: photos.length ? 14 : 4 }}>
        <div className="row between">
          {showHeader ? (
            <button className="author" onClick={openProfile}>
              <Avatar p={post.author} size={40} />
              <span className="col">
                <span className="strong">{displayName(post.author)}</span>
                <span className="muted small">{relTime(post.created_at, t, lang)}</span>
              </span>
            </button>
          ) : (
            <span className="muted small strong">{relTime(post.created_at, t, lang)}</span>
          )}
          <div className="menu-wrap">
            <button className="icon-btn" aria-label="Meni" aria-expanded={menu} onClick={() => setMenu(!menu)}><IconDots /></button>
            {menu && (
              <div className="menu">
                {mine ? <button onClick={remove}>{t.delete}</button> : <button onClick={report}>{t.report}</button>}
              </div>
            )}
          </div>
        </div>
        {!photos.length && post.body && <p className={bigText ? 'post-text big' : 'post-text'}>{post.body}</p>}
      </div>
      {photos.length > 0 && (
        <div className={'post-photos n' + Math.min(photos.length, 2)} onPointerUp={onPhotoTap}>
          {photos.map((path, i) => (
            <img
              key={path}
              src={postPhoto(path, 'm')}
              srcSet={`${postPhoto(path, 's')} 480w, ${postPhoto(path, 'm')} 1080w, ${postPhoto(path)} 2048w`}
              sizes={photos.length > 1 ? '(max-width: 480px) 46vw, 222px' : '(max-width: 480px) 92vw, 446px'}
              alt={t.photo}
              draggable={false}
              style={{ height: photos.length > 1 ? 180 : 280 }}
              loading={priority && i === 0 ? 'eager' : 'lazy'}
              fetchPriority={priority && i === 0 ? 'high' : 'auto'}
              decoding="async"
            />
          ))}
          {burst && (
            <span key={burst.key} className={'burst' + (burst.liked ? '' : ' off')} aria-hidden="true" onAnimationEnd={() => setBurst(null)}>
              <IconHeart size={96} filled={burst.liked} />
            </span>
          )}
        </div>
      )}
      {photos.length > 0 && post.body && <p className="post-text caption">{post.body}</p>}
      <div className="post-actions">
        <button className={'act' + (post.liked ? ' liked' : '')} aria-label={t.like} aria-pressed={post.liked} onClick={like}>
          <IconHeart size={22} filled={post.liked} />{me.show_like_counts && post.like_count}
        </button>
        <button className="act" aria-label={t.comments} aria-expanded={open} onClick={toggleComments}>
          <IconChat size={21} />{post.comment_count}
        </button>
        <span className="grow" />
        {photos.length > 0 && <span className="real"><IconCamera size={13} />{t.realPhoto}</span>}
      </div>
      {open && (
        <div className="comments">
          {comments === null && <p className="muted small">{t.loading}</p>}
          {comments?.length === 0 && <p className="muted small">{t.noComments}</p>}
          {comments?.map((c) => (
            <div key={c.id} className="comment">
              <button className="strong small linkish" onClick={() => nav(c.author_id === me.id ? '/profil' : `/u/${c.author?.username}`)}>{displayName(c.author)}</button>
              <span>{c.body}</span>
              {(c.author_id === me.id || mine) && <button className="muted small linkish" onClick={() => deleteComment(c)}>{t.delete}</button>}
            </div>
          ))}
          <div className="row gap8">
            <label className="sr" htmlFor={'c-' + post.id}>{t.commentPh}</label>
            <input id={'c-' + post.id} className="input" value={draft} maxLength={1000} placeholder={t.commentPh}
              onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendComment()} />
            <button className="btn dark" onClick={sendComment} disabled={busy}>{t.send}</button>
          </div>
        </div>
      )}
    </article>
  );
}
