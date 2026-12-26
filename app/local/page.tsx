"use client";
import { useEffect, useState } from "react";
import { actors, applyAction, newGame, type Action, type Game } from "@/lib/engine";
import { device } from "@/lib/device";
import Footer from "@/components/Footer";
import Table from "@/components/Table";

export default function Local() {
  const [game, setGame] = useState<Game | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [names, setNames] = useState(["", ""]);
  const [shownTo, setShownTo] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = device.local<Game>();
    setGame(saved);
    setNames(saved ? [...saved.names] : [device.name(), ""]);
    setLoaded(true);
  }, []);

  const save = (g: Game) => {
    setGame(g);
    device.setLocal(g);
  };

  if (!loaded) return null;

  if (!game) {
    return (
      <main className="home">
        <h1>One phone</h1>
        <p>Pass it back and forth. Your cards stay covered until you tap.</p>
        <form
          className="block"
          onSubmit={(e) => {
            e.preventDefault();
            const [a, b] = names.map((n) => n.trim());
            if (!a || !b) return setError("Enter both names.");
            if (!device.name()) device.setName(a);
            setError(null);
            save(newGame([a, b]));
          }}
        >
          {[0, 1].map((i) => (
            <label key={i}>
              {i ? "Second player" : "First player"}
              <input value={names[i]} maxLength={14} autoComplete="off" onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))} />
            </label>
          ))}
          <button className="primary">Start game</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <a className="quiet" href="/">Back</a>
      </main>
    );
  }

  const me = actors(game)[0];
  const act = (a: Action) => {
    try {
      let next = applyAction(game, me, a);
      // One tap is enough for both people when they share a screen.
      if (a.type === "ready") {
        next = applyAction(next, actors(next)[0], a);
        setShownTo(null);
      }
      if (a.type === "deal") setShownTo(null);
      setError(null);
      save(next);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <>
      <Table game={game} me={me} act={act} error={error} shared covered={shownTo !== me} onUncover={() => setShownTo(me)} />
      <Footer game={game} act={act}>
        <button
          type="button"
          onClick={() => {
            if (!confirm("Start over? This clears the score and games won.")) return;
            device.setLocal(null);
            setShownTo(null);
            setGame(null);
          }}
        >
          Start over
        </button>
      </Footer>
    </>
  );
}
