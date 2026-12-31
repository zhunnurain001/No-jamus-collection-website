// Makes photos already on the website lighter. The original of every changed photo is kept in originals/.
import { sb, CONFIG, imgUrl } from './site.js';

const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

async function getBlob(path) {
  const res = await fetch(`${imgUrl(path)}?t=${Date.now()}`, { cache: 'no-store' });
  return res.ok ? res.blob() : null;
}

async function one(path, resize) {
  const bucket = sb.storage.from(CONFIG.BUCKET);
  const now = await getBlob(path);
  if (!now) throw new Error('Could not read ' + path);
  if (now.size < 90 * 1024) return 0;
  const small = await resize(now);
  if (small.size > now.size * 0.8) return 0;

  // Save the original first. Nothing is replaced unless this works.
  const copy = `originals/${path}`;
  const { error: copyError } = await bucket.upload(copy, now, { contentType: now.type || 'image/jpeg', upsert: false });
  if (copyError) {
    const old = await getBlob(copy);
    if (!old) throw copyError;
    if (old.size !== now.size) return 0; // made smaller before, or changed since: leave it
  }
  const { error } = await bucket.upload(path, small, { contentType: 'image/jpeg', upsert: true, cacheControl: path.startsWith('site/') ? '60' : '3600' });
  if (error) throw error;
  return now.size - small.size;
}

export async function shrinkAll(paths, resize, progress) {
  const out = { changed: 0, saved: 0, failed: 0 };
  for (let i = 0; i < paths.length; i++) {
    progress(i + 1, paths.length);
    try {
      const gain = await one(paths[i], resize);
      if (gain) { out.changed++; out.saved += gain; }
    } catch (e) { console.error(e); out.failed++; }
  }
  out.text = `${out.changed} photo${out.changed === 1 ? '' : 's'} made lighter, ${kb(out.saved)} saved.` + (out.failed ? ` ${out.failed} could not be done; tap again to retry.` : '');
  return out;
}
