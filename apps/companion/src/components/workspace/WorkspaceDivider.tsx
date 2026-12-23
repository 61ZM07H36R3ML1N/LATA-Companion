import { useRef } from 'react';

export default function WorkspaceDivider({ label, value, onResize }: {
  label: string;
  value: number;
  onResize: (delta: number, start: boolean) => void;
}) {
  const start = useRef<number | null>(null);
  return <div
    role="separator"
    aria-label={label}
    aria-orientation="vertical"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(value * 100)}
    tabIndex={0}
    className="workspace-divider"
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      start.current = event.clientX;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      onResize(0, true);
      event.preventDefault();
    }}
    onPointerMove={(event) => {
      if (start.current !== null) onResize(event.clientX - start.current, false);
    }}
    onPointerUp={() => { start.current = null; }}
    onPointerCancel={() => { start.current = null; }}
    onLostPointerCapture={() => { start.current = null; }}
    onKeyDown={(event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      onResize(event.key === 'ArrowLeft' ? -24 : 24, true);
    }}
  ><span aria-hidden="true" /></div>;
}
