import { C, opt, ph, nw, fmtDate, jurisdictionQs, disputeQs, disputeClauses } from './common.js';

const questions = [
  { id: 'ndaType', group: 'Basics', label: 'Is only one side sharing secrets, or both?', type: 'select', options: [opt('mutual', 'Both sides share (mutual)'), opt('oneway', 'Only one side shares (one-way)')], default: 'mutual' },
  { id: 'partyA', group: 'Parties', label: 'Who is the first party?', type: 'text', placeholder: 'e.g. Acme Pvt. Ltd.' },
  { id: 'partyB', group: 'Parties', label: 'Who is the second party?', type: 'text', placeholder: 'e.g. Riya Sharma' },
  { id: 'discloser', group: 'Parties', label: 'Which party is sharing the confidential information?', type: 'select', options: [opt('A', 'The first party'), opt('B', 'The second party')], default: 'A', when: (a) => a.ndaType === 'oneway', why: 'You chose a one-way NDA, so we need to know who discloses.' },
  { id: 'effectiveDate', group: 'Parties', label: 'When does the NDA start?', type: 'date' },
  { id: 'purpose', group: 'Purpose', label: 'Why is the information being shared?', type: 'textarea', placeholder: 'e.g. To evaluate a possible partnership on a mobile app', help: 'Limiting use to a purpose is the core protection.' },
  { id: 'infoTypes', group: 'Purpose', label: 'What kinds of information are confidential?', type: 'textarea', placeholder: 'e.g. source code, customer lists, pricing, business plans', skippable: true },
  { id: 'definitionStyle', group: 'Purpose', label: 'How should confidential information be identified?', type: 'select', options: [opt('reasonable', 'Marked confidential, or obviously confidential'), opt('all', 'Everything shared is confidential')], default: 'reasonable', help: '"Everything" is broader but harder to enforce.' },
  { id: 'years', group: 'Duration', label: 'For how many years must the information be kept secret?', type: 'number', min: 1, default: 3 },
  { id: 'tradeSecrets', group: 'Duration', label: 'Should trade secrets be protected for as long as they remain secret?', type: 'select', options: [opt('yes', 'Yes'), opt('no', 'No')], default: 'yes' },
  { id: 'advisors', group: 'Sharing', label: 'May the information be shared with employees and advisors who need it?', type: 'select', options: [opt('yes', 'Yes, if bound by confidentiality'), opt('no', 'No one else at all')], default: 'yes' },
  { id: 'returnDays', group: 'Sharing', label: 'Within how many days must information be returned or deleted on request?', type: 'number', min: 1, default: 15 },
  { id: 'injunction', group: 'Remedies', label: 'Should the disclosing party be able to seek a court order to stop a leak?', type: 'select', options: [opt('yes', 'Yes'), opt('no', 'No')], default: 'yes' },
  ...jurisdictionQs,
  ...disputeQs,
];

function check(a) {
  const w = [];
  if (a.years > 5) w.push({ level: 'medium', message: 'More than 5 years is long for ordinary business information. Courts may see it as unreasonable.' });
  if (a.definitionStyle === 'all') w.push({ level: 'medium', message: '"Everything is confidential" may be too broad to enforce.' });
  if (a.advisors === 'no') w.push({ level: 'low', message: 'Banning all sharing can block the receiving party from doing the work. Consider allowing advisors.' });
  if (a.partyA && a.partyB && a.partyA.trim().toLowerCase() === a.partyB.trim().toLowerCase()) w.push({ level: 'high', message: 'Both parties have the same name.' });
  return w;
}

function build(a) {
  const A = a.partyA || ph('first party');
  const B = a.partyB || ph('second party');
  const mutual = a.ndaType !== 'oneway';
  const disc = mutual ? null : a.discloser === 'B' ? B : A;
  const rec = mutual ? null : a.discloser === 'B' ? A : B;
  const cl = [];
  cl.push(C('parties', 'Parties and Effective Date', 'parties', `This ${mutual ? 'Mutual ' : ''}Non-Disclosure Agreement ("Agreement") is made on ${fmtDate(a.effectiveDate)} between ${A} and ${B}.${mutual ? ' Each party may disclose and receive Confidential Information, and is called the "Disclosing Party" when it discloses and the "Receiving Party" when it receives.' : ` ${disc} is the "Disclosing Party" and ${rec} is the "Receiving Party".`}`));
  cl.push(C('purpose', 'Purpose', 'scope', `Confidential Information may be used only for the following purpose: ${a.purpose || ph('purpose')} (the "Purpose").`));
  const defn = a.definitionStyle === 'all'
    ? 'Confidential Information means all information disclosed by the Disclosing Party, in any form, in connection with the Purpose.'
    : 'Confidential Information means non-public information that is marked or identified as confidential, or that a reasonable person would understand to be confidential given its nature and the circumstances of disclosure.';
  cl.push(C('definition', 'Confidential Information', 'confidentiality', `${defn}${a.infoTypes ? ` Examples include: ${a.infoTypes}.` : ''}`));
  cl.push(C('obligations', 'Obligations of the Receiving Party', 'confidentiality', `The Receiving Party shall (a) keep Confidential Information secret using at least the care it uses for its own secrets, (b) use it only for the Purpose, and (c) not disclose it to anyone except as permitted by this Agreement.${a.advisors === 'yes' ? ' It may share it with employees, advisors and contractors who need to know it for the Purpose and who are bound by confidentiality duties at least as strict as these.' : ' It shall not share it with any other person without the Disclosing Party\'s written consent.'}`));
  cl.push(C('exclusions', 'Exclusions', 'confidentiality', 'These obligations do not apply to information that (a) is or becomes public through no fault of the Receiving Party, (b) was already known to the Receiving Party without restriction, (c) is independently developed without using the Confidential Information, or (d) must be disclosed by law or court order, provided the Receiving Party gives prompt notice where permitted.'));
  cl.push(C('term', 'Term and Survival', 'term', `This Agreement takes effect on the effective date. The obligations of confidentiality continue for ${nw(Number(a.years || 3))} years after the date of the last disclosure${a.tradeSecrets === 'yes' ? ', and for trade secrets for as long as they remain trade secrets' : ''}.`));
  cl.push(C('return', 'Return or Destruction', 'general', `Within ${nw(Number(a.returnDays || 15))} days of a written request, the Receiving Party shall return or permanently delete all Confidential Information and confirm this in writing.`));
  if (a.injunction === 'yes') cl.push(C('remedies', 'Remedies', 'general', 'Misuse of Confidential Information may cause harm that money cannot fully repair. The Disclosing Party may therefore seek an injunction or other urgent relief from a court, in addition to any other remedy.'));
  cl.push(...disputeClauses(a));
  cl.push(C('entire', 'Entire Agreement and Amendments', 'general', 'This Agreement is the entire agreement between the parties on its subject. Any change must be in writing and signed by both parties. It does not oblige either party to enter into any other transaction.'));
  return cl;
}

export default {
  id: 'nda', title: 'Non-Disclosure Agreement', icon: 'lock',
  description: 'Keep ideas, code, pricing and plans private - mutual or one-way.',
  roles: ['First Party', 'Second Party'], partyFields: ['partyA', 'partyB'],
  questions, check, build,
};
