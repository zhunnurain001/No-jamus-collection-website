// Training fees and shop rules, shared by the application page, the printed form and the admin page.
export const PLANS = [
  { months: 3, fee: 30000, label: '3 months', price: '₦30,000' },
  { months: 6, fee: 45000, label: '6 months', price: '₦45,000' },
  { months: 8, fee: 50000, label: '8 months', price: 'from ₦50,000' },
];
// Prices set by the owner replace the ones above.
export async function loadPlans(sb) {
  try {
    const { data } = await sb.from('training_plans').select('months,fee');
    for (const p of PLANS) {
      const row = (data || []).find((r) => r.months === p.months);
      if (row) { p.fee = Number(row.fee); p.price = (p.months === 8 ? 'from ' : '') + naira(row.fee); }
    }
  } catch (e) { console.error(e); }
}
export const naira = (n) => '₦' + Number(n || 0).toLocaleString('en-NG');
export const RULES = [
  ['Regularity', 'I will attend every training day. I will ask permission before I am absent.'],
  ['Punctuality', 'I will arrive on time and will not leave before closing without permission.'],
  ['Sincerity', 'I will be honest about my work, mistakes, money and materials.'],
  ['Obedience', 'I will follow the instructions of my trainer and the management.'],
  ['Respect', 'I will respect my trainers, fellow trainees and customers.'],
  ['Care of property', 'I will look after machines, tools and customers’ fabrics, and report any damage at once.'],
  ['Privacy', 'I will not share customers’ details, measurements or designs, or take their pictures, without permission.'],
  ['Conduct', 'I will dress decently, keep my space clean and not use my phone to distract from training.'],
  ['Fees', 'I will pay the training fee as agreed with the management.'],
];
export const PLEDGE = 'I have read the rules and regulations above. I agree to abide by them, and I understand that breaking them may lead to my training being stopped.';
