import { chrome, fetchStyles, imgUrl, esc, reveal } from './site.js';
import { serviceCards, fillSlots } from './services.js';

chrome('home');

const img = (p, alt, extra = 'loading="lazy"') => `<img src="${esc(imgUrl(p))}" alt="${esc(alt)}" decoding="async" ${extra}>`;

// Slow cross-fade between featured photos.
function slideshow(list) {
  const box = document.getElementById('hero-slides');
  const picks = [...list].sort((a, b) => Number(b.is_featured) - Number(a.is_featured)).slice(0, 4);
  if (!picks.length) return;
  box.innerHTML = picks.map((s, i) => img(s.images[0], '', i ? 'loading="lazy"' : 'fetchpriority="high" class="on"')).join('');
  if (picks.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let at = 0;
  setInterval(() => {
    if (document.hidden) return;
    box.children[at].classList.remove('on');
    at = (at + 1) % picks.length;
    box.children[at].classList.add('on');
  }, 6000);
}

(async () => {
  const preview = document.getElementById('preview');
  let list = [];
  try {
    list = await fetchStyles(60);
  } catch (e) {
    console.error(e);
    preview.className = '';
    preview.innerHTML = '<p class="err">Photos could not load. Check your connection and refresh the page.</p>';
  }
  serviceCards(document.getElementById('services'), list);
  fillSlots(list);
  reveal(document);
  if (!list.length) {
    if (preview.className) { preview.className = ''; preview.innerHTML = '<div class="empty"><h3>New styles are on the way</h3><p>You can still book and describe the outfit you want.</p><a class="btn" href="book.html">Book a sewing</a></div>'; }
    return;
  }
  slideshow(list);
  preview.innerHTML = list.slice(0, 6).map((s) => `<a class="tile" href="gallery.html?style=${encodeURIComponent(s.id)}">${img(s.images[0], `${s.title}, ${s.category}`)}<span class="cap"><b>${esc(s.title)}</b><small>${esc(s.category)}</small></span></a>`).join('');
  const shown = list.filter((s) => s.is_featured).concat(list.filter((s) => !s.is_featured)).slice(0, 3);
  document.getElementById('features').innerHTML = shown.map((s) => `<article class="feature">
    <div class="shot">${img(s.images[s.images.length - 1], s.title)}</div>
    <div><h3 style="font-size:2.2rem">${esc(s.title)}</h3><p class="muted" style="margin-top:.75rem">${esc(s.description || `From our ${s.category} work, made to your measurements.`)}</p>
      <a class="link" href="gallery.html?style=${encodeURIComponent(s.id)}">View this design</a></div></article>`).join('');
  document.getElementById('elegance').hidden = false;
  reveal(document);
})();
