import { act, HttpError, join, look, respond } from "@/lib/rooms";

type Ctx = { params: Promise<{ code: string }> };

export const GET = (req: Request, { params }: Ctx) =>
  respond(async () =>
    look((await params).code, req.headers.get("x-player"), Number(new URL(req.url).searchParams.get("since") ?? 0)),
  );

/** { join: name } takes the open seat; { action } makes a move. */
export const POST = (req: Request, { params }: Ctx) =>
  respond(async () => {
    const { code } = await params;
    const body = await req.json();
    if (body && "join" in body) return join(code, body.join);
    if (!body?.action || typeof body.action !== "object") throw new HttpError(400, "Bad request.");
    return act(code, req.headers.get("x-player"), body.action);
  });
