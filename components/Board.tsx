import { WIN, type Game, type Seat } from "@/lib/engine";

const LEFT = 30;
const TOP = 17;
const ROW = 30;
const colX = (i: number) => LEFT + i * 10 + Math.floor(i / 5) * 5;
const RIGHT = colX(29);
const rowY = (r: number) => TOP + r * ROW;

/** Lanes stay concentric around each bend, as on a real board. */
const laneY = (r: number, seat: Seat) => rowY(r) + ((seat === 0) === (r % 2 === 0) ? -5 : 5);

/** 0 and -1 are the two starting holes. */
function hole(n: number, seat: Seat): [number, number] {
  if (n <= 0) return [LEFT - 12 + n * 9, laneY(0, seat)];
  if (n >= WIN) return [LEFT - 16, rowY(3)];
  const r = Math.floor((n - 1) / 30);
  const i = (n - 1) % 30;
  return [colX(r % 2 ? 29 - i : i), laneY(r, seat)];
}

function track(seat: Seat) {
  let d = `M${LEFT - 24} ${laneY(0, seat)}`;
  for (let r = 0; r < 4; r++) {
    const toRight = r % 2 === 0;
    d += ` H${toRight ? RIGHT + 6 : LEFT - (r === 3 ? 4 : 6)}`;
    if (r < 3) {
      const y = laneY(r + 1, seat);
      const rad = (y - laneY(r, seat)) / 2;
      d += ` A${rad} ${rad} 0 0 ${toRight ? 1 : 0} ${toRight ? RIGHT + 6 : LEFT - 6} ${y}`;
    }
  }
  return d;
}

const SEATS: Seat[] = [0, 1];

export default function Board({ game }: { game: Game }) {
  const { names, scores, back, dealer, phase } = game;
  return (
    <section className="board" aria-label="Score">
      <div className="nameplates">
        {SEATS.map((s) => (
          <div key={s} className={`plate p${s}`}>
            <span className="swatch" />
            <span className="who">
              {names[s]}
              <small>{phase !== "cut" && phase !== "over" && dealer === s ? "Dealer" : ""}</small>
            </span>
            <b>{scores[s]}</b>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 372 124" aria-hidden="true">
        {SEATS.map((s) => (
          <path key={s} d={track(s)} className={`track t${s}`} />
        ))}
        <line x1={RIGHT + 5} x2={RIGHT + 5} y1={rowY(3) - 11} y2={rowY(3) + 11} className="skunk" />
        <text x={RIGHT + 9} y={rowY(3) + 16} className="skunk-label" textAnchor="end">skunk</text>
        {SEATS.map((s) =>
          Array.from({ length: WIN + 1 }, (_, i) => i - 1).map((n) => {
            const [x, y] = hole(n, s);
            return <circle key={`${s}${n}`} cx={x} cy={y} r={1.9} className="hole" />;
          }),
        )}
        <circle cx={LEFT - 16} cy={rowY(3)} r={3} className="hole" />
        {SEATS.map((s) =>
          [back[s], scores[s]].map((n, i) => {
            const [x, y] = hole(n, s);
            return <circle key={`${s}${i}`} r={4.3} className={`peg g${s}`} style={{ transform: `translate(${x}px, ${y}px)` }} />;
          }),
        )}
      </svg>
    </section>
  );
}
