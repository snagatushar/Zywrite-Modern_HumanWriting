import { createId } from './id';
import { getMediaBlob, saveMediaBlob } from './mediaDb';

export const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export const MAX_UPLOAD_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB input ceiling
const MAX_IMAGE_DIM_PX = 1400; // Crisp on 850px sheet & print without huge GPU textures
const MAX_SOURCE_DIM_PX = 10000; // Decompression bomb guard
const MEDIA_REF_PREFIX = 'media:';
const MEDIA_ID_RE = /^med-[a-zA-Z0-9-]{4,64}$/;

// Active-session ObjectURL cache so switching notes revokes stale GPU image bitmaps
const objectUrlCache = new Map();
const pendingLoads = new Map();

export function isMediaRef(val) {
  if (typeof val !== 'string' || !val.startsWith(MEDIA_REF_PREFIX)) return false;
  return MEDIA_ID_RE.test(val.slice(MEDIA_REF_PREFIX.length));
}

export function extractMediaId(ref) {
  if (!isMediaRef(ref)) return null;
  return ref.slice(MEDIA_REF_PREFIX.length);
}

export function collectMediaIdsFromNote(note) {
  const ids = new Set();
  if (!note || !Array.isArray(note.blocks)) return ids;
  for (const blk of note.blocks) {
    if (!blk) continue;
    if (blk.type === 'image' && isMediaRef(blk.src)) {
      ids.add(extractMediaId(blk.src));
    } else if (blk.type === 'diagram' && isMediaRef(blk.backgroundImage)) {
      ids.add(extractMediaId(blk.backgroundImage));
    }
  }
  return ids;
}

export function collectAllMediaIds(notes) {
  const ids = new Set();
  for (const note of notes || []) {
    for (const id of collectMediaIdsFromNote(note)) {
      ids.add(id);
    }
  }
  return ids;
}

/**
 * Revokes cached blob: ObjectURLs that are NOT referenced by `keepNote`.
 * Frees Chrome decoded bitmap & MemoryCache immediately when switching notes.
 */
export function releaseInactiveMediaUrls(keepNote, extraNotes = []) {
  const keepRefs = new Set();
  for (const n of [keepNote, ...extraNotes]) {
    for (const id of collectMediaIdsFromNote(n)) {
      keepRefs.add(`${MEDIA_REF_PREFIX}${id}`);
    }
  }
  for (const [ref, url] of objectUrlCache.entries()) {
    if (!keepRefs.has(ref)) {
      URL.revokeObjectURL(url);
      objectUrlCache.delete(ref);
    }
  }
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error || new Error('Could not read blob'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== 'string' || dataUrl.length > 8 * 1024 * 1024) return null;
  const marker = ';base64,';
  const idx = dataUrl.indexOf(marker);
  if (idx === -1 || idx < 5) return null;
  const mime = dataUrl.slice(5, idx).toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(mime)) return null;
  const b64 = dataUrl.slice(idx + marker.length);
  if (!b64) return null;
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

async function compressImageBlob(file) {
  // Keep small files and animated GIFs untouched
  if (file.type === 'image/gif' || file.size <= 80 * 1024) {
    return file;
  }

  let bitmap = null;
  let tempUrl = null;
  let width = 0;
  let height = 0;

  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
    } else {
      tempUrl = URL.createObjectURL(file);
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image file'));
        el.src = tempUrl;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      bitmap = img;
    }

    if (width <= 0 || height <= 0 || width > MAX_SOURCE_DIM_PX || height > MAX_SOURCE_DIM_PX) {
      throw new Error('Image dimensions are out of supported bounds (max 10000x10000px).');
    }

    const scale = Math.min(1, MAX_IMAGE_DIM_PX / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    // Skip re-encoding if already small dimensions and reasonable file size
    if (scale === 1 && file.size <= 160 * 1024) {
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const compressed = await new Promise((resolve) => {
      canvas.toBlob(
        (b) => {
          if (b && b.size > 0) {
            resolve(b);
          } else {
            canvas.toBlob((jb) => resolve(jb), 'image/jpeg', 0.85);
          }
        },
        'image/webp',
        0.84
      );
    });

    // Release canvas backing memory immediately
    canvas.width = 0;
    canvas.height = 0;

    if (compressed && compressed.size < file.size) {
      return compressed;
    }
    return file;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
    if (tempUrl) {
      URL.revokeObjectURL(tempUrl);
    }
  }
}

/**
 * Validates, downscales/compresses oversized screenshots, persists the binary
 * Blob into IndexedDB's `media` store, and returns a lightweight `media:med-...`
 * reference (falling back to a compact data: URL if IndexedDB is unavailable).
 */
export async function processAndStoreImageFile(file) {
  if (!file) throw new Error('No image provided.');
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(mime)) {
    throw new Error('Please choose a PNG, JPG, WebP, or GIF image.');
  }
  if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
    throw new Error('Image size must be 8 MB or less.');
  }

  const finalBlob = await compressImageBlob(file);
  const id = createId('med');
  const saved = await saveMediaBlob(id, finalBlob);

  if (saved) {
    const ref = `${MEDIA_REF_PREFIX}${id}`;
    const url = URL.createObjectURL(finalBlob);
    objectUrlCache.set(ref, url);
    return ref;
  }

  return await blobToDataUrl(finalBlob);
}

/**
 * Migrates an existing base64 data:image/... URL into the IndexedDB `media` store
 * and returns a tiny `media:med-...` reference.
 */
export async function offloadDataUrlToMedia(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return null;
  const compressed = blob.size > 160 * 1024 ? await compressImageBlob(new File([blob], 'img', { type: blob.type })) : blob;
  const id = createId('med');
  const saved = await saveMediaBlob(id, compressed);
  if (saved) {
    return `${MEDIA_REF_PREFIX}${id}`;
  }
  return dataUrl;
}

export function getCachedMediaUrl(src) {
  if (!src) return null;
  if (!isMediaRef(src)) return src;
  return objectUrlCache.get(src) || null;
}

/**
 * Resolves a `media:med-...` reference to an active `blob:` ObjectURL (or returns
 * `data:image/...` as-is). Caches per session until `releaseInactiveMediaUrls` runs.
 */
export async function resolveMediaDisplayUrl(src) {
  if (!src) return null;
  if (!isMediaRef(src)) return src;

  const cached = objectUrlCache.get(src);
  if (cached) return cached;

  if (pendingLoads.has(src)) {
    return pendingLoads.get(src);
  }

  const id = extractMediaId(src);
  const promise = (async () => {
    try {
      const record = await getMediaBlob(id);
      if (!record?.blob) return null;
      const url = URL.createObjectURL(record.blob);
      objectUrlCache.set(src, url);
      return url;
    } finally {
      pendingLoads.delete(src);
    }
  })();

  pendingLoads.set(src, promise);
  return promise;
}

/**
 * Resolves `media:med-...` back to a portable `data:image/...` URL for JSON backup / folder export.
 */
export async function resolveMediaToDataUrl(src) {
  if (!src) return null;
  if (!isMediaRef(src)) return src;
  const id = extractMediaId(src);
  const record = await getMediaBlob(id);
  if (!record?.blob) return null;
  return await blobToDataUrl(record.blob);
}

/**
 * Extracts an image File/Blob from a ClipboardEvent's clipboardData if present
 * (covers screenshots, copied image files, and inline data:image HTML fragments).
 */
export function extractClipboardImageFile(clipboardData) {
  if (!clipboardData) return null;

  const items = clipboardData.items;
  if (items) {
    for (const item of Array.from(items)) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }

  const files = clipboardData.files;
  if (files && files.length > 0) {
    for (const file of Array.from(files)) {
      if (file.type && file.type.startsWith('image/')) {
        return file;
      }
    }
  }

  const html = clipboardData.getData?.('text/html');
  if (typeof html === 'string' && html.length <= 7 * 1024 * 1024) {
    const startIdx = html.indexOf('data:image/');
    if (startIdx !== -1) {
      const qSingle = html.indexOf("'", startIdx);
      const qDouble = html.indexOf('"', startIdx);
      let endIdx = -1;
      if (qSingle !== -1 && qDouble !== -1) endIdx = Math.min(qSingle, qDouble);
      else endIdx = qSingle !== -1 ? qSingle : qDouble;
      if (endIdx !== -1) {
        const dataUrl = html.slice(startIdx, endIdx);
        const blob = dataUrlToBlob(dataUrl);
        if (blob) return blob;
      }
    }
  }

  return null;
}
