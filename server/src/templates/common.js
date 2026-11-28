export const SYMBOL = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

export const money = (n, cur = 'INR') =>
  `${SYMBOL[cur] || ''}${Number(n || 0).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US')}`;

const W = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve', 14: 'fourteen', 15: 'fifteen', 20: 'twenty', 21: 'twenty-one', 24: 'twenty-four', 30: 'thirty', 36: 'thirty-six', 45: 'forty-five', 60: 'sixty', 90: 'ninety' };
export const nw = (n) => (W[n] ? `${W[n]} (${n})` : `${n}`);

export const ph = (label) => `[${label} — to be agreed]`;

export const fmtDate = (d) => {
  if (!d) return ph('date');
  const dt = new Date(d + 'T00:00:00');
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const C = (id, title, category, text) => ({ id, title, category, text });

export const opt = (value, label) => ({ value, label });

export const jurisdictionQs = [
  {
    id: 'jurisdiction', group: 'Legal', label: 'Which jurisdiction should govern this agreement?', type: 'select',
    options: [opt('India', 'India'), opt('Other', 'Other country / state')], default: 'India',
    help: 'India-first: clauses reference Indian law. Choose "Other" for generic wording. This is a drafting aid, not a compliance guarantee.',
  },
  {
    id: 'otherJurisdiction', group: 'Legal', label: 'Which law should apply?', type: 'text', placeholder: 'e.g. the State of Delaware, USA',
    when: (a) => a.jurisdiction === 'Other', why: 'You chose a jurisdiction outside India.',
  },
];

export const disputeQs = [
  {
    id: 'disputeMethod', group: 'Legal', label: 'How should disputes be resolved?', type: 'select',
    options: [opt('mediation_arbitration', 'Talk first, then mediation, then arbitration'), opt('arbitration', 'Arbitration'), opt('courts', 'Courts')],
    default: 'mediation_arbitration', help: 'Arbitration is usually faster and private; courts are public but familiar.',
  },
  {
    id: 'disputeCity', group: 'Legal', label: 'In which city should arbitration or court proceedings take place?', type: 'text', placeholder: 'e.g. Bengaluru',
    when: (a) => a.disputeMethod !== undefined, why: 'Every dispute process needs a place to happen.', skippable: true,
  },
];

export const lawText = (a) =>
  a.jurisdiction === 'Other' ? `the laws of ${a.otherJurisdiction || ph('jurisdiction')}` : 'the laws of India';

export function disputeClauses(a, id1 = 'dispute', id2 = 'law') {
  const city = a.disputeCity || ph('city');
  const india = a.jurisdiction !== 'Other';
  let text;
  if (a.disputeMethod === 'courts') {
    text = `Any dispute arising from this Agreement shall be subject to the exclusive jurisdiction of the courts at ${city}.`;
  } else {
    const act = india ? ' under the Arbitration and Conciliation Act, 1996' : '';
    const med = a.disputeMethod === 'mediation_arbitration' ? 'The parties shall first try to resolve the dispute by good-faith discussion for thirty (30) days, and then by mediation for a further thirty (30) days. ' : '';
    text = `${med}If a dispute is not resolved, it shall be referred to arbitration by a sole arbitrator${act}. The seat and venue of arbitration shall be ${city}, and the proceedings shall be conducted in English.`;
  }
  return [
    C(id1, 'Dispute Resolution', 'dispute', text),
    C(id2, 'Governing Law', 'governing_law', `This Agreement shall be governed by and construed in accordance with ${lawText(a)}.`),
  ];
}

// Sum numbers that follow a dash/colon/equals in a milestones list, e.g. "Design - 20000"
export function sumMilestones(txt = '') {
  let total = 0;
  for (const line of String(txt).split(/\n|;/)) {
    const m = line.match(/[-–:=]\s*(?:₹|rs\.?|inr|\$)?\s*([\d,]+(?:\.\d+)?)\s*$/i);
    if (m) total += Number(m[1].replace(/,/g, ''));
  }
  return total;
}
