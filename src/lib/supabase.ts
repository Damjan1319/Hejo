import { createClient } from '@supabase/supabase-js';

// Samo osnovna adresa projekta, bez /rest/v1 na kraju.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

// Tajni ključ nikad ne sme u aplikaciju: svako ko otvori sajt bi mogao da ga pročita.
export const usesSecretKey = Boolean(key && (key.startsWith('sb_secret_') || key.includes('service_role')));

export const isConfigured = Boolean(url && key && !url.includes('TVOJ-PROJEKAT') && !usesSecretKey);

export const supabase = createClient(url || 'http://localhost', key || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

export function publicUrl(bucket: 'avatars' | 'covers' | 'posts', path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

const signedCache = new Map<string, { url: string; until: number }>();

/** Slike iz četa su privatne: dobijaju potpisan link koji važi sat vremena. */
export async function chatImageUrl(path: string): Promise<string | null> {
  const hit = signedCache.get(path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { data } = await supabase.storage.from('chat').createSignedUrl(path, 3600);
  if (!data?.signedUrl) return null;
  signedCache.set(path, { url: data.signedUrl, until: Date.now() + 3500_000 });
  return data.signedUrl;
}
