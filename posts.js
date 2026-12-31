// "What's new" posts: photos and sewing videos.
import { sb, CONFIG, esc, fmtDate, waLink } from './site.js';

export const postUrl = (path) => `${CONFIG.SUPABASE_URL}/storage/v1/object/public/nojamus-posts/${path}`;

export async function fetchPosts(limit = 60) {
  const { data, error } = await sb.from('posts').select('*').order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data || [];
}

export function postCard(p) {
  const url = esc(postUrl(p.media_path));
  const media = p.media_type === 'video'
    ? `<video src="${url}#t=0.1" controls playsinline preload="metadata" aria-label="${esc(p.title)}"></video>`
    : `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${esc(p.title)}" loading="lazy" decoding="async"></a>`;
  const wa = waLink(`Hello No Jamus Collection, I saw "${p.title}" on your website. I would like to know more.`);
  return `<article class="post"><div class="post-media">${media}</div><div class="post-text">
    <small>${esc(fmtDate(p.created_at))}</small><h3>${esc(p.title)}</h3>${p.caption ? `<p>${esc(p.caption)}</p>` : ''}
    ${wa ? `<a class="link" href="${esc(wa)}" target="_blank" rel="noopener">Ask about this</a>` : ''}</div></article>`;
}

// Only one video plays at a time.
document.addEventListener('play', (e) => {
  document.querySelectorAll('video').forEach((v) => { if (v !== e.target) v.pause(); });
}, true);
