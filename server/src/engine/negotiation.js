// Negotiation copilot: preset alternative wordings (no LLM needed). Never edits the contract on its own.
const ALT = {
  termination: {
    balanced: "Either party may terminate this Agreement for convenience by giving the other thirty (30) days' prior written notice. A party may terminate immediately for a material breach that is not remedied within fifteen (15) days of written notice. Fees for work completed up to the termination date remain payable.",
    provider: "The paying party may terminate for convenience on thirty (30) days' written notice and shall pay for all work completed, work in progress and non-cancellable expenses up to the termination date. The providing party may terminate on fourteen (14) days' notice if invoices remain unpaid after the due date.",
    payer: "The paying party may terminate for convenience on seven (7) days' written notice and shall pay only for work accepted up to that date. Advance payments for work not yet performed shall be refunded within fifteen (15) days.",
    mutual: "Either party may terminate this Agreement by giving fifteen (15) days' written notice. Within seven (7) days of any notice, the parties shall meet to discuss whether the issue can be resolved before the Agreement ends.",
  },
  payment: {
    balanced: 'Invoices shall be paid within fifteen (15) days of the invoice date. Overdue amounts carry simple interest at one percent (1%) per month. Any dispute about an invoice must be raised within seven (7) days, and the undisputed part shall be paid on time.',
    provider: 'An advance of thirty percent (30%) is payable before work starts. Invoices are payable within seven (7) days of the invoice date. Overdue amounts carry simple interest at one and a half percent (1.5%) per month, and work may be paused until overdue amounts are paid.',
    payer: 'Invoices are payable within thirty (30) days of receiving a correct invoice together with the accepted deliverable. The paying party may withhold only the disputed part of an invoice while the dispute is resolved in good faith.',
    mutual: 'Payment is made in two instalments: fifty percent (50%) on signing and fifty percent (50%) on acceptance of the final deliverable, each payable within ten (10) days of the invoice.',
  },
  liability: {
    balanced: "Each party's total aggregate liability under this Agreement shall not exceed the total fees paid or payable under it. Neither party is liable for indirect or consequential losses.",
    provider: "The providing party's total liability shall not exceed the fees received in the three (3) months before the claim, and it is not liable for indirect, consequential or loss-of-profit damages, or for outcomes that depend on the other party's decisions.",
    payer: "Each party's liability is capped at two times the fees paid or payable. The cap does not apply to breach of confidentiality, infringement of third-party rights, fraud or wilful misconduct.",
  },
  ip: {
    balanced: 'Ownership of the final deliverables transfers to the paying party worldwide and in perpetuity upon receipt of full payment. The providing party keeps ownership of its pre-existing tools, templates and know-how.',
    provider: 'The providing party retains ownership of the deliverables and, upon full payment, grants a worldwide, perpetual, non-exclusive licence to use them for the paying party\'s business. Until full payment, the work may be used for review only.',
    payer: "All deliverables belong to the paying party from creation, worldwide and in perpetuity. The providing party assigns all rights in them and keeps only its pre-existing tools and know-how.",
  },
  confidentiality: {
    balanced: "Each party shall keep the other's non-public information confidential, use it only for this Agreement, and protect it for three (3) years after the Agreement ends. This does not apply to information that is public through no fault of the receiving party, already known to it, independently developed, or required by law.",
    mutual: "Each party shall keep the other's non-public information confidential and use it only for this Agreement. Information may be shared only with people who need it and are bound by equal duties. On request, each party shall return or delete the other's information within fifteen (15) days.",
  },
  dispute: {
    balanced: 'The parties shall first try to resolve any dispute by good-faith discussion for thirty (30) days. If unresolved, it shall be referred to arbitration by a sole arbitrator under the Arbitration and Conciliation Act, 1996. The seat of arbitration shall be [city — to be agreed].',
    mutual: 'Disputes shall first go to mediation by a mutually agreed mediator, with costs shared equally. If not resolved within forty-five (45) days, the dispute shall be referred to arbitration by a sole arbitrator appointed by agreement, with the seat at [city — to be agreed].',
    provider: "Disputes shall be referred to arbitration by a sole arbitrator, seated in the city where the providing party is based, after thirty (30) days of good-faith discussion.",
    payer: "Disputes shall be referred to arbitration by a sole arbitrator, seated in the city where the paying party is based, after thirty (30) days of good-faith discussion.",
  },
  scope: {
    balanced: 'The scope is limited to the deliverables listed in this clause. Any additional work requires a written change request stating the extra fee and timeline, accepted by both parties before it begins.',
    provider: 'The scope is limited to the listed deliverables. Delays in feedback or materials from the paying party extend deadlines day for day, and additional revisions or work are charged at the providing party\'s standard rates.',
    payer: 'Deliverables are accepted only if they meet the written acceptance criteria. The paying party has ten (10) days to review each deliverable, and the providing party shall fix defects at no extra cost.',
  },
  deposit: {
    balanced: FIX_DEPOSIT(),
    provider: 'The security deposit shall be refunded within thirty (30) days of vacating, after inspection of the premises and settlement of final utility and maintenance dues, less proven damage beyond normal wear and tear.',
    payer: 'The security deposit shall be refunded within fifteen (15) days of vacating, with an itemised statement of any deduction. Only proven dues and damage beyond normal wear and tear may be deducted.',
  },
  term: {
    balanced: 'This Agreement does not renew automatically. Either party may propose renewal in writing at least thirty (30) days before the end of the term.',
    mutual: 'This Agreement may renew for further periods of the same length only if both parties confirm in writing. Either party may opt out by giving thirty (30) days\' written notice before the term ends.',
  },
  governing_law: {
    balanced: 'This Agreement shall be governed by and construed in accordance with the laws of India.',
  },
};

function FIX_DEPOSIT() {
  return 'The security deposit shall be refunded, without interest, within thirty (30) days of vacating the premises, after deducting only proven dues and damage beyond normal wear and tear.';
}

const LABELS = {
  balanced: ['Balanced', 'Fair to both sides.'],
  provider: ['Protect the provider', 'Favors the party delivering the work or property.'],
  payer: ['Protect the payer', 'Favors the party paying or receiving the service.'],
  mutual: ['Mutually beneficial', 'Builds in shared steps to avoid conflict.'],
};

// side: 'provider' | 'payer'  (the user's own side)
export function presetAlternatives(category, side = 'provider') {
  const set = ALT[category];
  if (!set) return [];
  const order = ['balanced', side === 'payer' ? 'payer' : 'provider', 'mutual'];
  return order
    .filter((k) => set[k])
    .map((k) => ({ key: k, label: LABELS[k][0], why: LABELS[k][1], text: set[k] }));
}
