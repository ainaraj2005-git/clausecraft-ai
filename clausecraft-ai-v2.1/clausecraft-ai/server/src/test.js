// Smoke tests: node src/test.js
import assert from 'node:assert/strict';
import { TEMPLATES, nextStep } from './templates/index.js';
import { analyzeContract } from './engine/analysis.js';
import { splitClauses } from './engine/review.js';
import { pdfBuffer, docxBuffer } from './export.js';

let n = 0;
const ok = (name, fn) => Promise.resolve(fn()).then(() => console.log('✓', name), (e) => { console.error('✗', name, '\n ', e.message); process.exitCode = 1; });

await ok('adaptive interview asks follow-ups only when needed', () => {
  const base = { clientName: 'A', freelancerName: 'B', effectiveDate: '2026-12-01', scope: 'Website' };
  assert.equal(nextStep('freelance', base).question.id, 'scopeDetail'); // short scope -> follow-up
  const long = { ...base, scope: 'Design and build a five page marketing website including responsive layout and CMS' };
  assert.equal(nextStep('freelance', long).question.id, 'projectType');
});
await ok('milestone mismatch warning', () => {
  const s = nextStep('freelance', { feeStructure: 'milestone', totalFee: 100000, milestones: 'A - 20000\nB - 40000', currency: 'INR' });
  assert.ok(s.warnings.some((w) => /add up/.test(w.message)));
});
for (const [id, t] of Object.entries(TEMPLATES)) {
  await ok(`${id}: builds clauses & analyzes`, () => {
    const answers = {};
    for (const q of t.questions) if (q.default !== undefined) answers[q.id] = q.default;
    const clauses = t.build(answers);
    const a = analyzeContract(clauses, { type: id });
    assert.ok(clauses.length >= 8);
    assert.ok(a.health.completeness >= 80, `completeness ${a.health.completeness} missing ${a.health.missing}`);
  });
}
await ok('missing termination notice is flagged high', () => {
  const t = TEMPLATES.freelance;
  const answers = {}; for (const q of t.questions) if (q.default !== undefined) answers[q.id] = q.default;
  answers.noticeDays = undefined;
  const a = analyzeContract(t.build(answers), { type: 'freelance' });
  assert.ok(a.clauses.find((c) => c.id === 'termination').risk.findings.some((f) => f.level === 'high'));
});
await ok('consistency engine catches 30 vs 60 day payment', () => {
  const a = analyzeContract([
    { id: '1', title: 'Payment', text: 'Invoices shall be paid within 30 days. Late amounts carry interest.' },
    { id: '2', title: 'Fees', text: 'The Client shall pay all invoices within 60 days of receipt.' },
  ]);
  assert.ok(a.contractFindings.some((f) => /Conflicting payment/.test(f.title)));
});
await ok('review splits numbered clauses and flags missing', () => {
  const txt = '1. Scope\nWe build a site.\n\n2. Payment\nClient pays within 30 days.\n\n3. Termination\nEither party may terminate at any time without notice.';
  const c = splitClauses(txt); assert.equal(c.length, 3);
  const a = analyzeContract(c, { type: 'general' });
  assert.ok(a.health.missing.includes('liability'));
  assert.ok(a.clauses[2].risk.level === 'high');
});
await ok('exports produce files', async () => {
  const t = TEMPLATES.nda; const answers = {}; for (const q of t.questions) if (q.default !== undefined) answers[q.id] = q.default;
  const clauses = t.build(answers);
  const pdf = await pdfBuffer({ title: 'NDA', clauses, parties: [{ role: 'A', name: 'X' }, { role: 'B', name: 'Y' }] });
  assert.equal(pdf.slice(0, 4).toString(), '%PDF');
  const dx = await docxBuffer({ title: 'NDA', clauses });
  assert.equal(dx.slice(0, 2).toString(), 'PK');
});

import { extractTerms, simulate, fairness } from './engine/terms.js';
const defaults = (t) => { const a = {}; for (const q of t.questions) if (q.default !== undefined) a[q.id] = q.default; return a; };
await ok('key terms extracted from a generated freelance contract', () => {
  const a = { ...defaults(TEMPLATES.freelance), totalFee: 100000, clientName: 'A', freelancerName: 'B' };
  const { items, raw } = extractTerms(TEMPLATES.freelance.build(a));
  assert.equal(raw.amount, 100000); assert.equal(raw.advancePct, 30); assert.equal(raw.paymentDays, 15);
  assert.equal(raw.lateRate, 1.5); assert.equal(raw.noticeDays, 14); assert.equal(raw.revisions, 2);
  assert.equal(items.find((i) => i.label === 'Pay within').value, '15 days of invoice');
});
await ok('what-if: late payment interest maths', () => {
  const a = { ...defaults(TEMPLATES.freelance), totalFee: 100000 };
  const r = simulate(TEMPLATES.freelance.build(a), 'late_payment', { daysLate: 60 });
  assert.ok(r.lines.some((l) => /₹3,000/.test(l.text)), JSON.stringify(r.lines)); // 100000*1.5%*2 months
  const none = simulate(TEMPLATES.freelance.build({ ...a, lateFee: 'none' }), 'late_payment', {});
  assert.equal(none.verdict, 'bad');
});
await ok('what-if: early exit & revisions', () => {
  const a = { ...defaults(TEMPLATES.freelance), totalFee: 100000 };
  const e = simulate(TEMPLATES.freelance.build(a), 'early_exit', { percent: 40 });
  assert.ok(e.lines.some((l) => /₹40,000/.test(l.text)));
  const v = simulate(TEMPLATES.freelance.build(a), 'extra_revisions', { extra: 5 });
  assert.ok(v.lines.some((l) => /3 extra/.test(l.text)));
});
await ok('fairness meter', () => {
  const f = fairness(TEMPLATES.freelance.build(defaults(TEMPLATES.freelance)));
  assert.equal(f.mode, 'roles'); assert.ok(f.shareA > 0 && f.shareA < 100);
  const bad = fairness([{ id: '1', title: 'T', text: 'The Client may terminate at its sole discretion without notice. The Freelancer shall do all work. The Freelancer shall pay all costs. The Freelancer shall indemnify the Client.' }]);
  assert.ok(bad.flags.length >= 2);
});

import { explainClause } from './engine/knowledge.js';
await ok('payment explanation reads the real number of days (regression)', () => {
  assert.match(explainClause({ category: 'payment', text: 'Invoices shall be paid within 30 days of the invoice date.' }).means, /about 30 days/);
  assert.match(explainClause({ category: 'payment', text: 'Invoices shall be paid within thirty (30) days.' }).means, /about 30 days/);
  assert.equal(extractTerms([{ id: 'r', title: 'Revisions', category: 'revisions', text: 'Includes up to 12 rounds of revisions.' }]).raw.revisions, 12);
});
