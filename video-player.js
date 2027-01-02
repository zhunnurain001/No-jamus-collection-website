// A light player: only a picture loads until the visitor presses play.
import { esc } from './site.js';

const youTubeId = (u) => (String(u).match(/(?:youtu\.be\/|[?&]v=|youtube\.com\/(?:shorts|live|embed)\/)([\w-]{11})/) || [])[1];

export function player(url, title) {
  const id = youTubeId(url);
  if (id) return `<div class="vid" data-yt="${id}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" decoding="async"><button type="button" aria-label="Play ${esc(title)}">▶</button></div>`;
  return `<p><a class="btn small" href="${esc(url)}" target="_blank" rel="noopener">${String(url).startsWith('https://t.me/') ? 'Watch on Telegram' : 'Watch video'}</a></p>`;
}

document.addEventListener('click', (e) => {
  const box = e.target.closest('.vid[data-yt] button')?.parentElement;
  if (!box) return;
  box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${box.dataset.yt}?autoplay=1&rel=0" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
});
