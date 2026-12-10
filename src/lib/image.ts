/**
 * Priprema sliku za otpremanje:
 * - otvara JPG, PNG, WebP, GIF, AVIF, BMP i HEIC/HEIF (fotografije sa iPhone-a),
 * - smanjuje je na razumnu veličinu (oštra na ekranu, a ne troši internet),
 * - ponovo je kodira kroz canvas, čime se brišu svi metapodaci (EXIF, GPS lokacija, model telefona).
 */

export const IMAGE_ACCEPT = 'image/*,.heic,.heif,.HEIC,.HEIF';

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif|tiff?)$/i;
const HEIC_EXT = /\.(heic|heif)$/i;

/** Telefon ponekad ne pošalje tip fajla (prazan string), pa gledamo i ekstenziju. */
export function isImageFile(f: File): boolean {
  return f.type.startsWith('image/') || IMAGE_EXT.test(f.name);
}

function looksHeic(f: File): boolean {
  return /heic|heif/i.test(f.type) || HEIC_EXT.test(f.name);
}

interface Decoded { source: CanvasImageSource; width: number; height: number; done: () => void }

function decodeWithImg(file: Blob): Promise<Decoded> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!img.naturalWidth) { URL.revokeObjectURL(url); reject(new Error('empty')); return; }
      resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode_failed')); };
    img.src = url;
  });
}

async function decodeHeic(file: Blob): Promise<Decoded> {
  // Biblioteka je velika (oko 3 MB), pa se učitava samo kad zaista stigne HEIC slika.
  const { heicTo } = await import('heic-to');
  const bmp = await heicTo({ blob: file, type: 'bitmap', options: { imageOrientation: 'from-image' } });
  return { source: bmp, width: bmp.width, height: bmp.height, done: () => bmp.close() };
}

async function decode(file: File): Promise<Decoded> {
  // Safari otvara HEIC sam; Chrome i Android ne, pa tada koristimo konverter.
  try {
    return await decodeWithImg(file);
  } catch {
    if (looksHeic(file) || !file.type) return decodeHeic(file);
    // Neki telefoni pogrešno označe HEIC kao JPEG – probaj i to pre nego što odustaneš.
    try { return await decodeHeic(file); } catch { throw new Error('unsupported_image'); }
  }
}

async function encode(img: Decoded, maxSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no_canvas');
  ctx.fillStyle = '#FFFFFF'; // providni PNG ne postaje crn u JPG-u
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img.source, 0, 0, w, h);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode_failed'))), 'image/jpeg', quality)
  );
}

export async function prepareImage(file: File, maxSide = 2048, quality = 0.9): Promise<Blob> {
  const img = await decode(file);
  try {
    return await encode(img, maxSide, quality);
  } finally {
    img.done();
  }
}

export function randomName(ext = 'jpg') {
  return `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
}

export interface PhotoSet { full: Blob; m: Blob; s: Blob }

/** Jedno otvaranje slike, tri veličine: puna (2048), za feed (1080) i sličica (480). */
export async function preparePhotoSet(file: File): Promise<PhotoSet> {
  const img = await decode(file);
  try {
    const [full, m, s] = await Promise.all([encode(img, 2048, 0.9), encode(img, 1080, 0.82), encode(img, 480, 0.78)]);
    return { full, m, s };
  } finally {
    img.done();
  }
}
