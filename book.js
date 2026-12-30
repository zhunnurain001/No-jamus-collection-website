import { chrome, sb, fetchStyles, esc, fmtDate, waLink, compress, CONFIG } from './site.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';

chrome('book');

const form = document.getElementById('form');
const errEl = document.getElementById('error');
const btn = document.getElementById('submit');
const styleSel = document.getElementById('style');
let styles = [];
let guest = null; // visitor sign-in, only needed to upload photos (kept apart from the admin login)
const photoInput = document.getElementById('photos');
photoInput.addEventListener('change', () => {
  const box = document.getElementById('previews');
  box.querySelectorAll('img').forEach((i) => URL.revokeObjectURL(i.src));
  box.innerHTML = [...photoInput.files].slice(0, 3).map((f) => `<img src="${URL.createObjectURL(f)}" alt="Selected photo">`).join('');
});

async function uploadPhotos(files) {
  guest ||= createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nj-customer-auth' } });
  let { data: { session } } = await guest.auth.getSession();
  if (!session) {
    const s = await guest.auth.signInAnonymously();
    if (s.error) throw s.error;
    session = s.data.session;
  }
  const paths = [];
  for (const file of files) {
    const path = `booking/${session.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const up = await guest.storage.from('nojamus-requests').upload(path, await compress(file), { contentType: 'image/jpeg' });
    if (up.error) throw up.error;
    paths.push(path);
  }
  return paths;
}

const today = new Date();
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
document.getElementById('preferred_date').min = iso(today);
document.getElementById('event_date').min = iso(today);

(async () => {
  try { styles = await fetchStyles(200); } catch (e) { console.error(e); }
  styleSel.insertAdjacentHTML('beforeend', styles.map((s) => `<option value="${esc(s.id)}">${esc(s.title)} (${esc(s.category)})</option>`).join(''));
  const id = new URLSearchParams(location.search).get('style');
  if (id && styles.some((s) => s.id === id)) styleSel.value = id;
})();

function showError(msg) { errEl.textContent = msg; errEl.hidden = false; errEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); }

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errEl.hidden = true;
  const v = (n) => form.elements[n].value.trim();
  const name = v('full_name');
  const phone = v('phone');
  const digits = phone.replace(/\D/g, '');
  if (name.length < 2) return showError('Enter your name.');
  if (digits.length < 7 || !/^[\d\s+()-]+$/.test(phone)) return showError('Enter a valid phone number, for example 0801 234 5678.');
  if (!document.getElementById('consent').checked) return showError('Tick the box to agree that we may contact you.');

  const files = [...photoInput.files];
  if (files.length > 3) return showError('Choose no more than 3 photos.');

  const style = styles.find((s) => s.id === styleSel.value) || null;
  const row = {
    full_name: name,
    phone,
    style_id: style ? style.id : null,
    style_title: style ? style.title : null,
    occasion: v('occasion') || null,
    preferred_date: v('preferred_date') || null,
    event_date: v('event_date') || null,
    notes: v('notes') || null,
  };

  btn.disabled = true;
  btn.textContent = 'Sending…';
  // Honeypot: bots fill the hidden field. Pretend it worked, send nothing.
  const bot = form.elements['website'].value.trim() !== '';
  let error = null;
  if (!bot && files.length) {
    try {
      row.images = await uploadPhotos(files);
      ({ error } = await guest.from('booking_requests').insert(row));
    } catch (ex) { console.error(ex); error = { message: 'photo' }; }
  } else if (!bot) ({ error } = await sb.from('booking_requests').insert(row));
  btn.disabled = false;
  btn.textContent = 'Send booking request';

  if (error) {
    console.error(error);
    const m = String(error.message || '');
    return showError(m.includes('Too many booking requests') ? 'This number has sent several requests today. Please call or message us instead.'
      : m === 'photo' ? 'Your photos did not upload. Check your connection and try again, or remove them.'
      : 'Your request was not sent. Check your connection and try again.');
  }

  form.hidden = true;
  document.getElementById('d-name').textContent = name;
  document.getElementById('d-phone').textContent = phone;
  const items = [
    ['Style', row.style_title || 'My own idea'],
    ['Occasion', row.occasion || ''],
    ['Meet on', fmtDate(row.preferred_date)],
    ['Needed by', fmtDate(row.event_date)],
    ['Photos', row.images?.length ? `${row.images.length} sent` : ''],
  ].filter(([, val]) => val);
  document.getElementById('d-list').innerHTML = items.map(([k, val]) => `<dt>${esc(k)}</dt><dd>${esc(val)}</dd>`).join('');
  const msg = `Hello No Jamus Collection, I am ${name}. I just sent a booking request on your website.\nStyle: ${row.style_title || 'My own idea'}${row.occasion ? `\nOccasion: ${row.occasion}` : ''}${row.preferred_date ? `\nPreferred day: ${fmtDate(row.preferred_date)}` : ''}\nMy phone: ${phone}`;
  const href = waLink(msg);
  const wa = document.getElementById('d-wa');
  if (href) { wa.href = href; wa.hidden = false; }
  document.getElementById('done').hidden = false;
  document.getElementById('done').scrollIntoView({ block: 'start', behavior: 'smooth' });
});
