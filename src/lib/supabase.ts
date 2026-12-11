import { createClient } from '@supabase/supabase-js';

// Samo osnovna adresa projekta, bez /rest/v1 na kraju.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

// Tajni ključ nikad ne sme u aplikaciju: svako ko otvori sajt bi mogao da ga pročita.
export const usesSecretKey = Boolean(key && (key.startsWith('sb_secret_') || key.includes('service_role')));

export const isConfigured = Boolean(url && key && !url.includes('TVOJ-PROJEKAT') && !usesSecretKey);

export const supabase = createClient(url || 'http://localhost', key || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
});

// Veza sa serverom za slike se otvara odmah, pre prvog zahteva.
if (url && typeof document !== 'undefined') {
  const l = document.createElement('link');
  l.rel = 'preconnect';
  l.href = url;
  l.crossOrigin = '';
  document.head.appendChild(l);
}

/**
 * Nove slike se čuvaju u tri veličine: ime.v2.jpg (puna), ime.v2.m.jpg (1080 px), ime.v2.s.jpg (480 px).
 * Starije slike imaju samo punu veličinu, pa za njih vraćamo istu putanju.
 */
export function variant(path: string, size?: 'm' | 's'): string {
  return size && /\.v2\.jpg$/.test(path) ? path.replace(/\.v2\.jpg$/, `.v2.${size}.jpg`) : path;
}
export function allVariants(path: string): string[] {
  return /\.v2\.jpg$/.test(path) ? [path, variant(path, 'm'), variant(path, 's')] : [path];
}
export function postPhoto(path: string, size?: 'm' | 's'): string {
  return publicUrl('posts', variant(path, size))!;
}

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
