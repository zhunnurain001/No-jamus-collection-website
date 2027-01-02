import { CONFIG } from './config.js';
import { createClient } from './vendor/supabase-2.120.1.js';

export { CONFIG };
export const sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nj-site-auth' },
});

export const CATEGORIES = ['Bridal', 'Beadwork', 'Stonework', 'Adire', 'Northern wear', 'Corporate', 'Casual', 'Other'];

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const imgUrl = (path) =>
  `${CONFIG.SUPABASE_URL}/storage/v1/object/public/${CONFIG.BUCKET}/${String(path).split('/').map(encodeURIComponent).join('/')}`;

export const fmtDate = (d) => {
  if (!d) return '';
  const dt = new Date(d.length === 10 ? d + 'T00:00:00' : d);
  return isNaN(dt) ? '' : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const waLink = (text = '') => {
  const n = String(CONFIG.WHATSAPP_NUMBER || '').replace(/\D/g, '');
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : '';
};
export const telLink = () => {
  const n = String(CONFIG.PHONE_DISPLAY || CONFIG.WHATSAPP_NUMBER || '').replace(/[^\d+]/g, '');
  return n ? `tel:${n}` : '';
};

export async function fetchStyles(limit = 60) {
  const { data, error } = await sb
    .from('styles')
    .select('id,title,category,description,images,is_featured,created_at')
    .eq('is_published', true)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export const styleCard = (s) => `
  <a class="card" href="gallery.html?style=${encodeURIComponent(s.id)}" data-style="${esc(s.id)}">
    <div class="ph"><img src="${esc(imgUrl(s.images[0]))}" alt="${esc(s.title)}, ${esc(s.category)} style" loading="lazy" decoding="async"></div>
    <h3>${esc(s.title)}</h3>
    <p>${esc(s.category)}</p>
  </a>`;

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

export function chrome(active) {
  const links = [
    ['home', 'index.html', 'Home'], ['about', 'about.html', 'About Us'], ['services', 'services.html', 'Our Services'],
    ['gallery', 'gallery.html', 'Gallery'], ['news', 'news.html', "What's New"], ['apply', 'apply.html', 'Training'], ['learn', 'learn.html', 'Learn Online'], ['team', 'team.html', 'Our Team'], ['book', 'book.html', 'Book a Sewing'], ['contact', 'contact.html', 'Contact'],
    ['account', 'account.html', 'Customer Account'],
  ];
  const link = ([k, href, label]) => `<a href="${href}" ${k === active ? 'aria-current="page"' : ''} class="${k === 'book' ? 'btn small' : ''}">${label}</a>`;
  const head = document.getElementById('site-header');
  if (head) {
    head.className = 'site-head';
    head.innerHTML = `
      <div class="wrap bar">
        <a class="brand" href="index.html" aria-label="${esc(CONFIG.BUSINESS)} home"><img class="logo" src="logo.png" alt="" width="48" height="48"><em>No Jamus<span>COLLECTION</span></em></a>
        <nav class="links" aria-label="Main">${links.map(link).join('')}</nav>
        <div class="head-tools"><a class="btn head-book" href="book.html">Book</a>
          <button type="button" class="burger" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><i></i><i></i><i></i></button></div>
      </div>`;
    drawer(links, active, head);
  }
  const foot = document.getElementById('site-footer');
  if (foot) {
    foot.className = 'site-foot';
    const phone = CONFIG.PHONE_DISPLAY ? `<li><a href="${esc(telLink())}">${esc(CONFIG.PHONE_DISPLAY)}</a></li>` : '';
    const list = (items) => `<ul>${items.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('')}</ul>`;
    foot.innerHTML = `
      <div class="wrap foot-grid">
        <div><p class="brand"><img class="logo" src="logo.png" alt="" width="48" height="48"><em>No Jamus<span>COLLECTION</span></em></p><p class="foot-tag">${esc(CONFIG.TAGLINE)}</p></div>
        <div><h3>Explore</h3>${list([['about.html', 'About Us'], ['gallery.html', 'Gallery'], ['news.html', "What's New"], ['apply.html', 'Learn Tailoring'], ['learn.html', 'Learn Online'], ['team.html', 'Our Team'], ['reviews.html', 'Reviews'], ['book.html', 'Book a Sewing'], ['account.html', 'Customer Account'], ['contact.html', 'Contact']])}</div>
        <div><h3>Services</h3>${list([['services.html#bridal', 'Bridal wear'], ['services.html#beadwork', 'Bead and stone work'], ['services.html#northern', 'Northern wear'], ['services.html#adire', 'Adire fashion'], ['services.html', 'All services']])}</div>
        <div><h3>Contact</h3><ul><li>${esc(CONFIG.ADDRESS)}</li>${phone}<li><a data-wa href="#">Message us on WhatsApp</a></li></ul></div>
      </div>
      <div class="wrap fine">© ${new Date().getFullYear()} ${esc(CONFIG.BUSINESS)}. All designs are made to measure.</div>`;
  }
  contactLinks();
  motion();
  popups();
}

// Slide-in menu for phones and tablets.
function drawer(links, active, head) {
  const menu = document.createElement('nav');
  menu.className = 'menu'; menu.id = 'menu'; menu.setAttribute('aria-label', 'Menu');
  menu.innerHTML = `<button type="button" class="x" aria-label="Close menu">×</button>${links.map(([k, href, label]) => `<a href="${href}" ${k === active ? 'aria-current="page"' : ''}>${label}</a>`).join('')}`;
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  document.body.append(scrim, menu);
  const burger = head.querySelector('.burger');
  const set = (open) => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    (open ? menu.querySelector('.x') : burger).focus({ preventScroll: true });
  };
  burger.addEventListener('click', () => set(true));
  scrim.addEventListener('click', () => set(false));
  menu.querySelector('.x').addEventListener('click', () => set(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) set(false); });
}

// Solid header after scrolling, gentle hero drift, and reveal on scroll.
function motion() {
  const head = document.getElementById('site-header');
  const onScroll = () => {
    head?.classList.toggle('solid', window.scrollY > 40);
    if (window.scrollY < window.innerHeight) document.documentElement.style.setProperty('--drift', `${Math.round(window.scrollY * 0.18)}px`);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  reveal(document);
}

export function reveal(root) {
  if (!('IntersectionObserver' in window)) return;
  const seen = new IntersectionObserver((list) => list.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' });
  root.querySelectorAll('.sec-head, .duo, .split>div, .service, .why li, .steps li, .feature, .closing .wrap').forEach((el) => {
    if (el.classList.contains('reveal')) return;
    el.classList.add('reveal'); seen.observe(el);
  });
}

export function contactLinks() {
  document.querySelectorAll('[data-wa]').forEach((a) => {
    const href = waLink(a.dataset.wa || 'Hello No Jamus Collection, I would like to ask about a style.');
    if (href) { a.href = href; a.target = '_blank'; a.rel = 'noopener'; }
    else a.hidden = true;
  });
  document.querySelectorAll('[data-tel]').forEach((a) => {
    const href = telLink();
    if (href) a.href = href; else a.hidden = true;
  });
}

// Shrinks a chosen photo before upload.
export async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That photo cannot be read. Use a JPG or PNG.')); i.src = url; });
    const k = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.76));
  } finally { URL.revokeObjectURL(url); }
}

// Pop-up announcements set by the owner. Each visitor sees one once; it closes by itself when it ends.
function popups() {
  let box = null, shownId = '';
  const seen = (id) => { try { return localStorage.getItem('nj-popup') === id; } catch { return false; } };
  const remember = (id) => { try { localStorage.setItem('nj-popup', id); } catch { /* private mode */ } };
  const check = async () => {
    if (document.hidden) return;
    const { data, error } = await sb.from('announcements').select('id,title,message,image_path,expires_at').order('created_at', { ascending: false }).limit(10);
    if (error) return;
    const live = (data || []).filter((a) => !a.expires_at || new Date(a.expires_at) > new Date(Date.now() - 60000));
    if (box && !live.some((a) => a.id === shownId)) box.close();
    const a = live[0];
    if (!a || box || seen(a.id) || document.querySelector('dialog[open]') || document.body.classList.contains('menu-open')) return;
    shownId = a.id;
    box = document.createElement('dialog');
    box.className = 'popup';
    box.innerHTML = `<button type="button" class="x" aria-label="Close">×</button>
      ${a.image_path ? `<img src="${esc(`${CONFIG.SUPABASE_URL}/storage/v1/object/public/nojamus-posts/${a.image_path}`)}" alt="">` : ''}
      <div><h2>${esc(a.title)}</h2>${a.message ? `<p>${esc(a.message)}</p>` : ''}<button type="button" class="btn">Close</button></div>`;
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('button')) box.close(); });
    box.addEventListener('close', () => { remember(shownId); box.remove(); box = null; });
    document.body.appendChild(box);
    box.showModal();
  };
  setTimeout(check, 1200);
  setInterval(check, 30000);
}
