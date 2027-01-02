import { sb, CONFIG, CATEGORIES, esc, imgUrl, fmtDate, waLink } from './site.js';
import { SPOTS, spotPath, sitePhotos } from './spots.js';
import { shrinkAll } from './shrink.js';
import { loadApplications, newApplications, renderPosts, renderPopup, renderApplications, renderTeam } from './admin-extra.js';

const app = document.getElementById('app');
const who = document.getElementById('who');
const logoutBtn = document.getElementById('logout');
const state = { tab: 'styles', styles: [], bookings: [], filter: 'new', canBook: false, editing: null, files: [], photos: {}, bookingPics: {} };

const toast = (msg) => {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
};

/* ---------- auth ---------- */
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  const { data: ok } = await sb.rpc('has_perm', { perm: 'upload_media' });
  if (!ok) return renderDenied(session.user.email);
  const { data: canBook } = await sb.rpc('has_perm', { perm: 'manage_appointments' });
  state.canBook = !!canBook;
  state.isOwner = !!(await sb.rpc('is_owner')).data;
  who.textContent = session.user.email;
  logoutBtn.hidden = false;
  await Promise.all([loadStyles(), loadPhotos(), state.canBook ? loadBookings() : null, state.canBook ? loadApplications() : null]);
  render();
}
logoutBtn.addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });

function renderLogin(msg = '') {
  who.textContent = ''; logoutBtn.hidden = true;
  app.innerHTML = `<form class="login" id="login">
    <h1>Admin sign in</h1>
    <div class="form">
      <div class="field"><label for="em">Email</label><input id="em" type="email" autocomplete="username" required></div>
      <div class="field"><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required></div>
      <label class="check"><input type="checkbox" id="showpw"><span>Show password</span></label>
      <p class="err" id="lerr" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p>
      <div><button class="btn" type="submit">Sign in</button></div>
      <p class="muted">Use the same login as your Fashion Manager app.</p>
    </div></form>`;
  document.getElementById('showpw').addEventListener('change', (e) => { document.getElementById('pw').type = e.target.checked ? 'text' : 'password'; });
  document.getElementById('login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.signInWithPassword({ email: document.getElementById('em').value.trim(), password: document.getElementById('pw').value });
    if (error) return renderLogin('Email or password is wrong. Try again.');
    boot();
  });
}
function renderDenied(email) {
  who.textContent = email; logoutBtn.hidden = false;
  app.innerHTML = `<div class="login"><h1>No access yet</h1>
    <p>This account is not approved to manage the website. Ask the owner to approve it and allow "upload media" in the Fashion Manager app.</p></div>`;
}

/* ---------- data ---------- */
async function loadStyles() {
  const { data, error } = await sb.from('styles').select('*').is('deleted_at', null).order('created_at', { ascending: false });
  if (error) { console.error(error); toast('Could not load styles.'); return; }
  state.styles = data || [];
}
async function loadBookings() {
  const { data, error } = await sb.from('booking_requests').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) { console.error(error); toast('Could not load bookings.'); return; }
  state.bookings = data || [];
  const paths = state.bookings.flatMap((b) => b.images || []);
  if (paths.length) {
    const { data: links } = await sb.storage.from('nojamus-requests').createSignedUrls(paths, 3600);
    state.bookingPics = Object.fromEntries((links || []).map((l) => [l.path, l.signedUrl]));
  }
}

async function loadPhotos() {
  try { state.photos = await sitePhotos(sb, CONFIG); }
  catch (e) { console.error(e); toast('Could not load website photos.'); }
}

/* ---------- render ---------- */
function render() {
  const newCount = state.bookings.filter((b) => b.status === 'new').length;
  const stats = [[state.styles.length, 'Styles'], [state.styles.filter((s) => s.is_published).length, 'Live on website'],
    ...(state.canBook ? [[newCount, 'New bookings'], [state.bookings.length, 'All bookings']] : [])];
  app.innerHTML = `<div class="admin-wrap">
    <div class="stats">${stats.map(([n, l]) => `<div class="stat"><b>${n}</b>${l}</div>`).join('')}</div>
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="styles" aria-selected="${state.tab === 'styles'}">Styles</button>
      <button class="tab" role="tab" data-tab="photos" aria-selected="${state.tab === 'photos'}">Website photos</button>
      <button class="tab" role="tab" data-tab="posts" aria-selected="${state.tab === 'posts'}">What’s new</button>
      <button class="tab" role="tab" data-tab="popup" aria-selected="${state.tab === 'popup'}">Pop-up</button>
      ${state.isOwner ? `<button class="tab" role="tab" data-tab="team" aria-selected="${state.tab === 'team'}">Staff</button>` : ''}
      ${state.canBook ? `<button class="tab" role="tab" data-tab="apps" aria-selected="${state.tab === 'apps'}">Applications${newApplications() ? `<span class="badge">${newApplications()}</span>` : ''}</button>` : ''}
      ${state.canBook ? `<button class="tab" role="tab" data-tab="bookings" aria-selected="${state.tab === 'bookings'}">Bookings${newCount ? `<span class="badge">${newCount}</span>` : ''}</button>` : ''}
    </div>
    <div id="tabbody"></div></div>`;
  const body = document.getElementById('tabbody');
  if (state.tab === 'styles') renderStyles();
  else if (state.tab === 'photos') renderPhotos();
  else if (state.tab === 'posts') renderPosts(body, toast);
  else if (state.tab === 'popup') renderPopup(body, toast);
  else if (state.tab === 'team') renderTeam(body, toast);
  else if (state.tab === 'apps') renderApplications(body, toast, waLinkTo, render, state.isOwner);
  else renderBookings();
}

function renderPhotos() {
  document.getElementById('tabbody').innerHTML = `<div class="panel"><h2>Website photos</h2>
    <p class="muted">Choose the picture for each place on your website. A place with no picture here shows one of your style photos, or the NJ design.</p>
    <p class="muted">Make your website faster: this makes photos already uploaded lighter and keeps a copy of each original. Keep this page open until it finishes.</p>
    <p><button class="btn small" type="button" id="shrink">Make old photos lighter</button> <span class="muted" id="shrink-note" role="status">${esc(state.shrinkNote || '')}</span></p>
    ${SPOTS.map(([key, label, hint]) => `<div class="row">
      ${state.photos[key] ? `<img src="${esc(state.photos[key])}" alt="">` : '<div class="nophoto">None</div>'}
      <div><h3>${esc(label)}</h3><p class="muted">${esc(hint)}</p>
        <div class="acts"><label class="btn small">${state.photos[key] ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" data-spot="${key}" hidden></label>
          ${state.photos[key] ? `<button class="btn small ghost" data-act="spot-remove" data-id="${key}">Remove</button>` : ''}</div></div></div>`).join('')}</div>`;
  document.getElementById('shrink').addEventListener('click', shrinkOld);
}

async function shrinkOld(e) {
  e.target.disabled = true;
  const note = (t) => { state.shrinkNote = t; const el = document.getElementById('shrink-note'); if (el) el.textContent = t; };
  const paths = [...new Set([...Object.keys(state.photos).map(spotPath), ...state.styles.flatMap((s) => s.images || [])])];
  const out = await shrinkAll(paths, resize, (i, n) => note(`Working on photo ${i} of ${n}…`));
  await loadPhotos();
  note(out.text);
  if (state.tab === 'photos') renderPhotos();
}

async function saveSpot(input) {
  const file = input.files[0];
  if (!file) return;
  const label = input.parentElement;
  label.firstChild.textContent = 'Uploading…';
  input.disabled = true;
  try {
    const blob = await resize(file);
    const { error } = await sb.storage.from(CONFIG.BUCKET).upload(spotPath(input.dataset.spot), blob, { contentType: blob.type, upsert: true, cacheControl: '60' });
    if (error) throw error;
    toast('Photo is on your website');
  } catch (e) {
    console.error(e);
    toast('Could not upload. Check your connection and try again.');
  }
  await loadPhotos();
  if (state.tab === 'photos') renderPhotos();
}

function renderStyles() {
  const e = state.editing ? state.styles.find((s) => s.id === state.editing) : null;
  const body = document.getElementById('tabbody');
  body.innerHTML = `
    <div class="panel">
      <h2>${e ? 'Edit style' : 'Add a new style'}</h2>
      <form class="form" id="sform" novalidate>
        <div class="field"><label for="t">Style name</label><input id="t" type="text" maxlength="80" value="${esc(e?.title)}" required></div>
        <div class="field"><label for="c">Category</label>
          <select id="c">${CATEGORIES.map((c) => `<option ${e?.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        <div class="field"><label for="d">Description</label><textarea id="d" maxlength="600" placeholder="Fabric, details, what makes it special">${esc(e?.description)}</textarea></div>
        ${e ? `<p class="muted">Photos cannot be changed here. To use different photos, delete this style and add it again.</p>` : `
        <div class="field"><label for="f">Photos (1 to 5)</label>
          <input id="f" type="file" accept="image/*" multiple>
          <small>The first photo is the cover. Photos are resized automatically.</small>
          <div class="thumbs" id="prev"></div></div>`}
        <label class="check"><input type="checkbox" id="pub" ${e ? (e.is_published ? 'checked' : '') : 'checked'}><span>Show on the website</span></label>
        <label class="check"><input type="checkbox" id="feat" ${e?.is_featured ? 'checked' : ''}><span>Feature on the home page</span></label>
        <p class="err" id="serr" role="alert" hidden></p>
        <div class="stack"><button class="btn" id="ssave" type="submit">${e ? 'Save changes' : 'Upload style'}</button>
          ${e ? '<button class="btn ghost" type="button" data-act="cancel">Cancel</button>' : ''}</div>
      </form>
    </div>
    <div class="panel"><h2>Your styles (${state.styles.length})</h2>
      ${state.styles.length ? state.styles.map(styleRow).join('') : '<p class="muted">No styles yet. Add your first one above.</p>'}</div>`;
  document.getElementById('sform').addEventListener('submit', saveStyle);
  const f = document.getElementById('f');
  if (f) f.addEventListener('change', () => {
    state.files = [...f.files].slice(0, 5);
    const prev = document.getElementById('prev');
    prev.innerHTML = '';
    state.files.forEach((file) => { const im = document.createElement('img'); im.alt = ''; im.src = URL.createObjectURL(file); prev.appendChild(im); });
  });
}
const styleRow = (s) => `<div class="row">
  <img src="${esc(imgUrl(s.images[0]))}" alt="" loading="lazy">
  <div><h3>${esc(s.title)}</h3>
    <div class="tags"><span class="tag">${esc(s.category)}</span>
      <span class="tag ${s.is_published ? 'on' : ''}">${s.is_published ? 'Live' : 'Hidden'}</span>
      ${s.is_featured ? '<span class="tag on">Featured</span>' : ''}
      <span class="tag">${s.images.length} photo${s.images.length > 1 ? 's' : ''}</span></div>
    <div class="acts">
      <button class="btn small ghost" data-act="toggle-pub" data-id="${esc(s.id)}">${s.is_published ? 'Hide' : 'Show on website'}</button>
      <button class="btn small ghost" data-act="toggle-feat" data-id="${esc(s.id)}">${s.is_featured ? 'Unfeature' : 'Feature'}</button>
      <button class="btn small ghost" data-act="edit" data-id="${esc(s.id)}">Edit</button>
      <button class="btn small ghost" data-act="delete" data-id="${esc(s.id)}">Delete</button></div></div></div>`;

const STATUSES = [['new', 'New'], ['contacted', 'Contacted'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];
function renderBookings() {
  const body = document.getElementById('tabbody');
  const counts = Object.fromEntries(STATUSES.map(([k]) => [k, state.bookings.filter((b) => b.status === k).length]));
  const list = state.filter === 'all' ? state.bookings : state.bookings.filter((b) => b.status === state.filter);
  body.innerHTML = `<div class="filters" role="group" aria-label="Filter bookings">
    <button class="chip" data-act="bfilter" data-v="all" aria-pressed="${state.filter === 'all'}">All (${state.bookings.length})</button>
    ${STATUSES.map(([k, l]) => `<button class="chip" data-act="bfilter" data-v="${k}" aria-pressed="${state.filter === k}">${l} (${counts[k]})</button>`).join('')}</div>
    ${list.length ? list.map(bookingCard).join('') : '<p class="muted">No bookings in this list.</p>'}`;
}
const bookingCard = (b) => {
  const wa = waLinkTo(b.phone, `Hello ${b.full_name}, this is No Jamus Collection about your booking request.`);
  const tel = 'tel:' + String(b.phone).replace(/[^\d+]/g, '');
  const rows = [['Style', b.style_title || 'Own idea'], ['Occasion', b.occasion], ['Meet on', fmtDate(b.preferred_date)], ['Needed by', fmtDate(b.event_date)], ['Received', fmtDate(b.created_at)]].filter(([, v]) => v);
  return `<article class="bk ${b.status === 'new' ? 'new' : ''}"><h3>${esc(b.full_name)}</h3>
    <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${b.notes ? `<p>${esc(b.notes)}</p>` : ''}
    <div class="thumbs">${(b.images || []).map((p) => state.bookingPics[p] ? `<a href="${esc(state.bookingPics[p])}" target="_blank" rel="noopener"><img src="${esc(state.bookingPics[p])}" alt="Customer's picture"></a>` : '').join('')}</div>
    <div class="acts"><a class="btn small" href="${esc(tel)}">Call ${esc(b.phone)}</a>
      ${wa ? `<a class="btn small ghost" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      <select aria-label="Status for ${esc(b.full_name)}" data-act="status" data-id="${esc(b.id)}" style="width:auto">
        ${STATUSES.map(([k, l]) => `<option value="${k}" ${b.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></article>`;
};
function waLinkTo(phone, text) {
  let d = String(phone).replace(/\D/g, '');
  if (d.length < 7) return '';
  if (d.startsWith('0')) d = '234' + d.slice(1);       // Nigerian local format -> international
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

/* ---------- actions ---------- */
async function resize(file, max = 1280) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  const w0 = bmp.width, h0 = bmp.height, k = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const make = (type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process photo'))), type, q));
  const webp = await make('image/webp', 0.76);
  return webp.type === 'image/webp' ? webp : make('image/jpeg', 0.78);
}

async function saveStyle(ev) {
  ev.preventDefault();
  const err = document.getElementById('serr');
  const fail = (m) => { err.textContent = m; err.hidden = false; };
  err.hidden = true;
  const title = document.getElementById('t').value.trim();
  if (title.length < 2) return fail('Enter the style name.');
  const base = {
    title, category: document.getElementById('c').value,
    description: document.getElementById('d').value.trim() || null,
    is_published: document.getElementById('pub').checked,
    is_featured: document.getElementById('feat').checked,
  };
  const btn = document.getElementById('ssave');
  btn.disabled = true;
  try {
    if (state.editing) {
      btn.textContent = 'Saving…';
      const { error } = await sb.from('styles').update(base).eq('id', state.editing);
      if (error) throw error;
      state.editing = null;
      toast('Changes saved');
    } else {
      if (!state.files.length) { btn.disabled = false; return fail('Choose at least one photo.'); }
      const id = crypto.randomUUID();
      const paths = [];
      try {
        for (let i = 0; i < state.files.length; i++) {
          btn.textContent = `Uploading photo ${i + 1} of ${state.files.length}…`;
          const blob = await resize(state.files[i]);
          const path = `styles/${id}/${i + 1}.jpg`;
          const { error } = await sb.storage.from(CONFIG.BUCKET).upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '31536000' });
          if (error) throw error;
          paths.push(path);
        }
        btn.textContent = 'Saving…';
        const { error } = await sb.from('styles').insert({ id, ...base, images: paths });
        if (error) throw error;
      } catch (e) {
        if (paths.length) await sb.storage.from(CONFIG.BUCKET).remove(paths);
        throw e;
      }
      state.files = [];
      toast(base.is_published ? 'Style uploaded and live' : 'Style uploaded (hidden)');
    }
    await loadStyles();
    render();
  } catch (e) {
    console.error(e);
    btn.disabled = false;
    btn.textContent = state.editing ? 'Save changes' : 'Upload style';
    fail('Could not save. Check your connection and try again.');
  }
}

app.addEventListener('click', async (e) => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { state.tab = tab.dataset.tab; state.editing = null; return render(); }
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT') return;
  const act = el.dataset.act, id = el.dataset.id;
  const s = state.styles.find((x) => x.id === id);
  if (act === 'spot-remove') {
    if (!confirm('Remove this picture from the website?')) return;
    const { error } = await sb.storage.from(CONFIG.BUCKET).remove([spotPath(id)]);
    if (error) return toast('Could not remove. Try again.');
    await loadPhotos(); toast('Photo removed'); return renderPhotos();
  }
  if (act === 'bfilter') { state.filter = el.dataset.v; return renderBookings(); }
  if (act === 'cancel') { state.editing = null; return renderStyles(); }
  if (act === 'edit') { state.editing = id; renderStyles(); return window.scrollTo({ top: 0, behavior: 'smooth' }); }
  if (act === 'toggle-pub' || act === 'toggle-feat') {
    const patch = act === 'toggle-pub' ? { is_published: !s.is_published } : { is_featured: !s.is_featured };
    const { error } = await sb.from('styles').update(patch).eq('id', id);
    if (error) return toast('Could not update. Try again.');
    await loadStyles(); return renderStyles();
  }
  if (act === 'delete') {
    if (!confirm(`Delete "${s.title}"? Its photos will be removed from the website.`)) return;
    const { error } = await sb.from('styles').update({ deleted_at: new Date().toISOString(), is_published: false }).eq('id', id);
    if (error) return toast('Could not delete. Try again.');
    await sb.storage.from(CONFIG.BUCKET).remove(s.images);
    await loadStyles(); toast('Style deleted'); return renderStyles();
  }
});
app.addEventListener('change', async (e) => {
  const spot = e.target.closest('input[data-spot]');
  if (spot) return saveSpot(spot);
  const sel = e.target.closest('select[data-act="status"]');
  if (!sel) return;
  const { error } = await sb.from('booking_requests').update({ status: sel.value }).eq('id', sel.dataset.id);
  if (error) { toast('Could not update status.'); return loadBookings().then(render); }
  const b = state.bookings.find((x) => x.id === sel.dataset.id);
  if (b) b.status = sel.value;
  toast('Status updated');
  render();
});

boot();
