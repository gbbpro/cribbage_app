"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, device, type SavedRoom } from "@/lib/device";
import type { Game } from "@/lib/engine";
import Settings from "@/components/Settings";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [room, setRoom] = useState<SavedRoom | null>(null);
  const [local, setLocal] = useState<Game | null>(null);
  const [cpu, setCpu] = useState<Game | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(device.name());
    setRoom(device.room());
    setLocal(device.local<Game>());
    setCpu(device.cpu<Game>());
  }, []);

  async function enter(path: string, body: unknown) {
    if (!name.trim()) return setError("Enter your name first.");
    setBusy(true);
    setError(null);
    device.setName(name.trim());
    try {
      const r = (await api<SavedRoom>(path, body))!;
      device.setRoom(r);
      router.push(`/g/${r.code}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  function joinGame() {
    if (code.length !== 5) return setError("Game codes are five letters.");
    // Already in this game on this phone: go back to your own seat.
    if (device.roomFor(code)) return router.push(`/g/${code}`);
    enter(`/api/games/${code}`, { join: name });
  }

  return (
    <main className="home">
      <h1>Cribbage</h1>
      <p>Two players, first to 121.</p>

      {room && <a className="resume" href={`/g/${room.code}`}>Back to game {room.code}</a>}

      <section className="block">
        <h2>Two phones</h2>
        <label>
          Your name
          <input value={name} maxLength={14} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="button" className="primary" disabled={busy} onClick={() => enter("/api/games", { name })}>
          Start a game
        </button>
        <form
          className="join"
          onSubmit={(e) => {
            e.preventDefault();
            joinGame();
          }}
        >
          <label>
            Or join with a code
            <input
              value={code}
              maxLength={5}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
            />
          </label>
          <button className="secondary" disabled={busy}>Join</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <section className="block">
        <h2>One phone</h2>
        <p>Pass it back and forth. Works with no signal once you’ve opened this page online.</p>
        {/* A full page load, so the offline copy is used when there is no signal. */}
        <a className="secondary" href="/local">
          {local ? `Continue ${local.names[0]} ${local.scores[0]}, ${local.names[1]} ${local.scores[1]}` : "Play on this phone"}
        </a>
      </section>

      <section className="block">
        <h2>Against the computer</h2>
        <p>Also works with no signal.</p>
        <a className="secondary" href="/cpu" onClick={() => name.trim() && device.setName(name.trim())}>
          {cpu ? `Continue, you ${cpu.scores[0]}, computer ${cpu.scores[1]}` : "Play the computer"}
        </a>
      </section>

      <Settings className="quiet" />
    </main>
  );
}
