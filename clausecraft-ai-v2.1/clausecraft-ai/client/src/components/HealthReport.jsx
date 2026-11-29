import { ShieldCheck, Sparkles, Plus, Link2 } from 'lucide-react';
import { RiskBadge } from './Risk.jsx';

const statusClass = (s = '') => (s.startsWith('High') ? 'hi' : s.startsWith('Needs') ? 'me' : 'lo');
const LABELS = { scope: 'Scope', term: 'Term', payment: 'Payment', deposit: 'Security deposit', ip: 'Intellectual property', confidentiality: 'Confidentiality', termination: 'Termination', liability: 'Liability', dispute: 'Dispute resolution', governing_law: 'Governing law' };

// The signature feature: completeness, status, issues, recommended action — plus a clause-by-clause risk strip.
export default function HealthReport({ analysis, clauses, stale, onSelectClause, onAddMissing, onFocusConsistency }) {
  if (!analysis) return <div className="glass pad health fade-in"><div className="muted">Analyzing…</div></div>;
  const { health, contractFindings } = analysis;
  const R = 56, C = 2 * Math.PI * R;
  const missing = contractFindings.filter((f) => f.kind === 'missing');
  const conflicts = contractFindings.filter((f) => f.kind === 'consistency');
  const riskById = Object.fromEntries(analysis.clauses.map((c) => [c.id, c.risk.level]));
  return (
    <section className="glass pad health fade-in" style={{ opacity: stale ? 0.7 : 1, transition: 'opacity .2s' }}>
      <div className="ring">
        <svg width="132" height="132" viewBox="0 0 132 132">
          <defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stopColor="#52e0ff" /><stop offset="1" stopColor="#8b6cff" /></linearGradient></defs>
          <circle cx="66" cy="66" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="10" />
          <circle cx="66" cy="66" r={R} fill="none" stroke="url(#rg)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - health.completeness / 100)} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }} />
        </svg>
        <div className="num"><b>{health.completeness}%</b><span>Complete</span></div>
      </div>

      <div>
        <div className="title-chip"><ShieldCheck size={15} /> Contract Health Report</div>
        <div><span className={`status ${statusClass(health.status)}`}>{health.status}</span></div>
        <div className="counts">
          <div className="count"><span className="dot high" /><b>{health.counts.high}</b> high</div>
          <div className="count"><span className="dot medium" /><b>{health.counts.medium}</b> medium</div>
          <div className="count"><span className="dot low" /><b>{health.counts.low}</b> low</div>
        </div>
        <div className="strip" aria-label="Clause risk radar">
          {clauses.map((c, i) => (
            <button key={c.id} className={riskById[c.id] || 'low'} title={`${i + 1}. ${c.title}`} onClick={() => onSelectClause(c.id)} aria-label={`${c.title}: ${riskById[c.id]} risk`} />
          ))}
        </div>
        <div className="faint small" style={{ marginTop: 8 }}>Risk radar — each bar is a clause. Click to inspect.</div>
      </div>

      <div className="issues">
        <div className="title-chip" style={{ marginBottom: 4 }}>Detected issues · {health.issueCount}</div>
        {health.topIssues.length === 0 && <div className="muted small">No rule-based issues found.</div>}
        {health.topIssues.slice(0, 4).map((i) => (
          <button key={i.id} className="issue" onClick={() => (i.clauseId ? onSelectClause(i.clauseId) : null)}>
            <RiskBadge level={i.level} />
            <div><b>{i.title}</b><span>{i.reason}</span></div>
          </button>
        ))}
      </div>

      {(missing.length > 0 || conflicts.length > 0) && (
        <div style={{ gridColumn: '1 / -1' }}>
          {missing.length > 0 && (
            <div className="missing-list">
              <div className="title-chip">Missing clauses</div>
              {missing.map((f) => (
                <div key={f.id} className="missing-row">
                  <RiskBadge level={f.level} />
                  <span><b>{LABELS[f.category] || f.category}</b> — {f.reason}</span>
                  {f.fix?.type === 'newClause' && <button className="btn sm" onClick={() => onAddMissing(f)}><Plus size={15} /> Add draft clause</button>}
                </div>
              ))}
            </div>
          )}
          {conflicts.length > 0 && (
            <div className="missing-list" style={{ marginTop: 14 }}>
              <div className="title-chip"><Link2 size={14} /> Consistency engine</div>
              {conflicts.map((f) => (
                <div key={f.id} className="missing-row" style={{ borderColor: 'rgba(255,200,87,.45)', background: 'rgba(255,200,87,.07)' }}>
                  <RiskBadge level={f.level} />
                  <span><b>{f.title}</b> — {f.reason}</span>
                  <button className="btn sm" onClick={() => onFocusConsistency(f)}>Show clauses</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="ai-reco">
        <Sparkles size={18} style={{ flex: 'none', marginTop: 2, color: 'var(--cyan)' }} />
        <div><b>AI recommended action.</b> {health.recommendation}<div className="faint small" style={{ marginTop: 6 }}>{health.disclaimer}</div></div>
      </div>
    </section>
  );
}
