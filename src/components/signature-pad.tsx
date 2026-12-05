import { useEffect, useRef } from "react";

export function SignaturePad({ onChange }: { onChange: (signed: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.width = r.width * window.devicePixelRatio;
    c.height = r.height * window.devicePixelRatio;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = getComputedStyle(c).color;
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  const clear = () => {
    const c = ref.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    onChange(false);
  };

  return (
    <div className="space-y-2">
      <canvas
        ref={ref}
        aria-label="Zone de signature"
        className="h-56 w-full touch-none rounded-xl border-4 border-dashed border-navy bg-card text-navy"
        onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); const ctx = e.currentTarget.getContext("2d"); const [x, y] = pos(e); ctx?.beginPath(); ctx?.moveTo(x, y); }}
        onPointerMove={(e) => { if (!drawing.current) return; const ctx = e.currentTarget.getContext("2d"); const [x, y] = pos(e); ctx?.lineTo(x, y); ctx?.stroke(); onChange(true); }}
        onPointerUp={() => { drawing.current = false; }}
      />
      <button type="button" onClick={clear} className="h-12 w-full rounded-xl border-2 border-navy text-lg font-bold text-navy">Effacer la signature</button>
    </div>
  );
}
