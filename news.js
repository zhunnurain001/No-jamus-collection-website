import { chrome, esc } from './site.js';
import { fetchPosts, postCard } from './posts.js';

chrome('news');
const box = document.getElementById('posts');
const chips = document.getElementById('kind');
let posts = [], kind = 'all';

function show() {
  const list = posts.filter((p) => kind === 'all' || p.media_type === kind);
  box.innerHTML = list.length ? list.map(postCard).join('')
    : `<div class="empty"><h3>${kind === 'video' ? 'No videos yet' : 'Nothing posted yet'}</h3><p>Please check back soon.</p><a class="btn" href="gallery.html">See the gallery</a></div>`;
}
chips.addEventListener('click', (e) => {
  const b = e.target.closest('[data-kind]');
  if (!b) return;
  kind = b.dataset.kind;
  chips.querySelectorAll('[data-kind]').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
  show();
});

(async () => {
  try { posts = await fetchPosts(); show(); }
  catch (e) { console.error(e); box.innerHTML = `<p class="err">${esc('Posts could not load. Check your connection and refresh the page.')}</p>`; }
})();
