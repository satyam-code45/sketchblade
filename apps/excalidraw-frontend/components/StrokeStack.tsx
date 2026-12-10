"use client";

import { useState } from "react";

// How one stroke reaches everyone, drawn as the four layers it passes through,
// pulled apart in 3D. Hover a step to light its layer.

const LAYERS = [
  { name: "Postgres", detail: "Every shape is saved with the room, so the board is there tomorrow." },
  { name: "WebSocket server", detail: "Your stroke goes to the room the moment you let go." },
  { name: "Your canvas", detail: "You draw. Nothing waits on a save button." },
];

export default function StrokeStack() {
  const [active, setActive] = useState<number | null>(null);

  return (
    <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <div className="stack mx-auto flex h-[300px] w-full max-w-[520px] items-center justify-center sm:h-[420px]" aria-hidden="true">
        <div className="stack-inner size-[220px] sm:size-[260px]">
          {LAYERS.map((l, i) => {
            const on = active === i;
            return (
              <div
                key={l.name}
                className={`stack-plate rounded-2xl border ${
                  on ? "border-primary bg-primary/10" : "border-foreground/15 bg-card/90"
                }`}
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className={`absolute bottom-3 left-4 text-sm ${on ? "text-primary" : "text-muted-foreground"}`}>
                  {l.name}
                </span>
                {i === LAYERS.length - 1 && (
                  <svg viewBox="0 0 100 100" className="absolute inset-6 size-[calc(100%-48px)]" fill="none" strokeLinecap="round">
                    <path d="M 14 70 C 30 30, 50 80, 70 40 S 88 30, 88 22" stroke="#d9480f" strokeWidth="3" />
                  </svg>
                )}
              </div>
            );
          })}
          {/* The stroke on its way down through the layers. */}
          <span className="stack-dot absolute left-[62%] top-[30%] size-3 rounded-full bg-[#d9480f]" />
        </div>
      </div>

      <ol data-reveal-children className="space-y-1">
        {[...LAYERS].reverse().map((l, k) => {
          const i = LAYERS.length - 1 - k;
          const on = active === i;
          return (
            <li key={l.name}>
              <button
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className={`grid w-full grid-cols-[32px_minmax(0,1fr)] rounded-xl p-4 text-left transition-colors ${on ? "bg-accent" : ""}`}
              >
                <span className="pt-0.5 font-mono text-sm text-muted-foreground">0{k + 1}</span>
                <span>
                  <span className="block font-medium">{l.name}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-muted-foreground">{l.detail}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
