"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Circle,
  Diamond,
  Eraser,
  Minus,
  MousePointer2,
  Pencil,
  RotateCcw,
  Square,
  Type,
} from "lucide-react";

// The landing's one rich moment: a board mid-session. The diagram draws itself
// in, two people are sketching, and the assistant's suggestion arrives and
// waits, the way a real pending edit does. Accept and Dismiss work.

// Deterministic wobble so the strokes read as drawn by hand and render the
// same on the server and the client.
function jitter(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return (s / 233280 - 0.5) * 2.4;
  };
}

export function sketchRect(
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
) {
  const j = jitter(seed);
  const p = (px: number, py: number) =>
    `${(px + j()).toFixed(1)} ${(py + j()).toFixed(1)}`;
  return `M ${p(x, y)} L ${p(x + w, y)} L ${p(x + w, y + h)} L ${p(x, y + h)} Z M ${p(x + 2, y - 1)} L ${p(x + w - 1, y + 2)}`;
}

export function sketchLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
) {
  const j = jitter(seed);
  const mx = (x1 + x2) / 2 + j() * 2;
  const my = (y1 + y2) / 2 + j() * 2;
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
}

export function arrowHead(x1: number, y1: number, x2: number, y2: number) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const l = 9;
  const p = (d: number) =>
    `${(x2 - l * Math.cos(a + d)).toFixed(1)} ${(y2 - l * Math.sin(a + d)).toFixed(1)}`;
  return `M ${p(0.45)} L ${x2} ${y2} L ${p(-0.45)}`;
}

const NODES = [
  { label: "Client", x: 24, y: 176, w: 104, h: 52 },
  { label: "API", x: 184, y: 176, w: 104, h: 52 },
  { label: "Queue", x: 344, y: 84, w: 104, h: 52 },
  { label: "Worker", x: 504, y: 84, w: 104, h: 52 },
  { label: "Postgres", x: 504, y: 272, w: 104, h: 52 },
];

const EDGES: [number, number, number, number][] = [
  [128, 202, 184, 202],
  [288, 192, 344, 120],
  [448, 110, 504, 110],
  [556, 136, 556, 272],
];

const TOOLS = [
  MousePointer2,
  Square,
  Circle,
  Diamond,
  ArrowUpRight,
  Minus,
  Pencil,
  Type,
  Eraser,
];

const ASHA_STROKE = "M 360 160 C 380 172, 400 150, 424 164 S 452 176, 466 162";

function Cursor({ name, color }: { name: string; color: string }) {
  return (
    <>
      <path
        d="M0 0 L0 17 L4.5 13 L7.5 20 L10.5 18.8 L7.6 12 L13 12 Z"
        fill={color}
        stroke="var(--card)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect
        x="14"
        y="14"
        width={name.length * 7 + 14}
        height="20"
        rx="6"
        fill={color}
      />
      <text x="21" y="28" fontSize="12" fontWeight="500" fill="#fff">
        {name}
      </text>
    </>
  );
}

type Suggestion = "pending" | "accepted" | "dismissed";

const delay = (ms: number) => ({ animationDelay: `${ms}ms` });

export default function HeroBoard() {
  const [run, setRun] = useState(0);
  const [suggestion, setSuggestion] = useState<Suggestion>("pending");
  const accepted = suggestion === "accepted";

  const replay = () => {
    setSuggestion("pending");
    setRun((r) => r + 1);
  };

  // Pointer tilt: written straight to CSS variables, no re-render per move.
  const tilt = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 8).toFixed(2)}deg`);
  };
  const untilt = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.removeProperty("--rx");
    e.currentTarget.style.removeProperty("--ry");
  };

  return (
    <div className="tilt-stage">
      <figure
        onPointerMove={tilt}
        onPointerLeave={untilt}
        className="tilt relative rounded-2xl border border-border bg-card shadow-[0_8px_24px_rgba(0,0,0,0.06)] [transform-style:preserve-3d] lg:shadow-[0_40px_80px_-32px_rgba(0,0,0,0.35)] dark:lg:shadow-[0_40px_80px_-32px_rgba(0,0,0,0.8)]"
      >
        <div className="flex h-12 items-center justify-between gap-3 border-b border-border pl-4 pr-2 text-sm">
          <span className="font-medium">payments-design</span>
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="flex -space-x-1.5" aria-hidden="true">
              <span className="size-6 rounded-full border-2 border-card bg-[#d9480f] text-center text-[11px] leading-5 text-white">
                A
              </span>
              <span className="size-6 rounded-full border-2 border-card bg-[#2b8a3e] text-center text-[11px] leading-5 text-white">
                R
              </span>
              <span className="size-6 rounded-full border-2 border-card bg-foreground text-center text-[11px] leading-5 text-background">
                Y
              </span>
            </span>
            3 here
            <button
              onClick={replay}
              className="ml-1 flex size-8 items-center justify-center rounded-md transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Replay the board"
              title="Replay"
            >
              <RotateCcw className="size-4" strokeWidth={1.5} />
            </button>
          </span>
        </div>

        {/* The toolbar and the assistant's card float above the board in 3D on desktop. */}
        <div
          className="lift-1 absolute left-3 top-[60px] z-10 flex gap-0.5 rounded-lg border border-border bg-card p-1"
          aria-hidden="true"
        >
          {TOOLS.map((Icon, i) => (
            <span
              key={i}
              className={`flex size-7 items-center justify-center rounded-md ${i === 6 ? "bg-accent text-foreground" : "text-muted-foreground"}`}
            >
              <Icon className="size-4" strokeWidth={1.5} />
            </span>
          ))}
        </div>

        <div className="relative overflow-hidden rounded-b-2xl" key={run}>
          <svg
            viewBox="0 0 640 380"
            className="block h-auto w-[600px] max-w-none sm:w-full"
            role="img"
            aria-label="A shared board: client, API, queue, worker and Postgres sketched by hand, two people drawing, and a suggested cache between the API and Postgres"
          >
            <defs>
              <pattern
                id="hb-dots"
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="1" cy="1" r="1" fill="currentColor" />
              </pattern>
            </defs>
            <rect
              width="640"
              height="380"
              fill="url(#hb-dots)"
              className="text-foreground/[0.12]"
            />

            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-foreground/80"
            >
              {NODES.map((n, i) => (
                <g key={n.label}>
                  <rect
                    x={n.x}
                    y={n.y}
                    width={n.w}
                    height={n.h}
                    fill="var(--card)"
                    stroke="none"
                  />
                  <path
                    pathLength={1}
                    className="sb-draw"
                    style={delay(i * 140)}
                    d={sketchRect(n.x, n.y, n.w, n.h, i * 17 + 3)}
                  />
                </g>
              ))}
              {EDGES.map(([x1, y1, x2, y2], i) => (
                <g key={i}>
                  <path
                    pathLength={1}
                    className="sb-draw"
                    style={delay(700 + i * 120)}
                    d={sketchLine(x1, y1, x2, y2, i * 31 + 7)}
                  />
                  <path
                    className="sb-fade"
                    style={delay(1100 + i * 120)}
                    d={arrowHead(x1, y1, x2, y2)}
                  />
                </g>
              ))}
            </g>
            {NODES.map((n, i) => (
              <text
                key={n.label}
                x={n.x + n.w / 2}
                y={n.y + n.h / 2 + 5}
                textAnchor="middle"
                fontSize="15"
                className="sb-fade fill-foreground"
                style={delay(300 + i * 140)}
              >
                {n.label}
              </text>
            ))}

            {/* The assistant's edit: ink and dashed while pending, a normal shape once accepted. */}
            <g
              className={`transition-opacity duration-300 ${suggestion === "dismissed" ? "opacity-0" : "opacity-100"}`}
              aria-hidden={suggestion === "dismissed"}
            >
              <g className="sb-fade" style={delay(2700)}>
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeDasharray={accepted ? undefined : "6 5"}
                  className={`transition-colors duration-300 ${accepted ? "text-foreground/80" : "text-primary"}`}
                >
                  <rect
                    x="344"
                    y="272"
                    width="104"
                    height="52"
                    rx="4"
                    fill="var(--card)"
                  />
                  <path d="M 260 228 Q 290 290 344 298" />
                  <path
                    d={arrowHead(320, 294, 344, 298)}
                    strokeDasharray="none"
                  />
                  <path d="M 448 298 L 504 298" />
                  <path
                    d={arrowHead(448, 298, 504, 298)}
                    strokeDasharray="none"
                  />
                </g>
                <text
                  x="396"
                  y="303"
                  textAnchor="middle"
                  fontSize="15"
                  className={`transition-colors duration-300 ${accepted ? "fill-foreground" : "fill-primary"}`}
                >
                  Cache
                </text>
              </g>
            </g>

            {/* Asha, mid-stroke next to the queue; Ravi arriving at the database. */}
            <path
              d={ASHA_STROKE}
              pathLength={1}
              className="sb-draw"
              style={{ ...delay(1300), animationDuration: "1500ms" }}
              fill="none"
              stroke="#d9480f"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <g transform="translate(466 154)">
              <g className="sb-asha">
                <Cursor name="Asha" color="#d9480f" />
              </g>
            </g>
            <g transform="translate(532 322)">
              <g className="sb-ravi">
                <Cursor name="Ravi" color="#2b8a3e" />
              </g>
            </g>
          </svg>
        </div>

        <div
          key={`card-${run}`}
          className="lift-2 sb-rise relative z-10 m-3 rounded-xl border border-border bg-card p-3 text-sm sm:absolute sm:bottom-3 sm:left-3 sm:m-0 sm:w-[300px] lg:shadow-[0_16px_32px_-12px_rgba(0,0,0,0.25)]"
          style={delay(2600)}
          aria-live="polite"
        >
          <p className="text-muted-foreground">Assistant</p>
          {suggestion === "pending" ? (
            <>
              <p className="mt-1">
                Add a cache between the API and Postgres; most of these reads
                repeat.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => setSuggestion("accepted")}
                  className="h-8 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground transition-[background-color,transform] hover:bg-primary/90 active:scale-[0.97]"
                >
                  Accept
                </button>
                <button
                  onClick={() => setSuggestion("dismissed")}
                  className="h-8 rounded-md border border-input px-3 text-[13px] transition-[background-color,transform] hover:bg-accent active:scale-[0.97]"
                >
                  Dismiss
                </button>
              </div>
            </>
          ) : (
            <div className="mt-1 flex items-center justify-between gap-3">
              <p>
                {accepted
                  ? "Cache added to the board."
                  : "Suggestion dismissed."}
              </p>
              <button
                onClick={() => setSuggestion("pending")}
                className="h-8 shrink-0 rounded-md px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                Undo
              </button>
            </div>
          )}
        </div>
      </figure>
    </div>
  );
}
