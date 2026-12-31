"use client";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cardName, type Card } from "@/lib/engine";

type Props = {
  className: string;
  /** Set when the cards aren't buttons, so the arrow keys still have something to act on. */
  focusable?: boolean;
  cards: Card[]; 
  onReorder: (cards: Card[]) => void;
  children: (card: Card) => ReactNode;
};
type Drag = { from: number; to: number; dx: number; pitch: number };

const moved = (cards: Card[], from: number, to: number) => {
  const next = [...cards];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** A row of cards that can be dragged, or moved with the arrow keys, into any order. */
export default function Hand({ className, focusable, cards, onReorder, children }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const start = useRef<{ id: number; x: number; from: number } | null>(null);
  const justDragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);

  const down = (e: PointerEvent, from: number) => {
    if (!e.isPrimary || e.button !== 0) return;
    justDragged.current = false;
    start.current = { id: e.pointerId, x: e.clientX, from };
  };
  const move = (e: PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId || cards.length < 2) return;
    const dx = e.clientX - s.x;
    if (!drag && Math.abs(dx) < 8) return; // still a tap
    if (!drag) e.currentTarget.setPointerCapture(e.pointerId);
    justDragged.current = true;
    const [a, b] = Array.from(row.current!.children) as HTMLElement[];
    const pitch = b.offsetLeft - a.offsetLeft;
    const to = Math.max(0, Math.min(cards.length - 1, s.from + Math.round(dx / pitch)));
    setDrag({ from: s.from, to, dx, pitch });
  };
  const end = (keep: boolean) => {
    if (keep && drag && drag.from !== drag.to) onReorder(moved(cards, drag.from, drag.to));
    start.current = null;
    setDrag(null);
  };
  const key = (e: KeyboardEvent, i: number) => {
    const to = i + (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0);
    if (to === i || to < 0 || to >= cards.length) return;
    e.preventDefault();
    onReorder(moved(cards, i, to));
  };

  const shift = (i: number) => {
    if (!drag) return undefined;
    const { from, to, dx, pitch } = drag;
    if (i === from) return `translateX(${dx}px)`;
    if (i > from && i <= to) return `translateX(${-pitch}px)`;
    if (i < from && i >= to) return `translateX(${pitch}px)`;
    return undefined;
  };

  return (
    <div ref={row} className={`${className}${drag ? " dragging" : ""}`}>
      {cards.map((c, i) => (
        <div
          key={c}
          tabIndex={focusable ? 0 : undefined}
          role={focusable ? "group" : undefined}
          aria-label={focusable ? `${cardName(c)}, left and right arrow keys move it` : undefined}
          className={`slot${drag?.from === i ? " held" : ""}`}
          style={{ transform: shift(i) }}
          onPointerDown={(e) => down(e, i)}
          onPointerMove={move}
          onPointerUp={() => end(true)}
          onPointerCancel={() => end(false)}
          onKeyDown={(e) => key(e, i)}
          onClickCapture={(e) => {
            // Letting go of a drag must not also pick the card.
            if (justDragged.current) e.stopPropagation();
            justDragged.current = false;
          }}
        >
          {children(c)}
        </div>
      ))}
    </div>
  );
}
