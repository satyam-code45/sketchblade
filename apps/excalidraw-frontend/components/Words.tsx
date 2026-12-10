// Splits a heading into words so each can rise in on its own beat:
// on scroll for section headings, once on load for the hero (see globals.css).
export default function Words({ text, onLoad = false }: { text: string; onLoad?: boolean }) {
  return (
    <span className={onLoad ? "sb-words-load" : "sb-words"}>
      {text.split(" ").map((w, i) => (
        <span key={i} style={{ "--w": i } as React.CSSProperties}>
          {w}{" "}
        </span>
      ))}
    </span>
  );
}
