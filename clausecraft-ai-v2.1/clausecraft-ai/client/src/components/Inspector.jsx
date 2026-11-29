import { useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, Handshake, Check, Wand2, Scale, Loader2 } from 'lucide-react';
import { RiskBadge } from './Risk.jsx';
import { api } from '../lib/api.js';

// Right-hand panel for the selected clause: Risk (radar), Explain (legal translator), Negotiate (copilot).
export default function Inspector({ clause, info, llm, onApplyFix, onReplaceText }) {
  const [tab, setTab] = useState('risk');
  const [side, setSide] = useState('provider');
  const [alts, setAlts] = useState(null);
  const [loading, setLoading] = useState(false);
  const [ai, setAi] = useState(null);
  const [hi, setHi] = useState(false);

  // reset async state when the selected clause changes
  useEffect(() => { setAlts(null); setAi(null); }, [clause?.id]);

  useEffect(() => {
    if (tab !== 'negotiate' || !clause) return;
    let live = true;
    setLoading(true);
    api.negotiate({ title: clause.title, text: clause.text, category: clause.category }, side)
      .then((r) => live && setAlts(r))
      .catch(() => live && setAlts({ alternatives: [], source: 'preset' }))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
    // re-fetch when side/clause changes, not on every keystroke
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, side, clause?.id]);

  if (!clause) return <aside className="glass inspector"><div className="empty">Select a clause to see its risk, a plain-language explanation and negotiation options.</div></aside>;

  const findings = info?.risk.findings || [];
  const explain = hi ? info?.explainHi : (ai || info?.explain);

  return (
    <aside className="glass inspector fade-in" key={clause.id}>
      <div style={{ marginBottom: 14 }}>
        <div className="title-chip">Inspecting</div>
        <h3 style={{ fontSize: 19, marginTop: 4 }}>{clause.title}</h3>
      </div>
      <div className="tabs" role="tablist">
        <button className={tab === 'risk' ? 'on' : ''} onClick={() => setTab('risk')}><AlertTriangle size={14} /> Risk{findings.length ? ` · ${findings.length}` : ''}</button>
        <button className={tab === 'explain' ? 'on' : ''} onClick={() => setTab('explain')}><BookOpen size={14} /> Explain</button>
        <button className={tab === 'negotiate' ? 'on' : ''} onClick={() => setTab('negotiate')}><Handshake size={14} /> Negotiate</button>
      </div>

      {tab === 'risk' && (
        <>
          <div style={{ marginBottom: 14 }}><RiskBadge level={info?.risk.level || 'low'} /></div>
          {findings.length === 0 && <div className="empty"><Check size={28} style={{ color: 'var(--low)' }} /><br />No issues detected in this clause by the rule checks.<br /><span className="faint small">Rule-based checks are not a legal review.</span></div>}
          {findings.map((f) => (
            <div key={f.id} className="finding">
              <RiskBadge level={f.level} />
              <h5>{f.title}</h5>
              <p>{f.reason}</p>
              {f.evidence && <q>{f.evidence}</q>}
              {f.legalRef && <div className="legal"><Scale size={12} style={{ verticalAlign: -1 }} /> <b>{f.legalRef.name}</b><br />{f.legalRef.note}</div>}
              <div className="reco"><b>Recommended:</b> {f.action}</div>
              {f.fix?.type === 'append' && <button className="btn sm primary" onClick={() => onApplyFix(clause.id, f)}><Wand2 size={14} /> Add suggested wording</button>}
              <div className="conf">Confidence: {f.confidence} · review before accepting</div>
            </div>
          ))}
        </>
      )}

      {tab === 'explain' && (
        <>
          <div className="seg" role="group" aria-label="Language"><button className={!hi ? 'on' : ''} onClick={() => setHi(false)}>English</button><button className={hi ? 'on' : ''} onClick={() => setHi(true)}>हिन्दी</button></div>
          <div className="explain-card orig"><h6>Original clause</h6>{clause.text}</div>
          <div className="explain-card good"><h6 style={{ color: 'var(--low)' }}>{hi ? 'इसका आपके लिए मतलब' : 'What this means for you'}</h6><p>{explain?.means}</p></div>
          <div className="explain-card bad"><h6 style={{ color: 'var(--high)' }}>{hi ? 'क्या गलत हो सकता है' : 'What could go wrong'}</h6><p>{explain?.wrong}</p></div>
          {llm?.enabled && !hi && (
            <button className="btn sm" disabled={loading} onClick={async () => { setLoading(true); try { setAi(await api.explain({ title: clause.title, text: clause.text, category: clause.category })); } finally { setLoading(false); } }}>
              {loading ? <Loader2 size={14} className="spin-i" /> : <Wand2 size={14} />} Explain with AI
            </button>
          )}
          {ai?.source === 'ai' && <div className="conf">Written by AI ({llm.provider}). Verify with a lawyer.</div>}
        </>
      )}

      {tab === 'negotiate' && (
        <>
          <div className="seg" role="group" aria-label="Your side">
            <button className={side === 'provider' ? 'on' : ''} onClick={() => setSide('provider')}>I provide / receive payment</button>
            <button className={side === 'payer' ? 'on' : ''} onClick={() => setSide('payer')}>I pay / hire</button>
          </div>
          {loading && <div className="empty"><div className="spinner" style={{ width: 34, height: 34, margin: '0 auto 12px' }} />Finding alternative wording…</div>}
          {!loading && alts && alts.alternatives.length === 0 && <div className="empty">No preset alternatives for this clause type.{llm?.enabled ? '' : ' Add an LLM key on the server to generate custom wording.'}</div>}
          {!loading && alts?.alternatives.map((a) => (
            <div key={a.label} className="alt">
              <h5>{a.label}</h5>
              <div className="why2">{a.why}</div>
              <p>{a.text}</p>
              <button className="btn sm" onClick={() => onReplaceText(clause.id, a.text)}>Use this wording</button>
            </div>
          ))}
          {!loading && alts && <div className="conf">{alts.source === 'ai' ? 'AI-generated alternatives.' : 'Preset alternatives.'} Nothing changes until you choose “Use this wording”.</div>}
        </>
      )}
    </aside>
  );
}
