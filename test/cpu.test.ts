import { test } from "node:test";
import assert from "node:assert/strict";
import { actors, applyAction, canPlay, newGame, randomInt, viewFor, type Action, type Game } from "../lib/engine.ts";
import { chooseAction } from "../lib/cpu.ts";

const randomAction = (g: Game): Action => {
  if (g.phase === "discard") return { type: "discard", cards: g.hands[0].slice(0, 2) };
  if (g.phase !== "play") return chooseAction(viewFor(g, 0), 0)!;
  const legal = g.hands[0].filter((c) => canPlay(g, 0, c));
  return { type: "play", card: legal[randomInt(legal.length)] };
};

test("the computer finishes games using only its own view, and beats careless play", () => {
  const games = 60;
  let wins = 0;
  for (let n = 0; n < games; n++) {
    let g: Game = { ...newGame(["Careless", "Computer"]), manual: n % 2 === 0, muggins: n % 4 === 0 };
    while (g.phase !== "over") {
      const seat = actors(g)[0];
      g = applyAction(g, seat, seat === 1 ? chooseAction(viewFor(g, 1), 1)! : randomAction(g));
    }
    wins += g.wins[1];
  }
  assert.ok(wins > games * 0.75, `won ${wins} of ${games}`);
});

test("the computer waits for its turn", () => {
  const g = newGame(["A", "B"]);
  assert.equal(chooseAction({ ...g, phase: "play", turn: 0 }, 1), null);
});
