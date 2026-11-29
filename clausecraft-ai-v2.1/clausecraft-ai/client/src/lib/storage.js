// "My contracts" live in the browser (localStorage). Swap these 4 functions for Supabase/DB calls later.
const KEY = 'clausecraft.contracts.v1';

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};
const write = (list) => {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage may be blocked */ }
};

export const listContracts = () => read().sort((a, b) => b.updatedAt - a.updatedAt);
export const getContract = (id) => read().find((c) => c.id === id);
export const deleteContract = (id) => write(read().filter((c) => c.id !== id));

const snap = (clauses) => clauses.map(({ id, title, text, category }) => ({ id, title, text, category }));

// Saves a new version only if content changed. Returns the stored record.
export function saveContract({ id, title, type, parties, clauses }) {
  const list = read();
  const now = Date.now();
  let rec = id ? list.find((c) => c.id === id) : null;
  if (!rec) {
    rec = { id: `c_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, createdAt: now, versions: [] };
    list.push(rec);
  }
  const last = rec.versions[rec.versions.length - 1];
  const sig = JSON.stringify(snap(clauses));
  if (!last || JSON.stringify(last.clauses) !== sig) {
    rec.versions.push({ id: `v${rec.versions.length + 1}`, label: `Version ${rec.versions.length + 1}`, at: now, clauses: snap(clauses) });
  }
  Object.assign(rec, { title, type, parties, updatedAt: now });
  write(list);
  return rec;
}
