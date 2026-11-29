import { Sparkles, ScanSearch, FolderClock, FilePenLine } from 'lucide-react';

export default function Dock({ view, onNav, hasSession }) {
  const items = [
    { id: 'home', icon: Sparkles, label: 'Create' },
    { id: 'review', icon: ScanSearch, label: 'Review a contract' },
    { id: 'saved', icon: FolderClock, label: 'My contracts' },
  ];
  return (
    <nav className="dock" aria-label="Main">
      {items.map(({ id, icon: I, label }) => (
        <button key={id} className={view === id ? 'on' : ''} onClick={() => onNav(id)} aria-label={label}>
          <I size={24} /><span className="tip">{label}</span>
        </button>
      ))}
      {hasSession && (
        <>
          <span className="sep" />
          <button className={view === 'workspace' ? 'on' : ''} onClick={() => onNav('workspace')} aria-label="Current contract">
            <FilePenLine size={24} /><span className="tip">Current contract</span>
          </button>
        </>
      )}
    </nav>
  );
}
