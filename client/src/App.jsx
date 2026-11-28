import { useCallback, useEffect, useState } from 'react';
import { FileText, ShieldAlert, Undo2 } from 'lucide-react';
import Background from './components/Background.jsx';
import Dock from './components/Dock.jsx';
import Home from './pages/Home.jsx';
import Interview from './pages/Interview.jsx';
import Workspace from './pages/Workspace.jsx';
import Review from './pages/Review.jsx';
import Saved from './pages/Saved.jsx';
import { api } from './lib/api.js';

export default function App() {
  const [view, setView] = useState('home');
  const [templates, setTemplates] = useState([]);
  const [llm, setLlm] = useState({ enabled: false });
  const [apiError, setApiError] = useState(false);
  const [interviewType, setInterviewType] = useState(null);
  const [session, setSession] = useState(null);
  const [toastState, setToast] = useState(null);

  useEffect(() => {
    Promise.all([api.templates(), api.health()])
      .then(([t, h]) => { setTemplates(t); setLlm(h.llm); })
      .catch(() => setApiError(true));
  }, []);

  const toast = useCallback((msg, isError = false, undo) => {
    setToast({ msg, isError, undo });
    clearTimeout(window.__toastT);
    window.__toastT = setTimeout(() => setToast(null), undo ? 6000 : 3200);
  }, []);

  const openSession = (res, extra = {}) => {
    setSession({ ...res, dirty: true, ...extra });
    setView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const nav = (v) => { setView(v); window.scrollTo({ top: 0 }); };
  const startInterview = (id) => { setInterviewType(id); setView('interview'); window.scrollTo({ top: 0 }); };

  const openSaved = async (rec) => {
    const clauses = rec.versions[rec.versions.length - 1].clauses;
    try {
      const analysis = await api.analyze(clauses, rec.type === 'general' ? 'general' : rec.type);
      openSession({ type: rec.type, title: rec.title, parties: rec.parties, clauses, analysis }, { savedId: rec.id, dirty: false });
    } catch (e) { toast(e.message, true); }
  };

  const template = templates.find((t) => t.id === interviewType);

  return (
    <>
      <Background />
      <div className="shell">
        <header className="topbar">
          <button className="brand" onClick={() => nav('home')} aria-label="ClauseCraft AI home">
            <span className="logo"><FileText size={22} color="#fff" /></span>
            <span>Clause<b>Craft</b> AI</span>
          </button>
          <span className="pill-note"><ShieldAlert size={14} /> AI drafting assistant — qualified lawyer review required for important agreements</span>
        </header>

        {apiError && (
          <div className="warn high" style={{ marginBottom: 18 }}>
            <ShieldAlert size={18} style={{ flex: 'none' }} />
            <div><b>Can’t reach the API.</b> Start the backend with <code>npm run dev</code> from the project root (or <code>npm start --prefix server</code>), then refresh.</div>
          </div>
        )}

        {view === 'home' && <Home templates={templates} onStart={startInterview} onReview={() => nav('review')} />}
        {view === 'interview' && template && <Interview key={template.id} template={template} toast={toast} onCancel={() => nav('home')} onDone={(res) => openSession(res, { savedId: null })} />}
        {view === 'review' && <Review toast={toast} onDone={(res) => openSession(res, { savedId: null })} />}
        {view === 'saved' && <Saved onOpen={openSaved} />}
        {view === 'workspace' && session && <Workspace session={session} setSession={setSession} llm={llm} toast={toast} onBack={() => nav('home')} />}
      </div>

      <Dock view={view} onNav={nav} hasSession={!!session} />

      {toastState && (
        <div className="toast glass sm" role="status" style={toastState.isError ? { borderColor: 'rgba(255,111,142,.6)' } : null}>
          <span>{toastState.msg}</span>
          {toastState.undo && <button className="btn sm" onClick={() => { toastState.undo(); setToast(null); }}><Undo2 size={14} /> Undo</button>}
        </div>
      )}
    </>
  );
}
