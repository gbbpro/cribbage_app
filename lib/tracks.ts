import { WIN, type Seat } from "./engine";

// Where every hole goes, in a 375 x 124 drawing. Each player has a lane.
export type Track = {
  id: string;
  name: string;
  hole: (n: number, seat: Seat) => [number, number];
  lanes: [string, string];
  finish: [number, number];
  skunk: { line: [number, number, number, number]; label: [number, number] };
};

const LANE = 5;

// ---------- Winding: four rows of thirty, snaking down the board ----------
const LEFT = 30;
const colX = (i: number) => LEFT + i * 10 + Math.floor(i / 5) * 5;
const RIGHT = colX(29);
const rowY = (r: number) => 17 + r * 30;
/** Lanes stay concentric around each bend, as on a real board. */
const laneY = (r: number, seat: Seat) => rowY(r) + ((seat === 0) === (r % 2 === 0) ? -LANE : LANE);

function windingLane(seat: Seat) {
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

const winding: Track = {
  id: "winding",
  name: "Winding",
  hole: (n, seat) => {
    if (n <= 0) return [LEFT - 12 + n * 9, laneY(0, seat)]; // 0 and -1: starting holes
    if (n >= WIN) return winding.finish;
    const r = Math.floor((n - 1) / 30);
    const i = (n - 1) % 30;
    return [colX(r % 2 ? 29 - i : i), laneY(r, seat)];
  },
  lanes: [windingLane(0), windingLane(1)],
  finish: [LEFT - 16, rowY(3)],
  skunk: { line: [RIGHT + 5, rowY(3) - 11, RIGHT + 5, rowY(3) + 11], label: [RIGHT + 9, rowY(3) + 16] },
};

// ---------- Racetrack: once around the edge, then spiraling in ----------
type Piece = { len: number; at: (s: number) => { x: number; y: number; heading: number } };
const BEND = 16;

/** Straights joined by left-hand bends, starting at (x, y) and heading right. */
function pieces(x: number, y: number, straights: number[]): Piece[] {
  const out: Piece[] = [];
  let heading = 0;
  straights.forEach((len, i) => {
    const [x0, y0, h] = [x, y, heading];
    out.push({ len, at: (s) => ({ x: x0 + Math.cos(h) * s, y: y0 + Math.sin(h) * s, heading: h }) });
    x += Math.cos(h) * len;
    y += Math.sin(h) * len;
    if (i === straights.length - 1) return;
    const cx = x + Math.sin(h) * BEND;
    const cy = y - Math.cos(h) * BEND;
    const at = (s: number) => {
      const a = h - s / BEND;
      return { x: cx - Math.sin(a) * BEND, y: cy + Math.cos(a) * BEND, heading: a };
    };
    out.push({ len: (Math.PI / 2) * BEND, at });
    ({ x, y, heading } = at((Math.PI / 2) * BEND));
  });
  return out;
}

const route = pieces(18, 108, [322, 60, 308, 30, 278, 0, 44]);

/** Point `s` along the route, moved `side` to the outside. Rounded so server and browser agree. */
function along(s: number, side: number): [number, number] {
  let i = 0;
  while (i < route.length - 1 && s > route[i].len) s -= route[i++].len;
  const { x, y, heading } = route[i].at(s);
  const round = (v: number) => Math.round(v * 100) / 100;
  return [round(x - Math.sin(heading) * side), round(y + Math.cos(heading) * side)];
}

const side = (seat: Seat) => (seat === 0 ? LANE : -LANE);
const distance = (n: number) => (n <= 0 ? 9 + n * 9 : 24 + (n - 1) * 8.7 + Math.floor((n - 1) / 5) * 4.4);
const raceLane = (seat: Seat) => {
  const end = distance(120) + 4;
  const points: string[] = [];
  for (let s = 0; s < end; s += 3) points.push(along(s, side(seat)).join(" "));
  return `M${points.join("L")}`;
};
const RACE_SKUNK = (distance(90) + distance(91)) / 2;

const racetrack: Track = {
  id: "racetrack",
  name: "Racetrack",
  hole: (n, seat) => (n >= WIN ? racetrack.finish : along(distance(n), side(seat))),
  lanes: [raceLane(0), raceLane(1)],
  finish: along(distance(120) + 14, 0),
  skunk: {
    line: [...along(RACE_SKUNK, 11), ...along(RACE_SKUNK, -11)],
    label: [along(RACE_SKUNK, 0)[0] + 13, along(RACE_SKUNK, -14)[1]],
  },
};

export const TRACKS = [winding, racetrack];
export const trackById = (id: string) => TRACKS.find((t) => t.id === id) ?? winding;
