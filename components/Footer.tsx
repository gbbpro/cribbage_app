import type { Action, Game } from "@/lib/engine";
import Settings from "./Settings";

type Props = { game: Game; act: (a: Action) => void; busy?: boolean; children: React.ReactNode };

export default function Footer({ game, act, busy, children }: Props) {
  return (
    <nav className="footer">
      <a href="/">Home</a>
      <Settings rules={{ game, act, busy }} />
      {children}
    </nav>
  );
}
