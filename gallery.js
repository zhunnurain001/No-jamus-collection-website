import { chrome, fetchStyles, imgUrl, esc, waLink } from './site.js';

chrome('gallery');

// Display filters mapped onto the categories already stored for each style.
const GROUPS = [
  ['All Collections', null], ['Bridal', ['Bridal']], ['Traditional', ['Northern wear', 'Adire']], ['Northern Wear', ['Northern wear']],
  ['Adire', ['Adire']], ['Beadwork', ['Beadwork', 'Stonework']], ['Corporate', ['Corporate']], ['Special Designs', ['Other', 'Casual']],
];
const grid = document.getElementById('grid');
const filters = document.getElementById('filters');
const viewer = document.getElementById('viewer');
let all = [], shown = [], slides = [], at = 0;

// Old links such as ?cat=Northern%20wear or ?cat=Stonework keep working.
const wanted = new URLSearchParams(location.search).get('cat');
let current = !wanted ? 'All Collections'
  : (GROUPS.find(([n]) => n.toLowerCase() === wanted.toLowerCase()) || GROUPS.find(([, c]) => c?.includes(wanted)) || GROUPS[0])[0];
const here = () => (current === 'All Collections' ? location.pathname : `?cat=${encodeURIComponent(current)}`);

function render() {
  filters.innerHTML = GROUPS.map(([n]) => `<button type="button" class="chip" data-cat="${n}" aria-pressed="${n === current}">${n}</button>`).join('');
  const cats = GROUPS.find(([n]) => n === current)[1];
  shown = cats ? all.filter((s) => cats.includes(s.category)) : all;
  if (!shown.length) {
    grid.className = '';
    grid.innerHTML = `<div class="empty"><h3>No styles here yet</h3><p>We add new designs often. You can still book and describe the outfit you want.</p><a class="btn" href="book.html">Book a sewing</a></div>`;
    return;
  }
  grid.className = 'masonry';
  grid.innerHTML = shown.map((s) => `<button type="button" class="tile" data-style="${esc(s.id)}"><img src="${esc(imgUrl(s.images[0]))}" alt="${esc(s.title)}, ${esc(s.category)}" loading="lazy" decoding="async"><span class="cap"><b>${esc(s.title)}</b><small>${esc(s.category)}</small></span></button>`).join('');
}

function show() {
  const { style: s, photo } = slides[at];
  const old = document.getElementById('v-img');
  const im = old.cloneNode();
  im.src = imgUrl(s.images[photo]);
  im.alt = `${s.title}, photo ${photo + 1} of ${s.images.length}`;
  old.replaceWith(im);
  document.getElementById('s-title').textContent = s.title;
  document.getElementById('s-cat').textContent = s.category;
  const d = document.getElementById('s-desc');
  d.textContent = s.description || '';
  d.hidden = !s.description;
  document.getElementById('count').textContent = s.images.length > 1 ? `Photo ${photo + 1} of ${s.images.length}` : '';
  document.getElementById('s-book').href = `book.html?style=${encodeURIComponent(s.id)}`;
  const wa = document.getElementById('s-wa');
  const href = waLink(`Hello No Jamus Collection, I like the style "${s.title}" (${s.category}). Is it available?`);
  if (href) { wa.href = href; wa.target = '_blank'; wa.rel = 'noopener'; wa.hidden = false; } else wa.hidden = true;
  history.replaceState(null, '', `?style=${encodeURIComponent(s.id)}`);
  for (const id of ['prev', 'next']) document.getElementById(id).hidden = slides.length < 2;
}

function open(id) {
  const list = shown.some((s) => s.id === id) ? shown : all;
  slides = list.flatMap((style) => style.images.map((_, photo) => ({ style, photo })));
  at = slides.findIndex((x) => x.style.id === id);
  if (at < 0) return;
  show();
  if (!viewer.open) viewer.showModal();
}
const step = (n) => { at = (at + n + slides.length) % slides.length; show(); };

filters.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  current = b.dataset.cat;
  render();
  history.replaceState(null, '', here());
});
grid.addEventListener('click', (e) => { const t = e.target.closest('[data-style]'); if (t) open(t.dataset.style); });
document.getElementById('prev').addEventListener('click', () => step(-1));
document.getElementById('next').addEventListener('click', () => step(1));
document.getElementById('close').addEventListener('click', () => viewer.close());
viewer.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
viewer.addEventListener('close', () => history.replaceState(null, '', here()));
let x = null;
const stage = document.getElementById('stage');
stage.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; }, { passive: true });
stage.addEventListener('touchend', (e) => {
  if (x === null) return;
  const dx = e.changedTouches[0].clientX - x;
  x = null;
  if (Math.abs(dx) > 50 && slides.length > 1) step(dx < 0 ? 1 : -1);
});

(async () => {
  try {
    all = await fetchStyles(200);
  } catch (e) {
    console.error(e);
    grid.className = '';
    grid.innerHTML = '<p class="err">Styles could not load. Check your connection and refresh the page.</p>';
    return;
  }
  render();
  const id = new URLSearchParams(location.search).get('style');
  if (id) open(id);
})();
