// Thin wrapper around the Express API. In dev, Vite proxies /api -> http://localhost:5174
async function req(path, body) {
  const res = await fetch(`/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { msg = (await res.json()).error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res;
}

export const api = {
  health: () => req('/health').then((r) => r.json()),
  templates: () => req('/templates').then((r) => r.json()),
  next: (type, answers, skipped) => req('/interview/next', { type, answers, skipped }).then((r) => r.json()),
  generate: (type, answers, skipped) => req('/generate', { type, answers, skipped }).then((r) => r.json()),
  analyze: (clauses, type) => req('/analyze', { clauses, type }).then((r) => r.json()),
  review: (text, type) => req('/review', { text, type }).then((r) => r.json()),
  insights: (clauses, type) => req('/insights', { clauses, type }).then((r) => r.json()),
  simulate: (clauses, scenario, params) => req('/simulate', { clauses, scenario, params }).then((r) => r.json()),
  explain: (clause) => req('/explain', { clause }).then((r) => r.json()),
  negotiate: (clause, side) => req('/negotiate', { clause, side }).then((r) => r.json()),
  async download(fmt, payload) {
    const res = await req(`/export/${fmt}`, payload);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(payload.title || 'contract').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.${fmt}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
};
