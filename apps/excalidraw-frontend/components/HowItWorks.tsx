"use client";

import { useEffect, useState } from "react";
import { arrowHead, sketchLine, sketchRect } from "./HeroBoard";

// The three steps, each with a small preview of that moment. The active step
// moves along on its own until someone points at one.

const STEPS = [
  { title: "Create a room", description: "Name it, and set a password if you want one." },
  { title: "Share the code", description: "Anyone with the code joins the same canvas." },
  { title: "Draw, then ask", description: "Sketch the idea, then ask the assistant to extend or review it." },
];

const d = (ms: number) => ({ animationDelay: `${ms}ms` });

function CreatePreview() {
  return (
    <div className="flex h-full flex-col justify-center gap-2 p-5 text-sm">
      <span className="text-muted-foreground">Name</span>
      <div className="flex h-9 items-center rounded-lg border border-input bg-background px-3">
        <span className="sb-type overflow-hidden whitespace-nowrap">Payments design</span>
        <span className="ml-px h-4 w-px animate-[sb-fade_1s_steps(2)_infinite] bg-foreground" />
      </div>
      <div className="mt-1 flex h-9 items-center justify-center rounded-lg bg-primary text-[13px] font-medium text-primary-foreground">
        Create room
      </div>
    </div>
  );
}

function SharePreview() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-5">
      <div className="flex gap-1">
        {"hmicv7ou".split("").map((c, i) => (
          <span key={i} className="sb-rise flex h-9 w-6 items-center justify-center rounded-md border border-border bg-background font-mono" style={d(i * 60)}>
            {c}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="flex -space-x-1.5">
          {[
            ["A", "#d9480f"],
            ["R", "#2b8a3e"],
          ].map(([l, c], i) => (
            <span key={l} className="sb-rise size-6 rounded-full border-2 border-card text-center text-[11px] leading-5 text-white" style={{ background: c, ...d(600 + i * 250) }}>
              {l}
            </span>
          ))}
        </span>
        <span className="sb-fade" style={d(900)}>
          2 joined
        </span>
      </div>
    </div>
  );
}

function DrawPreview() {
  return (
    <svg viewBox="0 0 240 150" className="size-full" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-foreground/80">
        <path pathLength={1} className="sb-draw" d={sketchRect(20, 50, 70, 40, 4)} />
        <path pathLength={1} className="sb-draw" style={d(300)} d={sketchLine(90, 70, 140, 70, 8)} />
        <path className="sb-fade" style={d(600)} d={arrowHead(90, 70, 140, 70)} />
        <path pathLength={1} className="sb-draw" style={d(500)} d={sketchRect(140, 50, 70, 40, 12)} />
      </g>
      <g className="sb-fade text-primary" style={d(1100)}>
        <path d="M 175 90 L 175 118" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="5 4" />
        <rect x="140" y="118" width="70" height="26" rx="4" fill="var(--card)" stroke="currentColor" strokeWidth="1.8" strokeDasharray="5 4" />
        <text x="175" y="135" textAnchor="middle" fontSize="12" className="fill-primary">
          Cache
        </text>
      </g>
    </svg>
  );
}

const PREVIEWS = [CreatePreview, SharePreview, DrawPreview];

export default function HowItWorks() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActive((a) => (a + 1) % STEPS.length), 3200);
    return () => clearInterval(t);
  }, [auto]);

  return (
    <ol data-reveal-children className="grid gap-4 md:grid-cols-3">
      {STEPS.map((step, i) => {
        const on = active === i;
        const Preview = PREVIEWS[i]!;
        return (
          <li key={step.title}>
            <button
              onPointerEnter={() => {
                setAuto(false);
                setActive(i);
              }}
              onFocus={() => {
                setAuto(false);
                setActive(i);
              }}
              onClick={() => setActive(i)}
              className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-colors ${
                on ? "border-foreground/25" : "border-border"
              }`}
            >
              <div
                className="relative h-[180px] w-full border-b border-border text-foreground"
                style={{
                  backgroundImage: "radial-gradient(circle, color-mix(in srgb, currentColor 12%, transparent) 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                {/* Remount on activation so the preview plays again. */}
                <div key={on ? `on-${i}` : `off-${i}`} className={`size-full transition-opacity duration-300 ${on ? "opacity-100" : "opacity-50"}`}>
                  <Preview />
                </div>
              </div>
              <div className="p-5">
                <div className="flex items-center gap-3">
                  <span className={`nums font-mono text-sm ${on ? "text-primary" : "text-muted-foreground"}`}>{String(i + 1).padStart(2, "0")}</span>
                  {/* Progress along the steps: fills while this step is the active one. */}
                  <span className="relative h-px flex-1 bg-border">
                    {on && <span key={`bar-${i}-${auto}`} className={`absolute inset-y-0 left-0 bg-primary ${auto ? "sb-bar" : "w-full"}`} />}
                  </span>
                </div>
                <h3 className="mt-4 text-xl tracking-normal">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{step.description}</p>
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
