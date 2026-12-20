import { useEffect, useRef } from 'react';

// Same as the original updateKPI(): numbers animate (ease-out cubic, 1.4s, ar-SA digits);
// values that are not numbers (e.g. pre-formatted strings) are shown as-is.
export function CountUp({ value, placeholder, id, className, style }: { value: any; placeholder: string; id?: string; className?: string; style?: any }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || value === undefined || value === null) return;
    const num = typeof value === 'string' ? parseInt(value.replace(/,/g, '')) : value;
    if (isNaN(num)) { el.textContent = String(value); return; }
    const start = performance.now(), duration = 1400;
    let raf = 0;
    const run = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.floor(ease * num).toLocaleString('ar-SA');
      if (p < 1) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <div ref={ref} id={id} className={className} style={style}>{placeholder}</div>;
}
