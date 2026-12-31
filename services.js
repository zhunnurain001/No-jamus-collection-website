// Service cards. Photos come from the styles you have uploaded; no stock images.
import { esc, imgUrl, waLink } from './site.js';

export const SERVICES = [
  ['bridal', 'Bridal wear', 'Wedding, engagement and introduction outfits.', ['Bridal']],
  ['beadwork', 'Bead and stone work', 'Hand-finished beading and stone detailing.', ['Beadwork', 'Stonework']],
  ['northern', 'Northern traditional wear', 'Northern Nigerian styles, tailored to you.', ['Northern wear']],
  ['adire', 'Adire fashion', 'Tie-dye fabric shaped into modern pieces.', ['Adire']],
  ['ankara', 'Ankara and lace outfits', 'Bright prints and fine lace for every occasion.', []],
  ['corporate', 'Corporate outfits', 'Smart, comfortable clothing for work.', ['Corporate']],
  ['children', "Children's clothing", 'Neat, comfortable outfits for little ones.', []],
  ['alterations', 'Fashion alterations', 'Adjustments so your clothes fit properly.', []],
  ['training', 'Fashion training', 'Learn tailoring skills. Apply to train with us.', []],
];

export function serviceCards(el, styles, photos = {}) {
  if (!el) return;
  el.innerHTML = SERVICES.map(([id, title, text, cats]) => {
    const s = styles.find((x) => cats.includes(x.category));
    const href = id === 'training' ? 'apply.html' : cats.length ? `gallery.html?cat=${encodeURIComponent(cats[0])}`
      : waLink(`Hello No Jamus Collection, I would like to ask about ${title.toLowerCase()}.`) || 'contact.html';
    const out = href.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
    return `<a class="service" id="${id}" href="${esc(href)}"${out} style="scroll-margin-top:6rem">
      <div class="shot">${photos[id] || s ? `<img src="${esc(photos[id] || imgUrl(s.images[0]))}" alt="${esc(photos[id] ? title : s.title)}" loading="lazy" decoding="async">` : '<div class="art">NJ</div>'}</div>
      <div class="body"><h3>${title}</h3><p>${text}</p><span class="link">${id === 'training' ? 'Apply now' : cats.length ? 'Explore service' : 'Ask about this'}</span></div></a>`;
  }).join('');
}

// Fill the editorial photo frames: the owner's chosen picture first, otherwise a style photo.
export function fillSlots(styles, chosen = {}) {
  const photos = styles.flatMap((s) => s.images.map((p) => [imgUrl(p), s.title]));
  document.querySelectorAll('[data-slot]').forEach((el) => {
    const n = Number(el.dataset.slot);
    const own = chosen[`brand${n + 1}`];
    const hit = own ? [own, 'No Jamus Collection'] : photos[n];
    if (hit) el.innerHTML = `<img src="${esc(hit[0])}" alt="${esc(hit[1])}" loading="lazy" decoding="async">`;
  });
}
