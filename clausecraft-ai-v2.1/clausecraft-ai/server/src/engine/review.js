// Upload / paste an existing contract -> split into clauses.
const HEADING = /^\s*(?:(?:clause|article|section)\s+)?(\d{1,2}(?:\.\d{1,2})?)[.):\-]?\s+([A-Z][^\n]{2,80}?)\s*:?\s*$/i;
const INLINE = /^\s*(?:(?:clause|article|section)\s+)?(\d{1,2})[.)]\s+([A-Z][A-Za-z&,'\/ \-]{2,50}?)\s*[:\-–]\s+(\S.*)$/;

export function splitClauses(raw = '') {
  const text = raw.replace(/\r/g, '').trim();
  const lines = text.split('\n');
  const out = [];
  let cur = null;
  const push = () => { if (cur && (cur.text.trim() || cur.title)) out.push(cur); };
  for (const line of lines) {
    let m;
    if ((m = line.match(INLINE))) {
      push();
      cur = { title: m[2].trim(), text: m[3].trim() };
    } else if ((m = line.match(HEADING)) && !/[.;]$/.test(line.trim()) && line.trim().length < 90) {
      push();
      cur = { title: m[2].trim(), text: '' };
    } else if (cur) {
      cur.text += (cur.text ? '\n' : '') + line;
    } else if (line.trim()) {
      cur = { title: 'Preamble', text: line };
    }
  }
  push();
  if (out.length >= 2) return out.map((c, i) => ({ id: `u${i + 1}`, title: c.title, text: c.text.trim() }));
  // fallback: paragraphs
  return text.split(/\n\s*\n/).filter((p) => p.trim()).map((p, i) => ({ id: `u${i + 1}`, title: `Paragraph ${i + 1}`, text: p.trim() }));
}
