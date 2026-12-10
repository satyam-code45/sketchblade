"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2, Undo2 } from "lucide-react";

// A real little canvas on the landing: the pencil, four pens, undo and clear.
// Strokes are kept as points and redrawn, the same way the app keeps history.

const PENS = [
  { name: "Ink", color: "currentColor" },
  { name: "Orange", color: "#d9480f" },
  { name: "Green", color: "#2b8a3e" },
  { name: "Blue", color: "#1971c2" },
];

type Stroke = { color: string; points: [number, number][] };

export default function TryPencil() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef<Stroke | null>(null);
  const [pen, setPen] = useState(0);
  const [count, setCount] = useState(0);

  const redraw = () => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.5;
    const ink = getComputedStyle(c).color;
    for (const s of [...strokes.current, ...(drawing.current ? [drawing.current] : [])]) {
      ctx.strokeStyle = s.color === "currentColor" ? ink : s.color;
      ctx.beginPath();
      s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  };

  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      c.width = c.clientWidth * dpr;
      c.height = c.clientHeight * dpr;
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    // Repaint the ink colour when the theme flips.
    const mo = new MutationObserver(redraw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex h-12 items-center justify-between gap-3 border-b border-border px-2">
        <div className="flex gap-1" role="radiogroup" aria-label="Pen colour">
          {PENS.map((p, i) => (
            <button
              key={p.name}
              role="radio"
              aria-checked={pen === i}
              aria-label={p.name}
              onClick={() => setPen(i)}
              className={`flex size-8 items-center justify-center rounded-md transition-colors ${pen === i ? "bg-accent" : "hover:bg-accent"}`}
            >
              <span className="size-4 rounded-full text-foreground" style={{ background: p.color }} />
            </button>
          ))}
        </div>
        <div className="flex gap-1 text-muted-foreground">
          <button
            onClick={() => {
              strokes.current.pop();
              setCount(strokes.current.length);
              redraw();
            }}
            disabled={!count}
            className="flex size-8 items-center justify-center rounded-md transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
            aria-label="Undo"
          >
            <Undo2 className="size-4" strokeWidth={1.5} />
          </button>
          <button
            onClick={() => {
              strokes.current = [];
              setCount(0);
              redraw();
            }}
            disabled={!count}
            className="flex size-8 items-center justify-center rounded-md transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
            aria-label="Clear"
          >
            <Trash2 className="size-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
      <div className="relative">
        <canvas
          ref={canvas}
          className="block h-[320px] w-full touch-none cursor-crosshair text-foreground sm:h-[380px]"
          style={{
            backgroundImage: "radial-gradient(circle, color-mix(in srgb, currentColor 14%, transparent) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
          aria-label="A canvas to draw on"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = { color: PENS[pen]!.color, points: [point(e)] };
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            drawing.current.points.push(point(e));
            redraw();
          }}
          onPointerUp={() => {
            if (drawing.current) strokes.current.push(drawing.current);
            drawing.current = null;
            setCount(strokes.current.length);
            redraw();
          }}
        />
        {!count && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-muted-foreground">
            Draw something here
          </p>
        )}
      </div>
    </div>
  );
}
