import { actors, canPlay, currentSeries, other, rankOf, scoreHand, scorePlay, seriesCount, toCall, toCount, valueOf, type Action, type Card, type Game, type Seat, type ShownHand } from "./engine.ts";

// The computer player. Always pass it viewFor(game, seat), never the full
// game, so it can only reason about cards a person in its seat could see.

const points = (lines: { pts: number }[]) => lines.reduce((t, l) => t + l.pts, 0);

const unseenBy = (g: Game, seat: Seat): Card[] => {
  const seen = new Set([...g.hands[seat], ...g.kept[seat], ...g.pile.map((p) => p.card), g.starter]);
  return Array.from({ length: 52 }, (_, i) => i).filter((c) => !seen.has(c));
};

/** Keep the four that do best on average, counting what goes in the crib. */
function chooseDiscard(g: Game, seat: Seat): Card[] {
  const hand = g.hands[seat];
  const rest = unseenBy(g, seat);
  // The same sample cribs are used for every option, so options compare fairly.
  const samples = Array.from({ length: 150 }, () => {
    const pool = [...rest];
    return [0, 1, 2].map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  });
  let best: Card[] = [];
  let bestValue = -Infinity;
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      const out = [hand[i], hand[j]];
      const keep = hand.filter((c) => !out.includes(c));
      const handValue = rest.reduce((t, s) => t + points(scoreHand(keep, s, false)), 0) / rest.length;
      const cribValue = samples.reduce((t, [a, b, s]) => t + points(scoreHand([...out, a, b], s, true)), 0) / samples.length;
      const value = handValue + (g.dealer === seat ? cribValue : -cribValue);
      if (value > bestValue) {
        bestValue = value;
        best = out;
      }
    }
  }
  return best;
}

/** Take points now, less what the reply is likely to be worth. */
function choosePlay(g: Game, seat: Seat): Card {
  const series = currentSeries(g);
  const rest = unseenBy(g, seat);
  const theirCards = g.hands[other(seat)].length;
  let best = -1;
  let bestValue = -Infinity;
  for (const card of g.hands[seat].filter((c) => canPlay(g, seat, c))) {
    const after = [...series, card];
    const count = seriesCount(after);
    let value = points(scorePlay(after));
    if (count < 31 && theirCards) {
      const replies = rest.filter((c) => count + valueOf(c) <= 31);
      const total = replies.reduce((t, c) => t + points(scorePlay([...after, c])), 0);
      value -= (total / rest.length) * Math.min(theirCards, 3);
    }
    // Otherwise shed high cards first: low ones are worth more near 31.
    value += valueOf(card) * 0.03 + rankOf(card) * 0.001;
    if (value > bestValue) {
      bestValue = value;
      best = card;
    }
  }
  return best;
}

export function chooseAction(g: Game, seat: Seat): Action | null {
  if (!actors(g).includes(seat)) return null;
  switch (g.phase) {
    case "cut":
      return { type: g.cuts[0] !== null && g.cuts[1] !== null ? "deal" : "cut" };
    case "discard":
      return { type: "discard", cards: chooseDiscard(g, seat) };
    case "play":
      return { type: "play", card: choosePlay(g, seat) };
    default: {
      const worth = (h: ShownHand) => scoreHand(h.cards, g.starter!, h.crib);
      const checking = toCall(g);
      if (checking) return { type: "call", pts: Math.max(0, points(worth(checking)) - checking.claim!) };
      const h = toCount(g);
      if (!h) return { type: "ready" };
      const lines = worth(h);
      // Muggins would be pointless against a perfect counter, so it slips sometimes.
      if (g.manual && g.muggins && lines.length > 1 && Math.random() < 0.25) lines.pop();
      return { type: "count", pts: points(lines) };
    }
  }
}
