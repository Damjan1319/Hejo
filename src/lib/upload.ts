import { supabase } from './supabase';
import type { PhotoSet } from './image';

// Imena fajlova se nikad ne ponavljaju, pa browser sme da ih čuva godinu dana.
const CACHE = '31536000';

/** Otprema sve tri veličine i vraća putanju pune slike (…​.v2.jpg). */
export async function uploadPhotoSet(bucket: 'posts' | 'chat', folder: string, set: PhotoSet): Promise<string> {
  const base = `${folder}/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  const files: [string, Blob][] = [[`${base}.v2.jpg`, set.full], [`${base}.v2.m.jpg`, set.m], [`${base}.v2.s.jpg`, set.s]];
  const results = await Promise.all(files.map(([path, blob]) =>
    supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', cacheControl: CACHE })
  ));
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
  return files[0][0];
}

export async function uploadOne(bucket: 'avatars' | 'covers', path: string, blob: Blob) {
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', cacheControl: CACHE });
  if (error) throw error;
}
