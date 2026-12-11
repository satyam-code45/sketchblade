import type { Shape } from "..";
import type { DiagramNode, EditDiff } from "@repo/ai";
import { anchorPoints } from "./diagram-to-shapes.ts";

export type Status = "applicable" | "stale" | "orphaned" | "unsupported";

export type Change =
  | { kind: "add"; status: "applicable"; shape: Shape; describe: string }
  | { kind: "modify"; status: Status; id: string; field: string; value: string; describe: string }
  | { kind: "remove"; status: Status; id: string; describe: string };

const NUMERIC = new Set(["x", "y", "width", "height", "strokeWidth", "fontSize"]);

// A field the target cannot hold would apply silently and change nothing, so
// it is reported as skipped instead of being called a success.
const FIELDS_BY_TYPE: Record<string, Set<string>> = {
  rect: new Set(["x", "y", "width", "height", "color", "fillColor", "strokeWidth"]),
  diamond: new Set(["x", "y", "width", "height", "color", "fillColor", "strokeWidth"]),
  ellipse: new Set(["color", "fillColor", "strokeWidth"]),
  arrow: new Set(["color", "strokeWidth"]),
  line: new Set(["color", "strokeWidth"]),
  pencil: new Set(["color", "strokeWidth"]),
  highlighter: new Set(["color"]),
  text: new Set(["x", "y", "text", "color", "fontSize"]),
  image: new Set(["x", "y", "width", "height"]),
  video: new Set(["x", "y", "width", "height"]),
};

const supports = (s: Shape, field: string) => FIELDS_BY_TYPE[s.type]?.has(field) ?? false;

// The whole point of the proposal model: the diff was computed against a board
// that is seconds old, so every target is re-checked against live state.
export function classifyDiff(
  diff: EditDiff,
  byAlias: Map<string, Shape>,
  current: Shape[],
  labelOf?: Map<string, Shape>,
): Change[] {
  const live = new Map(current.filter((s) => s.id).map((s) => [s.id!, s]));
  const changes: Change[] = [];

  for (const a of diff.add) {
    changes.push({
      kind: "add",
      status: "applicable",
      shape: toShape(a),
      describe: `Add ${a.type} "${a.label}"`,
    });
    if (a.label && a.type !== "text") {
      changes.push({
        kind: "add",
        status: "applicable",
        shape: { type: "text", x: a.x + 16, y: a.y + a.height / 2, text: a.label, fontSize: 16 },
        describe: `Label "${a.label}"`,
      });
    }
  }

  snapArrows(changes, current);

  for (const m of diff.modify) {
    let target = byAlias.get(m.ref);
    // Asking to retitle a box means editing the text drawn inside it.
    if (m.field === "text" && target && target.type !== "text") {
      target = labelOf?.get(m.ref) ?? target;
    }
    let status = statusOf(target, m.version, live);
    if (status === "applicable" && target && !supports(target, m.field)) {
      status = "unsupported";
    }
    changes.push({
      kind: "modify",
      status,
      id: target?.id ?? m.ref,
      field: m.field,
      value: m.value,
      describe: `Set ${m.field} to ${m.value} on ${describeTarget(target, m.ref)}`,
    });
  }

  for (const r of diff.remove) {
    const target = byAlias.get(r.ref);
    changes.push({
      kind: "remove",
      status: statusOf(target, r.version, live),
      id: target?.id ?? r.ref,
      describe: `Remove ${describeTarget(target, r.ref)}`,
    });
  }

  return changes;
}

function statusOf(target: Shape | undefined, sawVersion: number, live: Map<string, Shape>): Status {
  if (!target?.id) return "orphaned";
  const now = live.get(target.id);
  if (!now) return "orphaned";
  // Someone edited it while the model was thinking.
  if ((now.version ?? 0) > sawVersion) return "stale";
  return "applicable";
}

function describeTarget(s: Shape | undefined, fallback: string) {
  if (!s) return fallback;
  return s.type === "text" ? `"${s.text}"` : s.type;
}

export function applyToShape(shape: Shape, field: string, value: string): Shape {
  const parsed = NUMERIC.has(field) ? Number(value) : value;
  if (NUMERIC.has(field) && !Number.isFinite(parsed as number)) return shape;
  return { ...shape, [field]: parsed } as Shape;
}

function toShape(a: EditDiff["add"][number]): Shape {
  if (a.type === "ellipse") {
    return {
      type: "ellipse",
      centerX: a.x + a.width / 2,
      centerY: a.y + a.height / 2,
      rx: a.width / 2,
      ry: a.height / 2,
      strokeWidth: 2,
    };
  }
  if (a.type === "text") {
    return { type: "text", x: a.x, y: a.y, text: a.label, fontSize: 16 };
  }
  if (a.type === "arrow") {
    return { type: "arrow", startX: a.x, startY: a.y, endX: a.x + a.width, endY: a.y + a.height, strokeWidth: 2 };
  }
  return {
    type: a.type === "diamond" ? "diamond" : "rect",
    x: a.x, y: a.y, width: a.width, height: a.height,
    // No colour or fill: the board's ink, readable on either theme.
    strokeWidth: 2,
  };
}

type Box = { x: number; y: number; width: number; height: number };
const boxOf = (s: Shape): Box | null =>
  s.type === "rect" || s.type === "diamond" || s.type === "image" || s.type === "video"
    ? { x: s.x, y: s.y, width: s.width, height: s.height }
    : s.type === "ellipse"
      ? { x: s.centerX - s.rx, y: s.centerY - s.ry, width: s.rx * 2, height: s.ry * 2 }
      : null;
// How far a point is from a box; 0 inside it.
const gap = (b: Box, x: number, y: number) =>
  Math.hypot(Math.max(b.x - x, 0, x - b.x - b.width), Math.max(b.y - y, 0, y - b.y - b.height));

// Models are loose with arrow coordinates: an arrow meant to join two boxes
// starts inside one or ends on a corner. Each added arrow whose ends sit near
// two different boxes is redrawn edge to edge, the way generated diagrams are.
export function snapArrows(changes: Change[], current: Shape[]) {
  const boxes = [...current, ...changes.flatMap((c) => (c.kind === "add" ? [c.shape] : []))]
    .map(boxOf).filter((b): b is Box => !!b);
  const nearest = (x: number, y: number) => {
    let best: { b: Box; d: number } | null = null;
    for (const b of boxes) { const d = gap(b, x, y); if (!best || d < best.d) best = { b, d }; }
    return best && best.d <= 120 ? best.b : null;
  };
  changes.forEach((c, i) => {
    if (c.kind !== "add" || c.shape.type !== "arrow") return;
    const a = c.shape;
    const from = nearest(a.startX, a.startY), to = nearest(a.endX, a.endY);
    if (!from || !to || from === to) return;
    Object.assign(a, anchorPoints(from as DiagramNode, to as DiagramNode, { x: 0, y: 0 }));
    // Its label is the text added right after it; keep it at the new midpoint.
    const label = changes[i + 1];
    if (label?.kind === "add" && label.shape.type === "text") {
      label.shape.x = (a.startX + a.endX) / 2 + 6;
      label.shape.y = (a.startY + a.endY) / 2 - 6;
    }
  });
}
