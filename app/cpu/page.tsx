"use client";
import { useEffect, useState } from "react";
import { applyAction, newGame, toCall, toCount, viewFor, type Action, type Game } from "@/lib/engine";
import { chooseAction } from "@/lib/cpu";
import { device } from "@/lib/device";
import Footer from "@/components/Footer";
import Table from "@/components/Table";

const ME = 0;
const CPU = 1;

export default function Cpu() {
  const [game, setGame] = useState<Game | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = () => newGame([device.name() || "Player", "Computer"]);
  const save = (g: Game) => {
    setGame(g);
    device.setCpu(g);
  };

  useEffect(() => setGame(device.cpu<Game>() ?? start()), []);

  useEffect(() => {
    if (!game) return;
    const counting = (game.phase === "show" || game.phase === "over") && !toCount(game) && !toCall(game);
    // Let the person go first when cutting, and read the count at their own pace.
    if (counting && !game.ready[ME]) return;
    if (game.phase === "cut" && game.cuts[ME] === null) return;
    const action = chooseAction(viewFor(game, CPU), CPU);
    if (!action) return;
    const timer = setTimeout(() => save(applyAction(game, CPU, action)), counting ? 0 : action.type === "deal" ? 1800 : 1000);
    return () => clearTimeout(timer);
  }, [game]);

  if (!game) return null;

  const act = (a: Action) => {
    try {
      setError(null);
      save(applyAction(game, ME, a));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <>
      <Table game={viewFor(game, ME)} me={ME} act={act} error={error} />
      <Footer game={game} act={act}>
        <button type="button" onClick={() => confirm("Start over? This clears the score and games won.") && save({ ...start(), manual: game.manual, muggins: game.muggins, pegs: game.pegs })}>
          Start over
        </button>
      </Footer>
    </>
  );
}
