// Customer account: register with name + phone, order, track, and download measurements.
import { chrome, fetchStyles, esc, fmtDate, waLink, compress, CONFIG } from './site.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';

chrome('account');

// Separate login storage so it never clashes with the website admin login.
const db = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nj-customer-auth' } });
const app = document.getElementById('app');
const norm = (p) => String(p || '').replace(/\D/g, '').replace(/^234/, '0');
let data = { account: null };
let styles = [];
// The number opened in this browser tab. Closing the tab locks the account again.
let openPhone = '';
try { openPhone = sessionStorage.getItem('nj-open') || ''; } catch { /* private mode */ }
const setOpen = (p) => { openPhone = p; try { if (p) sessionStorage.setItem('nj-open', p); else sessionStorage.removeItem('nj-open'); } catch { /* private mode */ } };
let devices = []; // accounts saved on this phone: name, last 4 digits, status
let watcher = 0;

const STATUS = { pending: 'Waiting for reply', accepted: 'Accepted', rejected: 'Not accepted', cancelled: 'Cancelled', confirmed: 'Confirmed', fabric_awaiting: 'Waiting for fabric', in_progress: 'Being sewn', ready_for_fitting: 'Ready for fitting', fitting_completed: 'Fitting done', alteration_required: 'Being adjusted', ready_for_collection: 'Ready for collection', delivered: 'Delivered' };

const friendly = (e) => {
  const m = String(e?.message || e);
  if (/anonymous/i.test(m)) return 'Customer accounts are not switched on yet. Please contact us.';
  if (/fetch|network/i.test(m)) return 'No internet connection. Connect and try again.';
  return m;
};

async function load() {
  data = { account: null }; devices = [];
  const { data: { session } } = await db.auth.getSession();
  if (!session) return;
  const d = await db.rpc('portal_devices');
  if (d.error) throw d.error;
  devices = d.data || [];
  if (!openPhone) return;
  const r = await db.rpc('portal_data', { p_phone: openPhone });
  if (r.error) throw r.error;
  data = r.data;
}

function onSubmit(id, fn) {
  const form = document.getElementById(id);
  const err = form.querySelector('.err');
  const btn = form.querySelector('[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true; btn.disabled = true;
    try { await fn(form); }
    catch (ex) { console.error(ex); err.textContent = friendly(ex); err.hidden = false; btn.disabled = false; }
  });
}

const PILL = { approved: 'Ready', pending: 'Waiting for approval', rejected: 'Not approved' };
const initials = (n) => String(n).trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function showRegister(phone = '', why = '') {
  clearInterval(watcher);
  app.innerHTML = `<ul class="perks"><li><b>Order</b>Send your style</li><li><b>Track</b>See your delivery date</li><li><b>Measure</b>Keep your sizes</li></ul>
    <form class="form" id="reg" novalidate>
    <h2>${why ? 'Ask for access' : 'Create or open your account'}</h2>
    <p class="muted">${why || 'New here, or using a new phone? Fill this in. We confirm it is you before your measurements show.'}</p>
    <div class="field"><label for="name">Your full name</label><input id="name" name="name" autocomplete="name" maxlength="80" required></div>
    <div class="field"><label for="phone">Phone number</label><input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="20" placeholder="0801 234 5678" value="${esc(phone)}" required></div>
    <label class="check"><input type="checkbox" name="consent"><span>I agree that No Jamus Collection may keep my details and contact me.</span></label>
    <p class="err" role="alert" hidden></p>
    <div><button class="btn" type="submit">Continue</button></div>
    ${devices.length ? '<p><button type="button" class="link-btn" id="back">Back to saved accounts</button></p>' : ''}</form>`;
  if (devices.length) document.getElementById('back').onclick = showProfiles;
  onSubmit('reg', async (f) => {
    const name = f.elements.name.value.trim(), num = f.elements.phone.value.trim();
    if (name.length < 2) throw new Error('Enter your name.');
    if (norm(num).length < 10) throw new Error('Enter your full phone number.');
    if (!f.elements.consent.checked) throw new Error('Tick the box to continue.');
    const { data: { session } } = await db.auth.getSession();
    if (!session) { const s = await db.auth.signInAnonymously(); if (s.error) throw s.error; }
    const r = await db.rpc('portal_register', { p_name: name, p_phone: num });
    if (r.error) throw r.error;
    setOpen(norm(num)); tab = 'orders';
    await start();
  });
}

function showProfiles() {
  clearInterval(watcher);
  app.innerHTML = `<div class="chooser"><h2>Welcome back</h2><p class="muted">Tap your name, then enter your phone number.</p>
    <ul class="profiles">${devices.map((d, i) => `<li><button type="button" class="profile" data-i="${i}" aria-expanded="false">
      <span class="mono" aria-hidden="true">${esc(initials(d.full_name))}</span>
      <span class="who-text"><b>${esc(d.full_name)}</b><small>Number ending ${esc(d.last4)}</small></span>
      <span class="pill ${esc(d.status)}">${PILL[d.status] || ''}</span></button></li>`).join('')}</ul>
    <form class="form box" id="gate" novalidate hidden>
      <div class="field"><label for="phone">Phone number for <span id="gate-name"></span></label><input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="20" required></div>
      <p class="err" role="alert" hidden></p>
      <div><button class="btn" type="submit">Open my account</button></div></form>
    <p><button type="button" class="link-btn" id="another">Use another number</button></p></div>`;
  const form = document.getElementById('gate');
  let picked = null;
  app.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => {
    picked = devices[Number(b.dataset.i)];
    app.querySelectorAll('[data-i]').forEach((x) => x.setAttribute('aria-expanded', String(x === b)));
    b.parentElement.append(form);
    form.hidden = false; form.querySelector('.err').hidden = true;
    form.querySelector('[type=submit]').disabled = false;
    document.getElementById('gate-name').textContent = picked.full_name;
    form.elements.phone.value = ''; form.elements.phone.focus();
  }; });
  document.getElementById('another').onclick = () => showRegister();
  onSubmit('gate', async (f) => {
    const num = norm(f.elements.phone.value);
    if (!num.endsWith(picked.last4) || num.length < 10) throw new Error('That is not the number for this account.');
    const r = await db.rpc('portal_data', { p_phone: num });
    if (r.error) throw r.error;
    if (!r.data.account) throw new Error('That is not the number for this account.');
    setOpen(num); tab = 'orders';
    await start();
  });
}

// While approval is pending, check quietly and open up as soon as the owner approves.
function watchApproval() {
  clearInterval(watcher);
  if (data.account?.status !== 'pending') return;
  watcher = setInterval(async () => {
    if (document.hidden || !openPhone) return;
    const r = await db.rpc('portal_data', { p_phone: openPhone }).catch(() => null);
    if (r?.data?.account && r.data.account.status !== 'pending') start();
  }, 20000);
}

function accessCard(a) {
  const wa = waLink(`Hello No Jamus Collection, I am ${a.full_name} (${a.phone}). Please approve this phone for my account. My code is ${a.code}.`);
  return `<div class="access"><h3>One last step: we confirm it is you</h3>
    <p>This protects your measurements. Send us your code and we will approve this phone.</p>
    <p class="code" aria-label="Your code">${esc(a.code)}</p>
    <ol class="track"><li class="done">Request sent</li><li>We confirm</li><li>Account open</li></ol>
    ${wa ? `<a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">Send code on WhatsApp</a>` : ''}
    <p class="muted">This page opens up by itself after approval. You can already send an order.</p></div>`;
}

function downloadMeasurements(m) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 250 + m.values.length * 46;
  const g = c.getContext('2d');
  g.fillStyle = '#FBFBFE'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#1B2452'; g.font = 'bold 38px serif'; g.fillText('No Jamus Collection', 50, 70);
  g.font = '28px sans-serif'; g.fillText(`${data.account.full_name}  ·  ${data.account.phone}`, 50, 125);
  g.fillText(`Measured ${fmtDate(m.taken_on)} (${m.unit === 'cm' ? 'centimetres' : 'inches'})`, 50, 168);
  m.values.forEach((v, i) => {
    const y = 230 + i * 46;
    g.textAlign = 'left'; g.fillText(v.label, 50, y);
    g.textAlign = 'right'; g.fillText(String(v.value), 850, y);
    g.fillStyle = '#DDE0F0'; g.fillRect(50, y + 12, 800, 1); g.fillStyle = '#1B2452';
  });
  c.toBlob((blob) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `my-measurements-${m.taken_on}.png`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  });
}

let tab = 'orders';
const STEPS = ['Confirmed', 'Sewing', 'Fitting', 'Ready', 'Delivered'];
const STEP_OF = { pending: 0, confirmed: 0, fabric_awaiting: 0, in_progress: 1, ready_for_fitting: 2, fitting_completed: 2, alteration_required: 2, ready_for_collection: 3, delivered: 4 };

function dashboard() {
  const a = data.account;
  const notice = a.status === 'pending' ? accessCard(a)
    : a.status === 'rejected' ? '<div class="note"><b>Account not approved.</b> Please call or message us.</div>' : '';
  const requests = (data.requests || []).filter((r) => r.status !== 'accepted').map((r) => `<article class="box">
    <div class="box-head"><h3>${esc(r.style_title)}</h3><span class="tag ${esc(r.status)}">${esc(STATUS[r.status] || r.status)}</span></div>
    <small>Sent ${esc(fmtDate(r.created_at))}</small>
    ${r.reject_reason ? `<p>${esc(r.reject_reason)}</p>` : ''}
    ${r.status === 'pending' ? `<p><button type="button" class="link-btn" data-cancel="${esc(r.id)}">Cancel request</button></p>` : ''}</article>`).join('');
  const orders = (data.orders || []).map((o) => {
    const at = STEP_OF[o.status];
    return `<article class="box">
    <div class="box-head"><h3>${esc(o.style_name)}</h3><span class="tag">${esc(STATUS[o.status] || o.status)}</span></div>
    <small>Order ${esc(o.order_number)}</small>
    ${o.expected_delivery && o.status !== 'cancelled' ? `<div class="due"><small>Delivery date</small><strong>${esc(fmtDate(o.expected_delivery))}</strong></div>` : ''}
    ${at === undefined ? '' : `<ol class="track">${STEPS.map((s, i) => `<li class="${i <= at ? 'done' : ''}">${s}</li>`).join('')}</ol>`}</article>`;
  }).join('');
  const meas = (data.measurements || []).map((m, i) => `<article class="box">
    <div class="box-head"><h3>${esc(fmtDate(m.taken_on))}</h3><span class="tag">${m.unit === 'cm' ? 'cm' : 'inches'}</span></div>
    <table class="meas">${m.values.map((v) => `<tr><td>${esc(v.label)}</td><td>${esc(v.value)}</td></tr>`).join('')}</table>
    <p><button type="button" class="btn small" data-dl="${i}">Download</button></p></article>`).join('');

  const order = a.status === 'rejected' ? '<p class="muted">Ordering is not available on this account.</p>' : `<form class="form box" id="order" novalidate>
    <div class="field"><label for="style">Choose a style</label><select id="style" name="style"><option value="">My own style</option>${styles.map((s) => `<option value="${esc(s.id)}">${esc(s.title)} (${esc(s.category)})</option>`).join('')}</select></div>
    <div class="field"><label for="title">Name of your style</label><input id="title" name="title" maxlength="80" placeholder="Needed if you chose My own style"></div>
    <div class="field"><label class="drop" for="photos"><span>Add photos of your style</span><small>Up to 3 photos</small><input id="photos" name="photos" type="file" accept="image/*" multiple></label><div class="previews" id="previews"></div></div>
    <div class="field"><label for="color">Colour or fabric</label><input id="color" name="color" maxlength="60"></div>
    <div class="field"><label for="qty">How many</label><input id="qty" name="qty" type="number" min="1" max="50" value="1"></div>
    <div class="field"><label for="by">Date you need it</label><input id="by" name="by" type="date" min="${new Date().toLocaleDateString('en-CA')}"></div>
    <div class="field"><label for="details">Details</label><textarea id="details" name="details" maxlength="800"></textarea></div>
    <p class="err" role="alert" hidden></p>
    <div><button class="btn" type="submit">Send order</button></div></form>`;

  const panes = {
    orders: requests + orders || '<div class="box"><p class="muted">No orders yet. Tap New order to start.</p></div>',
    new: order,
    meas: meas || `<div class="box"><p class="muted">${a.status === 'approved' ? 'No measurements recorded yet.' : 'These appear after your account is approved.'}</p></div>`,
  };
  app.innerHTML = `<div class="portal">
    <div class="member"><span class="house">No Jamus Collection</span><div><h2>${esc(a.full_name)}</h2><p>${esc(a.phone)}</p></div></div>
    <p class="tools"><button type="button" class="link-btn" id="refresh">Refresh</button><button type="button" class="link-btn" id="close">Lock or switch account</button></p>
    ${notice}
    <div class="tabs">${[['orders', 'My orders'], ['new', 'New order'], ['meas', 'Measurements']].map(([k, l]) => `<button type="button" data-tab="${k}">${l}</button>`).join('')}</div>
    ${Object.entries(panes).map(([k, h]) => `<div data-pane="${k}">${h}</div>`).join('')}</div>`;

  const show = (k) => {
    tab = k;
    app.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== k; });
    app.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.tab === k)));
  };
  app.querySelectorAll('[data-tab]').forEach((t) => { t.onclick = () => show(t.dataset.tab); });
  show(tab);

  document.getElementById('refresh').onclick = start;
  document.getElementById('close').onclick = () => { setOpen(''); data = { account: null }; showProfiles(); };
  watchApproval();
  app.querySelectorAll('[data-dl]').forEach((b) => { b.onclick = () => downloadMeasurements(data.measurements[Number(b.dataset.dl)]); });
  app.querySelectorAll('[data-cancel]').forEach((b) => { b.onclick = async () => {
    if (!confirm('Cancel this request?')) return;
    const r = await db.rpc('portal_cancel', { p_id: b.dataset.cancel });
    if (r.error) alert(friendly(r.error)); else await start();
  }; });
  if (a.status === 'rejected') return;
  document.getElementById('photos').onchange = (e) => {
    const box = document.getElementById('previews');
    box.querySelectorAll('img').forEach((i) => URL.revokeObjectURL(i.src));
    box.innerHTML = [...e.target.files].slice(0, 3).map((f) => `<img src="${URL.createObjectURL(f)}" alt="Selected photo">`).join('');
  };
  onSubmit('order', async (f) => {
    const style = styles.find((s) => s.id === f.elements.style.value);
    const title = style ? style.title : f.elements.title.value.trim();
    const files = [...f.elements.photos.files];
    if (title.length < 2) throw new Error('Choose a style or give your style a name.');
    if (files.length > 3) throw new Error('Choose no more than 3 photos.');
    const { data: { session } } = await db.auth.getSession();
    const paths = [];
    for (const file of files) {
      const path = `${session.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const up = await db.storage.from('nojamus-requests').upload(path, await compress(file), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      paths.push(path);
    }
    const r = await db.rpc('portal_order', {
      p_style_id: style ? style.id : null, p_style_title: title, p_details: f.elements.details.value,
      p_color: f.elements.color.value, p_quantity: Number(f.elements.qty.value) || 1,
      p_needed_by: f.elements.by.value || null, p_images: paths, p_phone: a.phone_norm,
    });
    if (r.error) throw r.error;
    tab = 'orders';
    await start();
    alert('Order sent. You will see here when it is accepted.');
  });
}

function render() {
  if (data.account) return dashboard();
  if (devices.length) return showProfiles();
  return showRegister();
}

async function start() {
  try {
    await load();
    if (data.account && !styles.length) styles = await fetchStyles(200).catch(() => []);
    render();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<p class="err">${esc(friendly(e))}</p><p><button type="button" class="btn" onclick="location.reload()">Try again</button></p>`;
  }
}
start();
