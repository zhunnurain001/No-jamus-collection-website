import { sb, chrome, esc, CONFIG } from './site.js';

chrome('team');
const box = document.getElementById('team');
const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

(async () => {
  const { data, error } = await sb.from('team_members').select('name,position,about,photo_path').eq('visible', true).order('sort').order('created_at').limit(100);
  if (error) { console.error(error); box.innerHTML = '<p class="empty">Could not load our team. Check your connection and reload.</p>'; return; }
  box.innerHTML = data.length ? data.map((m) => `<article class="staffcard">
    ${m.photo_path ? `<img src="${esc(`${CONFIG.SUPABASE_URL}/storage/v1/object/public/nojamus-posts/${m.photo_path}`)}" alt="${esc(m.name)}" loading="lazy">` : `<span class="initials" aria-hidden="true">${esc(initials(m.name))}</span>`}
    <h2>${esc(m.name)}</h2><p class="role">${esc(m.position)}</p>${m.about ? `<p>${esc(m.about)}</p>` : ''}</article>`).join('')
    : '<p class="empty">Our team will appear here soon.</p>';
})();
