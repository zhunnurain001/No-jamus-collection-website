import { chrome, sb, waLink, CONFIG } from './site.js';
import { downloadForm } from './form-pdf.js';
import { PLANS, RULES, PLEDGE, loadPlans } from './training-terms.js';

chrome('apply');

const form = document.getElementById('apply');
const errEl = form.querySelector('.err');
const btn = form.querySelector('[type=submit]');
const guardian = document.getElementById('guardian');
let sent = null;

loadPlans(sb).then(() => form.querySelector('.plans').insertAdjacentHTML('beforeend', PLANS.map((p) => `<label><input type="radio" name="duration" value="${p.months}"><span><b>${p.label}</b>${p.price}</span></label>`).join('')));
document.getElementById('rules').innerHTML = RULES.map(([t, d]) => `<li><b>${t}.</b> ${d}</li>`).join('');
document.getElementById('pledge').textContent = PLEDGE;

// Finger or mouse signature. Returns a function giving the PNG, or null when nothing was drawn.
function pad(id) {
  const c = document.getElementById(id);
  const x = c.getContext('2d');
  let drawing = false, length = 0, last;
  const at = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.addEventListener('pointerdown', (e) => { drawing = true; last = at(e); c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = at(e);
    x.lineWidth = 3; x.lineCap = 'round'; x.strokeStyle = '#111';
    x.beginPath(); x.moveTo(...last); x.lineTo(...p); x.stroke();
    length += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p;
  });
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { drawing = false; });
  form.querySelector(`[data-clear="${id}"]`).addEventListener('click', () => { x.clearRect(0, 0, c.width, c.height); length = 0; });
  return () => (length > 40 ? c.toDataURL('image/png') : null);
}
const signature = pad('sig');
const guardianSignature = pad('gsig');

const fail = (m) => { errEl.textContent = m; errEl.hidden = false; errEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
const val = (n) => form.elements[n].value.trim();
form.elements.age.addEventListener('input', () => { const a = Number(val('age')); guardian.hidden = !(a > 0 && a < 18); document.getElementById('gsig-wrap').hidden = guardian.hidden; });

async function download(button, data) {
  button.disabled = true;
  try { await downloadForm(data); }
  catch (e) { console.error(e); alert(e.message); }
  button.disabled = false;
}
document.getElementById('blank').addEventListener('click', (e) => download(e.currentTarget, null));
document.getElementById('mine').addEventListener('click', (e) => download(e.currentTarget, sent));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errEl.hidden = true;
  const age = Number(val('age'));
  const phone = val('phone');
  if (val('full_name').length < 2) return fail('Enter your full name.');
  if (phone.replace(/\D/g, '').length < 10) return fail('Enter your full phone number.');
  if (val('address').length < 3) return fail('Enter your home address.');
  if (!Number.isInteger(age) || age < 10 || age > 80) return fail('Enter your age in years.');
  const minor = age < 18;
  if (minor && (val('guardian_name').length < 2 || val('guardian_phone').replace(/\D/g, '').length < 10)) return fail('Under 18? Add your parent or guardian’s name and phone number.');
  const plan = PLANS.find((p) => String(p.months) === form.elements.duration.value);
  if (!plan) return fail('Choose how long you want to train.');
  if (!form.elements.agree.checked) return fail('Tick that you agree to the rules and regulations.');
  if (!signature()) return fail('Sign in the signature box.');
  if (minor && !guardianSignature()) return fail('Your parent or guardian must sign too.');
  if (!form.elements.consent.checked) return fail('Tick the last box to continue.');
  const row = { full_name: val('full_name'), phone, address: val('address'), age };
  for (const k of ['gender', 'education', 'experience', 'start_when', 'reason']) row[k] = val(k) || null;
  row.emergency_name = val('emergency_name') || null;
  row.emergency_phone = val('emergency_phone') || null;
  row.duration_months = plan.months;
  row.agreed_rules = true;
  row.signature = signature();
  row.guardian_signature = minor ? guardianSignature() : null;
  row.guardian_name = minor ? val('guardian_name') : null;
  row.guardian_phone = minor ? val('guardian_phone') : null;

  btn.disabled = true;
  const bot = form.elements.website.value.trim() !== '';
  let error = null;
  if (!bot) ({ error } = await sb.from('training_applications').insert(row));
  btn.disabled = false;
  if (error) {
    console.error(error);
    return fail(String(error.message).includes('Too many applications') ? 'This number has applied several times today. Please call us instead.'
      : 'Your application was not sent. Check your connection and try again.');
  }
  sent = { ...row, fee: plan.fee };
  form.hidden = true;
  document.getElementById('d-name').textContent = row.full_name;
  const wa = waLink(`Hello ${CONFIG.BUSINESS}, I am ${row.full_name}. I just applied for tailoring training on your website.`);
  if (wa) { const a = document.getElementById('d-wa'); a.href = wa; a.hidden = false; }
  const done = document.getElementById('done');
  done.hidden = false;
  done.scrollIntoView({ block: 'start', behavior: 'smooth' });
});
