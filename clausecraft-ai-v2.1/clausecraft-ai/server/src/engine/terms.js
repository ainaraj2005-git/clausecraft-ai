// "Contract in 30 seconds" (key terms), What-If simulator and Fairness meter.
// Pure functions over clause text: explainable, no LLM needed.
import { detectCategory } from './knowledge.js';

const SYM = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
const CUR = { '₹': 'INR', $: 'USD', '€': 'EUR', '£': 'GBP' };
const num = (s) => Number(String(s).replace(/,/g, ''));
const fmt = (n, cur = 'INR') => `${SYM[cur] || ''}${Math.round(n).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US')}`;
const withCat = (cl) => cl.map((c) => ({ ...c, category: c.category || detectCategory(c.title, c.text) }));
const textOf = (cl, cat) => cl.filter((c) => c.category === cat).map((c) => c.text).join(' ');
const idOf = (cl, re) => cl.find((c) => re.test(c.text))?.id;

export function extractTerms(raw, type = 'general') {
  const cl = withCat(raw);
  const pay = textOf(cl, 'payment');
  const term = textOf(cl, 'termination');
  const all = cl.map((c) => c.text).join(' ');
  const t = { currency: 'INR' };

  const m = pay.match(/([₹$€£])\s?([\d,]+(?:\.\d+)?)/);
  if (m) {
    t.currency = CUR[m[1]];
    t.amount = num(m[2]);
    const near = pay.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25);
    t.basis = /per hour|hourly/i.test(near) ? 'hour' : /per month|monthly/i.test(near) ? 'month' : 'total';
  }
  t.advancePct = Number((pay.match(/advance of (\d+(?:\.\d+)?)\s*%/i) || [])[1]) || null;
  const pd = pay.match(/within[^.()]*?\(?(\d+)\)?\s*days/i);
  t.paymentDays = pd ? Number(pd[1]) : null;
  const lr = pay.match(/\(?(\d+(?:\.\d+)?)\s*%\)?\s*per month/i);
  t.lateRate = lr ? Number(lr[1]) : null;
  t.canPause = /(pause|suspend)/i.test(pay);
  t.advanceNonRefundable = /non-refundable/i.test(pay);
  const nd = term.match(/(\d+)\)?\s*days['’]?\s*(?:prior\s+|written\s+)*notice/i);
  t.noticeDays = nd ? Number(nd[1]) : null;
  t.paysForWorkDone = /(work (?:completed|performed|done)|services performed|paid for)/i.test(term);
  const rv = all.match(/up to\s+(?:[a-z-]+\s+)?\(?(\d+)\)?\s*rounds/i);
  t.revisions = rv ? Number(rv[1]) : null;
  t.revisionsAtThenRate = /then-current rate/i.test(all);
  t.ipOnPayment = /(upon|only upon|after)\s+(?:receipt of\s+)?full payment/i.test(textOf(cl, 'ip'));
  t.liabilityCap = /(shall not exceed|capped|limited to)/i.test(textOf(cl, 'liability'));
  t.unlimited = /(unlimited|liable for all)/i.test(textOf(cl, 'liability'));
  const seat = all.match(/seat and venue of arbitration shall be ([^,.]+)/i);
  const court = all.match(/courts? at ([^.,]+)/i);
  t.forum = seat ? `Arbitration in ${seat[1].trim()}` : court ? `Courts at ${court[1].trim()}` : /arbitrat/i.test(all) ? 'Arbitration (place not named)' : null;
  const law = all.match(/laws? of ([A-Z][A-Za-z ]+?)(?:[.,;]|$)/);
  t.law = law ? law[1].trim() : null;

  const dep = textOf(cl, 'deposit').match(/deposit of ([₹$€£])\s?([\d,]+)/i);
  t.deposit = dep ? num(dep[2]) : null;
  const sy = all.match(/(?:continue|remain)[^.]*?\((\d+)\)\s*years/i);
  t.secrecyYears = sy ? Number(sy[1]) : null;
  const c = t.currency;
  const item = (label, value, tone, clauseId) => ({ label, value: value ?? 'Not specified', tone: value ? tone : 'bad', clauseId });
  const basisLabel = { total: 'total', hour: 'per hour', month: 'per month' }[t.basis];
  const items = [
    item('Money', t.amount != null ? `${fmt(t.amount, c)} ${basisLabel}` : null, 'ok', idOf(cl, /([₹$€£])\s?\d/)),
    item('Advance', t.advancePct ? `${t.advancePct}% before work starts` : null, 'ok', idOf(cl, /advance/i)),
    item('Pay within', t.paymentDays != null ? `${t.paymentDays} days of invoice` : null, t.paymentDays > 45 ? 'warn' : 'ok', idOf(cl, /within[^.]*days/i)),
    item('Late payment', t.lateRate != null ? `${t.lateRate}% interest per month` : null, 'ok', idOf(cl, /overdue|late/i)),
    item('Notice to end', t.noticeDays != null ? `${t.noticeDays} days written notice` : null, 'ok', cl.find((x) => x.category === 'termination')?.id),
    item('Revisions', t.revisions != null ? `${t.revisions} rounds included` : null, 'ok', idOf(cl, /rounds/i)),
    item('Who owns the work', textOf(cl, 'ip') ? (t.ipOnPayment ? 'Moves to the payer only after full payment' : 'See clause: not tied to payment') : null, t.ipOnPayment ? 'ok' : 'warn', cl.find((x) => x.category === 'ip')?.id),
    item('Liability limit', t.unlimited ? 'Unlimited' : t.liabilityCap ? 'Capped (fees paid)' : null, t.unlimited ? 'bad' : 'ok', cl.find((x) => x.category === 'liability')?.id),
    item('Deposit', t.deposit != null ? `${fmt(t.deposit, c)} (refundable)` : null, 'ok', cl.find((x) => x.category === 'deposit')?.id),
    item('Secrecy lasts', t.secrecyYears != null ? `${t.secrecyYears} years after the last disclosure` : null, 'ok', cl.find((x) => x.category === 'term')?.id),
    item('Disputes', t.forum, 'ok', cl.find((x) => x.category === 'dispute')?.id),
    item('Governing law', t.law, 'ok', cl.find((x) => x.category === 'governing_law')?.id),
  ];
  const KEEP = {
    freelance: ['Money', 'Advance', 'Pay within', 'Late payment', 'Notice to end', 'Revisions', 'Who owns the work', 'Liability limit', 'Disputes', 'Governing law'],
    service: ['Money', 'Pay within', 'Late payment', 'Notice to end', 'Who owns the work', 'Liability limit', 'Disputes', 'Governing law'],
    rental: ['Money', 'Deposit', 'Notice to end', 'Disputes', 'Governing law'],
    nda: ['Secrecy lasts', 'Disputes', 'Governing law'],
  }[type];
  const shown = KEEP ? items.filter((i) => KEEP.includes(i.label)) : items.filter((i) => !['Not specified'].includes(i.value) || ['Notice to end', 'Late payment', 'Liability limit'].includes(i.label)).filter((i) => !['Deposit', 'Secrecy lasts'].includes(i.label) || i.value !== 'Not specified');
  return { items: shown, raw: t };
}

// ---------- What-if simulator ----------
export function simulate(raw, scenario, params = {}) {
  const t = extractTerms(raw).raw;
  const c = t.currency;
  const L = [];
  const say = (tone, text) => L.push({ tone, text });
  if (t.amount == null) return { title: 'Cannot simulate', verdict: 'warn', headline: 'No amount found in the payment clause.', lines: [{ tone: 'warn', text: 'Add the fee or rent to the payment clause first.' }] };

  if (scenario === 'late_payment') {
    const amount = Number(params.amount) || t.amount;
    const late = Number(params.daysLate ?? 45);
    say('info', `An invoice of ${fmt(amount, c)} is due ${t.paymentDays != null ? `within ${t.paymentDays} days` : 'on a date the contract does not state'}.`);
    say('info', `The client pays ${late} days after the due date.`);
    if (t.lateRate != null) {
      const interest = (amount * t.lateRate / 100) * (late / 30);
      say('ok', `Late interest at ${t.lateRate}% per month: ${fmt(interest, c)}. Total to receive: ${fmt(amount + interest, c)}.`);
    } else say('bad', `No late-payment interest in the contract: you receive ${fmt(amount, c)} with nothing for the delay.`);
    say(t.canPause ? 'ok' : 'bad', t.canPause ? 'You may pause work until overdue amounts are paid.' : 'Nothing lets you pause work while unpaid.');
    if (t.paymentDays > 45) say('warn', 'Payment terms over 45 days can conflict with the MSMED Act, 2006 if the supplier is a registered small enterprise.');
    return { title: 'Client pays late', verdict: t.lateRate != null ? 'ok' : 'bad', headline: t.lateRate != null ? 'Covered: delay has a cost.' : 'Not covered: delay is free for the payer.', lines: L };
  }

  if (scenario === 'early_exit') {
    const pct = Math.min(100, Math.max(0, Number(params.percent ?? 40)));
    if (t.basis === 'hour') {
      say('ok', 'Hourly billing: you are paid for every hour worked up to the end date.');
      say(t.noticeDays != null ? 'ok' : 'bad', t.noticeDays != null ? `Notice needed: ${t.noticeDays} days.` : 'No notice period is stated.');
      return { title: 'Contract ends early', verdict: t.noticeDays != null ? 'ok' : 'bad', headline: 'Hourly work is naturally protected.', lines: L };
    }
    const earned = (t.amount * pct) / 100;
    const adv = t.advancePct ? (t.amount * t.advancePct) / 100 : 0;
    say('info', `The contract ends when ${pct}% of the work (${t.basis === 'month' ? 'one month' : 'the project'}) is done.`);
    say(t.noticeDays != null ? 'ok' : 'bad', t.noticeDays != null ? `Notice required: ${t.noticeDays} days.` : 'No notice period: either side can argue about how much warning was needed.');
    if (t.paysForWorkDone) {
      say('ok', `Work done is payable: ${fmt(earned, c)}.`);
      if (adv) {
        const bal = earned - adv;
        say(bal >= 0 ? 'ok' : 'warn', bal >= 0 ? `Advance already paid ${fmt(adv, c)}, so the balance due is ${fmt(bal, c)}.` : `Advance paid ${fmt(adv, c)} is more than the ${fmt(earned, c)} earned. ${t.advanceNonRefundable ? 'The contract calls the advance non-refundable for work already started, so the extra is kept.' : 'The contract does not say if the extra is refunded.'}`);
      }
    } else say('bad', 'The contract does not say that work already done must be paid for.');
    if (t.ipOnPayment) say('warn', 'Ownership moves only on full payment, so the payer may not own the partial work.');
    return { title: 'Contract ends early', verdict: t.noticeDays != null && t.paysForWorkDone ? 'ok' : 'bad', headline: t.paysForWorkDone ? 'Payment for work done is covered.' : 'Gap: payment on early exit is unclear.', lines: L };
  }

  if (scenario === 'extra_revisions') {
    const asked = Number(params.extra ?? 3);
    if (t.revisions == null) {
      say('bad', 'No revision limit is written down. The client could ask for unlimited changes at no extra cost.');
      return { title: 'Client wants more changes', verdict: 'bad', headline: 'Not covered: revisions are unlimited.', lines: L };
    }
    const over = Math.max(0, asked - t.revisions);
    say('info', `${t.revisions} rounds are included. The client asks for ${asked} rounds.`);
    if (!over) say('ok', 'Everything is within the included rounds.');
    else {
      say('warn', `${over} extra round(s) are outside the fee.`);
      say(t.revisionsAtThenRate ? 'warn' : 'ok', t.revisionsAtThenRate ? 'They are charged at the provider\'s "then-current rate", which is not a fixed price. Agree a rate up front.' : 'The extra price is set in the contract.');
    }
    return { title: 'Client wants more changes', verdict: over && t.revisionsAtThenRate ? 'warn' : 'ok', headline: over ? 'Extra rounds are paid, but the price is open.' : 'Within the agreed limit.', lines: L };
  }
  return { title: 'Unknown scenario', verdict: 'warn', headline: '', lines: [] };
}

// ---------- Fairness meter ----------
const ROLES = ['Client', 'Freelancer', 'Service Provider', 'Contractor', 'Consultant', 'Tenant', 'Landlord'];
export function fairness(raw) {
  const cl = withCat(raw);
  const all = cl.map((c) => c.text).join(' ');
  const score = ROLES.map((r) => {
    const obl = (all.match(new RegExp(`\\b(?:the )?${r} (?:shall|must|will)\\b`, 'gi')) || []).length;
    const rights = (all.match(new RegExp(`\\b(?:the )?${r} (?:may|can)\\b`, 'gi')) || []).length;
    return { role: r, obl, rights };
  }).filter((s) => s.obl + s.rights > 0).sort((a, b) => b.obl + b.rights - (a.obl + a.rights));
  const mutual = cl.filter((c) => /(each party|either party|both parties|neither party|the parties)/i.test(c.text)).length;
  const flags = [];
  if (/(sole|absolute) discretion|unilateral/i.test(all)) flags.push('Contains one-sided "sole discretion" wording.');
  if (/terminat[^.]*without (?:any )?(?:prior )?notice|at any time without/i.test(all)) flags.push('A party can terminate without notice.');
  if (/unlimited liability|liable for all/i.test(all)) flags.push('Liability is unlimited for one side.');
  if (/indemnif/i.test(all) && !/(each party|mutual|both parties)[^.]*indemnif|indemnif[^.]*(each party|mutual)/i.test(all)) flags.push('Indemnity runs one way.');
  if (/non[- ]?compete/i.test(all)) flags.push('Restrictive non-compete clause.');

  if (score.length < 2) return { mode: 'mutual', mutual, total: cl.length, flags, verdict: 'balanced', text: flags.length ? 'Mostly mutual wording, but see the flags.' : 'Mutual wording: obligations apply to both sides.' };
  const [A, B] = score.slice(0, 2);
  const totA = A.obl + A.rights * 0.5, totB = B.obl + B.rights * 0.5;
  const shareA = Math.round((totA / (totA + totB)) * 100);
  const lean = shareA > 60 ? A.role : shareA < 40 ? B.role : null;
  const verdict = lean || flags.length > 1 ? 'leans' : 'balanced';
  return {
    mode: 'roles', a: A, b: B, shareA, shareB: 100 - shareA, mutual, total: cl.length, flags, verdict, lean,
    text: lean ? `The ${lean} carries most of the duties (${Math.max(shareA, 100 - shareA)}%). That can be fine, but check it matches the deal.` : flags.length > 1 ? 'Duties look even, but several clauses favour one side.' : 'Duties are shared fairly evenly between the two sides.',
  };
}
