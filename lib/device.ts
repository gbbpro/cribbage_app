// Things this phone remembers.
const read = <T,>(k: string): T | null => {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};
/** False if it could not be saved. */
const write = (k: string, v: unknown): boolean => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    // Private browsing or full storage: the game still works, it just won't be remembered.
    return false;
  }
};

export type SavedRoom = { code: string; token: string };

export const device = {
  name: () => read<string>("name") ?? "",
  setName: (n: string) => write("name", n),
  room: () => read<SavedRoom>("room"),
  roomFor: (code: string) => read<SavedRoom>(`room:${code}`),
  setRoom: (r: SavedRoom) => {
    write("room", r);
    write(`room:${r.code}`, r);
  },
  back: () => read<string>("card-back") ?? "dog",
  setBack: (id: string) => write("card-back", id),
  board: () => read<string>("board") ?? "maple",
  setBoard: (id: string) => write("board", id),
  track: () => read<string>("track") ?? "winding",
  setTrack: (id: string) => write("track", id),
  photo: () => read<string>("card-photo"),
  setPhoto: (image: string) => write("card-photo", image),
  local: <T,>() => read<T>("local-game"),
  setLocal: (g: unknown) => write("local-game", g),
  cpu: <T,>() => read<T>("cpu-game"),
  setCpu: (g: unknown) => write("cpu-game", g),
};

export async function api<T>(path: string, body?: unknown, token?: string): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { "x-player": token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new ApiError(0, "No connection. Check your signal and try again.");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new ApiError(res.status, data?.error ?? "Something went wrong. Try again.");
  return data as T;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
