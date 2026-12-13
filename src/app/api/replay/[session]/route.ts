import { getReplayMeta } from "@/lib/replay";
import { fail, intParam, json } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ session: string }> }) {
  const key = intParam((await ctx.params).session);
  if (!key) return fail(new Error("Invalid session key."), 400);
  try {
    const meta = await getReplayMeta(key);
    return json(meta, 3600);
  } catch (e) {
    return fail(e);
  }
}
