"use client";
import { useEffect, useState } from "react";
import type { Action, Game } from "@/lib/engine";
import Settings from "./Settings";

type Props = { game: Game; act: (a: Action) => void; busy?: boolean; children: React.ReactNode };

export default function Footer({ game, act, busy, children }: Props) {
  // Show the change at once, then go back to the game's own value when the
  // server has answered (or the request failed).
  const [wanted, setWanted] = useState<boolean | null>(null);
  useEffect(() => {
    if (!busy) setWanted(null);
  }, [busy, game.manual]);

  return (
    <nav className="footer">
      <a href="/">Home</a>
      <Settings />
      <label className="switch">
        Count our own
        <input
          type="checkbox"
          role="switch"
          checked={wanted ?? !!game.manual}
          disabled={busy}
          onChange={(e) => {
            setWanted(e.target.checked);
            act({ type: "manual", on: e.target.checked });
          }}
        />
      </label>
      {children}
    </nav>
  );
}
