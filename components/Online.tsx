"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { actors, type Action } from "@/lib/engine";
import { api, ApiError, device, type SavedRoom } from "@/lib/device";
import type { RoomView } from "@/lib/rooms";
import Footer from "./Footer";
import Table from "./Table";

export default function Online({ code }: { code: string }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [room, setRoom] = useState<RoomView | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [gone, setGone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const version = useRef(0);

  useEffect(() => {
    setName(device.name());
    setToken(device.roomFor(code)?.token ?? null);
  }, [code]);

  // Replies can arrive out of order; never step backwards.
  const accept = useCallback((r: RoomView | null) => {
    if (r && r.v > version.current) {
      version.current = r.v;
      setRoom(r);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let lastChange = Date.now();

    const poll = async () => {
      clearTimeout(timer);
      if (stop || running || document.hidden) return;
      running = true;
      try {
        const r = await api<RoomView>(`/api/games/${code}?since=${version.current}`, undefined, token);
        if (stop) return;
        if (r) lastChange = Date.now();
        accept(r);
        setOffline(false);
      } catch (e) {
        if (stop) return;
        const status = (e as ApiError).status;
        if (status === 404 || status === 403) return setGone((e as Error).message);
        setOffline(true);
      } finally {
        running = false;
      }
      // Ease off when nobody has moved for a few minutes.
      if (!stop) timer = setTimeout(poll, Date.now() - lastChange > 180_000 ? 6000 : 1500);
    };
    const wake = () => {
      if (!document.hidden) {
        lastChange = Date.now();
        poll();
      }
    };
    poll();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [token, code, accept]);

  const game = room?.game;
  const myTurn = !!game && actors(game).includes(room.seat);
  useEffect(() => {
    document.title = myTurn ? "Your turn · Cribbage" : "Cribbage";
  }, [myTurn]);

  async function act(action: Action) {
    setBusy(true);
    setError(null);
    try {
      accept(await api<RoomView>(`/api/games/${code}`, { action }, token!));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const r = (await api<SavedRoom>(`/api/games/${code}`, { join: name }))!;
      device.setName(name.trim());
      device.setRoom(r);
      setToken(r.token);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function invite() {
    const url = `${location.origin}/g/${code}`;
    if (navigator.share) {
      // Closing the share sheet rejects too; the code is still on screen.
      await navigator.share({ title: "Cribbage", text: `Join my cribbage game: ${code}`, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setError(null);
      setCopied(true);
    } catch {
      setError("Couldn’t copy the link. Read out the code instead.");
    }
  }

  if (token === undefined) return null;

  if (gone)
    return (
      <main className="home">
        <h1>Can’t open this game</h1>
        <p>{gone}</p>
        <a className="secondary" href="/">Home</a>
      </main>
    );

  if (token === null)
    return (
      <main className="home">
        <h1>Join game {code}</h1>
        <form
          className="block"
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <label>
            Your name
            <input value={name} maxLength={14} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
          </label>
          <button className="primary" disabled={busy}>Join game</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <a className="quiet" href="/">Home</a>
      </main>
    );

  if (!room)
    return (
      <main className="home">
        <p>{offline ? "No connection. Still trying." : "Opening game"}</p>
      </main>
    );

  if (!game)
    return (
      <main className="home">
        <h1>Waiting for player two</h1>
        <p>Send the link, or read out this code. The game starts as soon as they join.</p>
        <p className="code">{code}</p>
        <button type="button" className="primary" onClick={invite}>{copied ? "Link copied" : "Send link"}</button>
        {error && <p className="error" role="alert">{error}</p>}
        <a className="quiet" href="/">Home</a>
      </main>
    );

  return (
    <>
      <Table game={game} me={room.seat} act={act} busy={busy} error={offline ? "No connection. Reconnecting." : error} />
      <Footer game={game} act={act} busy={busy}>
        <span>Game {code}</span>
      </Footer>
    </>
  );
}
