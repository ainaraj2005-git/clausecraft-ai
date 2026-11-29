import { useEffect, useState } from 'react';
import { Lightbulb, Scale, FlaskConical, ArrowUpRight } from 'lucide-react';
import { api } from '../lib/api.js';

const SCENARIOS = {
  late_payment: { label: 'Client pays late', field: 'daysLate', fieldLabel: 'Days late', def: 45, max: 180 },
  early_exit: { label: 'Contract ends early', field: 'percent', fieldLabel: '% of work done', def: 40, max: 100 },
  extra_revisions: { label: 'Client wants more changes', field: 'extra', fieldLabel: 'Rounds asked for', def: 5, max: 15 },
};

function KeyTerms({ terms, onJump }) {
  return (
    <>
      <p className="muted small" style={{ margin: '0 0 14px' }}>The deal in 30 seconds. Red means the contract does not say it. Click a card to open the clause.</p>
      <div className="terms">
        {terms.map((t) => (
          <button key={t.label} className={`term ${t.tone}`} disabled={!t.clauseId} onClick={() => t.clauseId && onJump(t.clauseId)}>
            <span>{t.label}{t.clauseId && <ArrowUpRight size={12} />}</span>
            <b>{t.value}</b>
          </button>
        ))}
      </div>
    </>
  );
}

function Fairness({ f }) {
  if (!f) return null;
  return (
    <div>
      {f.mode === 'roles' ? (
        <>
          <div className="fair-labels"><b>{f.a.role} <span>{f.shareA}%</span></b><b><span>{f.shareB}%</span> {f.b.role}</b></div>
          <div className="fair-bar"><i style={{ width: `${f.shareA}%` }} /><em style={{ left: '50%' }} /></div>
          <div className="faint small" style={{ marginTop: 6 }}>Share of duties and rights written for each side</div>
        </>
      ) : <div className="fair-labels"><b>Mutual wording</b></div>}
      <p style={{ margin: '16px 0 8px', fontSize: 15, lineHeight: 1.5 }}>{f.text}</p>
      <div className="muted small">{f.mutual} of {f.total} clauses use mutual wording ("each party", "either party").</div>
      {f.flags.map((x) => <div key={x} className="warn medium" style={{ marginTop: 10 }}>{x}</div>)}
      <div className="faint small" style={{ marginTop: 14 }}>A simple word-count heuristic, not a legal judgement.</div>
    </div>
  );
}

function Simulator({ clauses }) {
  const [sc, setSc] = useState('late_payment');
  const [val, setVal] = useState(SCENARIOS.late_payment.def);
  const [res, setRes] = useState(null);
  const S = SCENARIOS[sc];
  useEffect(() => { setVal(SCENARIOS[sc].def); }, [sc]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      api.simulate(clauses, sc, { [S.field]: Number(val) }).then((r) => live && setRes(r)).catch(() => {});
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [clauses, sc, val, S.field]);
  return (
    <div>
      <div className="seg" role="group">{Object.entries(SCENARIOS).map(([k, v]) => <button key={k} className={sc === k ? 'on' : ''} onClick={() => setSc(k)}>{v.label}</button>)}</div>
      <label className="sim-slider"><span>{S.fieldLabel}: <b>{val}</b></span><input type="range" min="0" max={S.max} value={val} onChange={(e) => setVal(e.target.value)} /></label>
      {res && (
        <div className={`sim-res ${res.verdict}`}>
          <h4>{res.headline}</h4>
          {res.lines.map((l, i) => <div key={i} className={`sim-line ${l.tone}`}><span /> {l.text}</div>)}
        </div>
      )}
      <div className="faint small" style={{ marginTop: 10 }}>Calculated from the numbers written in your contract. Illustration only, not legal advice.</div>
    </div>
  );
}

export default function Insights({ clauses, type, analysisKey, onJump }) {
  const [tab, setTab] = useState('terms');
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    api.insights(clauses, type).then((r) => live && setData(r)).catch(() => {});
    return () => { live = false; };
    // refresh when the analysis finishes (it already follows edits, debounced)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisKey]);
  return (
    <section className="glass pad insights fade-in">
      <div className="tabs" style={{ maxWidth: 560 }}>
        <button className={tab === 'terms' ? 'on' : ''} onClick={() => setTab('terms')}><Lightbulb size={14} /> Key terms</button>
        <button className={tab === 'sim' ? 'on' : ''} onClick={() => setTab('sim')}><FlaskConical size={14} /> What if…?</button>
        <button className={tab === 'fair' ? 'on' : ''} onClick={() => setTab('fair')}><Scale size={14} /> Fairness</button>
      </div>
      {!data && <div className="muted">Reading your contract…</div>}
      {data && tab === 'terms' && <KeyTerms terms={data.terms} onJump={onJump} />}
      {data && tab === 'fair' && <Fairness f={data.fairness} />}
      {tab === 'sim' && <Simulator clauses={clauses} />}
    </section>
  );
}
