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
