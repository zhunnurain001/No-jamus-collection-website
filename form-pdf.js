// Builds the training application form as a printable A4 PDF (blank, or filled with the applicant's answers).
import { CONFIG, fmtDate, sb } from './site.js';
import { PLANS, RULES, PLEDGE, loadPlans } from './training-terms.js';

const loadJsPdf = () => window.jspdf ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
  s.onload = ok; s.onerror = () => { s.remove(); no(new Error('The form could not be prepared. Check your connection.')); };
  document.head.appendChild(s);
});

export async function downloadForm(a) {
  await Promise.all([loadJsPdf(), loadPlans(sb)]);
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const L = 18, R = 192, W = R - L;
  const gold = () => doc.setDrawColor(198, 161, 91);
  const font = (style, size, family = 'helvetica') => { doc.setFont(family, style); doc.setFontSize(size); doc.setTextColor(20); };
  let y = 0;
  // Black letterhead with a gold rule, repeated on each page.
  const head = (title) => {
    doc.setFillColor(17, 17, 17); doc.rect(0, 0, 210, 30, 'F');
    doc.setFillColor(198, 161, 91); doc.rect(0, 30, 210, 1.4, 'F');
    font('bold', 22, 'times'); doc.setTextColor(226, 196, 130); doc.text(CONFIG.BUSINESS.toUpperCase(), 105, 13, { align: 'center' });
    font('italic', 11, 'times'); doc.setTextColor(245); doc.text('We Sew Elegance, We Sew Confidence.', 105, 19.5, { align: 'center' });
    font('normal', 9); doc.setTextColor(210); doc.text(`${CONFIG.ADDRESS}  |  ${CONFIG.PHONE_DISPLAY}`, 105, 25.5, { align: 'center' });
    font('bold', 14, 'times'); doc.text(title, 105, 40, { align: 'center' });
    y = 46;
  };
  const section = (t) => {
    doc.setFillColor(244, 238, 225); doc.rect(L, y, W, 6.5, 'F');
    font('bold', 10); doc.text(t, L + 2.5, y + 4.5); y += 11.5;
  };
  // Draws one or more labelled lines side by side. items: [label, value, width]
  const row = (...items) => {
    let x = L;
    for (const [label, value, width] of items) {
      font('normal', 8); doc.setTextColor(110); doc.text(label, x, y);
      font('normal', 10.5);
      if (value) doc.text(String(doc.splitTextToSize(String(value), width - 2)[0]), x, y + 4.8);
      doc.setDrawColor(170); doc.setLineWidth(0.2); doc.line(x, y + 6, x + width, y + 6);
      x += width + 6;
    }
    y += 10.5;
  };
  const box = (x, ticked) => { doc.setDrawColor(60); doc.setLineWidth(0.3); doc.rect(x, y - 3.2, 3.8, 3.8); if (ticked) { doc.setLineWidth(0.6); doc.line(x + 0.7, y - 1.4, x + 1.6, y - 0.4); doc.line(x + 1.6, y - 0.4, x + 3.2, y - 2.6); } };

  head('Tailoring Training Application Form');
  gold(); doc.setLineWidth(0.5); doc.rect(162, 45, 30, 36); font('normal', 8); doc.text('Passport photo', 177, 64, { align: 'center' });
  doc.setFillColor(244, 238, 225); doc.rect(L, y, 138, 6.5, 'F'); font('bold', 10); doc.text('A. Applicant', L + 2.5, y + 4.5); y += 11.5;
  row(['Full name', a?.full_name, 138]);
  row(['Phone number', a?.phone, 66], ['Age', a?.age, 30], ['Gender', a?.gender, 30]);
  row(['Home address', a?.address, 138]);
  y += 2;
  row(['Highest education', a?.education, 84], ['Sewing experience', a?.experience, 84]);
  row(['When can you start?', a?.start_when, W]);
  const why = a?.reason ? (font('normal', 10.5), doc.splitTextToSize(a.reason, W - 2)) : [];
  row(['Why do you want to learn tailoring?', why[0], W]);
  for (let i = 1; i < Math.max(2, Math.min(why.length, 5)); i++) row(['', why[i], W]);
  section('B. Guardian and emergency contact (guardian is required under 18)');
  row(['Parent or guardian name', a?.guardian_name, 100], ['Phone', a?.guardian_phone, 68]);
  row(['Emergency contact name', a?.emergency_name, 100], ['Phone', a?.emergency_phone, 68]);
  section('C. Training duration and fee (tick one)');
  PLANS.forEach((p, i) => { const x = L + i * 60; box(x, a?.duration_months === p.months); font('normal', 10.5); doc.text(`${p.label}: ${p.price.replace('₦', 'N')}`, x + 6, y); });
  y += 8;
  const paid = Number(a?.amount_paid || 0);
  const n = (v) => 'N' + Number(v).toLocaleString('en-NG');
  row(['Agreed fee', a?.fee ? n(a.fee) : '', 52], ['Amount paid', paid ? n(paid) : '', 52], ['Balance', paid && a?.fee ? n(Math.max(0, a.fee - paid)) : '', 52]);

  doc.addPage(); head('Rules and Regulations of the Shop');
  RULES.forEach(([t, d], i) => {
    font('bold', 10.5); doc.text(`${i + 1}. ${t}`, L, y);
    font('normal', 10); const lines = doc.splitTextToSize(d, W - 44); doc.text(lines, L + 44, y);
    y += Math.max(1, lines.length) * 4.8 + 3.5;
  });
  y += 3; section('Declaration and agreement');
  box(L, a?.agreed_rules); font('normal', 10); const pl = doc.splitTextToSize(PLEDGE, W - 8); doc.text(pl, L + 7, y); y += pl.length * 4.8 + 2;
  doc.text('I also confirm that the information on this form is true.', L + 7, y); y += 6;
  const sign = (x, label, image, name) => {
    if (image) doc.addImage(image, 'PNG', x, y, 60, 18);
    doc.setDrawColor(90); doc.setLineWidth(0.2); doc.line(x, y + 19, x + 78, y + 19);
    font('normal', 9); doc.text(label, x, y + 23.5); doc.text(`Name: ${name || ''}`, x, y + 29); doc.text(`Date: ${image ? fmtDate(a.created_at || new Date().toISOString()) : ''}`, x, y + 34.5);
  };
  sign(L, 'Applicant signature', a?.signature, a?.full_name);
  sign(114, 'Parent or guardian signature', a?.guardian_signature, a?.guardian_name);
  y += 40;
  gold(); doc.setLineWidth(0.6); doc.rect(L, y, W, 34);
  font('bold', 10); doc.text('For office use only', L + 4, y + 7); font('normal', 9.5);
  doc.text('Received by: ____________________________      Start date: ___________________', L + 4, y + 15);
  doc.text('Receipt no.: ____________________________      Decision:   ___________________', L + 4, y + 22);
  doc.text('Manager signature: ______________________      Date:       ___________________', L + 4, y + 29);
  doc.save(a ? `training-application-${String(a.full_name).replace(/[^\p{L}\p{N}]+/gu, '-')}.pdf` : 'training-application-form.pdf');
}
