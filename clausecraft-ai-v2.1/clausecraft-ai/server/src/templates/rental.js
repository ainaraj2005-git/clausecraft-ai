import { C, opt, money, nw, ph, fmtDate, jurisdictionQs, disputeQs, disputeClauses } from './common.js';

const questions = [
  { id: 'landlord', group: 'Parties', label: 'Who is the landlord (licensor)?', type: 'text', placeholder: 'e.g. Mr. Anil Mehta' },
  { id: 'tenant', group: 'Parties', label: 'Who is the tenant (licensee)?', type: 'text', placeholder: 'e.g. Ms. Neha Rao' },
  { id: 'property', group: 'Property', label: 'What is the full address of the property?', type: 'textarea', placeholder: 'Flat no., building, street, city, PIN' },
  { id: 'startDate', group: 'Property', label: 'When does the rental start?', type: 'date' },
  { id: 'termMonths', group: 'Property', label: 'For how many months?', type: 'number', min: 1, default: 11, help: 'In India 11 months is common because longer leases generally need registration.' },
  { id: 'lockIn', group: 'Property', label: 'Lock-in period in months (0 if none)', type: 'number', min: 0, default: 3 },
  { id: 'rent', group: 'Money', label: 'What is the monthly rent (₹)?', type: 'number', min: 0 },
  { id: 'rentDay', group: 'Money', label: 'By which day of each month must rent be paid?', type: 'number', min: 1, max: 28, default: 5 },
  { id: 'escalation', group: 'Money', label: 'Yearly rent increase (%)?', type: 'number', min: 0, default: 5, when: (a) => Number(a.termMonths) > 11, why: 'Your term is more than 11 months, so rent may need to rise on renewal or each year.', skippable: true },
  { id: 'depositMonths', group: 'Money', label: 'Security deposit (in months of rent)?', type: 'number', min: 0, default: 2 },
  { id: 'refundDays', group: 'Money', label: 'Within how many days of vacating will the deposit be refunded?', type: 'number', min: 1, default: 30, when: (a) => Number(a.depositMonths) > 0, why: 'A deposit needs a refund deadline.' },
  { id: 'maintenance', group: 'Costs', label: 'Who pays society maintenance charges?', type: 'select', options: [opt('tenant', 'Tenant'), opt('landlord', 'Landlord'), opt('included', 'Included in rent')], default: 'tenant' },
  { id: 'utilities', group: 'Costs', label: 'Who pays electricity, water and internet?', type: 'select', options: [opt('tenant', 'Tenant, as per actual use'), opt('landlord', 'Landlord')], default: 'tenant' },
  { id: 'sublet', group: 'Use', label: 'May the tenant sublet or let others stay?', type: 'select', options: [opt('no', 'No subletting'), opt('consent', 'Only with the landlord\'s written consent')], default: 'no' },
  { id: 'noticeDays', group: 'Ending', label: 'How many days of notice to end the rental after the lock-in?', type: 'number', min: 1, default: 30, skippable: true },
  { id: 'stampBy', group: 'Ending', label: 'Who pays stamp duty and registration charges?', type: 'select', options: [opt('shared', 'Shared equally'), opt('tenant', 'Tenant'), opt('landlord', 'Landlord')], default: 'shared' },
  ...jurisdictionQs,
  ...disputeQs,
];

function check(a) {
  const w = [];
  if (Number(a.termMonths) > 11) w.push({ level: 'medium', message: 'Leases above 11 months generally need registration (Registration Act, 1908). Check with your local sub-registrar.' });
  if (Number(a.depositMonths) > 6) w.push({ level: 'medium', message: 'A deposit above 6 months of rent is unusually high.' });
  if (Number(a.lockIn) > Number(a.termMonths)) w.push({ level: 'high', message: 'The lock-in is longer than the rental term.' });
  if (Number(a.noticeDays) && Number(a.noticeDays) > 90) w.push({ level: 'low', message: 'A notice period above 90 days is long for a residential rental.' });
  return w;
}

function build(a) {
  const L = a.landlord || ph('landlord');
  const T = a.tenant || ph('tenant');
  const rent = Number(a.rent || 0);
  const cl = [];
  cl.push(C('parties', 'Parties and Premises', 'parties', `This Leave and License Agreement ("Agreement") is made on ${fmtDate(a.startDate)} between ${L} ("Landlord") and ${T} ("Tenant").`));
  cl.push(C('premises', 'Premises and Permitted Use', 'scope', `The Landlord permits the Tenant to occupy the following property: ${a.property || ph('address')} (the "Premises"), for residential use only. ${a.sublet === 'consent' ? 'The Tenant shall not sublet or share the Premises without the Landlord\'s prior written consent.' : 'The Tenant shall not sublet or part with possession of the Premises.'}`));
  cl.push(C('term', 'Term', 'term', `The Agreement runs for ${nw(Number(a.termMonths || 11))} months from ${fmtDate(a.startDate)}. ${Number(a.lockIn) > 0 ? `There is a lock-in period of ${nw(Number(a.lockIn))} months, during which neither party may terminate except for breach.` : 'There is no lock-in period.'} Renewal requires a new written agreement.`));
  cl.push(C('rent', 'Rent', 'payment', `The Tenant shall pay monthly rent of ${money(rent)}, on or before the ${a.rentDay || 5}th day of each month, by bank transfer. ${Number(a.escalation) > 0 ? `Rent increases by ${a.escalation}% at the start of each year of occupation. ` : ''}Maintenance: ${a.maintenance === 'landlord' ? 'the Landlord pays society maintenance' : a.maintenance === 'included' ? 'society maintenance is included in the rent' : 'the Tenant pays society maintenance charges'}. Utilities (electricity, water, internet): ${a.utilities === 'landlord' ? 'paid by the Landlord' : 'paid by the Tenant as per actual use'}.`));
  if (Number(a.depositMonths) > 0) cl.push(C('deposit', 'Security Deposit', 'deposit', `The Tenant has paid an interest-free security deposit of ${money(rent * Number(a.depositMonths))} (${nw(Number(a.depositMonths))} months of rent). The Landlord shall refund it within ${nw(Number(a.refundDays || 30))} days of the Tenant vacating the Premises, after deducting only proven unpaid dues and damage beyond normal wear and tear, with an itemised statement.`));
  else cl.push(C('deposit', 'Security Deposit', 'deposit', 'No security deposit is payable under this Agreement.'));
  cl.push(C('termination', 'Termination', 'termination', `After the lock-in, either party may end this Agreement by giving ${a.noticeDays ? nw(Number(a.noticeDays)) + ' days\'' : ph('notice period')} prior written notice. Either party may terminate for a material breach, such as non-payment of rent for two consecutive months, that is not remedied within fifteen (15) days of written notice. On ending, the Tenant shall hand back the Premises in good condition.`));
  cl.push(C('damage', 'Damage and Liability', 'liability', 'The Tenant shall keep the Premises in good condition and is liable for damage caused by the Tenant or the Tenant\'s guests beyond normal wear and tear. The Landlord is responsible for structural repairs and for keeping the Premises fit to live in. Each party shall pay for repairs that are its responsibility within a reasonable, agreed time.'));
  cl.push(C('stamp', 'Stamp Duty and Registration', 'general', `Stamp duty and registration charges, as required under applicable state law, shall be borne ${a.stampBy === 'landlord' ? 'by the Landlord' : a.stampBy === 'tenant' ? 'by the Tenant' : 'equally by the Landlord and the Tenant'}.${Number(a.termMonths) > 11 ? ' The parties shall register this Agreement as required for leases of more than eleven months.' : ''}`));
  cl.push(...disputeClauses(a));
  cl.push(C('entire', 'Entire Agreement and Amendments', 'general', 'This Agreement is the entire agreement between the parties on this subject. Any change must be in writing and signed by both parties.'));
  return cl;
}

export default {
  id: 'rental', title: 'Rental / Leave & License', icon: 'home',
  description: 'For landlords and tenants: rent, deposit, lock-in and notice made clear.',
  roles: ['Landlord', 'Tenant'], partyFields: ['landlord', 'tenant'],
  questions, check, build,
};
