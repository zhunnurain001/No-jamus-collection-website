import { CONFIG } from './config.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';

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

export function chrome(active) {
  const head = document.getElementById('site-header');
  if (head) {
    head.className = 'site-head';
    head.innerHTML = `
      <div class="wrap bar">
        <a class="brand" href="index.html" aria-label="${esc(CONFIG.BUSINESS)} home"><b>No Jamus</b> Collection</a>
        <nav aria-label="Main">
          <a href="gallery.html" ${active === 'gallery' ? 'aria-current="page"' : ''}>Styles</a>
          <a href="account.html" ${active === 'account' ? 'aria-current="page"' : ''}>Account</a>
          <a class="btn small" href="book.html" ${active === 'book' ? 'aria-current="page"' : ''}>Book a sewing</a>
        </nav>
      </div>`;
  }
  const foot = document.getElementById('site-footer');
  if (foot) {
    foot.className = 'site-foot';
    const phone = CONFIG.PHONE_DISPLAY ? `<p><a href="${esc(telLink())}">${esc(CONFIG.PHONE_DISPLAY)}</a></p>` : '';
    foot.innerHTML = `
      <div class="tape" aria-hidden="true"></div>
      <div class="wrap foot-grid">
        <div>
          <p class="foot-brand"><b>No Jamus</b> Collection</p>
          <p class="foot-tag">${esc(CONFIG.TAGLINE)}</p>
        </div>
        <div>
          <p>${esc(CONFIG.ADDRESS)}</p>
          ${phone}
          <p><a data-wa href="#">Message us on WhatsApp</a></p>
        </div>
        <div>
          <p><a href="gallery.html">Browse styles</a></p>
          <p><a href="book.html">Book a sewing</a></p>
          <p><a href="account.html">My account</a></p>
        </div>
      </div>
      <div class="wrap fine">© ${new Date().getFullYear()} ${esc(CONFIG.BUSINESS)}. All designs are made to measure.</div>`;
  }
  contactLinks();
  reveal();
}

// Fade sections in as the visitor scrolls to them.
function reveal() {
  if (!('IntersectionObserver' in window)) return;
  const seen = new IntersectionObserver((list) => list.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.sec-head, .svc, .steps li, #rail').forEach((el) => { el.classList.add('reveal'); seen.observe(el); });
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
