// Admin tabs: What's new posts, pop-up announcements and training applications.
import { sb, esc, fmtDate, compress } from './site.js';
import { postUrl, fetchPosts } from './posts.js';
import { downloadForm } from './form-pdf.js';
import { naira, PLANS, loadPlans } from './training-terms.js';

export const BUCKET = 'nojamus-posts';
const MAX_VIDEO = 50 * 1024 * 1024;
const DURATIONS = [['5', '5 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['1440', '1 day'], ['10080', '1 week'], ['', 'Until I remove it']];
const STATUSES = [['new', 'New'], ['contacted', 'Contacted'], ['accepted', 'Accepted'], ['declined', 'Declined']];
let apps = [];
export const newApplications = () => apps.filter((a) => a.status === 'new').length;

export async function loadApplications() {
  const { data, error } = await sb.from('training_applications').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) { console.error(error); return; }
  apps = data || [];
}

const rand = () => Math.random().toString(36).slice(2, 8);
async function upload(folder, file) {
  const video = file.type.startsWith('video/');
  if (video && file.size > MAX_VIDEO) throw new Error('That video is larger than 50 MB. Choose a shorter one.');
  if (video && !['video/mp4', 'video/webm', 'video/quicktime', 'video/3gpp'].includes(file.type)) throw new Error('That video type cannot be used. Choose an MP4 video.');
  const ext = video ? ({ 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/3gpp': '3gp' }[file.type] || 'mp4') : 'jpg';
  const path = `${folder}/${Date.now()}-${rand()}.${ext}`;
  const body = video ? file : await compress(file);
  const { error } = await sb.storage.from(BUCKET).upload(path, body, { contentType: video ? file.type : 'image/jpeg' });
  if (error) throw error;
  return { path, type: video ? 'video' : 'photo' };
}

// Runs a form submit with a busy button and a readable error.
function onSubmit(id, busy, fn) {
  const form = document.getElementById(id);
  const err = form.querySelector('.err');
  const btn = form.querySelector('[type=submit]');
  const label = btn.textContent;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true; btn.disabled = true; btn.textContent = busy;
    try { await fn(form); }
    catch (ex) {
      console.error(ex);
      err.textContent = /^(That|Enter|Choose)/.test(ex.message) ? ex.message : 'Could not save. Check your connection and try again.';
      err.hidden = false; btn.disabled = false; btn.textContent = label;
    }
  });
}

/* ---------- What's new ---------- */
export async function renderPosts(body, toast) {
  body.innerHTML = `<div class="panel"><h2>Post something new</h2>
    <form class="form" id="pform" novalidate>
      <div class="field"><label for="pt">Title</label><input id="pt" type="text" maxlength="80" placeholder="For example, New Ankara gown"></div>
      <div class="field"><label for="pc">A few words (optional)</label><textarea id="pc" maxlength="600"></textarea></div>
      <div class="field"><label for="pf">Photo or video</label><input id="pf" type="file" accept="image/*,video/*"><small>Videos up to 50 MB. Short ones load faster for customers.</small></div>
      <p class="err" role="alert" hidden></p>
      <div><button class="btn" type="submit">Post to website</button></div></form></div>
    <div class="panel"><h2>Your posts</h2><div id="plist"><p class="muted">Loading…</p></div></div>`;
  onSubmit('pform', 'Uploading… please wait', async () => {
    const title = document.getElementById('pt').value.trim();
    const file = document.getElementById('pf').files[0];
    if (title.length < 2) throw new Error('Enter a title.');
    if (!file) throw new Error('Choose a photo or video.');
    const up = await upload('posts', file);
    const { error } = await sb.from('posts').insert({ title, caption: document.getElementById('pc').value.trim() || null, media_type: up.type, media_path: up.path });
    if (error) { await sb.storage.from(BUCKET).remove([up.path]); throw error; }
    toast('Posted to your website');
    renderPosts(body, toast);
  });
  const list = document.getElementById('plist');
  try {
    const posts = await fetchPosts(100);
    list.innerHTML = posts.length ? posts.map((p) => `<div class="row">
      ${p.media_type === 'video' ? '<div class="nophoto">Video</div>' : `<img src="${esc(postUrl(p.media_path))}" alt="" loading="lazy">`}
      <div><h3>${esc(p.title)}</h3><p class="muted">${esc(fmtDate(p.created_at))}</p>
        <div class="acts"><button class="btn small ghost" data-del="${esc(p.id)}">Delete</button></div></div></div>`).join('') : '<p class="muted">Nothing posted yet.</p>';
    list.querySelectorAll('[data-del]').forEach((b) => { b.onclick = async () => {
      const p = posts.find((x) => x.id === b.dataset.del);
      if (!confirm(`Delete "${p.title}" from the website?`)) return;
      const { error } = await sb.from('posts').delete().eq('id', p.id);
      if (error) return toast('Could not delete. Try again.');
      await sb.storage.from(BUCKET).remove([p.media_path]);
      toast('Deleted');
      renderPosts(body, toast);
    }; });
  } catch (e) { console.error(e); list.innerHTML = '<p class="err">Could not load your posts.</p>'; }
}

/* ---------- pop-up ---------- */
export async function renderPopup(body, toast) {
  body.innerHTML = `<div class="panel"><h2>New pop-up</h2>
    <p class="muted">It pops up on your website, then disappears when the time ends.</p>
    <form class="form" id="aform" novalidate>
      <div class="field"><label for="at">Headline</label><input id="at" type="text" maxlength="80" placeholder="For example, New fabrics just arrived"></div>
      <div class="field"><label for="am">Message (optional)</label><textarea id="am" maxlength="400"></textarea></div>
      <div class="field"><label for="af">Picture (optional)</label><input id="af" type="file" accept="image/*"></div>
      <div class="field"><label for="ad">Show it for</label><select id="ad">${DURATIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
      <p class="err" role="alert" hidden></p>
      <div><button class="btn" type="submit">Show pop-up now</button></div></form></div>
    <div class="panel"><h2>Pop-ups</h2><div id="alist"><p class="muted">Loading…</p></div></div>`;
  onSubmit('aform', 'Publishing…', async () => {
    const title = document.getElementById('at').value.trim();
    if (title.length < 2) throw new Error('Enter a headline.');
    const file = document.getElementById('af').files[0];
    const image = file ? (await upload('popup', file)).path : null;
    const mins = document.getElementById('ad').value;
    const { error } = await sb.from('announcements').insert({ title, message: document.getElementById('am').value.trim() || null, image_path: image, minutes: mins ? Number(mins) : null });
    if (error) throw error;
    toast('Your pop-up is live');
    renderPopup(body, toast);
  });
  const { data, error } = await sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(20);
  const list = document.getElementById('alist');
  if (!list) return;
  if (error) { list.innerHTML = '<p class="err">Could not load pop-ups.</p>'; return; }
  const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const live = (a) => !a.expires_at || new Date(a.expires_at) > new Date();
  list.innerHTML = data.length ? data.map((a, i) => `<div class="row">
    <div class="nophoto">${live(a) ? 'Live' : 'Ended'}</div>
    <div><h3>${esc(a.title)}</h3><p class="muted">${!live(a) ? 'Ended' : a.expires_at ? `Ends ${esc(when(a.expires_at))}` : 'Stays until you remove it'}${live(a) && data.findIndex(live) !== i ? ' (hidden behind your newer pop-up)' : ''}</p>
      <div class="acts"><button class="btn small ghost" data-del="${esc(a.id)}">Remove</button></div></div></div>`).join('') : '<p class="muted">No pop-ups yet.</p>';
  list.querySelectorAll('[data-del]').forEach((b) => { b.onclick = async () => {
    const a = data.find((x) => x.id === b.dataset.del);
    if (!confirm(`Remove "${a.title}"?`)) return;
    const { error: e } = await sb.from('announcements').delete().eq('id', a.id);
    if (e) return toast('Could not remove. Try again.');
    if (a.image_path) await sb.storage.from(BUCKET).remove([a.image_path]);
    toast('Removed');
    renderPopup(body, toast);
  }; });
}

/* ---------- staff shown on the website (owner) ---------- */
export async function renderTeam(body, toast, editing = null) {
  const { data, error } = await sb.from('team_members').select('*').order('sort').order('created_at');
  if (error) { body.innerHTML = '<p class="err">Could not load your staff. Try again.</p>'; return; }
  const m = data.find((x) => x.id === editing) || {};
  body.innerHTML = `<div class="panel"><h2>${m.id ? 'Edit staff' : 'Add a staff'}</h2>
    <form class="form" id="tform" novalidate>
      <div class="field"><label for="tn">Name</label><input id="tn" type="text" maxlength="80" value="${esc(m.name || '')}"></div>
      <div class="field"><label for="tp">Position</label><input id="tp" type="text" maxlength="80" value="${esc(m.position || '')}" placeholder="For example, Head tailor"></div>
      <div class="field"><label for="ta">About (optional)</label><textarea id="ta" maxlength="300">${esc(m.about || '')}</textarea></div>
      <div class="field"><label for="tf">Photo (optional)</label><input id="tf" type="file" accept="image/*">${m.photo_path ? '<small>Leave empty to keep the current photo.</small>' : ''}</div>
      <div class="field"><label for="to">Order on the page</label><input id="to" type="number" min="1" max="999" value="${m.sort ?? data.length + 1}"><small>1 shows first.</small></div>
      <label><input id="tv" type="checkbox" ${m.visible === false ? '' : 'checked'}> Show on the website</label>
      <p class="err" role="alert" hidden></p>
      <div class="acts"><button class="btn" type="submit">${m.id ? 'Save changes' : 'Add to website'}</button>${m.id ? '<button class="btn ghost" type="button" id="tcancel">Cancel</button>' : ''}</div></form></div>
    <div class="panel"><h2>Your staff</h2>${data.length ? data.map((x) => `<div class="row">
      ${x.photo_path ? `<img src="${esc(`${postUrl(x.photo_path)}`)}" alt="" loading="lazy">` : '<div class="nophoto">No photo</div>'}
      <div><h3>${esc(x.name)}</h3><p class="muted">${esc(x.position)}${x.visible ? '' : ' (hidden)'}</p>
        <div class="acts"><button class="btn small ghost" data-edit="${esc(x.id)}">Edit</button><button class="btn small ghost" data-del="${esc(x.id)}">Remove</button></div></div></div>`).join('') : '<p class="muted">No staff added yet.</p>'}</div>`;
  onSubmit('tform', 'Saving…', async () => {
    const name = document.getElementById('tn').value.trim();
    const position = document.getElementById('tp').value.trim();
    if (name.length < 2 || position.length < 2) throw new Error('Enter the name and position.');
    const file = document.getElementById('tf').files[0];
    const photo = file ? (await upload('team', file)).path : m.photo_path || null;
    const row = { name, position, about: document.getElementById('ta').value.trim() || null, photo_path: photo, sort: Number(document.getElementById('to').value) || 100, visible: document.getElementById('tv').checked };
    const { error: e } = m.id ? await sb.from('team_members').update(row).eq('id', m.id) : await sb.from('team_members').insert(row);
    if (e) throw e;
    if (file && m.photo_path) await sb.storage.from(BUCKET).remove([m.photo_path]);
    toast('Saved');
    renderTeam(body, toast);
  });
  const cancel = document.getElementById('tcancel');
  if (cancel) cancel.onclick = () => renderTeam(body, toast);
  body.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = async () => { await renderTeam(body, toast, b.dataset.edit); body.scrollIntoView(); }; });
  body.querySelectorAll('[data-del]').forEach((b) => { b.onclick = async () => {
    const x = data.find((y) => y.id === b.dataset.del);
    if (!confirm(`Remove ${x.name} from the website?`)) return;
    const { error: e } = await sb.from('team_members').delete().eq('id', x.id);
    if (e) return toast('Could not remove. Try again.');
    if (x.photo_path) await sb.storage.from(BUCKET).remove([x.photo_path]);
    toast('Removed');
    renderTeam(body, toast);
  }; });
}

/* ---------- training applications ---------- */
// Owner: change the training prices shown on the website and the printed form.
async function priceEditor(body, toast) {
  await loadPlans(sb);
  if (!body.isConnected || body.querySelector('#prices')) return;
  body.insertAdjacentHTML('afterbegin', `<div class="panel"><h2>Training prices</h2><form class="form" id="prices" novalidate>
    ${PLANS.map((p) => `<div class="field"><label for="pr${p.months}">${p.label} (₦)</label><input id="pr${p.months}" type="number" min="1" inputmode="numeric" value="${p.fee}"></div>`).join('')}
    <p class="err" role="alert" hidden></p><div><button class="btn" type="submit">Save prices</button></div></form></div>`);
  onSubmit('prices', 'Saving…', async (form) => {
    const fees = PLANS.map((p) => [p.months, Number(document.getElementById(`pr${p.months}`).value)]);
    if (fees.some(([, f]) => !(f > 0 && f <= 1000000))) throw new Error('Enter every price as a number.');
    for (const [months, fee] of fees) {
      const { error } = await sb.from('training_plans').update({ fee }).eq('months', months);
      if (error) throw error;
    }
    toast('Prices saved');
    const b = form.querySelector('[type=submit]'); b.disabled = false; b.textContent = 'Save prices';
  });
}

export function renderApplications(body, toast, waLinkTo, refresh, isOwner) {
  const details = (a) => [['Duration', a.duration_months && `${a.duration_months} months`], ['Fee', a.fee && naira(a.fee)], ['Paid', naira(a.amount_paid)], ['Balance', a.fee && naira(Math.max(0, a.fee - a.amount_paid))], ['Rules', a.agreed_rules && 'Agreed and signed'], ['Emergency', a.emergency_name && `${a.emergency_name} ${a.emergency_phone || ''}`], ['Age', a.age], ['Gender', a.gender], ['Address', a.address], ['Education', a.education], ['Sewing experience', a.experience], ['Can start', a.start_when], ['Guardian', a.guardian_name && `${a.guardian_name}, ${a.guardian_phone}`], ['Applied', fmtDate(a.created_at)]].filter(([, v]) => v);
  body.innerHTML = apps.length ? apps.map((a) => {
    const wa = waLinkTo(a.phone, `Hello ${a.full_name}, this is No Jamus Collection about your tailoring training application.`);
    return `<article class="bk ${a.status === 'new' ? 'new' : ''}"><h3>${esc(a.full_name)}</h3>
      <dl>${details(a).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${a.reason ? `<p>${esc(a.reason)}</p>` : ''}
      <div class="acts"><a class="btn small" href="tel:${esc(a.phone.replace(/[^\d+]/g, ''))}">Call ${esc(a.phone)}</a>
        ${wa ? `<a class="btn small ghost" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
        <button class="btn small ghost" data-form="${esc(a.id)}">Download form</button>
        <button class="btn small ghost" data-pay="${esc(a.id)}">Set amount paid</button>
        <button class="btn small ghost" data-fee="${esc(a.id)}">Change fee</button>
        <select aria-label="Status for ${esc(a.full_name)}" data-status="${esc(a.id)}" style="width:auto">${STATUSES.map(([k, l]) => `<option value="${k}" ${a.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button class="btn small ghost" data-del="${esc(a.id)}">Delete</button></div></article>`;
  }).join('') : '<p class="muted">No applications yet. They appear here when someone applies on your website.</p>';
  if (isOwner) priceEditor(body, toast);
  const find = (id) => apps.find((a) => a.id === id);
  body.querySelectorAll('[data-form]').forEach((b) => { b.onclick = () => downloadForm(find(b.dataset.form)).catch((e) => toast(e.message)); });
  body.querySelectorAll('[data-pay]').forEach((b) => { b.onclick = async () => {
    const a = find(b.dataset.pay);
    const text = prompt(`Total amount ${a.full_name} has paid so far (₦)`, a.amount_paid || '');
    if (text === null) return;
    const amount = Number(text.replace(/[,₦\s]/g, ''));
    if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) return toast('Enter the amount as a number.');
    const { error } = await sb.from('training_applications').update({ amount_paid: amount }).eq('id', a.id);
    if (error) return toast('Could not save the amount.');
    a.amount_paid = amount; toast('Amount saved'); refresh();
  }; });
  body.querySelectorAll('[data-fee]').forEach((b) => { b.onclick = async () => {
    const a = find(b.dataset.fee);
    const text = prompt(`Agreed training fee for ${a.full_name} (₦)`, a.fee || '');
    if (text === null) return;
    const fee = Number(text.replace(/[,₦\s]/g, ''));
    if (!(fee > 0 && fee <= 1000000)) return toast('Enter the fee as a number.');
    const { error } = await sb.from('training_applications').update({ fee }).eq('id', a.id);
    if (error) return toast('Could not save the fee.');
    a.fee = fee; toast('Fee saved'); refresh();
  }; });
  body.querySelectorAll('[data-status]').forEach((s) => { s.onchange = async () => {
    const { error } = await sb.from('training_applications').update({ status: s.value }).eq('id', s.dataset.status);
    if (error) return toast('Could not update status.');
    find(s.dataset.status).status = s.value; toast('Status updated'); refresh();
  }; });
  body.querySelectorAll('[data-del]').forEach((b) => { b.onclick = async () => {
    if (!confirm(`Delete the application from ${find(b.dataset.del).full_name}?`)) return;
    const { error } = await sb.from('training_applications').delete().eq('id', b.dataset.del);
    if (error) return toast('Could not delete. Try again.');
    apps = apps.filter((a) => a.id !== b.dataset.del); refresh();
  }; });
}
