import { useRef, useState } from 'react';
import { ScanSearch, Upload, Loader2 } from 'lucide-react';
import { api } from '../lib/api.js';

const TYPES = [
  ['general', 'General / not sure'], ['freelance', 'Freelance agreement'], ['service', 'Service agreement'], ['nda', 'NDA'], ['rental', 'Rental / leave & license'],
];
const SAMPLE = `1. Scope of Work
The Freelancer shall provide web design and any other related services as required by the Client.

2. Payment
The Client shall pay the Freelancer INR 80,000 within 30 days of invoice. Payment is due in full upon delivery.

3. Fees and Invoicing
All invoices must be settled within 60 days of the invoice date.

4. Intellectual Property
All rights in the work are assigned to the Client.

5. Termination
The Client may terminate this Agreement at any time without notice at its sole discretion.

6. Non-Compete
The Freelancer shall not work for any competitor of the Client for five years after termination.`;

export default function Review({ onDone, toast }) {
  const [text, setText] = useState('');
  const [type, setType] = useState('general');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const run = async () => {
    setBusy(true);
    try { onDone(await api.review(text, type)); }
    catch (e) { toast(e.message, true); }
    finally { setBusy(false); }
  };
  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/\.(txt|md)$/i.test(f.name)) return toast('Please upload a .txt file, or paste the text. (PDF/DOCX upload is on the roadmap.)', true);
    const r = new FileReader();
    r.onload = () => setText(String(r.result));
    r.readAsText(f);
  };

  return (
    <div className="fade-in">
      <div className="section-head" style={{ marginTop: 0 }}>
        <div><div className="title-chip">Intelligence layer</div><h2 style={{ fontSize: 34 }}>Review an existing contract</h2><p className="muted" style={{ maxWidth: 620 }}>Paste the text of a contract. ClauseCraft splits it into clauses, scores each one, checks for missing protections and contradictions, and explains the wording.</p></div>
      </div>
      <div className="glass review-box">
        <textarea className="field" rows={14} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste contract text here. Numbered clauses like “1. Scope of Work” are detected automatically." style={{ fontFamily: 'var(--serif)', fontSize: 16 }} />
        <div style={{ display: 'flex', gap: 12, marginTop: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="field" style={{ width: 'auto' }} value={type} onChange={(e) => setType(e.target.value)} aria-label="Contract type">
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input ref={fileRef} type="file" accept=".txt,.md,text/plain" hidden onChange={onFile} />
          <button className="btn" onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload .txt</button>
          <button className="btn" onClick={() => setText(SAMPLE)}>Try a sample with problems</button>
          <span style={{ flex: 1 }} />
          <button className="btn primary" disabled={busy || text.trim().length < 40} onClick={run}>{busy ? <Loader2 size={16} className="spin-i" /> : <ScanSearch size={16} />} Analyze contract</button>
        </div>
      </div>
    </div>
  );
}
