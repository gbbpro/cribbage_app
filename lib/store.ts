import { createClient } from "redis";
import type { Game } from "./engine";

export type Room = {
  v: number;
  names: [string, string | null];
  tokens: [string, string | null];
  game: Game | null;
};

const URL_ = process.env.CRIBBAGE_STORAGE_REDIS_URL || process.env.REDIS_URL;
const TTL = 60 * 60 * 24 * 90;

export class StoreMissing extends Error {}

// Local development only. Serverless instances don't share memory, so this
// must never be used on Vercel.
const memory: Map<string, string> = ((globalThis as Record<string, unknown>).__rooms ??= new Map()) as Map<string, string>;
const useMemory = !URL_ && !process.env.VERCEL;

const connect = (url: string) => {
  const client = createClient({ url, socket: { connectTimeout: 5000 } });
  // Without a listener, a dropped idle connection would crash the process.
  // The client reconnects by itself.
  client.on("error", (e) => console.error("Redis:", e.message));
  return client.connect();
};

// One connection per server instance, shared by its requests.
let connection: ReturnType<typeof connect> | undefined;

async function redis(cmd: (string | number)[]): Promise<unknown> {
  if (!URL_) throw new StoreMissing();
  connection ??= connect(URL_).catch((e) => {
    connection = undefined; // try afresh on the next request
    throw e;
  });
  return (await connection).sendCommand(cmd.map(String));
}

const key = (code: string) => `cribbage:${code}`;

export async function readRoom(code: string): Promise<Room | null> {
  const raw = useMemory ? memory.get(code) : ((await redis(["GET", key(code)])) as string | null);
  return raw ? (JSON.parse(raw) as Room) : null;
}

export async function createRoom(code: string, room: Room): Promise<boolean> {
  const raw = JSON.stringify(room);
  if (useMemory) {
    if (memory.has(code)) return false;
    memory.set(code, raw);
    return true;
  }
  return (await redis(["SET", key(code), raw, "NX", "EX", TTL])) === "OK";
}

const SWAP = `
local cur = redis.call('GET', KEYS[1])
if not cur or cjson.decode(cur).v ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
return 1`;

/** Save only if nobody else saved since `prev` was read. */
export async function swapRoom(code: string, prev: Room, next: Room): Promise<boolean> {
  const raw = JSON.stringify(next);
  if (useMemory) {
    const cur = memory.get(code);
    if (!cur || (JSON.parse(cur) as Room).v !== prev.v) return false;
    memory.set(code, raw);
    return true;
  }
  return (await redis(["EVAL", SWAP, 1, key(code), prev.v, raw, TTL])) === 1;
}
