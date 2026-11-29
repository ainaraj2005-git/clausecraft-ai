// Clause-level risk radar + consistency engine + contract health report.
// Pure functions over text, so they work on generated AND uploaded contracts, and after every edit.
import {
  CATEGORY_LABELS, REQUIRED, PRESENCE, MISSING_CLAUSE, MISSING_LEVEL, FIX, LEGAL_REFS,
  detectCategory, roleContext, explainClause, EXPLAIN_HI,
} from './knowledge.js';

const LEVELS = { low: 1, medium: 2, high: 3 };
const maxLevel = (levels) => levels.reduce((a, b) => (LEVELS[b] > LEVELS[a] ? b : a), 'low');

const WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fourteen: 14, fifteen: 15, twenty: 20, 'twenty-one': 21, 'twenty-four': 24, thirty: 30, 'thirty-six': 36,
  forty: 40, 'forty-five': 45, sixty: 60, ninety: 90,
};
const WORD_ALT = Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|');
const PERIOD = `(?:\\(?(\\d+)\\)?|(${WORD_ALT}))`;

function snippet(text, re, pad = 60) {
  const m = text.match(re);
  if (!m) return '';
  const i = m.index ?? 0;
  const s = text.slice(Math.max(0, i - pad), i + m[0].length + pad).replace(/\s+/g, ' ').trim();
  return (i > pad ? '…' : '') + s + '…';
}

// Extract day-counts that sit next to a keyword, e.g. "within 30 days" or "thirty (30) days' notice".
function extractDays(text, kind) {
  const out = [];
  const patterns =
    kind === 'payment'
      ? [new RegExp(`(?:within|net|due in|payable in)\\s+${PERIOD}(?:\\s*\\(\\d+\\))?\\s*(?:calendar\\s+|business\\s+)?days`, 'gi')]
      : [
          new RegExp(`${PERIOD}(?:\\s*\\(\\d+\\))?\\s*(?:calendar\\s+|business\\s+)?days?['’]?\\s*(?:prior\\s+|advance\\s+)?(?:written\\s+)?notice`, 'gi'),
          new RegExp(`notice[^.]{0,40}?${PERIOD}(?:\\s*\\(\\d+\\))?\\s*(?:calendar\\s+|business\\s+)?days`, 'gi'),
        ];
  const sentences = kind === 'payment' ? text.split(/(?<=[.;])\s+/).filter((x) => /\b(invoice|invoices|paid|payment|payable|pay|rent|fees?)\b/i.test(x) && !/\b(breach|remed|cure|refund|deposit)\w*/i.test(x)) : [text];
  for (const sentence of sentences) {
    for (const re of patterns) {
      for (const m of sentence.matchAll(re)) {
        const n = m[1] ? Number(m[1]) : WORDS[(m[2] || '').toLowerCase()];
        if (n) out.push(n);
      }
    }
  }
  return out;
}

const PLACEHOLDER = /\[[^\]]{0,60}(?:to be agreed|TBD)[^\]]{0,20}\]|_{3,}|\bTBD\b/i;

let fid = 0;
const mk = (clauseId, category, level, title, reason, action, extra = {}) => ({
  id: `f${++fid}`,
  clauseId,
  category,
  level,
  title,
  reason,
  action,
  confidence: 'rule-based',
  ...extra,
});

// ------------------- per-clause rules -------------------
function clauseFindings(c, ctx) {
  const t = c.text || '';
  const cat = c.category;
  const f = [];
  const add = (...a) => f.push(mk(c.id, cat, ...a));

  if (PLACEHOLDER.test(t))
    add('medium', 'Unfilled placeholder', 'Some details are still marked "to be agreed" or left blank.', 'Replace the bracketed placeholder with the agreed detail before signing.', { evidence: snippet(t, PLACEHOLDER) });

  if (/(sole|absolute) discretion|at (its|his|her|their) (own )?discretion|unilateral/i.test(t)) {
    const strong = /terminat|modify|amend|chang\w+\s+(?:the\s+)?(?:fees?|price|rates?)/i.test(t);
    add(strong ? 'high' : 'medium', 'One-sided discretion', 'One party can decide alone, with no check or notice to the other.', 'Replace "sole discretion" with mutual agreement or a notice requirement.', { evidence: snippet(t, /(sole|absolute) discretion|at (its|his|her|their) (own )?discretion|unilateral/i) });
  }

  if (/\b(reasonable (efforts?|time)|as soon as possible|promptly|from time to time|best efforts)\b/i.test(t) && ['scope', 'payment', 'term'].includes(cat))
    add('low', 'Subjective wording', 'Words like "reasonable" or "promptly" can be read differently by each side.', 'Replace with a number: a date or a number of days.', { evidence: snippet(t, /\b(reasonable (efforts?|time)|as soon as possible|promptly|from time to time|best efforts)\b/i) });

  if (/non[- ]?compete|restrain(?:ed)? from (?:engaging|carrying)|shall not (?:work|provide services) for (?:any )?(?:competitor|other)/i.test(t))
    add('high', 'Restrictive covenant', 'Post-termination non-compete or exclusivity can be unenforceable and heavily limits your work.', 'Limit to the duration of the contract or narrow to specific named competitors.', { legalRef: LEGAL_REFS.s27, evidence: snippet(t, /non[- ]?compete|restrain(?:ed)? from|shall not (?:work|provide services)/i) });

  if (cat === 'termination') {
    const UNIT = '(?:calendar\\s+|business\\s+)?(?:days?|weeks?|months?)';
    const hasNotice = new RegExp(`${PERIOD}(?:\\s*\\(\\d+\\))?\\s*${UNIT}['’]?s?\\s*(?:prior\\s+|advance\\s+)?(?:written\\s+)?notice|notice[^.]{0,40}?${PERIOD}(?:\\s*\\(\\d+\\))?\\s*${UNIT}`, 'i').test(t);
    if (/terminat[^.]*without (?:any )?(?:prior )?(?:notice|cause)|at any time without/i.test(t))
      add('high', 'Termination without notice', 'A party can end the contract instantly with no warning or reason.', 'Require a written notice period (for example 15–30 days).', { fix: { type: 'append', text: FIX.notice() }, evidence: snippet(t, /terminat[^.]*without|at any time without/i) });
    else if (!hasNotice)
      add('high', 'No notice period defined', 'No clear notice period is defined, so either side may argue about how much warning is required.', 'Add a notice period (such as 30 days) for ending the agreement.', { fix: { type: 'append', text: FIX.notice() } });
    if (/breach/i.test(t) && !/cure|remed(?:y|ied)|rectif/i.test(t))
      add('medium', 'No cure period for breach', 'A small slip could end the contract immediately without a chance to fix it.', 'Add a cure period (such as 15 days) to fix a breach before termination.', { fix: { type: 'append', text: FIX.cure() } });
    if (!/(paid for|work (?:completed|performed|done)|services (?:performed|rendered|provided)|accrued|pro[- ]rata|fees for work)/i.test(t) && ctx.type !== 'nda' && ctx.type !== 'rental')
      add('medium', 'Payment on exit not covered', 'It is not stated what happens to payment for work already done if the contract ends early.', 'State that work completed up to termination remains payable.', { fix: { type: 'append', text: FIX.payOnTermination(ctx.roles) } });
  }

  if (cat === 'payment') {
    if (!/(₹|rs\.?|inr|usd|\$|€|£|rupees|dollars)\s*[\d,]+|[\d,]+\s*(?:rupees|inr|usd)|per hour|per month|per annum|hourly|monthly|\[[^\]]*amount[^\]]*\]/i.test(t) && !/rent/i.test(t))
      add('high', 'No amount or rate stated', 'The clause never says how much will be paid.', 'State the exact fee, hourly rate or rent, and the currency.');
    const days = extractDays(t, 'payment');
    if (!days.length && !/(upon|on)\s+(?:receipt|delivery|completion|the (?:first|1st|5th|7th|10th)|or before)|in advance|before the\s+\w+\s+(?:day|of)|\b(?:1st|5th|7th|10th|first)\b/i.test(t))
      add('medium', 'No payment deadline', 'There is no due date for payment.', 'Add a due date, for example "within 15 days of invoice".', { fix: { type: 'append', text: FIX.dueDate() } });
    if (!/(late|interest|penalt|overdue|delay|default)/i.test(t) && !/rent/i.test(t))
      add('medium', 'Late-payment consequences not specified', 'Nothing happens if payment is late, so there is no incentive to pay on time.', 'Add late-payment interest and the right to pause work.', { fix: { type: 'append', text: FIX.lateFee(ctx.roles) } });
    if (days.some((d) => d > 45))
      add('low', 'Long payment window', `${Math.max(...days)}-day payment terms can be a problem for small suppliers.`, 'If the payee is a registered micro or small enterprise, keep payment within 45 days.', { legalRef: LEGAL_REFS.msmed, evidence: snippet(t, /(?:within|net)\s*\(?\d+/i) });
    const pct = t.match(/(\d+(?:\.\d+)?)\s*%\s*(?:per|a|each)\s*month/i);
    if (pct && Number(pct[1]) > 2)
      add('medium', 'High late-payment interest', `${pct[1]}% per month may be treated as a penalty and be reduced by a court.`, 'Use a reasonable rate (1–1.5% per month).', { legalRef: LEGAL_REFS.s74, evidence: snippet(t, /(\d+(?:\.\d+)?)\s*%\s*(?:per|a|each)\s*month/i), fix: { type: 'append', text: FIX.cap74() } });
  }

  if (cat === 'ip') {
    if (/(assign|transfer|shall (?:own|belong))/i.test(t) && !/(upon|subject to|after|on)\s+(?:the\s+)?(?:full\s+)?(?:payment|receipt)/i.test(t) && ctx.type !== 'nda')
      add('medium', 'Ownership not linked to payment', 'Rights may pass to the other side before you are fully paid.', 'Make the transfer happen only after full payment.', { fix: { type: 'append', text: FIX.ipOnPayment(ctx.roles) } });
    if (/assign/i.test(t) && !/(worldwide|territory|perpetual|duration|for a period|in perpetuity)/i.test(t))
      add('medium', 'Assignment lacks duration and territory', 'The clause does not state for how long or where the rights apply, so default statutory periods may apply.', 'State "worldwide" and "perpetual" or the specific duration.', { legalRef: LEGAL_REFS.copyright19, fix: { type: 'append', text: FIX.ipScope() } });
  }

  if (cat === 'confidentiality') {
    const allConf = ctx.catText.confidentiality || t;
    const isFirst = ctx.firstOfCat.confidentiality === c.id;
    const durationElsewhere = /(\d+|\(\d+\)|perpetual|indefinite|one|two|three|five)\s*(?:\(\d+\)\s*)?(?:years?|months?)|surviv|perpetu/i.test(allConf + ' ' + (ctx.catText.term || ''));
    if (isFirst && !durationElsewhere)
      add('medium', 'No confidentiality duration', 'The clause never says how long secrecy must last.', 'Add a duration such as 3 years after the agreement ends.', { fix: { type: 'append', text: FIX.confDuration() } });
    if (isFirst && !/(public domain|already known|independently developed|required by law|publicly available|through no fault)/i.test(allConf))
      add('low', 'No standard exceptions', 'Information that is already public, or that must be disclosed by law, should be excluded.', 'Add standard exceptions to confidentiality.', { fix: { type: 'append', text: FIX.confExclusions() } });
    if (ctx.type === 'nda' && /(any and all|all) (?:non-public )?information/i.test(t) && !/(marked|designated|identified as confidential|reasonable person)/i.test(t))
      add('medium', 'Overly broad definition', '"Any and all information" can cover things neither side meant to be secret.', 'Limit to information marked confidential or obviously confidential.', { fix: { type: 'append', text: FIX.ndaDefinition() } });
  }

  if (cat === 'liability') {
    if (/(unlimited liability|without limit|liable for all|uncapped)/i.test(t))
      add('high', 'Unlimited liability', 'You could be made to pay for any loss, however large.', 'Cap liability at the fees paid under the contract.', { fix: { type: 'append', text: FIX.liabilityCap() }, evidence: snippet(t, /(unlimited liability|without limit|liable for all|uncapped)/i) });
    else if (ctx.type !== 'rental' && !/(shall not exceed|capped|limited to|maximum|aggregate liability|not be liable)/i.test(t))
      add('medium', 'No liability cap', 'There is no ceiling on how much either side can claim.', 'Add a cap equal to the fees paid.', { fix: { type: 'append', text: FIX.liabilityCap() } });
    if (/indemnif/i.test(t) && !/(each party|mutual|both parties|either party)/i.test(t))
      add('medium', 'One-sided indemnity', 'Only one side promises to cover the other\'s losses.', 'Make the indemnity mutual or limit it to proven third-party claims.');
  }

  if (cat === 'dispute') {
    if (!/(arbitrat|mediat|negotiat|court)/i.test(t))
      add('medium', 'Dispute process not defined', 'Dispute handling process is not clearly defined.', 'Define steps: discussion, then mediation or arbitration, with a place.', { fix: { type: 'append', text: FIX.disputeProcess() } });
    else if (/arbitrat/i.test(t) && !/(seat|venue|place of arbitration)/i.test(t))
      add('medium', 'Arbitration seat missing', 'Without a seat, the parties may fight about which courts supervise the arbitration.', 'Name the city of arbitration.', { legalRef: LEGAL_REFS.arbitration, fix: { type: 'append', text: FIX.arbSeat() } });
  }

  if (cat === 'governing_law' && !/(laws? of|governed by)/i.test(t))
    add('medium', 'No governing law named', 'It is not clear which law applies.', 'State the law, for example "the laws of India".', { fix: { type: 'append', text: FIX.govLaw() } });

  if (cat === 'scope') {
    if (/(any other|such other|additional|all other)\s+(?:tasks?|duties|services|work)|as (?:may be )?required by/i.test(t))
      add('medium', 'Open-ended scope', 'Open-ended wording makes it possible to demand unlimited extra work.', 'List deliverables and require a written change request for extras.', { fix: { type: 'append', text: FIX.scopeChange() }, evidence: snippet(t, /(any other|such other|additional|all other)\s+(?:tasks?|duties|services|work)|as (?:may be )?required by/i) });
    else if (t.length < 140 && !['rental', 'nda'].includes(ctx.type))
      add('medium', 'Scope is thin', 'Short scope descriptions often lead to disagreements about what is included.', 'List specific deliverables, dates and what is not included.', { fix: { type: 'append', text: FIX.scopeChange() } });
  }

  if (cat === 'term' && /auto(?:matically)?[- ]renew|automatically (?:be )?renewed|evergreen/i.test(t) && !/(opt[- ]out|non-?renew|not renew automatically|prior to (?:the )?(?:renewal|end))/i.test(t))
    add('medium', 'Auto-renewal without exit', 'The contract renews by itself and the clause does not say how to stop it.', 'Add a notice window to opt out of renewal.', { fix: { type: 'append', text: FIX.renewalOptOut() } });

  if (cat === 'deposit' && !/no security deposit/i.test(t) && !/(refund|return)[^.]*(?:within\s*\(?\w+\)?\s*(?:\(\d+\)\s*)?days|upon|on)/i.test(t))
    add('medium', 'No deposit refund deadline', 'There is no deadline for returning the deposit.', 'State a refund deadline, such as 30 days after vacating.', { fix: { type: 'append', text: FIX.depositRefund() } });

  return f;
}

// ------------------- consistency engine -------------------
function consistencyFindings(clauses, ctx) {
  const out = [];
  const add = (level, title, reason, action, ids) => out.push(mk(ids[0] || null, 'consistency', level, title, reason, action, { relatedClauseIds: ids, kind: 'consistency' }));

  // payment days conflict
  const payDays = [];
  for (const c of clauses) {
    for (const d of extractDays(c.text, 'payment')) payDays.push({ d, id: c.id, title: c.title });
  }
  const uniquePay = [...new Set(payDays.map((p) => p.d))];
  if (uniquePay.length > 1) {
    const examples = payDays.slice(0, 3).map((p) => `${p.d} days in "${p.title}"`).join(' vs ');
    add('high', 'Conflicting payment deadlines', `The contract says ${examples}.`, 'Keep one payment deadline and reference it elsewhere.', [...new Set(payDays.map((p) => p.id))]);
  }

  // notice-period conflict
  const noticeDays = [];
  for (const c of clauses) for (const d of extractDays(c.text, 'notice')) noticeDays.push({ d, id: c.id, title: c.title });
  const uniqueNotice = [...new Set(noticeDays.map((p) => p.d))];
  const cureLike = new Set();
  if (uniqueNotice.length > 1) {
    // Allow different periods only if they are in different clause categories AND one is renewal-related. Otherwise flag.
    const cats = new Set(noticeDays.map((n) => clauses.find((c) => c.id === n.id)?.category));
    const level = cats.size === 1 ? 'high' : 'medium';
    const examples = noticeDays.slice(0, 3).map((p) => `${p.d} days in "${p.title}"`).join(' vs ');
    add(level, 'Different notice periods', `Notice periods differ: ${examples}.`, 'Confirm which period applies, or state why they differ.', [...new Set(noticeDays.map((p) => p.id))]);
  }

  // jurisdiction mismatch: governing law vs court/seat city
  const law = clauses.map((c) => c.text).join(' ').match(/laws? of ([A-Z][A-Za-z ]+?)(?:[.,;]|\s+and\b|\s+without)/);
  const seats = [...clauses.map((c) => c.text).join(' ').matchAll(/(?:seat|venue|courts?)\s+(?:of arbitration\s+)?(?:shall be|at|in|of)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/g)].map((m) => m[1]);
  const foreign = /(Delaware|California|New York|England|London|Singapore|Texas)/;
  if (law && /India/.test(law[1]) && seats.some((s) => foreign.test(s))) {
    const ids = clauses.filter((c) => /(seat|courts?)/i.test(c.text) && foreign.test(c.text)).map((c) => c.id);
    add('medium', 'Governing law and forum mismatch', `Indian law governs, but disputes are heard in ${seats.find((s) => foreign.test(s))}.`, 'Align the governing law and the place where disputes are decided.', ids);
  }

  // dates: end before start (when ISO dates appear)
  const iso = [...clauses.map((c) => c.text).join(' ').matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)].map((m) => m[1]);
  if (iso.length >= 2 && iso[0] > iso[1] && /start|commence|effective/i.test(clauses[0]?.text || '')) {
    add('medium', 'Dates may be out of order', `A later date (${iso[0]}) appears before an earlier one (${iso[1]}).`, 'Check start, deadline and end dates.', [clauses[0].id]);
  }
  return out;
}

// ------------------- missing clauses -------------------
function missingFindings(clauses, ctx) {
  const required = REQUIRED[ctx.type] || REQUIRED.general;
  const full = clauses.map((c) => `${c.title}\n${c.text}`).join('\n');
  const present = [];
  const missing = [];
  for (const cat of required) {
    const has = clauses.some((c) => c.category === cat) || PRESENCE[cat].test(full);
    (has ? present : missing).push(cat);
  }
  const findings = missing.map((cat) => {
    const lib = MISSING_CLAUSE[cat];
    return mk(null, cat, MISSING_LEVEL[cat] || 'medium', `Missing: ${CATEGORY_LABELS[cat]}`, `The contract has no ${CATEGORY_LABELS[cat].toLowerCase()} clause.`, `Add a ${lib?.title || CATEGORY_LABELS[cat]} clause. Review the draft before accepting.`, {
      kind: 'missing',
      fix: lib ? { type: 'newClause', clause: { title: lib.title, category: cat, text: lib.text } } : undefined,
    });
  });
  return { findings, present, missing, required };
}

// ------------------- public API -------------------
export function normalizeClauses(clauses) {
  return clauses.map((c, i) => ({
    id: c.id || `c${i + 1}`,
    title: c.title || `Clause ${i + 1}`,
    text: c.text || '',
    category: c.category && CATEGORY_LABELS[c.category] ? c.category : detectCategory(c.title, c.text),
  }));
}

export function analyzeContract(rawClauses, { type = 'general' } = {}) {
  fid = 0;
  const clauses = normalizeClauses(rawClauses);
  const full = clauses.map((c) => c.text).join(' ');
  const catText = {};
  const firstOfCat = {};
  for (const c of clauses) {
    catText[c.category] = (catText[c.category] || '') + ' ' + c.text;
    firstOfCat[c.category] = firstOfCat[c.category] || c.id;
  }
  const ctx = { type, roles: roleContext(full), catText, firstOfCat };

  const perClause = clauses.map((c) => {
    const findings = clauseFindings(c, ctx);
    return {
      id: c.id,
      category: c.category,
      risk: { level: findings.length ? maxLevel(findings.map((x) => x.level)) : 'low', findings },
      explain: explainClause(c),
      explainHi: EXPLAIN_HI[c.category] || EXPLAIN_HI.general,
    };
  });

  const consistency = consistencyFindings(clauses, ctx);
  // consistency findings also mark the involved clauses
  for (const cf of consistency) {
    for (const id of cf.relatedClauseIds || []) {
      const pc = perClause.find((p) => p.id === id);
      if (pc) {
        pc.risk.findings.push({ ...cf, clauseId: id });
        pc.risk.level = maxLevel([pc.risk.level, cf.level]);
      }
    }
  }
  const missing = missingFindings(clauses, ctx);
  const contractFindings = [...missing.findings, ...consistency];

  const all = [...perClause.flatMap((p) => p.risk.findings.filter((f) => f.kind !== 'consistency')), ...contractFindings];
  const counts = { high: 0, medium: 0, low: 0 };
  for (const f of all) counts[f.level]++;
  const completeness = Math.round((missing.present.length / missing.required.length) * 100);
  const status = counts.high ? 'High risk — review needed' : counts.medium ? 'Needs review' : 'Looks consistent';

  const top = [...all].sort((a, b) => LEVELS[b.level] - LEVELS[a.level]).slice(0, 6);
  const recommendation = top.length
    ? `${top.slice(0, 3).map((f) => f.action.replace(/\.$/, '')).join('; ')}. Review these suggestions before accepting.`
    : 'No rule-based issues found. Still have a qualified lawyer review important agreements.';

  return {
    clauses: perClause,
    contractFindings,
    health: {
      status,
      completeness,
      counts,
      issueCount: all.length,
      topIssues: top.map((f) => ({ id: f.id, level: f.level, title: f.title, clauseId: f.clauseId, category: f.category, reason: f.reason })),
      present: missing.present,
      missing: missing.missing,
      recommendation,
      disclaimer: 'Rule-based review for guidance only — not legal advice. Have a qualified lawyer review important agreements.',
    },
  };
}
