import { C, opt, money, nw, ph, fmtDate, jurisdictionQs, disputeQs, disputeClauses } from './common.js';

const questions = [
  { id: 'providerName', group: 'Parties', label: 'Who is the service provider?', type: 'text', placeholder: 'e.g. Pixel Studio LLP' },
  { id: 'clientName', group: 'Parties', label: 'Who is the client?', type: 'text', placeholder: 'e.g. Northwind Traders Pvt. Ltd.' },
  { id: 'effectiveDate', group: 'Parties', label: 'When does the service start?', type: 'date' },
  { id: 'services', group: 'Services', label: 'What services will be provided?', type: 'textarea', placeholder: 'e.g. Monthly social media management: 12 posts, 4 reels, reporting' },
  { id: 'servicesDetail', group: 'Services', label: 'What is included and what is NOT included?', type: 'textarea', when: (a) => (a.services || '').trim().length < 60, why: 'Your description is short. Stating exclusions prevents scope creep.', skippable: true },
  { id: 'termMonths', group: 'Services', label: 'How many months does the agreement run?', type: 'number', min: 1, default: 12 },
  { id: 'autoRenew', group: 'Services', label: 'Should it renew automatically?', type: 'select', options: [opt('no', 'No, renew only by agreement'), opt('yes', 'Yes, renew automatically')], default: 'no' },
  { id: 'renewalNotice', group: 'Services', label: 'How many days before the end can either side stop the renewal?', type: 'number', min: 1, default: 30, when: (a) => a.autoRenew === 'yes', why: 'Automatic renewal needs a clear way to opt out.' },
  { id: 'currency', group: 'Money', label: 'Which currency?', type: 'select', options: [opt('INR', '₹ INR'), opt('USD', '$ USD'), opt('EUR', '€ EUR'), opt('GBP', '£ GBP')], default: 'INR' },
  { id: 'feeModel', group: 'Money', label: 'How are fees charged?', type: 'select', options: [opt('monthly', 'Fixed monthly fee'), opt('project', 'One fixed project fee'), opt('usage', 'Per unit / usage')], default: 'monthly' },
  { id: 'amount', group: 'Money', label: 'What is the fee amount (per month, per project or per unit)?', type: 'number', min: 0 },
  { id: 'paymentDays', group: 'Money', label: 'Within how many days must invoices be paid?', type: 'number', min: 0, default: 30 },
  { id: 'lateFee', group: 'Money', label: 'What happens if the client pays late?', type: 'select', options: [opt('interest', 'Interest on overdue amount'), opt('none', 'Nothing (not specified)')], default: 'interest' },
  { id: 'lateRate', group: 'Money', label: 'Monthly late-payment interest (%)?', type: 'number', min: 0, default: 1.5, when: (a) => a.lateFee === 'interest', why: 'You chose to charge interest on late payments.' },
  { id: 'personalData', group: 'Data', label: 'Will the provider handle personal data of the client\'s customers or staff?', type: 'select', options: [opt('yes', 'Yes'), opt('no', 'No')], default: 'no' },
  { id: 'dataNotes', group: 'Data', label: 'What data, and how must it be protected?', type: 'textarea', placeholder: 'e.g. customer emails, stored in encrypted storage, deleted within 30 days of the end', when: (a) => a.personalData === 'yes', why: 'Handling personal data creates legal duties (for India, the DPDP Act, 2023).', skippable: true },
  { id: 'ipOwnership', group: 'Rights', label: 'Who owns the deliverables?', type: 'select', options: [opt('client_on_payment', 'Client, after full payment'), opt('provider_license', 'Provider keeps ownership, client gets a licence')], default: 'client_on_payment' },
  { id: 'confYears', group: 'Rights', label: 'For how many years should confidential information stay protected after the agreement ends?', type: 'number', min: 1, default: 3 },
  { id: 'noticeDays', group: 'Ending', label: 'How many days of notice are needed to end the agreement early?', type: 'number', min: 1, default: 30, skippable: true },
  { id: 'liabilityCap', group: 'Risk', label: 'Should liability be limited?', type: 'select', options: [opt('fees', 'Yes, capped at fees paid in the last 12 months'), opt('none', 'No limit')], default: 'fees' },
  ...jurisdictionQs,
  ...disputeQs,
];

function check(a) {
  const w = [];
  if (a.autoRenew === 'yes' && !a.renewalNotice) w.push({ level: 'medium', message: 'Auto-renewal without a notice window can lock the client in.' });
  if (a.termMonths > 36) w.push({ level: 'medium', message: 'A term longer than 3 years is unusual for services. Consider a break clause.' });
  if (a.paymentDays > 45) w.push({ level: 'medium', message: 'Payment terms longer than 45 days can be unfair to small suppliers (MSMED Act, 2006).' });
  if (a.lateFee === 'none') w.push({ level: 'medium', message: 'With no late-payment consequence, there is no incentive to pay on time.' });
  if (a.personalData === 'yes' && !a.dataNotes) w.push({ level: 'medium', message: 'Personal data is involved but protections are not described yet.' });
  if (a.liabilityCap === 'none') w.push({ level: 'high', message: 'Unlimited liability can be far larger than the fees earned.' });
  return w;
}

function build(a) {
  const cur = a.currency || 'INR';
  const provider = a.providerName || ph('provider name');
  const client = a.clientName || ph('client name');
  const cl = [];
  cl.push(C('parties', 'Parties and Effective Date', 'parties', `This Service Agreement ("Agreement") is made on ${fmtDate(a.effectiveDate)} between ${provider} ("Service Provider") and ${client} ("Client").`));
  cl.push(C('scope', 'Scope of Services', 'scope', `The Service Provider shall provide the following services: ${a.services || ph('services')}.${a.servicesDetail ? ` Inclusions and exclusions: ${a.servicesDetail}.` : ''} Work outside this scope requires a written change request and may be charged separately.`));
  cl.push(C('term', 'Term and Renewal', 'term', `This Agreement runs for ${nw(Number(a.termMonths || 12))} months from the effective date. ` + (a.autoRenew === 'yes'
    ? `It renews automatically for further periods of the same length, unless either party gives ${nw(Number(a.renewalNotice || 30))} days' written notice before the end of the then-current term to opt out of renewal.`
    : 'It does not renew automatically; any renewal must be agreed in writing.')));
  const unit = { monthly: 'per month', project: 'as a one-time project fee', usage: 'per unit of service' }[a.feeModel || 'monthly'];
  cl.push(C('payment', 'Fees and Payment', 'payment', `The Client shall pay the Service Provider ${money(a.amount, cur)} ${unit}. Invoices shall be paid within ${nw(Number(a.paymentDays ?? 30))} days of the invoice date. Fees are exclusive of GST and other applicable taxes.` + (a.lateFee === 'interest' ? ` Overdue amounts shall carry simple interest at ${a.lateRate ?? 1.5}% per month from the due date until actual payment, and the Service Provider may suspend services until overdue amounts are paid.` : '')));
  cl.push(C('confidentiality', 'Confidentiality', 'confidentiality', `Each party shall keep the other's non-public information confidential and use it only for this Agreement. This does not apply to information that is public through no fault of the receiving party, already known to it, independently developed, or required to be disclosed by law. These obligations continue for ${nw(Number(a.confYears || 3))} years after the Agreement ends.`));
  if (a.personalData === 'yes') cl.push(C('data', 'Data Protection', 'general', `The Service Provider shall process personal data only on the Client's instructions and for providing the services, keep it secure, and delete or return it when the Agreement ends. ${a.dataNotes ? `Data covered: ${a.dataNotes}. ` : ''}Each party shall comply with applicable data protection laws${a.jurisdiction !== 'Other' ? ', including the Digital Personal Data Protection Act, 2023' : ''}.`));
  cl.push(C('ip', 'Intellectual Property', 'ip', a.ipOwnership === 'provider_license'
    ? 'The Service Provider retains ownership of the deliverables and grants the Client a worldwide, perpetual, non-exclusive licence to use them for its business, subject to full payment.'
    : 'Ownership of the final deliverables transfers to the Client worldwide and in perpetuity upon receipt of full payment. The Service Provider keeps ownership of its pre-existing tools, methods and know-how.'));
  cl.push(C('termination', 'Termination', 'termination', `Either party may terminate this Agreement by giving ${a.noticeDays ? nw(Number(a.noticeDays)) + ' days\'' : ph('notice period')} prior written notice. A party may terminate immediately if the other commits a material breach that is not remedied within fifteen (15) days of written notice. On termination, the Client shall pay for services performed up to the termination date.`));
  cl.push(C('liability', 'Limitation of Liability', 'liability', a.liabilityCap === 'none'
    ? 'The Service Provider is liable for all losses arising from the services.'
    : "Each party's total aggregate liability under this Agreement shall not exceed the fees paid or payable in the twelve (12) months before the claim. Neither party is liable for indirect or consequential losses."));
  cl.push(...disputeClauses(a));
  cl.push(C('entire', 'Entire Agreement and Amendments', 'general', 'This Agreement is the entire agreement between the parties on this subject. Any change must be in writing and signed by both parties.'));
  return cl;
}

export default {
  id: 'service', title: 'Service Agreement', icon: 'handshake',
  description: 'For agencies, consultants and small businesses providing services to clients.',
  roles: ['Service Provider', 'Client'], partyFields: ['providerName', 'clientName'],
  questions, check, build,
};
