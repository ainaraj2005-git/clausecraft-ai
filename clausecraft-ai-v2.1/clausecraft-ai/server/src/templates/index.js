import freelance from './freelance.js';
import service from './service.js';
import nda from './nda.js';
import rental from './rental.js';

export const TEMPLATES = { freelance, service, nda, rental };

export const listTemplates = () =>
  Object.values(TEMPLATES).map(({ id, title, icon, description, roles }) => ({ id, title, icon, description, roles }));

const isAnswered = (a, skipped, q) => skipped.includes(q.id) || (a[q.id] !== undefined && a[q.id] !== '' && a[q.id] !== null);

export const publicQuestion = ({ id, group, label, type, options, placeholder, help, why, min, max, default: def, skippable }) =>
  ({ id, group, label, type, options, placeholder, help, why, min, max, default: def, skippable: !!skippable });

// Adaptive interview: returns the next applicable unanswered question.
export function nextStep(type, answers = {}, skipped = []) {
  const t = TEMPLATES[type];
  if (!t) return null;
  const applicable = t.questions.filter((q) => !q.when || q.when(answers));
  const done = applicable.filter((q) => isAnswered(answers, skipped, q));
  const next = applicable.find((q) => !isAnswered(answers, skipped, q));
  const missing = applicable.filter((q) => skipped.includes(q.id)).map((q) => ({ id: q.id, label: q.label }));
  return {
    question: next ? publicQuestion(next) : null,
    done: !next,
    progress: { answered: done.length, total: applicable.length },
    warnings: t.check(answers),
    missing,
  };
}
