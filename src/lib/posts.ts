import { supabase } from './supabase';
import type { Comment, MiniProfile, Post } from './types';

const SELECT = 'id, author_id, body, photos, audience, expires_at, created_at, author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url), likes(count), comments(count)';

type Row = Omit<Post, 'like_count' | 'liked' | 'comment_count' | 'author'> & {
  author: MiniProfile | MiniProfile[] | null;
  likes: { count: number }[];
  comments: { count: number }[];
};

async function decorate(rows: Row[], meId: string): Promise<Post[]> {
  const ids = rows.map((r) => r.id);
  let liked = new Set<string>();
  if (ids.length) {
    const { data } = await supabase.from('likes').select('post_id').eq('user_id', meId).in('post_id', ids);
    liked = new Set(((data as { post_id: string }[] | null) ?? []).map((l) => l.post_id));
  }
  return rows.map((r) => ({
    id: r.id,
    author_id: r.author_id,
    body: r.body,
    photos: r.photos ?? [],
    audience: r.audience,
    expires_at: r.expires_at,
    created_at: r.created_at,
    author: Array.isArray(r.author) ? r.author[0] : r.author ?? undefined,
    like_count: r.likes?.[0]?.count ?? 0,
    comment_count: r.comments?.[0]?.count ?? 0,
    liked: liked.has(r.id)
  }));
}

export async function myFriendIds(meId: string): Promise<string[]> {
  const { data } = await supabase.from('follows').select('followee_id').eq('follower_id', meId);
  return ((data as { followee_id: string }[] | null) ?? []).map((f) => f.followee_id);
}

/** Feed: ja i ljudi koje sam dodao, hronološki. `since`/`before` dele "danas" od "ranije". */
export async function fetchFeed(meId: string, opts: { since?: string; before?: string; limit?: number }): Promise<Post[]> {
  const authors = [meId, ...(await myFriendIds(meId))];
  let q = supabase.from('posts').select(SELECT).in('author_id', authors).order('created_at', { ascending: false }).limit(opts.limit ?? 50);
  if (opts.since) q = q.gte('created_at', opts.since);
  if (opts.before) q = q.lt('created_at', opts.before);
  const { data, error } = await q;
  if (error) throw error;
  return decorate((data as unknown as Row[]) ?? [], meId);
}

export async function fetchUserPosts(userId: string, meId: string): Promise<Post[]> {
  const { data, error } = await supabase.from('posts').select(SELECT).eq('author_id', userId).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return decorate((data as unknown as Row[]) ?? [], meId);
}

export async function fetchPost(id: string, meId: string): Promise<Post | null> {
  const { data } = await supabase.from('posts').select(SELECT).eq('id', id).maybeSingle();
  if (!data) return null;
  return (await decorate([data as unknown as Row], meId))[0];
}

export async function toggleLike(post: Post, meId: string): Promise<void> {
  if (post.liked) await supabase.from('likes').delete().eq('post_id', post.id).eq('user_id', meId);
  else await supabase.from('likes').insert({ post_id: post.id, user_id: meId });
}

export async function fetchComments(postId: string): Promise<Comment[]> {
  const { data } = await supabase
    .from('comments')
    .select('id, post_id, author_id, body, created_at, author:profiles!comments_author_id_fkey(id, username, display_name, avatar_url)')
    .eq('post_id', postId)
    .order('created_at', { ascending: true });
  return ((data as unknown as (Comment & { author: MiniProfile | MiniProfile[] })[]) ?? []).map((c) => ({
    ...c,
    author: Array.isArray(c.author) ? c.author[0] : c.author
  }));
}

export function startOfToday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}
