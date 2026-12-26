import type { Game } from "./engine";

export type Room = {
  v: number;
  names: [string, string | null];
  tokens: [string, string | null];
  game: Game | null;
};

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 60 * 60 * 24 * 90;

export class StoreMissing extends Error {}

// Local development only. Serverless instances don't share memory, so this
// must never be used on Vercel.
const memory: Map<string, string> = ((globalThis as Record<string, unknown>).__rooms ??= new Map()) as Map<string, string>;
const useMemory = !URL_ && !process.env.VERCEL;

async function redis(cmd: (string | number)[]): Promise<unknown> {
  if (!URL_ || !TOKEN) throw new StoreMissing();
  const res = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  const body = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || body.error) throw new Error(`Redis: ${body.error ?? res.status}`);
  return body.result;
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
