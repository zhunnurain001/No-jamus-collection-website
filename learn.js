// Online sewing lessons. Students ask for access; the owner approves after payment.
import { chrome, esc, waLink, CONFIG } from './site.js';
import { createClient } from './vendor/supabase-2.120.1.js';
import { player } from './video-player.js';

chrome('learn');
// Its own login storage, so it never clashes with the admin or customer logins.
const db = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nj-student-auth' } });
const app = document.getElementById('learn');
let last = '';

function draw(d) {
  const price = d.price != null ? `₦${Number(d.price).toLocaleString('en-NG')}` : '';
  const wa = waLink(`Hello No Jamus Collection, I am ${d.name || ''} and I want to pay for the online sewing lessons.`);
  const pay = `${price ? `<p><b>Course fee: ${price}</b></p>` : ''}${d.pay_info ? `<p style="white-space:pre-wrap">${esc(d.pay_info)}</p>` : ''}${wa ? `<p><a class="btn small" href="${esc(wa)}" target="_blank" rel="noopener">Send payment proof on WhatsApp</a></p>` : ''}`;
  const top = d.status === 'approved' ? `<p><b>Welcome ${esc(d.name)}. All lessons are open.</b></p>${d.telegram ? `<p><a class="btn" href="${esc(d.telegram)}" target="_blank" rel="noopener">Join our Telegram class</a></p>` : ''}`
    : d.status === 'pending' ? `<div class="form"><h2>Request received</h2><p>Pay the course fee, then we open your lessons. Use this same phone and browser to watch.</p>${pay}</div>`
    : d.status === 'blocked' ? '<div class="form"><h2>Lessons are closed</h2><p>Please contact us about your access.</p></div>'
    : `<form class="form" id="join" novalidate><h2>Join the class</h2>${pay}
        <div class="field"><label for="sn">Your full name</label><input id="sn" name="name" autocomplete="name" maxlength="80" required></div>
        <div class="field"><label for="sp">Phone number</label><input id="sp" name="phone" type="tel" autocomplete="tel" maxlength="20" required></div>
        <p class="err" role="alert" hidden></p><div><button class="btn" type="submit">Ask for access</button></div></form>`;
  const lessons = d.lessons.length ? `<div class="videos" style="margin-top:2.5rem">${d.lessons.map((l, i) => `<article>${l.url ? player(l.url, l.title) : ''}<h3>${i + 1}. ${esc(l.title)}</h3><small>${l.free ? 'Free lesson' : l.url ? 'Paid lesson' : '🔒 Opens after payment'}</small>${l.about ? `<p>${esc(l.about)}</p>` : ''}</article>`).join('')}</div>` : '<p class="muted">Lessons are coming soon.</p>';
  app.innerHTML = top + lessons;
  document.getElementById('join')?.addEventListener('submit', join);
}

async function join(e) {
  e.preventDefault();
  const f = e.target; const err = f.querySelector('.err'); const btn = f.querySelector('[type=submit]');
  err.hidden = true; btn.disabled = true;
  try {
    const { data: { session } } = await db.auth.getSession();
    if (!session) { const s = await db.auth.signInAnonymously(); if (s.error) throw s.error; }
    const r = await db.rpc('learn_join', { p_name: f.elements.name.value, p_phone: f.elements.phone.value });
    if (r.error) throw r.error;
    await load();
  } catch (ex) { err.textContent = ex.message || 'Could not send. Check your connection.'; err.hidden = false; btn.disabled = false; }
}

async function load() {
  const { data, error } = await db.rpc('learn_data');
  if (error) { if (!last) app.innerHTML = '<p class="err">Lessons could not load. Check your connection and refresh.</p>'; return; }
  const now = JSON.stringify(data);
  if (now !== last) { last = now; draw(data); } // unchanged: leave a playing video alone
}
load();
// A waiting student sees the lessons open without refreshing.
setInterval(() => { if (!document.hidden && last.includes('"pending"')) load(); }, 30000);
