import { getReplayChunk } from "@/lib/replay";
import { fail, intParam, json } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ session: string; i: string }> }) {
  const p = await ctx.params;
  const key = intParam(p.session);
  const i = Number(p.i);
  if (!key || !Number.isInteger(i) || i < 0 || i > 400) return fail(new Error("Invalid chunk."), 400);
  try {
    return json(await getReplayChunk(key, i), 86400);
  } catch (e) {
    return fail(e);
  }
}
