import { applyAction, newGame, randomInt, RuleError, viewFor, type Action, type Game, type Seat } from "./engine";
import { createRoom, readRoom, StoreMissing, swapRoom, type Room } from "./store";

export type RoomView = { v: number; seat: Seat; names: [string, string | null]; game: Game | null };

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// No vowels or look-alikes, so codes read aloud cleanly and never spell words.
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
const newCode = () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

export const cleanName = (raw: unknown) => {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, 14) : "";
  if (!name) throw new HttpError(400, "Enter your name first.");
  return name;
};

const normal = (code: string) => {
  const c = code.toUpperCase();
  if (!/^[A-Z]{5}$/.test(c)) throw new HttpError(404, "No game with that code.");
  return c;
};

async function load(code: string): Promise<Room> {
  const room = await readRoom(code);
  if (!room) throw new HttpError(404, "No game with that code.");
  return room;
}

function seatOf(room: Room, token: string | null): Seat {
  if (token && token === room.tokens[0]) return 0;
  if (token && token === room.tokens[1]) return 1;
  throw new HttpError(403, room.tokens[1] ? "This game already has two players." : "Join this game first.");
}

const view = (room: Room, seat: Seat): RoomView => ({
  v: room.v,
  seat,
  names: room.names,
  game: room.game && viewFor(room.game, seat),
});

export async function create(name: unknown) {
  const token = crypto.randomUUID();
  const room: Room = { v: 1, names: [cleanName(name), null], tokens: [token, null], game: null };
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    if (await createRoom(code, room)) return { code, token };
  }
  throw new HttpError(503, "Couldn't start a game. Try again.");
}

export async function join(rawCode: string, rawName: unknown) {
  const code = normal(rawCode);
  const name = cleanName(rawName);
  const room = await load(code);
  if (room.tokens[1]) throw new HttpError(409, "This game already has two players.");
  const token = crypto.randomUUID();
  const next: Room = {
    v: room.v + 1,
    names: [room.names[0], name],
    tokens: [room.tokens[0], token],
    game: newGame([room.names[0], name]),
  };
  if (!(await swapRoom(code, room, next))) throw new HttpError(409, "This game already has two players.");
  return { code, token };
}

export async function look(rawCode: string, token: string | null, since: number): Promise<RoomView | null> {
  const room = await load(normal(rawCode));
  const seat = seatOf(room, token);
  return room.v === since ? null : view(room, seat);
}

export async function act(rawCode: string, token: string | null, action: Action): Promise<RoomView> {
  const code = normal(rawCode);
  // Both players can act at once while discarding, so retry on a lost race.
  // The rules are rechecked against fresh state each time.
  for (let i = 0; i < 4; i++) {
    const room = await load(code);
    const seat = seatOf(room, token);
    if (!room.game) throw new HttpError(409, "Waiting for the other player to join.");
    const next: Room = { ...room, v: room.v + 1, game: applyAction(room.game, seat, action) };
    if (await swapRoom(code, room, next)) return view(next, seat);
  }
  throw new HttpError(503, "Couldn't save that move. Try again.");
}

export async function respond(work: () => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    const body = await work();
    return body === null ? new Response(null, { status: 204, headers }) : Response.json(body, { headers });
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status, headers });
    if (e instanceof RuleError) return Response.json({ error: e.message }, { status: 409, headers });
    if (e instanceof SyntaxError) return Response.json({ error: "Bad request." }, { status: 400, headers });
    if (e instanceof StoreMissing)
      return Response.json(
        { error: "Two-phone games aren't set up yet: this site needs a Redis store connected in Vercel. One-phone games work now." },
        { status: 503, headers },
      );
    console.error(e);
    return Response.json({ error: "Something went wrong on the server. Try again." }, { status: 500, headers });
  }
}
