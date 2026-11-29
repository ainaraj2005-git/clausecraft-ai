import { useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

// Voice typing (Web Speech API; works in Chrome/Edge). English (India) or Hindi.
export default function MicButton({ onText }) {
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [on, setOn] = useState(false);
  const [lang, setLang] = useState('en-IN');
  const rec = useRef(null);
  if (!SR) return null;
  const toggle = () => {
    if (on) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = lang; r.interimResults = false; r.continuous = false;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(' '));
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r; r.start(); setOn(true);
  };
  return (
    <div className="mic">
      <button type="button" className={`btn sm ${on ? 'primary' : ''}`} onClick={toggle} aria-label="Speak your answer">{on ? <MicOff size={15} /> : <Mic size={15} />} {on ? 'Listening…' : 'Speak'}</button>
      <div className="seg" style={{ margin: 0 }}>
        <button type="button" className={lang === 'en-IN' ? 'on' : ''} onClick={() => setLang('en-IN')}>EN</button>
        <button type="button" className={lang === 'hi-IN' ? 'on' : ''} onClick={() => setLang('hi-IN')}>हिं</button>
      </div>
    </div>
  );
}
