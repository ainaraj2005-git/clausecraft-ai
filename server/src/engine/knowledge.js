// Shared knowledge: clause categories, detection, plain-language explanations, fix language.
// All of this is deterministic, so the MVP works with no LLM key.

export const CATEGORY_LABELS = {
  parties: 'Parties',
  scope: 'Scope',
  term: 'Term',
  payment: 'Payment',
  revisions: 'Revisions',
  deposit: 'Security Deposit',
  ip: 'Intellectual Property',
  confidentiality: 'Confidentiality',
  termination: 'Termination',
  liability: 'Liability',
  dispute: 'Dispute Resolution',
  governing_law: 'Governing Law',
  general: 'General',
};

// Which categories a contract of a given type should contain.
export const REQUIRED = {
  freelance: ['scope', 'payment', 'ip', 'termination', 'liability', 'dispute', 'governing_law'],
  service: ['scope', 'term', 'payment', 'confidentiality', 'termination', 'liability', 'dispute', 'governing_law'],
  nda: ['scope', 'confidentiality', 'term', 'dispute', 'governing_law'],
  rental: ['scope', 'term', 'payment', 'deposit', 'termination', 'dispute', 'governing_law'],
  general: ['scope', 'payment', 'termination', 'liability', 'confidentiality', 'dispute', 'governing_law'],
};

// Does the full text contain the category at all (clause titles can be combined, e.g. "Governing Law and Disputes")?
export const PRESENCE = {
  scope: /(scope|services|deliverables?|purpose|premises)/i,
  term: /(term of (this|the)|effective date|commenc|duration|period of)/i,
  payment: /(payment|invoice|\bfees?\b|rent\b|remuneration|compensation)/i,
  deposit: /(security deposit|deposit)/i,
  ip: /(intellectual property|copyright|ownership|work product)/i,
  confidentiality: /confidential/i,
  termination: /terminat/i,
  liability: /(liabilit|indemnif)/i,
  dispute: /(dispute|arbitrat|mediat|jurisdiction)/i,
  governing_law: /(governed by|governing law|laws of)/i,
};

const TITLE_RULES = [
  [/governing law|applicable law|laws of/i, 'governing_law'],
  [/dispute|arbitrat|mediat|jurisdiction/i, 'dispute'],
  [/terminat|cancel/i, 'termination'],
  [/liabilit|indemn/i, 'liability'],
  [/confiden|non-?disclosure/i, 'confidentiality'],
  [/intellectual|ownership|copyright|work product|licen[cs]e of/i, 'ip'],
  [/deposit/i, 'deposit'],
  [/payment|fees?\b|compensation|rent\b|remunerat|invoice|consideration/i, 'payment'],
  [/revision/i, 'revisions'],
  [/scope|services|deliverable|purpose|premises/i, 'scope'],
  [/\bterm\b|duration|period|renewal|commencement/i, 'term'],
  [/parties|recital|definition/i, 'parties'],
];

const BODY_KEYWORDS = {
  payment: ['invoice', 'payable', 'payment', 'fees'],
  termination: ['terminate', 'termination'],
  liability: ['liable', 'liability', 'indemnify'],
  confidentiality: ['confidential'],
  dispute: ['arbitration', 'mediation', 'dispute'],
  governing_law: ['governed by', 'laws of'],
  ip: ['intellectual property', 'copyright'],
  scope: ['services', 'deliverable'],
};

export function detectCategory(title = '', text = '') {
  for (const [re, cat] of TITLE_RULES) if (re.test(title)) return cat;
  let best = 'general';
  let bestScore = 0;
  const lower = text.toLowerCase();
  for (const [cat, kws] of Object.entries(BODY_KEYWORDS)) {
    const score = kws.reduce((s, k) => s + (lower.includes(k) ? 1 : 0), 0);
    if (score > bestScore) {
      best = cat;
      bestScore = score;
    }
  }
  return best;
}

// ---------- party role context (so fix language uses the right nouns) ----------
export function roleContext(fullText = '') {
  const payer = /\bClient\b/.test(fullText) ? 'the Client' : /\bTenant\b/.test(fullText) ? 'the Tenant' : 'the paying party';
  const m = fullText.match(/\b(Freelancer|Service Provider|Contractor|Consultant|Landlord)\b/);
  const payee = m ? `the ${m[1]}` : 'the receiving party';
  return { payer, payee };
}

// ---------- fix language library ----------
export const FIX = {
  notice: () => "Either party may terminate this Agreement for convenience by giving the other party thirty (30) days' prior written notice.",
  cure: () =>
    'If a party commits a material breach, the other party may terminate this Agreement by written notice if the breach is not remedied within fifteen (15) days of receiving notice of it.',
  payOnTermination: ({ payer }) =>
    `On termination, ${payer} shall pay for all work performed and expenses properly incurred up to the effective date of termination, and any advance already paid shall be adjusted against that amount.`,
  dueDate: () => 'Invoices shall be paid within fifteen (15) days of the invoice date.',
  lateFee: ({ payee }) =>
    `Overdue amounts shall carry simple interest at one percent (1%) per month from the due date until actual payment, and ${payee} may pause work until overdue amounts are paid.`,
  ipOnPayment: ({ payer }) => `Ownership of the final deliverables shall transfer to ${payer} only upon receipt of full payment.`,
  ipScope: () =>
    'The assignment is worldwide, perpetual and covers all rights in the deliverables, including the right to modify, reproduce and publish them, subject to full payment.',
  confDuration: () => 'The obligations of confidentiality shall continue for three (3) years after termination or expiry of this Agreement.',
  confExclusions: () =>
    'Confidentiality obligations do not apply to information that is public through no fault of the receiving party, was already known to it, was independently developed, or must be disclosed by law.',
  liabilityCap: () =>
    "Each party's total aggregate liability under this Agreement shall not exceed the total fees paid or payable under it, and neither party is liable for indirect or consequential losses.",
  disputeProcess: () =>
    'The parties shall first try to resolve any dispute by good-faith discussion for thirty (30) days. If unresolved, the dispute shall be referred to arbitration by a sole arbitrator under the Arbitration and Conciliation Act, 1996, and the seat of arbitration shall be [city — to be agreed].',
  arbSeat: () => 'The seat and venue of arbitration shall be [city — to be agreed], and the proceedings shall be conducted in English.',
  govLaw: () => 'This Agreement shall be governed by and construed in accordance with the laws of India.',
  cap74: () => 'Late-payment interest shall not exceed one percent (1%) per month.',
  renewalOptOut: () =>
    'This Agreement shall not renew automatically unless a party gives written confirmation, and either party may opt out of renewal by giving thirty (30) days\' written notice before the end of the then-current term.',
  scopeChange: () => 'Work outside the agreed scope requires a written change request and may be charged separately.',
  depositRefund: () => 'The security deposit shall be refunded, without interest, within thirty (30) days of vacating the premises, after deducting only proven dues and damage beyond normal wear and tear.',
  ndaDefinition: () =>
    'Confidential Information means non-public information that is marked or identified as confidential, or that a reasonable person would understand to be confidential given its nature and the circumstances of disclosure.',
};

// Full clauses to add when a whole category is missing.
export const MISSING_CLAUSE = {
  scope: { title: 'Scope of Work', text: 'The scope of work, deliverables, timelines and acceptance criteria are as follows: [describe — to be agreed]. Work outside this scope requires a written change request.' },
  term: { title: 'Term', text: 'This Agreement starts on [start date — to be agreed] and continues until [end date — to be agreed], unless ended earlier under its termination clause.' },
  payment: { title: 'Fees and Payment', text: 'The fees are [amount — to be agreed]. Invoices shall be paid within fifteen (15) days of the invoice date. Overdue amounts carry simple interest at one percent (1%) per month. Fees are exclusive of applicable taxes such as GST.' },
  deposit: { title: 'Security Deposit', text: 'The Tenant has paid an interest-free security deposit of [amount — to be agreed]. ' + FIX.depositRefund() },
  ip: { title: 'Intellectual Property', text: 'Ownership of the final deliverables transfers to the paying party only upon receipt of full payment. The service provider keeps ownership of its pre-existing tools and know-how. The assignment is worldwide and perpetual.' },
  confidentiality: { title: 'Confidentiality', text: 'Each party shall keep the other party\'s non-public information confidential and use it only for this Agreement. ' + FIX.confExclusions() + ' ' + FIX.confDuration() },
  termination: { title: 'Termination', text: FIX.notice() + ' ' + FIX.cure() + ' On termination, fees for work already done remain payable.' },
  liability: { title: 'Limitation of Liability', text: FIX.liabilityCap() },
  dispute: { title: 'Dispute Resolution', text: FIX.disputeProcess() },
  governing_law: { title: 'Governing Law', text: FIX.govLaw() },
};

// How serious is it if a whole category is missing?
export const MISSING_LEVEL = {
  scope: 'high', payment: 'high', termination: 'high', deposit: 'high',
  term: 'medium', ip: 'medium', liability: 'medium', confidentiality: 'medium', dispute: 'medium', governing_law: 'medium',
};

// ---------- plain-language explanations ("Legal translator") ----------
const num = (re, s) => {
  const m = s.match(re);
  return m ? m[1] : null;
};

export function explainClause(clause) {
  const t = clause.text || '';
  const cat = clause.category;
  switch (cat) {
    case 'termination': {
      const days = num(/(\d+)\)?\s*(?:calendar\s+)?days?['’]?\s*(?:prior\s+|written\s+)?notice|notice[^.]{0,40}?(\d+)\s*days/i, t);
      return {
        means: days
          ? `Either side can end the deal early, but must warn the other first (about ${days} days). Anything specific to breach or cause is spelled out in the clause.`
          : 'This explains how the agreement can end. As written, it does not give a clear warning period.',
        wrong: days
          ? 'If work is half done at termination, check that the clause says what happens to payment for it.'
          : 'One side could walk away overnight, or the other could argue about how much notice was needed.',
      };
    }
    case 'payment': {
      const days = num(/(?:within|net)\s*(?:\w+\s*)?\(?(\d+)\)?\s*days/i, t);
      return {
        means: days
          ? `Money is due about ${days} days after the invoice. Amounts, advance and taxes are described in the clause.`
          : 'This sets how much is paid and when. A due date is not clearly stated.',
        wrong: 'Without a firm due date and late-payment consequence, a late payer faces no cost for delay and the other party has little leverage.',
      };
    }
    case 'ip':
      return {
        means: 'Decides who owns the finished work and the right to use it.',
        wrong: 'If ownership moves before payment, the creator may lose control of work they have not been paid for. If it is silent, both sides may think they own it.',
      };
    case 'confidentiality':
      return {
        means: 'Both sides promise not to share the other\'s private information, and to use it only for this deal.',
        wrong: 'With no end date or exceptions, the promise can be impossibly broad, or unenforceable because it is too vague.',
      };
    case 'liability':
      return {
        means: 'Sets how much each side can be made to pay if something goes wrong.',
        wrong: 'With no cap, one mistake could create a bill far bigger than the money earned from the deal.',
      };
    case 'dispute':
      return {
        means: 'Describes how disagreements are handled, such as talking first, then mediation, arbitration or court.',
        wrong: 'If the process or location is unclear, a small disagreement can turn into an expensive fight over where and how to argue.',
      };
    case 'governing_law':
      return {
        means: 'Says which country\'s (or state\'s) laws are used to interpret this contract.',
        wrong: 'If missing or mismatched with where disputes are heard, courts may apply laws neither side expected.',
      };
    case 'scope':
      return {
        means: 'Describes exactly what work or property is covered by this agreement.',
        wrong: 'Vague scope is the number one cause of disputes: one side expects more than the other agreed to deliver.',
      };
    case 'term':
      return {
        means: 'Says when the agreement starts, how long it runs and whether it renews.',
        wrong: 'Auto-renewal or open-ended terms can lock you in longer than intended.',
      };
    case 'deposit':
      return {
        means: 'Money held as security. It should come back after the stay, minus proven damage or dues.',
        wrong: 'Without a refund deadline, the deposit can be held for months with no recourse.',
      };
    case 'revisions':
      return {
        means: 'Limits how many rounds of changes are included in the price.',
        wrong: 'Unlimited revisions silently turn a fixed fee into unpaid extra work.',
      };
    case 'parties':
      return { means: 'Names who is making the agreement and when it starts.', wrong: 'Wrong or incomplete names make the contract hard to enforce against the right person.' };
    default:
      return { means: 'A supporting term of the agreement.', wrong: 'Read it carefully for obligations that apply only to you.' };
  }
}

export const LEGAL_REFS = {
  s27: { name: 'Indian Contract Act, 1872 — Section 27', note: 'Agreements in restraint of trade are generally void in India; post-termination non-competes are hard to enforce. Confirm with a lawyer.' },
  s74: { name: 'Indian Contract Act, 1872 — Section 74', note: 'Courts usually award reasonable compensation for breach rather than an excessive penalty fixed in advance.' },
  copyright19: { name: 'Copyright Act, 1957 — Section 19', note: 'An assignment of copyright should state the rights, duration and territory; if duration is not stated it is treated as five years, and if territory is not stated, India.' },
  msmed: { name: 'MSMED Act, 2006 — Sections 15–16', note: 'If the supplier is a registered micro or small enterprise, payment is due within the agreed period (max 45 days) and delay attracts statutory interest.' },
  arbitration: { name: 'Arbitration and Conciliation Act, 1996', note: 'Governs arbitration seated in India, including appointment of arbitrators and enforcement of awards.' },
  registration: { name: 'Registration Act, 1908 — Section 17', note: 'Leases for more than one year generally require registration; stamp duty varies by state.' },
  dpdp: { name: 'Digital Personal Data Protection Act, 2023', note: 'Imposes duties on parties that process personal data of individuals in India.' },
};
