import { chrome, fetchStyles, styleCard, imgUrl, esc, CATEGORIES, waLink } from './site.js';

chrome('gallery');

const grid = document.getElementById('grid');
const filters = document.getElementById('filters');
const sheet = document.getElementById('sheet');
let all = [];
let current = new URLSearchParams(location.search).get('cat') || 'All';

function renderFilters() {
  const present = ['All', ...CATEGORIES.filter((c) => all.some((s) => s.category === c))];
  if (!present.includes(current)) current = 'All';
  filters.innerHTML = present
    .map((c) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${c === current}">${esc(c)}</button>`)
    .join('');
}

function renderGrid() {
  const list = current === 'All' ? all : all.filter((s) => s.category === current);
  if (!list.length) {
    grid.className = '';
    grid.innerHTML = `<div class="empty"><h3>No styles here yet</h3>
      <p>We add new designs often. You can still book and describe the outfit you want.</p>
      <a class="btn dark" href="book.html">Book a sewing</a></div>`;
    return;
  }
  grid.className = 'grid';
  grid.innerHTML = list.map(styleCard).join('');
}

function openStyle(id, push = true) {
  const s = all.find((x) => x.id === id);
  if (!s) return;
  document.getElementById('s-title').textContent = s.title;
  document.getElementById('s-cat').textContent = s.category;
  const d = document.getElementById('s-desc');
  d.textContent = s.description || '';
  d.hidden = !s.description;
  const slides = document.getElementById('slides');
  slides.innerHTML = s.images
    .map((p, i) => `<img src="${esc(imgUrl(p))}" alt="${esc(s.title)}, photo ${i + 1} of ${s.images.length}" ${i ? 'loading="lazy"' : ''}>`)
    .join('');
  slides.scrollLeft = 0;
  const count = document.getElementById('count');
  count.textContent = s.images.length > 1 ? `Photo 1 of ${s.images.length}. Swipe to see more.` : '';
  slides.onscroll = () => {
    const i = Math.round(slides.scrollLeft / slides.clientWidth) + 1;
    if (s.images.length > 1) count.textContent = `Photo ${i} of ${s.images.length}. Swipe to see more.`;
  };
  document.getElementById('s-book').href = `book.html?style=${encodeURIComponent(s.id)}`;
  const wa = document.getElementById('s-wa');
  const href = waLink(`Hello No Jamus Collection, I like the style "${s.title}" (${s.category}). Is it available?`);
  if (href) { wa.href = href; wa.target = '_blank'; wa.rel = 'noopener'; wa.hidden = false; } else wa.hidden = true;
  if (!sheet.open) sheet.showModal();
  if (push) history.replaceState(null, '', `?style=${encodeURIComponent(s.id)}`);
}

filters.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  current = b.dataset.cat;
  renderFilters();
  renderGrid();
  history.replaceState(null, '', current === 'All' ? location.pathname : `?cat=${encodeURIComponent(current)}`);
});
grid.addEventListener('click', (e) => {
  const a = e.target.closest('[data-style]');
  if (!a) return;
  e.preventDefault();
  openStyle(a.dataset.style);
});
document.getElementById('close').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener('close', () => history.replaceState(null, '', current === 'All' ? location.pathname : `?cat=${encodeURIComponent(current)}`));

(async () => {
  try {
    all = await fetchStyles(200);
  } catch (e) {
    console.error(e);
    grid.innerHTML = '<p class="err">Styles could not load. Check your connection and refresh the page.</p>';
    return;
  }
  renderFilters();
  renderGrid();
  const id = new URLSearchParams(location.search).get('style');
  if (id) openStyle(id, false);
})();
