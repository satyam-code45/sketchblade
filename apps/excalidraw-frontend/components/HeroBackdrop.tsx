// Behind the hero: graph paper that fades out, and pencil doodles left on the
// board from an earlier session. Decorative only, so hidden from screen readers.

const d = (ms: number) => ({ animationDelay: `${ms}ms`, animationDuration: "1400ms" });

// `app` is for the dashboard: start below its header, and show the doodles
// only once the side margins are wide enough to hold them clear of content.
export default function HeroBackdrop({ app = false }: { app?: boolean }) {
  const show = app ? "min-[1500px]:block" : "lg:block";
  return (
    <div className={`pointer-events-none absolute inset-x-0 bottom-0 -z-10 overflow-hidden ${app ? "top-16" : "top-0"}`} aria-hidden="true">
      <div className="hero-paper absolute inset-0" />
      {/* Left gutter: a sticky note with a few lines of writing, and a loose scribble. */}
      <svg className={`doodle absolute left-6 top-14 hidden overflow-visible ${show}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="100" height="100">
        <g transform="rotate(-6 50 50)">
          <path pathLength={1} className="sb-draw" style={d(400)} d="M 4 4 L 96 6 L 94 90 L 6 92 Z" />
          <path pathLength={1} className="sb-draw" style={d(900)} d="M 18 28 L 74 28 M 18 46 L 66 46 M 18 64 L 52 64" />
        </g>
      </svg>
      <svg className={`doodle absolute bottom-10 left-10 hidden overflow-visible ${show}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="130" height="90">
        <path pathLength={1} className="sb-draw" style={d(700)} d="M 44 12 C 94 2, 124 42, 84 64 C 44 84, -2 52, 18 26 C 34 6, 84 4, 108 24" />
      </svg>
      {/* Right edge: a curved arrow and an asterisk above the board, a box someone left below it. */}
      <svg className={`doodle absolute right-56 top-4 hidden overflow-visible ${app ? "" : show}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="170" height="60">
        <path pathLength={1} className="sb-draw" style={d(1100)} d="M 4 50 C 44 10, 124 10, 164 40" />
        <path className="sb-fade" style={{ animationDelay: "2200ms" }} d="M 152 28 L 164 40 L 148 44" />
      </svg>
      <svg className={`doodle absolute right-8 top-24 hidden overflow-visible ${show}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
        <path className="sb-fade" style={{ animationDelay: "1600ms" }} d="M 12 2 L 12 22 M 3 7 L 21 17 M 3 17 L 21 7" />
      </svg>
      <svg className={`doodle absolute bottom-6 right-24 hidden overflow-visible ${show}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="130" height="70">
        <path pathLength={1} className="sb-draw" style={d(1300)} d="M 4 4 L 124 8 L 122 66 L 6 62 Z" />
      </svg>
    </div>
  );
}
