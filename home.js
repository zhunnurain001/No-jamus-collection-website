import { chrome, fetchStyles, styleCard, imgUrl, esc } from './site.js';

chrome('home');

(async () => {
  const rail = document.getElementById('rail');
  const frame = document.getElementById('hero-frame');
  let list = [];
  try {
    list = await fetchStyles(9);
  } catch (e) {
    console.error(e);
    rail.innerHTML = '<p class="err">Styles could not load. Check your connection and refresh the page.</p>';
    return;
  }
  if (!list.length) {
    rail.className = '';
    rail.innerHTML = `<div class="empty"><h3>New styles are on the way</h3>
      <p>We are adding photos of our latest work. You can still book now and describe the outfit you want.</p>
      <a class="btn dark" href="book.html">Book a sewing</a></div>`;
    return;
  }
  const lead = list.find((s) => s.is_featured) || list[0];
  frame.innerHTML = `<div class="ph"><img src="${esc(imgUrl(lead.images[0]))}" alt="${esc(lead.title)}, ${esc(lead.category)} style" fetchpriority="high"></div>
    <figcaption><a href="gallery.html?style=${encodeURIComponent(lead.id)}">${esc(lead.title)}</a>, ${esc(lead.category)}</figcaption>`;
  rail.innerHTML = list.map(styleCard).join('');
})();
