import { test } from "node:test";
import assert from "node:assert/strict";
import { actors, applyAction, canPlay, HIDDEN, newGame, other, pegsOf, randomInt, RuleError, scoreHand, scorePlay, viewFor, type Card, type Game, type Seat } from "../lib/engine.ts";

const c = (s: string): Card => {
  const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  return "SHDC".indexOf(s.slice(-1)) * 13 + ranks.indexOf(s.slice(0, -1));
};
const cs = (s: string) => s.split(" ").map(c);
const hand = (h: string, starter: string, crib = false) => scoreHand(cs(h), c(starter), crib).reduce((t, l) => t + l.pts, 0);
const play = (s: string) => scorePlay(cs(s)).reduce((t, l) => t + l.pts, 0);

/** A game in the play phase with chosen hands. Seat 1 deals, seat 0 leads. */
function rig(h0: string, h1: string, extra: Partial<Game> = {}): Game {
  const g = newGame(["A", "B"]);
  const hands: [Card[], Card[]] = [h0 ? cs(h0) : [], h1 ? cs(h1) : []];
  return { ...g, phase: "play", dealer: 1, turn: 0, hands, kept: [cs("2S 4H 6D 8C"), cs("2H 4D 6C 8S")], crib: cs("10S QH KD KC"), starter: c("9H"), ...extra };
}

test("counts hands", () => {
  assert.equal(hand("5S 5H 5D JC", "5C"), 29);
  assert.equal(hand("5S 5H 5D 5C", "JC"), 28);
  assert.equal(hand("4S 5H 6D 6C", "5C"), 24);
  assert.equal(hand("7S 8H 8D 9C", "9S"), 20);
  assert.equal(hand("AS 2H 3D 4C", "5S"), 7);
  assert.equal(hand("2S 4H 6D 8C", "KS"), 0);
  assert.equal(hand("QS KS AH 2H", "3D"), 7);
});

test("runs do not wrap around the ace", () => {
  assert.ok(!scoreHand(cs("QS KH AD 7C"), c("9S"), false).some((l) => l.label.includes("un")));
});

test("flush needs all five in the crib", () => {
  assert.equal(hand("2S 4S 6S 8S", "KH"), 4);
  assert.equal(hand("2S 4S 6S 8S", "KH", true), 0);
  assert.equal(hand("2S 4S 6S 8S", "KS", true), 5);
});

test("scores the play", () => {
  assert.equal(play("7S 8H"), 2);
  assert.equal(play("7S 7H"), 2);
  assert.equal(play("7S 7H 7D"), 6);
  assert.equal(play("4S 4H 4D 4C"), 12);
  assert.equal(play("5S 5H 5D"), 8);
  assert.equal(play("4S 6H 5D"), 5);
  assert.equal(play("3S 2H 5D 4C"), 4);
  assert.equal(play("4S 5H 5D 6C"), 0);
  assert.equal(play("10S KH AD 10D"), 2);
});

test("31 scores two and the other player leads", () => {
  const g = applyAction(rig("AS 9S", "9D", { pile: [{ seat: 0, card: c("KS") }, { seat: 1, card: c("QS") }, { seat: 1, card: c("10D") }] }), 0, { type: "play", card: c("AS") });
  assert.deepEqual(g.scores, [2, 0]);
  assert.equal(g.turn, 1);
  assert.equal(g.seriesStart, 4);
});

test("a player keeps going after the other says go, then takes one", () => {
  const start = rig("KH 2S AH", "KD", { pile: [{ seat: 1, card: c("QS") }, { seat: 1, card: c("8D") }] });
  let g = applyAction(start, 0, { type: "play", card: c("KH") }); // 28
  assert.equal(g.turn, 0);
  assert.throws(() => applyAction(g, 1, { type: "play", card: c("KD") }), RuleError);
  g = applyAction(g, 0, { type: "play", card: c("2S") }); // 30, ace still fits
  assert.equal(g.turn, 0);
  g = applyAction(g, 0, { type: "play", card: c("AH") }); // 31
  assert.deepEqual(g.scores, [2, 0]);
  assert.equal(g.turn, 1);
});

test("go pays one when neither can play", () => {
  const g = applyAction(rig("KH 9S", "KD", { pile: [{ seat: 1, card: c("QS") }, { seat: 1, card: c("7D") }] }), 0, { type: "play", card: c("KH") });
  assert.deepEqual(g.scores, [1, 0]);
  assert.equal(g.turn, 1);
});

test("cannot go over 31", () => {
  const g = rig("KH AS", "KD", { pile: [{ seat: 1, card: c("QS") }, { seat: 0, card: c("JD") }, { seat: 1, card: c("5D") }] });
  assert.throws(() => applyAction(g, 0, { type: "play", card: c("KH") }), /over 31/);
});

test("last card pays one, then hands are counted", () => {
  const g = applyAction(rig("3S", ""), 0, { type: "play", card: c("3S") });
  assert.equal(g.phase, "show");
  assert.equal(g.shown.length, 3);
  assert.equal(g.scores[0], 1 + g.shown[0].pts);
  assert.equal(g.scores[1], g.shown[1].pts + g.shown[2].pts);
});

test("non-dealer counting out first wins even if dealer would also reach 121", () => {
  const g = applyAction(rig("3S", "", { scores: [119, 120], kept: [cs("7S 8H 2D 4C"), cs("5S 5H 5D JC")] }), 0, { type: "play", card: c("3S") });
  assert.equal(g.winner, 0);
  assert.deepEqual(g.scores, [121, 120]);
  assert.deepEqual(g.shown.map((s) => s.counted), [true, false, false]);
});

test("a view never leaks the other hand, the crib or the deck", () => {
  let g = newGame(["A", "B"]);
  g = applyAction({ ...g, cuts: [c("AS"), c("KS")], dealer: 0 }, 0, { type: "deal" });
  g = applyAction(g, 1, { type: "discard", cards: g.hands[1].slice(0, 2) });
  const v = viewFor(g, 0);
  assert.deepEqual(v.hands[0], g.hands[0]);
  assert.ok([...v.hands[1], ...v.crib, ...v.kept[1]].every((x) => x === HIDDEN));
  assert.equal(v.deck.length, 0);
});

test("rejects malformed actions", () => {
  const g = applyAction({ ...newGame(["A", "B"]), cuts: [c("AS"), c("KS")], dealer: 0 }, 0, { type: "deal" });
  const x = g.hands[0][0];
  for (const cards of [[x, x], [x], [x, g.hands[1][0]], undefined as never]) assert.throws(() => applyAction(g, 0, { type: "discard", cards }), RuleError);
  assert.throws(() => applyAction(g, 0, { type: "play", card: x }), RuleError);
  assert.throws(() => applyAction(g, 0, { type: "nope" } as never), RuleError);
});

test("500 random games finish and stay consistent", () => {
  for (let n = 0; n < 500; n++) {
    let g = newGame(["A", "B"]);
    let steps = 0;
    while (g.phase !== "over") {
      assert.ok(++steps < 3000);
      const who = actors(g);
      const seat = who[randomInt(who.length)];
      const before: [number, number] = [...g.scores];
      if (g.phase === "cut") g = applyAction(g, seat, { type: g.cuts[0] !== null && g.cuts[1] !== null ? "deal" : "cut" });
      else if (g.phase === "discard") g = applyAction(g, seat, { type: "discard", cards: g.hands[seat].slice(0, 2) });
      else if (g.phase === "show") g = applyAction(g, seat, { type: "ready" });
      else {
        const legal = g.hands[seat].filter((x) => canPlay(g, seat, x));
        assert.ok(legal.length, "the player to act always has a legal card");
        g = applyAction(g, seat, { type: "play", card: legal[randomInt(legal.length)] });
      }
      assert.ok(g.scores[0] >= before[0] && g.scores[1] >= before[1]);
      if (g.phase === "play") {
        const seen = [...g.hands[0], ...g.hands[1], ...g.pile.map((p) => p.card), ...g.crib, g.starter];
        assert.equal(new Set(seen).size, 13);
      }
    }
    const w = g.winner!;
    assert.equal(g.scores[w], 121);
    assert.ok(g.scores[other(w)] < 121);
    g = applyAction(applyAction(g, 0, { type: "ready" }), 1, { type: "ready" });
    assert.equal(g.phase, "discard");
    assert.equal(g.dealer, other(w) as Seat);
    assert.deepEqual(g.scores, [0, 0]);
  }
});

const manualGame = (extra: Partial<Game> = {}) =>
  applyAction(rig("3S", "", { manual: true, kept: [cs("7S 8H 2D 4C"), cs("5S 5H 5D JC")], ...extra }), 0, { type: "play", card: c("3S") });

test("counting by hand goes in order, and pegs no more than the hand is worth", () => {
  let g = manualGame(); // last card pegs 1
  assert.deepEqual(actors(g), [0]);
  assert.throws(() => applyAction(g, 1, { type: "count", pts: 1 }), RuleError);
  assert.throws(() => applyAction(g, 0, { type: "ready" }), RuleError);
  for (const pts of [-1, 30, 1.5, "4" as never]) assert.throws(() => applyAction(g, 0, { type: "count", pts }), RuleError);
  assert.ok(g.shown[0].pts > 2);
  g = applyAction(g, 0, { type: "count", pts: 2 });
  assert.equal(g.scores[0], 3, "missed points are lost");
  g = applyAction(g, 1, { type: "count", pts: 29 });
  assert.equal(g.scores[1], g.shown[1].pts, "extra points don't count");
  assert.deepEqual(actors(g), [1]);
  g = applyAction(g, 1, { type: "count", pts: 0 });
  assert.deepEqual(actors(g), [0, 1]);
  assert.throws(() => applyAction(g, 1, { type: "count", pts: 0 }), RuleError);
});

test("counting by hand never sends the answer or the crib early", () => {
  const v = viewFor(manualGame(), 0);
  assert.ok(v.shown.every((h) => h.pts === 0 && h.lines.length === 0));
  assert.ok(v.shown[2].cards.every((x) => x === HIDDEN));
  assert.ok(v.shown[0].cards.every((x) => x !== HIDDEN));
});

test("counting out by hand ends the game before the dealer counts", () => {
  const g = applyAction(manualGame({ scores: [118, 120] }), 0, { type: "count", pts: 2 });
  assert.equal(g.winner, 0);
  assert.equal(g.phase, "over");
  assert.deepEqual(g.scores, [121, 120]);
});

test("either player can switch counting at any time", () => {
  const g = applyAction(rig("3S 4S", "5S"), 1, { type: "manual", on: true });
  assert.equal(g.manual, true);
  assert.equal(g.turn, 0);
  assert.throws(() => applyAction(g, 0, { type: "manual", on: 1 } as never), RuleError);
});

test("muggins: the opponent takes missed points, and nothing is revealed first", () => {
  let g = manualGame({ muggins: true }); // last card pegs 1 for seat 0
  const worth = g.shown[0].pts;
  g = applyAction(g, 0, { type: "count", pts: worth - 2 });
  assert.deepEqual(actors(g), [1]);
  for (const seat of [0, 1] as Seat[]) {
    const v = viewFor(g, seat);
    assert.equal(v.shown[0].pts, worth - 2);
    assert.deepEqual(v.shown[0].lines, []);
    assert.ok(v.shown[2].cards.every((x) => x === HIDDEN));
  }
  assert.throws(() => applyAction(g, 1, { type: "count", pts: 0 }), RuleError);
  assert.throws(() => applyAction(g, 1, { type: "ready" }), RuleError);
  g = applyAction(g, 1, { type: "call", pts: 5 });
  assert.deepEqual(g.scores, [1 + worth - 2, 2], "only what was really missed");
  assert.equal(viewFor(g, 0).shown[0].pts, worth);
  assert.deepEqual(actors(g), [1]);
  assert.throws(() => applyAction(g, 0, { type: "call", pts: 1 }), RuleError);
});

test("muggins asks after a perfect count but not after counting too many", () => {
  const g = manualGame({ muggins: true });
  assert.equal(applyAction(g, 0, { type: "count", pts: g.shown[0].pts }).shown[0].call, null);
  assert.equal(applyAction(g, 0, { type: "count", pts: 29 }).shown[0].call, undefined);
});

test("muggins can win the game", () => {
  let g = manualGame({ muggins: true, scores: [0, 119] });
  g = applyAction(applyAction(g, 0, { type: "count", pts: 0 }), 1, { type: "call", pts: 2 });
  assert.equal(g.winner, 1);
  assert.equal(g.phase, "over");
});

test("muggins does nothing unless players count their own", () => {
  assert.ok(rig("3S", "", { muggins: true }) && applyAction(rig("3S", "", { muggins: true }), 0, { type: "play", card: c("3S") }).shown.every((h) => h.counted && h.call === undefined));
});

test("peg colors can change any time, but not to the same color", () => {
  let g = rig("3S 4S", "5S");
  assert.deepEqual(pegsOf(g), ["red", "blue"]);
  g = applyAction(g, 1, { type: "pegs", seat: 1, color: "gold" });
  assert.deepEqual(pegsOf(g), ["red", "gold"]);
  assert.equal(g.turn, 0);
  assert.throws(() => applyAction(g, 0, { type: "pegs", seat: 0, color: "gold" }), /already has/);
  for (const bad of [{ seat: 2, color: "red" }, { seat: 0, color: "url(x)" }]) assert.throws(() => applyAction(g, 0, { type: "pegs", ...bad } as never), RuleError);
});
