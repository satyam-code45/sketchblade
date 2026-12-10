"use client";

import { useState } from "react";
import { arrowHead, sketchLine, sketchRect } from "./HeroBoard";

// What asking looks like: the assistant's three jobs on one small board.
// The examples are illustrations; the three kinds of answer are the real ones
// (it draws, it reviews, it proposes an edit you accept or dismiss).

type Mode = "draw" | "review" | "edit";

const MODES: { id: Mode; label: string; prompt: string; caption: string }[] = [
  {
    id: "draw",
    label: "Draw",
    prompt: "draw a url shortener with a cache in front of the database",
    caption: "It lands as ordinary shapes, so you can move, restyle or delete any of them.",
  },
  {
    id: "review",
    label: "Review",
    prompt: "what breaks first when traffic grows?",
    caption: "Notes are pinned to the part of the diagram they are about.",
  },
  {
    id: "edit",
    label: "Edit",
    prompt: "make the database highly available",
    caption: "Changes arrive as a suggestion. Nothing moves until someone accepts it.",
  },
];

const NODES = [
  { label: "Client", x: 24, y: 112, w: 100, h: 48 },
  { label: "API", x: 176, y: 112, w: 100, h: 48 },
  { label: "Cache", x: 328, y: 40, w: 100, h: 48 },
  { label: "Postgres", x: 328, y: 184, w: 100, h: 48 },
];
const EDGES: [number, number, number, number][] = [
  [124, 136, 176, 136],
  [276, 128, 328, 70],
  [276, 144, 328, 204],
];

const NOTES = [
  { n: 1, x: 428, y: 184, text: "One database takes every write. Add a replica before traffic grows." },
  { n: 2, x: 276, y: 112, text: "Nothing limits a single client. Put a rate limit at the API." },
];

const d = (ms: number) => ({ animationDelay: `${ms}ms` });

export default function AskTheBoard() {
  const [mode, setMode] = useState<Mode>("draw");
  const current = MODES.find((m) => m.id === mode)!;
  // Drawing animates the diagram in; the other modes start from it already there.
  const drawing = mode === "draw";

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
      <div data-reveal-children role="tablist" aria-label="What the assistant does" className="flex gap-2 lg:flex-col">
        {MODES.map((m) => {
          const on = m.id === mode;
          return (
            <button
              key={m.id}
              role="tab"
              aria-selected={on}
              aria-controls="ask-panel"
              onClick={() => setMode(m.id)}
              className={`flex-1 rounded-xl border p-4 text-left transition-colors lg:flex-none ${
                on ? "border-foreground/25 bg-card" : "border-transparent hover:bg-accent"
              }`}
            >
              <span className={`block font-medium ${on ? "" : "text-muted-foreground"}`}>{m.label}</span>
              <span className="mt-1 hidden text-sm text-muted-foreground sm:block">&ldquo;{m.prompt}&rdquo;</span>
            </button>
          );
        })}
      </div>

      <div id="ask-panel" role="tabpanel" className="overflow-hidden rounded-2xl border border-border bg-card">
        {/* The message as it appears in the room's chat. */}
        <div className="flex items-start gap-3 border-b border-border p-4" key={`q-${mode}`}>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs text-background" aria-hidden="true">
            Y
          </span>
          <p className="sb-rise pt-0.5 text-[15px]">{current.prompt}</p>
        </div>

        <svg viewBox="0 0 560 260" className="block h-auto w-full" role="img" aria-label={`The board after asking: ${current.prompt}`} key={`b-${mode}`}>
          <defs>
            <pattern id="atb-dots" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="560" height="260" fill="url(#atb-dots)" className="text-foreground/[0.12]" />

          <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-foreground/80">
            {NODES.map((n, i) => (
              <g key={n.label}>
                <rect x={n.x} y={n.y} width={n.w} height={n.h} fill="var(--card)" stroke="none" />
                <path pathLength={1} className={drawing ? "sb-draw" : undefined} style={d(200 + i * 160)} d={sketchRect(n.x, n.y, n.w, n.h, i * 13 + 5)} />
              </g>
            ))}
            {EDGES.map(([x1, y1, x2, y2], i) => (
              <g key={i} className={drawing ? "sb-fade" : undefined} style={d(900 + i * 120)}>
                <path d={sketchLine(x1, y1, x2, y2, i * 29 + 11)} />
                <path d={arrowHead(x1, y1, x2, y2)} />
              </g>
            ))}
          </g>
          {NODES.map((n, i) => (
            <text key={n.label} x={n.x + n.w / 2} y={n.y + n.h / 2 + 5} textAnchor="middle" fontSize="14" className={`fill-foreground ${drawing ? "sb-fade" : ""}`} style={d(400 + i * 160)}>
              {n.label}
            </text>
          ))}

          {mode === "review" &&
            NOTES.map((note, i) => (
              <g key={note.n} className="sb-rise" style={d(250 + i * 250)}>
                <circle cx={note.x} cy={note.y} r="11" className="fill-primary" />
                <text x={note.x} y={note.y + 4} textAnchor="middle" fontSize="12" fontWeight="500" className="fill-primary-foreground">
                  {note.n}
                </text>
              </g>
            ))}

          {mode === "edit" && (
            <g className="sb-fade text-primary" style={d(250)}>
              <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="6 5" strokeLinecap="round">
                <rect x="460" y="184" width="84" height="48" rx="4" fill="var(--card)" />
                <path d="M 428 208 L 460 208" />
              </g>
              <path d={arrowHead(428, 208, 460, 208)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <text x="502" y="213" textAnchor="middle" fontSize="14" className="fill-primary">
                Replica
              </text>
            </g>
          )}
        </svg>

        <div className="border-t border-border p-4 text-sm" key={`a-${mode}`}>
          {mode === "review" ? (
            <ol className="space-y-2">
              {NOTES.map((note, i) => (
                <li key={note.n} className="sb-rise flex gap-3" style={d(300 + i * 250)}>
                  <span className="nums flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-medium text-primary-foreground">
                    {note.n}
                  </span>
                  {note.text}
                </li>
              ))}
            </ol>
          ) : (
            <p className="sb-rise text-muted-foreground" style={d(drawing ? 1200 : 300)}>
              {current.caption}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
