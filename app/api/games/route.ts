import { create, respond } from "@/lib/rooms";

export const POST = (req: Request) => respond(async () => create((await req.json())?.name));
