import { Briefcase, Handshake, Lock, Home as HomeIcon, ArrowRight, ScanSearch, MessagesSquare, Radar, Wand2, AlertTriangle, CheckCircle2, FileText } from 'lucide-react';
import Tilt from '../components/Tilt.jsx';

const ICONS = { briefcase: Briefcase, handshake: Handshake, lock: Lock, home: HomeIcon };

export default function Home({ templates, onStart, onReview }) {
  return (
    <div className="fade-in">
      <section className="hero">
        <div>
          <div className="pill-note" style={{ marginBottom: 22 }}><Wand2 size={14} /> Adaptive AI interview · Clause-level risk radar</div>
          <h1 className="hero-title">Contracts that <span className="grad">understand your context.</span></h1>
          <p className="lead" style={{ marginTop: 22 }}>
            Answer a few plain-English questions. ClauseCraft builds the right clauses, explains every one in simple language, flags what is risky or missing, and suggests how to negotiate it.
          </p>
          <div className="hero-actions">
            <a className="btn primary" href="#start" style={{ textDecoration: 'none', color: 'inherit' }}>Start a contract <ArrowRight size={17} /></a>
            <button className="btn" onClick={onReview}><ScanSearch size={17} /> Review an existing one</button>
          </div>
        </div>

        <div className="stage" aria-hidden="true">
          <div className="hero-art">
            <div className="layer glass doc">
              <div className="title-chip" style={{ marginBottom: 14 }}><FileText size={14} /> Freelance Agreement</div>
              <div className="ln m" /><div className="ln" /><div className="ln s" />
              <div className="ln hl" /><div className="ln m" /><div className="ln" /><div className="ln s" /><div className="ln m" />
            </div>
            <div className="layer glass chip3d c1"><span className="dot high" /> Termination: no notice period</div>
            <div className="layer glass chip3d c2"><CheckCircle2 size={17} style={{ color: 'var(--low)' }} /> Completeness 92%</div>
            <div className="layer glass chip3d c3"><AlertTriangle size={17} style={{ color: 'var(--medium)' }} /> Late-payment terms missing</div>
          </div>
        </div>
      </section>

      <div className="section-head" id="start">
        <div><div className="title-chip">Step 1</div><h2>Choose a contract</h2></div>
        <span className="muted small">India-first drafting · you review every clause before using it</span>
      </div>
      <div className="tgrid">
        {templates.map((t) => {
          const I = ICONS[t.icon] || FileText;
          return (
            <Tilt key={t.id} as="button" className="glass tcard" onClick={() => onStart(t.id)}>
              <div className="ico"><I size={26} /></div>
              <h3>{t.title}</h3>
              <p>{t.description}</p>
              <span className="go">Start interview <ArrowRight size={16} /></span>
            </Tilt>
          );
        })}
      </div>

      <div className="section-head"><div><div className="title-chip">Why it is different</div><h2>Workflow + intelligence + explainability</h2></div></div>
      <div className="diff-grid">
        <Tilt className="glass"><MessagesSquare size={26} style={{ color: 'var(--cyan)' }} /><h3>Adaptive AI interview</h3><p>Follow-up questions appear only when your answers need them — short scope, milestone payments, auto-renewal — and each says why it was asked.</p></Tilt>
        <Tilt className="glass"><Radar size={26} style={{ color: 'var(--violet)' }} /><h3>Clause-level risk radar</h3><p>Every clause gets a risk level, a reason with the exact wording that triggered it, and a recommended fix. Plus a Contract Health Report and a consistency check.</p></Tilt>
        <Tilt className="glass"><Wand2 size={26} style={{ color: 'var(--blue)' }} /><h3>Explain, fix &amp; negotiate</h3><p>See “what this means for you” and “what could go wrong”, then compare balanced, protective and mutual wording. Nothing changes until you accept it.</p></Tilt>
      </div>
    </div>
  );
}
