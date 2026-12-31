// Price guide, opening hours, map and customer reviews. Each part fills its own box if the page has one.
import { sb, esc, fmtDate } from './site.js';
const $ = (id) => document.getElementById(id);
const naira = (n) => '₦' + Number(n).toLocaleString('en-NG');
const stars = (n) => `<span class="stars" role="img" aria-label="${n} out of 5">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;

async function prices() {
  const box = $('prices'); if (!box) return;
  const { data, error } = await sb.from('price_items').select('item,price_from,note').order('sort').order('created_at');
  if (error || !data.length) return;
  $('price-list').innerHTML = data.map((p) => `<li><div><b>${esc(p.item)}</b>${p.note ? `<small>${esc(p.note)}</small>` : ''}</div><span>from ${naira(p.price_from)}</span></li>`).join('');
  box.hidden = false;
}

async function visit() {
  const box = $('visit'); if (!box) return;
  const { data: s, error } = await sb.from('shop_info').select('address,hours,map_query').eq('id', 1).maybeSingle();
  if (error || !s || !(s.address || s.hours || s.map_query)) return;
  const place = s.map_query || s.address;
  $('visit-text').innerHTML = `${s.address ? `<h3>Address</h3><p>${esc(s.address)}</p>` : ''}${s.hours ? `<h3>Opening hours</h3><p class="hours">${esc(s.hours)}</p>` : ''}${place ? `<p><a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}">Get directions</a></p>` : ''}`;
  if (place) $('visit-map').innerHTML = `<iframe title="Map to our shop" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(place)}&output=embed"></iframe>`;
  box.hidden = false;
}

async function reviews() {
  const list = $('reviews'); if (!list) return;
  const short = list.dataset.short === 'yes';
  const { data, error } = await sb.from('reviews').select('name,rating,comment,created_at').eq('status', 'approved').order('created_at', { ascending: false }).limit(short ? 3 : 100);
  if (error) { list.innerHTML = '<p class="empty">Could not load reviews.</p>'; return; }
  list.innerHTML = data.length ? data.map((r) => `<figure class="quote">${stars(r.rating)}<blockquote>${esc(r.comment)}</blockquote><figcaption>${esc(r.name)}, ${fmtDate(r.created_at)}</figcaption></figure>`).join('') : '<p class="empty">No reviews yet. Be the first to tell us how we did.</p>';
  if (short && data.length) $('home-reviews').hidden = false;
}

function reviewForm() {
  const form = $('review'); if (!form) return;
  const err = form.querySelector('.err'); const btn = form.querySelector('[type=submit]');
  const fail = (m) => { err.textContent = m; err.hidden = false; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); err.hidden = true;
    const name = form.elements.who.value.trim(), comment = form.elements.comment.value.trim(), rating = Number(form.elements.rating.value);
    if (name.length < 2) return fail('Enter your name.');
    if (!rating) return fail('Choose your stars.');
    if (comment.length < 5) return fail('Write a few words about your experience.');
    btn.disabled = true;
    let error = null;
    if (!form.elements.website.value) ({ error } = await sb.from('reviews').insert({ name, rating, comment }));
    btn.disabled = false;
    if (error) return fail('Your review was not sent. Check your connection and try again.');
    form.hidden = true; $('review-done').hidden = false;
  });
}
prices(); visit(); reviews(); reviewForm();
