import { getLapTrace } from "@/lib/telemetry";
import { fail, intParam, json } from "@/lib/http";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const key = intParam(sp.get("session_key"));
  const driver = intParam(sp.get("driver"));
  const lap = intParam(sp.get("lap")) ?? undefined;
  if (!key || !driver) return fail(new Error("session_key and driver are required."), 400);
  try {
    return json(await getLapTrace(key, driver, lap), 3600);
  } catch (e) {
    return fail(e);
  }
}
