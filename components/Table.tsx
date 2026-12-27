"use client";
import { useEffect, useState, type ReactNode } from "react";
import { actors, canPlay, currentSeries, HIDDEN, other, pegged, seriesCount, taken, toCall, toCount, type Action, type Card, type Game, type Seat } from "@/lib/engine";
import Board from "./Board";
import Hand from "./Hand";
import PlayingCard from "./PlayingCard";

type Props = {
  game: Game;
  /** Whose hand is at the bottom of the screen. */
  me: Seat;
  act: (a: Action) => void;
  busy?: boolean;
  error?: string | null;
  /** One phone shared: cover the hand until the right person taps. */
  shared?: boolean;
  covered?: boolean;
  onUncover?: () => void;
};

export default function Table({ game: g, me, act, busy, error, shared, covered, onUncover }: Props) {
  const [picked, setPicked] = useState<Card[]>([]);
  const them = other(me);
  // The order cards were dragged into, kept until the next deal so the count
  // starts from it. Covers both hands when one phone is shared.
  const [order, setOrder] = useState<Card[]>([]);
  useEffect(() => {
    if (g.phase === "discard") setOrder([]);
  }, [g.phase]);
  const place = (c: Card) => (order.includes(c) ? order.indexOf(c) : 99);
  const arrange = (cards: Card[]) => [...cards].sort((a, b) => place(a) - place(b));
  const mine = arrange(g.hands[me]);
  const myMove = actors(g).includes(me);
  // Ignore picks that no longer apply, such as cards already played.
  const sel = picked.filter((c) => mine.includes(c));
  const their = `${g.names[them]}’s`;
  const cribOwner = g.dealer === me && !shared ? "your" : `${g.names[g.dealer]}’s`;

  const send = (a: Action) => {
    setPicked([]);
    act(a);
  };
  const tap = (c: Card) => {
    if (g.phase === "play") setPicked(sel.includes(c) ? [] : [c]);
    else setPicked(sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c].slice(-2));
  };

  if (g.phase === "cut") return <Cut {...{ g, me, act: send, busy, error, shared }} />;
  if (g.phase === "show" || g.phase === "over") return <Count {...{ g, me, act: send, busy, error, shared, arrange }} />;

  const discarding = g.phase === "discard";
  const series = currentSeries(g);
  const count = seriesCount(series);
  const need = discarding ? 2 : 1;

  let prompt: string;
  if (covered) prompt = "";
  else if (!myMove) prompt = discarding ? `Waiting for ${g.names[them]} to discard` : `${their} turn`;
  else if (discarding) prompt = `Pick two for ${cribOwner} crib`;
  else prompt = shared ? `${g.names[me]}, play a card` : "Your turn, play a card";

  return (
    <main className="table">
      <Board game={g} />

      <section className="opponent" aria-label={`${their} hand`}>
        <span>{g.names[them]}</span>
        <div className="mini">
          {g.hands[them].map((_, i) => (
            <PlayingCard key={i} card={-1} />
          ))}
          {g.hands[them].length === 0 && <em>no cards left</em>}
        </div>
      </section>

      <section className="felt">
        <div className="starter">
          {g.starter === null ? <span className="card back" role="img" aria-label="Deck" /> : <PlayingCard card={g.starter} />}
          <small>{g.starter === null ? "Deck" : "Starter"}</small>
        </div>
        <div className="played">
          <div className="pile">
            {g.pile.map((p, i) => (
              <div key={p.card} className={`laid s${p.seat}`} style={{ zIndex: i }}>
                <PlayingCard card={p.card} dim={i < g.seriesStart} />
              </div>
            ))}
            {!g.pile.length && !discarding && <em>{g.names[g.turn]} leads</em>}
          </div>
        </div>
        <div className="count">
          <b>{discarding ? "–" : count}</b>
          <small>Count</small>
        </div>
      </section>

      {discarding && !g.log.length && !covered ? <p className="events hint">Drag cards to rearrange them.</p> : <Events g={g} />}

      <section className="hand-area">
        {covered ? (
          <button type="button" className="cover" onClick={onUncover}>
            <strong>{g.names[me]}’s turn</strong>
            Tap to see your cards
          </button>
        ) : (
          <>
            <p className="prompt" aria-live="polite">{prompt}</p>
            <Hand className={`hand n${mine.length}`} cards={mine} onReorder={(cards) => setOrder([...cards, ...order.filter((c) => !cards.includes(c))])}>
              {(c) => {
                const blocked = !discarding && !canPlay(g, me, c);
                return (
                  <PlayingCard card={c} onClick={() => tap(c)} raised={sel.includes(c)} dim={blocked} disabled={!myMove || blocked || busy} />
                );
              }}
            </Hand>
            <button
              type="button"
              className="primary"
              disabled={!myMove || sel.length !== need || busy}
              onClick={() => send(discarding ? { type: "discard", cards: sel } : { type: "play", card: sel[0] })}
            >
              {discarding ? "Put in crib" : "Play card"}
            </button>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}

function Events({ g, rows = 2 }: { g: Game; rows?: number }) {
  return (
    <ol className="events" aria-live="polite">
      {g.log.slice(-rows).map((e) => (
        <li key={e.id}>
          <b>{g.names[e.seat]}</b> {e.text}
          {e.pts > 0 && <span className="pts">+{e.pts}</span>}
        </li>
      ))}
    </ol>
  );
}

type PanelProps = { g: Game; me: Seat; act: (a: Action) => void; busy?: boolean; error?: string | null; shared?: boolean };

function Cut({ g, me, act, busy, error, shared }: PanelProps) {
  const done = g.cuts[0] !== null && g.cuts[1] !== null;
  const mine = actors(g).includes(me);
  return (
    <main className="table">
      <Board game={g} />
      <section className="panel">
        <h1>{done ? `${g.names[g.dealer]} ${g.dealer === me && !shared ? "(you) " : ""}deals first` : "Cut for deal"}</h1>
        <p>{done ? "Low card deals and gets the first crib." : "Low card deals. Aces are low."}</p>
        <div className="cuts">
          {([0, 1] as Seat[]).map((s) => (
            <div key={s}>
              {g.cuts[s] === null ? <span className="card back" role="img" aria-label="Not cut yet" /> : <PlayingCard card={g.cuts[s]!} />}
              <small>{g.names[s]}</small>
            </div>
          ))}
        </div>
        <Events g={g} rows={1} />
        <button type="button" className="primary" disabled={!mine || busy} onClick={() => act({ type: done ? "deal" : "cut" })}>
          {mine ? (done ? "Deal" : shared ? `${g.names[me]}, cut` : "Cut the deck") : `Waiting for ${g.names[other(me)]}`}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}

function Count({ g, me, act, busy, error, shared, arrange }: PanelProps & { arrange: (cards: Card[]) => Card[] }) {
  const over = g.phase === "over";
  const waiting = !shared && g.ready[me];
  const next = toCount(g);
  const checking = toCall(g);
  const active = checking ?? next;
  // Whoever has to tap in a number now: the counter, or their opponent for muggins.
  const enterer = checking ? other(checking.seat) : next?.seat;
  const entering = enterer === me;
  const [tally, setTally] = useState(0);
  // Buttons rest briefly when the step changes, so a double tap can't peg the
  // next hand or skip past the result.
  const step = g.shown.filter((h) => h.counted).length * 2 - (checking ? 1 : 0);
  const [restedAt, setRestedAt] = useState(-1);
  useEffect(() => {
    const timer = setTimeout(() => setRestedAt(step), 700);
    return () => clearTimeout(timer);
  }, [step]);
  const resting = restedAt !== step;
  // Dragged order of each row. Separate, because the starter is in all three.
  const [rows, setRows] = useState<Record<number, Card[]>>({});
  let headline = "Count the hands";
  let detail = "";
  if (over) {
    const w = g.winner!;
    const margin = g.scores[w] - g.scores[other(w)];
    const loser = g.scores[other(w)];
    headline = !shared && w === me ? "You win" : `${g.names[w]} wins`;
    detail = `By ${margin}${loser <= 60 ? ", a double skunk" : loser <= 90 ? ", a skunk" : ""}. Games: ${g.names[0]} ${g.wins[0]}, ${g.names[1]} ${g.wins[1]}.`;
  }
  if (entering) detail = "Drag cards to group them as you count.";
  const nextDealer = over ? other(g.winner!) : other(g.dealer);
  return (
    <main className="table">
      <Board game={g} />
      <section className="panel counting">
        <h1>{headline}</h1>
        {detail && <p>{detail}</p>}
        <Events g={g} rows={over ? 2 : 1} />
        {g.shown.map((h, row) => (
          <article key={`${h.seat}${h.crib}`} className={h.counted ? "" : "uncounted"}>
            <header>
              <h2>
                {g.names[h.seat]}
                {h.crib ? "’s crib" : ""}
              </h2>
              <b>{h.counted ? pegged(h) : over ? "Not counted" : ""}</b>
            </header>
            {h.crib && h.claim === null && h !== next && !over ? (
              <div className="shown">
                {h.cards.map((_, i) => (
                  <PlayingCard key={i} card={HIDDEN} />
                ))}
              </div>
            ) : (
              <Hand
                className="shown"
                focusable
                cards={rows[row] ?? [...arrange(h.cards), g.starter!]}
                onReorder={(cards) => setRows({ ...rows, [row]: cards })}
              >
                {(c) => (
                  <>
                    <PlayingCard card={c} />
                    {c === g.starter && <small>Starter</small>}
                  </>
                )}
              </Hand>
            )}
            {h.claim === null && !over ? (
              h !== next ? null : entering ? (
                <Tally value={tally} onChange={setTally} busy={busy}>
                  {shared ? `${g.names[me]}, count` : "Count"} {h.crib ? "the crib" : "your hand"}
                </Tally>
              ) : (
                <p className="lines">{g.names[h.seat]} is counting</p>
              )
            ) : h === checking ? (
              <>
                <p>Counted {h.claim}</p>
                {entering ? (
                  <Tally value={tally} onChange={setTally} busy={busy}>
                    {shared ? `${g.names[me]}, did` : "Did"} {g.names[h.seat]} miss any?
                  </Tally>
                ) : (
                  <p className="lines">{g.names[other(h.seat)]} is checking for missed points</p>
                )}
              </>
            ) : (
              <>
                {typeof h.claim === "number" && h.claim !== h.pts && (
                  <p>{h.claim < h.pts ? `Counted ${h.claim}, missed ${h.pts - h.claim}` : `Counted ${h.claim}, but it’s worth ${h.pts}`}</p>
                )}
                {!!h.call && (
                  <p>
                    {g.names[other(h.seat)]} called muggins{taken(h) ? "" : ", but nothing was missed"}
                    {taken(h) > 0 && <b className="pts">+{taken(h)}</b>}
                  </p>
                )}
                <p className="lines">
                  {h.lines.length ? h.lines.map((l) => <span key={l.label}>{l.label} <b className="pts">+{l.pts}</b></span>) : <span>No points</span>}
                </p>
              </>
            )}
          </article>
        ))}
        <div className="bar">
          {active && entering ? (
            <button
              type="button"
              className="primary small"
              disabled={busy || resting}
              onClick={() => {
                act({ type: checking ? "call" : "count", pts: tally });
                setTally(0);
              }}
            >
              {checking ? (tally ? `Muggins ${tally}` : "None missed") : `Peg ${tally}`}
            </button>
          ) : (
            <button type="button" className="primary" disabled={!!active || waiting || busy || resting} onClick={() => act({ type: "ready" })}>
              {active ? `Waiting for ${g.names[enterer!]}` : waiting ? `Waiting for ${g.names[other(me)]}` : over ? "Play again" : shared ? `${g.names[nextDealer]} deals next` : "Next deal"}
            </button>
          )}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}

function Tally({ value, onChange, busy, children }: { value: number; onChange: (n: number) => void; busy?: boolean; children: ReactNode }) {
  return (
    <div className="tally">
      <p>
        <span>{children}</span>
        <output>{value}</output>
      </p>
      <div>
        {[-1, 1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" disabled={busy} onClick={() => onChange(Math.max(0, Math.min(29, value + n)))} aria-label={n < 0 ? "Take off 1" : `Add ${n}`}>
            {n < 0 ? "-1" : `+${n}`}
          </button>
        ))}
      </div>
    </div>
  );
}
