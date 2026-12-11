import type { Shape } from "..";

export type BoardView = {
  text: string;
  byAlias: Map<string, Shape>;
  // Box alias -> the text shape drawn inside it, so a request to retitle a box
  // can be redirected to the shape that actually holds the words.
  labelOf: Map<string, Shape>;
};

type Box = { x: number; y: number; width: number; height: number };

const boxOf = (s: Shape): Box | null => {
  if (s.type === "rect" || s.type === "diamond" || s.type === "image" || s.type === "video") {
    return { x: s.x, y: s.y, width: s.width, height: s.height };
  }
  if (s.type === "ellipse") {
    return { x: s.centerX - s.rx, y: s.centerY - s.ry, width: s.rx * 2, height: s.ry * 2 };
  }
  return null;
};

const inside = (b: Box, x: number, y: number) =>
  x >= b.x && x <= b.x + b.width && y >= b.y - 20 && y <= b.y + b.height;

// A compact semantic view, not raw JSON: roughly a tenth of the tokens and the
// model reads it as a diagram rather than a scene graph.
export function serializeBoard(shapes: Shape[], limit = 60): BoardView {
  const byAlias = new Map<string, Shape>();
  const labelOf = new Map<string, Shape>();
  const boxes = shapes.filter((s) => boxOf(s)).slice(0, limit);
  const texts = shapes.filter((s) => s.type === "text") as Extract<Shape, { type: "text" }>[];

  // Fold a text shape into the box it sits in so the model sees a labelled node.
  const claimed = new Set<Shape>();
  const labelFor = (s: Shape, alias: string) => {
    const b = boxOf(s)!;
    const hits = texts.filter((t) => !claimed.has(t) && inside(b, t.x, t.y));
    hits.forEach((t) => claimed.add(t));
    if (hits[0]) labelOf.set(alias, hits[0]);
    return hits.map((t) => t.text).join(" ").trim();
  };

  const lines: string[] = [];
  boxes.forEach((s, i) => {
    const alias = `n${i + 1}`;
    byAlias.set(alias, s);
    const b = boxOf(s)!;
    const label = labelFor(s, alias);
    const labelShape = labelOf.get(alias);
    if (labelShape) byAlias.set(`${alias}L`, labelShape);
    lines.push(
      `${alias} ${s.type} ${label ? `"${label}"` : "(unlabelled)"}${labelShape ? ` label=${alias}L` : ""} at (${Math.round(b.x)},${Math.round(b.y)}) ${Math.round(b.width)}x${Math.round(b.height)} v${s.version ?? 0}`,
    );
  });

  const arrows = shapes.filter((s) => s.type === "arrow" || s.type === "line") as Extract<Shape, { type: "arrow" | "line" }>[];
  arrows.slice(0, limit).forEach((a, i) => {
    const alias = `e${i + 1}`;
    byAlias.set(alias, a);
    const from = nearest(boxes, a.startX, a.startY, byAlias);
    const to = nearest(boxes, a.endX, a.endY, byAlias);
    const pt = (x: number, y: number) => `(${Math.round(x)},${Math.round(y)})`;
    lines.push(`${alias} ${a.type} ${from ?? "?"} -> ${to ?? "?"} from ${pt(a.startX, a.startY)} to ${pt(a.endX, a.endY)} v${a.version ?? 0}`);
  });

  const loose = texts.filter((t) => !claimed.has(t));
  loose.slice(0, 12).forEach((t, i) => {
    const alias = `t${i + 1}`;
    byAlias.set(alias, t);
    lines.push(`${alias} text "${t.text}" at (${Math.round(t.x)},${Math.round(t.y)}) v${t.version ?? 0}`);
  });

  // Freehand strokes and legacy circles: listed so "clear the board" can
  // remove them too, which it could not when the model never saw them.
  const strokes = shapes.filter((s) => s.type === "pencil" || s.type === "highlighter" || s.type === "circle");
  strokes.slice(0, limit).forEach((s, i) => {
    const alias = `s${i + 1}`;
    byAlias.set(alias, s);
    // The box it covers, top-left plus size, like every other line.
    const xs = s.type === "circle" ? [s.centerX - s.radius, s.centerX + s.radius] : s.points.map((q) => q.x);
    const ys = s.type === "circle" ? [s.centerY - s.radius, s.centerY + s.radius] : s.points.map((q) => q.y);
    const x0 = Math.min(...xs, Infinity), y0 = Math.min(...ys, Infinity);
    const w = Math.max(...xs, -Infinity) - x0, h = Math.max(...ys, -Infinity) - y0;
    lines.push(`${alias} ${s.type === "circle" ? "circle" : `${s.type} stroke`} at (${Math.round(x0)},${Math.round(y0)}) ${Math.round(w)}x${Math.round(h)} v${s.version ?? 0}`);
  });

  if (lines.length === 0) return { text: "(the board is empty)", byAlias, labelOf };
  // The extent of everything listed, so new work can go in clear space and
  // edits can be placed relative to what is there.
  const nums = lines.flatMap((l) => [...l.matchAll(/\((-?\d+),(-?\d+)\)(?: (\d+)x(\d+))?/g)]
    .flatMap((m) => [[+m[1]!, +m[2]!], [+m[1]! + +(m[3] ?? 0), +m[2]! + +(m[4] ?? 0)]]));
  const minX = Math.min(...nums.map((n) => n[0]!)), minY = Math.min(...nums.map((n) => n[1]!));
  const maxX = Math.max(...nums.map((n) => n[0]!)), maxY = Math.max(...nums.map((n) => n[1]!));
  const header = `Coordinates are board units; x grows right, y grows down. "at (x,y) WxH" is a top-left corner and size.\nBoard extent: (${minX},${minY}) to (${maxX},${maxY}).`;
  return { text: `${header}\n${lines.join("\n")}`, byAlias, labelOf };
}

function nearest(boxes: Shape[], x: number, y: number, byAlias: Map<string, Shape>): string | null {
  let best: { alias: string; d: number } | null = null;
  for (const [alias, shape] of byAlias) {
    if (!alias.startsWith("n")) continue;
    const b = boxOf(shape);
    if (!b) continue;
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (!best || d < best.d) best = { alias, d };
  }
  return best?.alias ?? null;
}
