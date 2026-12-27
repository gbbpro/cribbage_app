"use client";
import type { CSSProperties } from "react";
import { pegsOf, WIN, type Game, type Seat } from "@/lib/engine";
import { useTrack } from "@/lib/look";
import { pegLook } from "@/lib/pegs";

const SEATS: Seat[] = [0, 1];
const NUMBERS = Array.from({ length: WIN + 1 }, (_, i) => i - 1);

export default function Board({ game }: { game: Game }) {
  const { names, scores, back, dealer, phase } = game;
  const track = useTrack();
  const looks = pegsOf(game).map(pegLook);
  const colors = (s: Seat) => ({ "--peg": looks[s].fill, "--ring": looks[s].ring }) as CSSProperties;
  const [x1, y1, x2, y2] = track.skunk.line;
  return (
    <section className="board" aria-label="Score">
      <div className="nameplates">
        {SEATS.map((s) => (
          <div key={s} className="plate" style={colors(s)}>
            <span className="swatch" />
            <span className="who">
              {names[s]}
              <small>{phase !== "cut" && phase !== "over" && dealer === s ? "Dealer" : ""}</small>
            </span>
            <b>{scores[s]}</b>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 375 124" aria-hidden="true">
        {SEATS.map((s) => (
          <path key={s} d={track.lanes[s]} className="track" style={colors(s)} />
        ))}
        <line x1={x1} y1={y1} x2={x2} y2={y2} className="skunk" />
        <text x={track.skunk.label[0]} y={track.skunk.label[1]} className="skunk-label" textAnchor="end">skunk</text>
        {SEATS.map((s) =>
          NUMBERS.map((n) => {
            const [x, y] = track.hole(n, s);
            return <circle key={`${s}${n}`} cx={x} cy={y} r={1.9} className="hole" />;
          }),
        )}
        <circle cx={track.finish[0]} cy={track.finish[1]} r={3} className="hole" />
        {SEATS.map((s) =>
          [back[s], scores[s]].map((n, i) => {
            const [x, y] = track.hole(n, s);
            return <circle key={`${s}${i}`} r={4.3} className="peg" style={{ ...colors(s), transform: `translate(${x}px, ${y}px)` }} />;
          }),
        )}
      </svg>
    </section>
  );
}
