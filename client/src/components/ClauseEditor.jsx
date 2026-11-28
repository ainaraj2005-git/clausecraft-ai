import { useLayoutEffect, useRef } from 'react';
import { Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { Dot } from './Risk.jsx';

function AutoTextarea({ value, onChange, onFocus }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <textarea ref={ref} value={value} onChange={onChange} onFocus={onFocus} rows={1} spellCheck />;
}

export default function ClauseEditor({ clause, index, total, level, selected, onSelect, onChange, onDelete, onMove }) {
  return (
    <article id={`clause-${clause.id}`} className={`clause ${selected ? 'on' : ''}`} onClick={() => onSelect(clause.id)}>
      <div className="clause-head">
        <span className="no">{index + 1}.</span>
        <input value={clause.title} onChange={(e) => onChange(clause.id, { title: e.target.value })} onFocus={() => onSelect(clause.id)} aria-label="Clause title" />
        <Dot level={level} />
        <div className="tools">
          <button className="icon-btn" disabled={index === 0} onClick={(e) => { e.stopPropagation(); onMove(clause.id, -1); }} aria-label="Move up"><ArrowUp size={16} /></button>
          <button className="icon-btn" disabled={index === total - 1} onClick={(e) => { e.stopPropagation(); onMove(clause.id, 1); }} aria-label="Move down"><ArrowDown size={16} /></button>
          <button className="icon-btn" onClick={(e) => { e.stopPropagation(); onDelete(clause.id); }} aria-label="Delete clause"><Trash2 size={16} /></button>
        </div>
      </div>
      <AutoTextarea value={clause.text} onChange={(e) => onChange(clause.id, { text: e.target.value })} onFocus={() => onSelect(clause.id)} />
    </article>
  );
}
