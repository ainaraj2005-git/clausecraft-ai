import { useEffect } from 'react';

// Ambient spatial scene. Pointer position drives CSS vars (--px / --py) for parallax depth.
export default function Background() {
  useEffect(() => {
    const root = document.documentElement;
    let raf = 0;
    const move = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        root.style.setProperty('--px', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        root.style.setProperty('--py', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return (
    <div className="scene" aria-hidden="true">
      <div className="grid" />
      <div className="orb o1" /><div className="orb o2" /><div className="orb o3" />
    </div>
  );
}
