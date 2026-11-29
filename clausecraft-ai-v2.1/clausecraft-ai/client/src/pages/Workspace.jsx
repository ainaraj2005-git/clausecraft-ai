import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileDown, FileText, Save, Plus, Undo2, AlertCircle } from 'lucide-react';
import HealthReport from '../components/HealthReport.jsx';
import ClauseEditor from '../components/ClauseEditor.jsx';
import Inspector from '../components/Inspector.jsx';
import Insights from '../components/Insights.jsx';
import { Dot } from '../components/Risk.jsx';
import { api } from '../lib/api.js';
import { saveContract } from '../lib/storage.js';

let uid = 0;
const newId = () => `n${Date.now().toString(36)}${++uid}`;

// The editable contract + Contract Health Report + inspector.
export default function Workspace({ session, setSession, llm, toast, onBack }) {
  const { type, clauses, analysis } = session;
  const [selected, setSelected] = useState(clauses[0]?.id);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState('');
  const undo = useRef(null);
  const timer = useRef(0);
  const reqId = useRef(0);

  const patch = useCallback((fn) => setSession((s) => ({ ...s, ...fn(s) })), [setSession]);

  // Re-run the risk + consistency engines (debounced) whenever clauses change.
  const reanalyze = useCallback((nextClauses) => {
    setStale(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const id = ++reqId.current;
      try {
        const a = await api.analyze(nextClauses, type);
        if (id === reqId.current) { patch(() => ({ analysis: a })); setStale(false); }
      } catch (e) { toast(e.message, true); setStale(false); }
    }, 450);
  }, [type, patch, toast]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const setClauses = (next) => { patch(() => ({ clauses: next, dirty: true })); reanalyze(next); };
  const change = (id, part) => setClauses(clauses.map((c) => (c.id === id ? { ...c, ...part } : c)));
  const del = (id) => { undo.current = { clauses }; setClauses(clauses.filter((c) => c.id !== id)); toast('Clause deleted', false, () => { setClauses(undo.current.clauses); }); };
  const move = (id, d) => {
    const i = clauses.findIndex((c) => c.id === id);
    const j = i + d;
    if (j < 0 || j >= clauses.length) return;
    const next = [...clauses];
    [next[i], next[j]] = [next[j], next[i]];
    setClauses(next);
  };
  const addBlank = () => {
    const c = { id: newId(), title: 'New Clause', category: 'general', text: '' };
    setClauses([...clauses, c]);
    setSelected(c.id);
    setTimeout(() => document.getElementById(`clause-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  };
  const addMissing = (f) => {
    const c = { id: newId(), ...f.fix.clause };
    // keep dispute/governing law near the end
    const tail = clauses.findIndex((x) => ['dispute', 'governing_law', 'general'].includes(x.category));
    const next = [...clauses];
    next.splice(tail < 0 ? next.length : tail, 0, c);
    setClauses(next);
    setSelected(c.id);
    toast(`Added draft "${c.title}" — please review it`);
    setTimeout(() => document.getElementById(`clause-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  };
  const applyFix = (id, f) => {
    undo.current = { clauses };
    setClauses(clauses.map((c) => (c.id === id ? { ...c, text: `${c.text.replace(/\s+$/, '')} ${f.fix.text}` } : c)));
    toast('Suggested wording added', false, () => setClauses(undo.current.clauses));
  };
  const replaceText = (id, text) => {
    undo.current = { clauses };
    setClauses(clauses.map((c) => (c.id === id ? { ...c, text } : c)));
    toast('Wording replaced', false, () => setClauses(undo.current.clauses));
  };
  const select = (id) => {
    setSelected(id);
  };
  const jump = (id) => {
    setSelected(id);
    document.getElementById(`clause-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const focusConsistency = (f) => jump((f.relatedClauseIds || [])[0] || selected);

  const riskMap = useMemo(() => Object.fromEntries((analysis?.clauses || []).map((c) => [c.id, c])), [analysis]);
  const selClause = clauses.find((c) => c.id === selected) || clauses[0];

  const exportAs = async (fmt) => {
    setBusy(fmt);
    try { await api.download(fmt, { title: session.title, clauses, parties: session.parties }); }
    catch (e) { toast(e.message, true); }
    finally { setBusy(''); }
  };
  const save = () => {
    const rec = saveContract({ id: session.savedId, title: session.title, type, parties: session.parties, clauses });
    patch(() => ({ savedId: rec.id, dirty: false }));
    toast(`Saved as ${rec.versions[rec.versions.length - 1].label}`);
  };

  return (
    <div className="fade-in">
      <div className="ws-bar">
        <button className="btn sm" onClick={onBack}><ArrowLeft size={15} /> Back</button>
        <div className="ws-title"><input value={session.title} onChange={(e) => patch(() => ({ title: e.target.value, dirty: true }))} aria-label="Contract title" /></div>
        <button className="btn" onClick={save}><Save size={16} /> {session.dirty ? 'Save version' : 'Saved'}</button>
        <button className="btn" disabled={!!busy} onClick={() => exportAs('docx')}><FileText size={16} /> {busy === 'docx' ? 'Preparing…' : 'DOCX'}</button>
        <button className="btn primary" disabled={!!busy} onClick={() => exportAs('pdf')}><FileDown size={16} /> {busy === 'pdf' ? 'Preparing…' : 'Download PDF'}</button>
      </div>

      {session.missingInfo?.length > 0 && (
        <div className="warn medium fade-in" style={{ marginBottom: 18 }}>
          <AlertCircle size={18} style={{ flex: 'none' }} />
          <div><b>Missing information detected.</b> You skipped: {session.missingInfo.join('; ')}. These appear as “to be agreed” placeholders in the draft.</div>
        </div>
      )}

      <HealthReport analysis={analysis} clauses={clauses} stale={stale} onSelectClause={jump} onAddMissing={addMissing} onFocusConsistency={focusConsistency} />

      <Insights clauses={clauses} type={type} analysisKey={analysis} onJump={jump} />

      <div className="ws-grid">
        <nav className="glass nav" aria-label="Clauses">
          <div className="title-chip" style={{ padding: '2px 12px 10px' }}>Clauses</div>
          {clauses.map((c, i) => (
            <button key={c.id} className={c.id === selClause?.id ? 'on' : ''} onClick={() => jump(c.id)}>
              <span className="n">{i + 1}</span><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</span><Dot level={riskMap[c.id]?.risk.level || 'low'} />
            </button>
          ))}
          <button onClick={addBlank} style={{ marginTop: 8, color: 'var(--cyan)' }}><Plus size={15} /> Add clause</button>
        </nav>

        <main className="glass paper" aria-label="Contract editor">
          {clauses.map((c, i) => (
            <ClauseEditor key={c.id} clause={c} index={i} total={clauses.length} level={riskMap[c.id]?.risk.level || 'low'} selected={c.id === selClause?.id} onSelect={select} onChange={change} onDelete={del} onMove={move} />
          ))}
          <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0 0' }}><button className="btn sm" onClick={addBlank}><Plus size={15} /> Add clause</button></div>
          <div className="grabber" />
        </main>

        <Inspector clause={selClause} info={riskMap[selClause?.id]} llm={llm} onApplyFix={applyFix} onReplaceText={replaceText} />
      </div>
      <p className="faint small" style={{ textAlign: 'center', marginTop: 26 }}>AI drafting assistant — a qualified lawyer should review important agreements. Scores and findings are rule-based guidance, not legal advice.</p>
    </div>
  );
}
