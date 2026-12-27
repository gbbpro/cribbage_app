// Two-player cribbage to 121. Pure state in, state out: the server runs this
// for two-phone games and the browser runs it for pass-and-play.

export type Seat = 0 | 1;
/** 0-51. rank = card % 13 (0 = ace), suit = floor(card / 13). -1 = face down. */
export type Card = number;
export const HIDDEN: Card = -1;
export const WIN = 121;

export const PEG_COLORS = ["red", "blue", "green", "gold", "orange", "purple", "white", "black"] as const;
export type PegColor = (typeof PEG_COLORS)[number];

export type Phase = "cut" | "discard" | "play" | "show" | "over";
export type ScoreLine = { label: string; pts: number };
export type LogEntry = { id: number; seat: Seat; text: string; pts: number };
export type ShownHand = {
  seat: Seat;
  crib: boolean;
  cards: Card[];
  lines: ScoreLine[];
  pts: number;
  /** False when the game was already won before this hand was counted. */
  counted: boolean;
  /** Counting by hand: what the player said, or null until they say it. */
  claim?: number | null;
  /** Muggins: points the opponent says were missed, or null until they decide. */
  call?: number | null;
};

export type Game = {
  names: [string, string];
  wins: [number, number];
  scores: [number, number];
  /** Where each player's trailing peg sits. */
  back: [number, number];
  phase: Phase;
  dealer: Seat;
  cuts: [Card | null, Card | null];
  deck: Card[];
  hands: [Card[], Card[]];
  kept: [Card[], Card[]];
  crib: Card[];
  starter: Card | null;
  pile: { seat: Seat; card: Card }[];
  /** Index in pile where the current count to 31 began. */
  seriesStart: number;
  turn: Seat;
  ready: [boolean, boolean];
  shown: ShownHand[];
  winner: Seat | null;
  log: LogEntry[];
  nextLogId: number;
  /** Players count their own hands. Missing on games saved before this existed. */
  manual?: boolean;
  /** With manual on, the opponent can claim points a player missed. */
  muggins?: boolean;
  /** Each player's peg color. Missing on older games. */
  pegs?: [PegColor, PegColor];
};

export type Action =
  | { type: "cut" }
  | { type: "deal" }
  | { type: "discard"; cards: Card[] }
  | { type: "play"; card: Card }
  | { type: "ready" }
  | { type: "count"; pts: number }
  | { type: "call"; pts: number }
  | { type: "manual" | "muggins"; on: boolean }
  | { type: "pegs"; seat: Seat; color: PegColor };

export class RuleError extends Error {}

export const rankOf = (c: Card) => c % 13;
export const suitOf = (c: Card) => Math.floor(c / 13);
export const valueOf = (c: Card) => Math.min(rankOf(c) + 1, 10);
export const other = (s: Seat): Seat => (s === 0 ? 1 : 0);
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["♠", "♥", "♦", "♣"];
const SUIT_NAMES = ["spades", "hearts", "diamonds", "clubs"];
const RANK_NAMES = ["ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "jack", "queen", "king"];
export const rankLabel = (c: Card) => RANKS[rankOf(c)];
export const suitLabel = (c: Card) => SUITS[suitOf(c)];
export const cardLabel = (c: Card) => rankLabel(c) + suitLabel(c);
export const cardName = (c: Card) => `${RANK_NAMES[rankOf(c)]} of ${SUIT_NAMES[suitOf(c)]}`;

/** Unbiased integer in [0, n) from the platform's secure generator. */
export function randomInt(n: number): number {
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}

export function shuffledDeck(): Card[] {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = randomInt(i + 1);
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

// ---------- scoring ----------

/** Points for the last card laid in a run of play, and what earned them. */
export function scorePlay(series: Card[]): ScoreLine[] {
  const lines: ScoreLine[] = [];
  const count = seriesCount(series);
  if (count === 15) lines.push({ label: "fifteen", pts: 2 });
  if (count === 31) lines.push({ label: "thirty-one", pts: 2 });

  const last = rankOf(series[series.length - 1]);
  let same = 1;
  while (same < series.length && rankOf(series[series.length - 1 - same]) === last) same++;
  if (same === 2) lines.push({ label: "a pair", pts: 2 });
  if (same === 3) lines.push({ label: "three of a kind", pts: 6 });
  if (same === 4) lines.push({ label: "four of a kind", pts: 12 });

  for (let n = series.length; n >= 3; n--) {
    const ranks = series.slice(-n).map(rankOf);
    if (new Set(ranks).size === n && Math.max(...ranks) - Math.min(...ranks) === n - 1) {
      lines.push({ label: `a run of ${n}`, pts: n });
      break;
    }
  }
  return lines;
}

export const seriesCount = (series: Card[]) => series.reduce((t, c) => t + valueOf(c), 0);

/** Count a four-card hand (or crib) with the starter. */
export function scoreHand(hand: Card[], starter: Card, isCrib: boolean): ScoreLine[] {
  const lines: ScoreLine[] = [];
  const all = [...hand, starter];

  let fifteens = 0;
  for (let mask = 1; mask < 32; mask++) {
    let sum = 0;
    for (let i = 0; i < 5; i++) if (mask & (1 << i)) sum += valueOf(all[i]);
    if (sum === 15) fifteens++;
  }
  if (fifteens) lines.push({ label: fifteens === 1 ? "Fifteen" : `${fifteens} fifteens`, pts: fifteens * 2 });

  const tally = new Array<number>(13).fill(0);
  for (const c of all) tally[rankOf(c)]++;

  const pairs = tally.reduce((t, n) => t + (n * (n - 1)) / 2, 0);
  if (pairs) lines.push({ label: pairs === 1 ? "Pair" : `${pairs} pairs`, pts: pairs * 2 });

  for (let r = 0; r < 13; ) {
    let len = 0;
    let ways = 1;
    while (r + len < 13 && tally[r + len] > 0) ways *= tally[r + len++];
    if (len >= 3) lines.push({ label: ways === 1 ? `Run of ${len}` : `${ways} runs of ${len}`, pts: len * ways });
    r += len + 1;
  }

  const suit = suitOf(hand[0]);
  if (hand.every((c) => suitOf(c) === suit)) {
    if (suitOf(starter) === suit) lines.push({ label: "Flush", pts: 5 });
    else if (!isCrib) lines.push({ label: "Flush", pts: 4 });
  }

  if (hand.some((c) => rankOf(c) === 10 && suitOf(c) === suitOf(starter))) lines.push({ label: "Nobs", pts: 1 });
  return lines;
}

const total = (lines: ScoreLine[]) => lines.reduce((t, l) => t + l.pts, 0);
const listWords = (w: string[]) => (w.length < 2 ? w.join("") : `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}`);

// ---------- game flow ----------

export function newGame(names: [string, string]): Game {
  return {
    names,
    wins: [0, 0],
    scores: [0, 0],
    back: [-1, -1],
    phase: "cut",
    dealer: 0,
    cuts: [null, null],
    deck: shuffledDeck(),
    hands: [[], []],
    kept: [[], []],
    crib: [],
    starter: null,
    pile: [],
    seriesStart: 0,
    turn: 0,
    ready: [false, false],
    shown: [],
    winner: null,
    log: [],
    nextLogId: 1,
  };
}

function note(g: Game, seat: Seat, text: string, pts = 0) {
  g.log = [...g.log, { id: g.nextLogId++, seat, text, pts }].slice(-8);
}

function peg(g: Game, seat: Seat, pts: number) {
  if (g.winner !== null || pts <= 0) return;
  g.back[seat] = g.scores[seat];
  g.scores[seat] = Math.min(WIN, g.scores[seat] + pts);
  if (g.scores[seat] === WIN) {
    g.winner = seat;
    g.wins[seat]++;
    g.phase = "over";
    g.ready = [false, false];
  }
}

function deal(g: Game) {
  const deck = shuffledDeck();
  const byRank = (a: Card, b: Card) => rankOf(a) - rankOf(b) || a - b;
  g.hands = [deck.splice(0, 6).sort(byRank), deck.splice(0, 6).sort(byRank)];
  g.deck = deck;
  g.kept = [[], []];
  g.crib = [];
  g.starter = null;
  g.pile = [];
  g.seriesStart = 0;
  g.shown = [];
  g.ready = [false, false];
  g.log = [];
  g.turn = other(g.dealer);
  g.phase = "discard";
}

export const currentSeries = (g: Game): Card[] => g.pile.slice(g.seriesStart).map((p) => p.card);

export const canPlay = (g: Game, seat: Seat, card?: Card) => {
  const room = 31 - seriesCount(currentSeries(g));
  return card === undefined ? g.hands[seat].some((c) => valueOf(c) <= room) : valueOf(card) <= room;
};

function turnUpStarter(g: Game) {
  g.starter = g.deck[randomInt(g.deck.length)];
  g.kept = [[...g.hands[0]], [...g.hands[1]]];
  g.phase = "play";
  g.turn = other(g.dealer);
  if (rankOf(g.starter) === 10) {
    note(g, g.dealer, "turned up a jack", 2);
    peg(g, g.dealer, 2);
  }
}

function playCard(g: Game, seat: Seat, card: Card) {
  if (g.turn !== seat) throw new RuleError("It's not your turn.");
  if (!g.hands[seat].includes(card)) throw new RuleError("You don't have that card.");
  if (!canPlay(g, seat, card)) throw new RuleError("That would go over 31.");

  g.hands[seat] = g.hands[seat].filter((c) => c !== card);
  g.pile.push({ seat, card });
  const series = currentSeries(g);
  const count = seriesCount(series);
  const lines = scorePlay(series);
  if (lines.length) {
    note(g, seat, listWords(lines.map((l) => l.label)), total(lines));
    peg(g, seat, total(lines));
    if (g.winner !== null) return;
  }

  const opp = other(seat);
  const cardsLeft = g.hands[0].length + g.hands[1].length;
  const startNewCount = () => {
    g.seriesStart = g.pile.length;
    g.turn = g.hands[opp].length ? opp : seat;
  };

  if (cardsLeft === 0) {
    if (count !== 31) {
      note(g, seat, "last card", 1);
      peg(g, seat, 1);
    }
    if (g.winner === null) showHands(g);
  } else if (count === 31) {
    startNewCount();
  } else if (canPlay(g, opp)) {
    g.turn = opp;
  } else if (canPlay(g, seat)) {
    if (g.hands[opp].length) note(g, opp, `said go at ${count}`);
    g.turn = seat;
  } else {
    note(g, seat, `go at ${count}`, 1);
    peg(g, seat, 1);
    if (g.winner === null) startNewCount();
  }
}

/** Non-dealer counts first, then dealer, then crib. First to 121 stops it. */
function showHands(g: Game) {
  const starter = g.starter!;
  g.phase = "show";
  g.ready = [false, false];
  const pone = other(g.dealer);
  const order: [Seat, boolean][] = [[pone, false], [g.dealer, false], [g.dealer, true]];
  for (const [seat, crib] of order) {
    const cards = crib ? g.crib : g.kept[seat];
    const lines = scoreHand(cards, starter, crib);
    if (g.manual) {
      g.shown.push({ seat, crib, cards: [...cards], lines, pts: total(lines), counted: false, claim: null });
      continue;
    }
    const counted = g.winner === null;
    g.shown.push({ seat, crib, cards: [...cards], lines, pts: total(lines), counted });
    peg(g, seat, total(lines));
  }
}

export const pegsOf = (g: Game): [PegColor, PegColor] => g.pegs ?? ["red", "blue"];

/** The counted hand the opponent is checking for missed points, if any. */
export const toCall = (g: Game): ShownHand | undefined => (g.phase === "show" ? g.shown.find((h) => h.call === null) : undefined);

/** The hand waiting for its owner to count it, if any. */
export const toCount = (g: Game): ShownHand | undefined =>
  g.phase === "show" && !toCall(g) ? g.shown.find((h) => h.claim === null) : undefined;

/** Points actually pegged: missed points are lost, extra ones don't count. */
export const pegged = (h: ShownHand) => Math.min(h.pts, h.claim ?? h.pts);

/** Points the opponent took by calling muggins. */
export const taken = (h: ShownHand) => Math.min(h.call ?? 0, h.pts - pegged(h));

/** Seats that can act now. */
export function actors(g: Game): Seat[] {
  switch (g.phase) {
    case "cut":
      if (g.cuts[0] !== null && g.cuts[1] !== null) return [g.dealer];
      return ([0, 1] as Seat[]).filter((s) => g.cuts[s] === null);
    case "discard":
      return ([other(g.dealer), g.dealer] as Seat[]).filter((s) => g.hands[s].length === 6);
    case "play":
      return [g.turn];
    default: {
      const checking = toCall(g);
      if (checking) return [other(checking.seat)];
      const next = toCount(g);
      return next ? [next.seat] : ([0, 1] as Seat[]).filter((s) => !g.ready[s]);
    }
  }
}

export function applyAction(prev: Game, seat: Seat, action: Action): Game {
  const g = structuredClone(prev);
  // A shared setting, so either player can change it at any time. It applies
  // from the next time hands are counted.
  if (action.type === "manual" || action.type === "muggins") {
    if (typeof action.on !== "boolean") throw new RuleError("You can't do that right now.");
    const what = action.type === "manual" ? "counting by hand" : "muggins";
    if (action.on !== !!g[action.type]) note(g, seat, `turned ${action.on ? "on" : "off"} ${what}`);
    g[action.type] = action.on;
    return g;
  }
  if (action.type === "pegs") {
    const { seat: whose, color } = action;
    if ((whose !== 0 && whose !== 1) || !PEG_COLORS.includes(color)) throw new RuleError("Pick a peg color.");
    const pegs = pegsOf(g);
    if (pegs[other(whose)] === color) throw new RuleError(`${g.names[other(whose)]} already has that color.`);
    pegs[whose] = color;
    g.pegs = pegs;
    return g;
  }
  if (!actors(g).includes(seat)) throw new RuleError("It's not your turn.");
  const bothCut = g.cuts[0] !== null && g.cuts[1] !== null;

  if (action.type === "cut" && g.phase === "cut" && !bothCut) {
    const [card] = g.deck.splice(randomInt(g.deck.length), 1);
    g.cuts[seat] = card;
    const [a, b] = g.cuts;
    if (a !== null && b !== null) {
      if (rankOf(a) === rankOf(b)) {
        note(g, seat, `both cut ${rankLabel(a)}. Cut again`);
        g.cuts = [null, null];
        g.deck = shuffledDeck();
      } else {
        g.dealer = rankOf(a) < rankOf(b) ? 0 : 1;
      }
    }
  } else if (action.type === "deal" && g.phase === "cut" && bothCut) {
    deal(g);
  } else if (action.type === "discard" && g.phase === "discard") {
    const cards = action.cards;
    if (!Array.isArray(cards) || cards.length !== 2 || cards[0] === cards[1] || !cards.every((c) => g.hands[seat].includes(c)))
      throw new RuleError("Pick two cards for the crib.");
    g.hands[seat] = g.hands[seat].filter((c) => !cards.includes(c));
    g.crib.push(...cards);
    if (g.crib.length === 4) turnUpStarter(g);
  } else if (action.type === "play" && g.phase === "play") {
    playCard(g, seat, action.card);
  } else if (action.type === "count" && toCount(g)) {
    const { pts } = action;
    if (!Number.isInteger(pts) || pts < 0 || pts > 29) throw new RuleError("A hand is worth 0 to 29.");
    const h = toCount(g)!;
    h.claim = pts;
    h.counted = true;
    peg(g, seat, pegged(h));
    // Asked even when nothing was missed, so being asked gives nothing away.
    if (g.manual && g.muggins && g.winner === null && pts <= h.pts) h.call = null;
  } else if (action.type === "call" && toCall(g)) {
    const { pts } = action;
    if (!Number.isInteger(pts) || pts < 0 || pts > 29) throw new RuleError("A hand is worth 0 to 29.");
    const h = toCall(g)!;
    h.call = pts;
    peg(g, seat, taken(h));
  } else if (action.type === "ready" && !toCount(g) && !toCall(g) && (g.phase === "show" || g.phase === "over")) {
    g.ready[seat] = true;
    if (g.ready[0] && g.ready[1]) {
      if (g.phase === "over") {
        // Loser deals first in the next game.
        g.dealer = other(g.winner!);
        g.scores = [0, 0];
        g.back = [-1, -1];
        g.winner = null;
      } else {
        g.dealer = other(g.dealer);
      }
      deal(g);
    }
  } else {
    throw new RuleError("You can't do that right now.");
  }
  return g;
}

/** What one player is allowed to see. */
export function viewFor(g: Game, seat: Seat): Game {
  const v = structuredClone(g);
  const opp = other(seat);
  const hide = (cards: Card[]) => cards.map(() => HIDDEN);
  v.deck = [];
  v.hands[opp] = hide(v.hands[opp]);
  v.kept[opp] = hide(v.kept[opp]);
  v.crib = hide(v.crib);
  // Don't give away the answer, or turn the crib over, before it's counted.
  const next = toCount(v);
  if (v.phase === "show")
    for (const h of v.shown) {
      if (h.claim === null) {
        h.lines = [];
        h.pts = 0;
        if (h !== next && h.crib) h.cards = hide(h.cards);
      } else if (h.call === null) {
        h.lines = [];
        h.pts = h.claim!;
      }
    }
  return v;
}
