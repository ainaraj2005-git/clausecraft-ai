import { useMemo, useState } from 'react';
import { FolderOpen, Trash2, GitCompare, X } from 'lucide-react';
import { listContracts, deleteContract } from '../lib/storage.js';
import { wordDiff } from '../lib/diff.js';

function Compare({ rec, onClose }) {
  const vs = rec.versions;
  const [a, setA] = useState(Math.max(0, vs.length - 2));
  const [b, setB] = useState(vs.length - 1);
  const rows = useMemo(() => {
    const A = vs[a].clauses, B = vs[b].clauses;
    const ids = [...new Set([...A.map((c) => c.id), ...B.map((c) => c.id)])];
    return ids.map((id) => {
      const x = A.find((c) => c.id === id), y = B.find((c) => c.id === id);
      const same = x && y && x.text === y.text && x.title === y.title;
      return { id, title: (y || x).title, status: !x ? 'added' : !y ? 'removed' : same ? 'same' : 'changed', diff: !same ? wordDiff(x ? `${x.title}\n${x.text}` : '', y ? `${y.title}\n${y.text}` : '') : null };
    });
  }, [a, b, vs]);
  const changed = rows.filter((r) => r.status !== 'same');
  return (
    <div className="glass pad fade-in" style={{ marginTop: 26 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
        <h3 style={{ flex: 1, fontSize: 22 }}>Compare versions — {rec.title}</h3>
        <select className="field" style={{ width: 'auto' }} value={a} onChange={(e) => setA(+e.target.value)}>{vs.map((v, i) => <option key={v.id} value={i}>{v.label} · {new Date(v.at).toLocaleString()}</option>)}</select>
        <span className="muted">→</span>
        <select className="field" style={{ width: 'auto' }} value={b} onChange={(e) => setB(+e.target.value)}>{vs.map((v, i) => <option key={v.id} value={i}>{v.label} · {new Date(v.at).toLocaleString()}</option>)}</select>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      {changed.length === 0 && <div className="empty">No differences between these versions.</div>}
      {changed.map((r) => (
        <div key={r.id} className="inset" style={{ padding: 18, marginBottom: 14 }}>
          <div className="title-chip" style={{ marginBottom: 8 }}>{r.title} · {r.status}</div>
          <div className="diff">{r.diff.map((d, i) => d.t === '+' ? <ins key={i}>{d.v}</ins> : d.t === '-' ? <del key={i}>{d.v}</del> : <span key={i}>{d.v}</span>)}</div>
        </div>
      ))}
    </div>
  );
}

export default function Saved({ onOpen }) {
  const [list, setList] = useState(listContracts());
  const [cmp, setCmp] = useState(null);
  const remove = (id) => { deleteContract(id); setList(listContracts()); if (cmp?.id === id) setCmp(null); };
  return (
    <div className="fade-in">
      <div className="section-head" style={{ marginTop: 0 }}>
        <div><div className="title-chip">Lifecycle</div><h2 style={{ fontSize: 34 }}>My contracts</h2><p className="muted">Saved in this browser with version history. Edit, then “Save version” to track changes.</p></div>
      </div>
      {list.length === 0 && <div className="glass pad empty">No saved contracts yet. Create one and press “Save version”.</div>}
      <div className="saved-grid">
        {list.map((r) => (
          <div key={r.id} className="glass saved-card">
            <div className="title-chip">{r.type}</div>
            <h3>{r.title}</h3>
            <div className="muted small">{r.versions.length} version{r.versions.length > 1 ? 's' : ''} · updated {new Date(r.updatedAt).toLocaleString()}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <button className="btn sm primary" onClick={() => onOpen(r)}><FolderOpen size={14} /> Open</button>
              <button className="btn sm" disabled={r.versions.length < 2} onClick={() => setCmp(r)}><GitCompare size={14} /> Compare</button>
              <button className="btn sm danger" onClick={() => remove(r.id)}><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>
      {cmp && <Compare rec={cmp} onClose={() => setCmp(null)} />}
    </div>
  );
}
