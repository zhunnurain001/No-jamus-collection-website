import { chrome, fetchStyles, imgUrl, esc, reveal, sb, CONFIG } from './site.js';
import { sitePhotos } from './spots.js';
import { serviceCards, fillSlots } from './services.js';
import { fetchPosts, postCard } from './posts.js';

chrome('home');

fetchPosts(3).then((posts) => {
  const box = document.getElementById('latest');
  if (!box || !posts.length) return;
  document.getElementById('latest-posts').innerHTML = posts.map(postCard).join('');
  box.hidden = false;
}).catch((e) => console.error(e));

const img = (p, alt, extra = 'loading="lazy"') => `<img src="${esc(imgUrl(p))}" alt="${esc(alt)}" decoding="async" ${extra}>`;

// Slow cross-fade between featured photos.
function slideshow(list, chosen) {
  const box = document.getElementById('hero-slides');
  const picks = [...list].sort((a, b) => Number(b.is_featured) - Number(a.is_featured)).slice(0, 4);
  // A chosen top picture replaces the slideshow of style photos.
  const urls = chosen ? [chosen] : picks.map((s) => imgUrl(s.images[0]));
  if (!urls.length) return;
  box.innerHTML = urls.map((u, i) => `<img ${i ? `data-src="${esc(u)}"` : `src="${esc(u)}" fetchpriority="high" class="on"`} alt="" decoding="async">`).join('');
  if (urls.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let at = 0;
  const load = (n) => { const el = box.children[n]; if (el.dataset.src) { el.src = el.dataset.src; delete el.dataset.src; } };
  setTimeout(() => load(1), 3000);
  setInterval(() => {
    if (document.hidden) return;
    const next = (at + 1) % urls.length;
    load(next);
    if (!box.children[next].complete) return; // wait for a slow connection
    box.children[at].classList.remove('on');
    at = next;
    box.children[at].classList.add('on');
    load((at + 1) % urls.length);
  }, 6000);
}

(async () => {
  const preview = document.getElementById('preview');
  let list = [];
  const photosReady = sitePhotos(sb, CONFIG).catch(() => ({}));
  try {
    list = await fetchStyles(60);
  } catch (e) {
    console.error(e);
    preview.className = '';
    preview.innerHTML = '<p class="err">Photos could not load. Check your connection and refresh the page.</p>';
  }
  const photos = await photosReady;
  serviceCards(document.getElementById('services'), list, photos);
  fillSlots(list, photos);
  slideshow(list, photos.hero);
  reveal(document);
  if (!list.length) {
    if (preview.className) { preview.className = ''; preview.innerHTML = '<div class="empty"><h3>New styles are on the way</h3><p>You can still book and describe the outfit you want.</p><a class="btn" href="book.html">Book a sewing</a></div>'; }
    return;
  }
  preview.innerHTML = list.slice(0, 6).map((s) => `<a class="tile" href="gallery.html?style=${encodeURIComponent(s.id)}">${img(s.images[0], `${s.title}, ${s.category}`)}<span class="cap"><b>${esc(s.title)}</b><small>${esc(s.category)}</small></span></a>`).join('');
  const shown = list.filter((s) => s.is_featured).concat(list.filter((s) => !s.is_featured)).slice(0, 3);
  document.getElementById('features').innerHTML = shown.map((s) => `<article class="feature">
    <div class="shot">${img(s.images[s.images.length - 1], s.title)}</div>
    <div><h3 style="font-size:2.2rem">${esc(s.title)}</h3><p class="muted" style="margin-top:.75rem">${esc(s.description || `From our ${s.category} work, made to your measurements.`)}</p>
      <a class="link" href="gallery.html?style=${encodeURIComponent(s.id)}">View this design</a></div></article>`).join('');
  document.getElementById('elegance').hidden = false;
  reveal(document);
})();
