import { getSessionDrivers } from "@/lib/telemetry";
import { fail, intParam, json } from "@/lib/http";

export async function GET(req: Request) {
  const key = intParam(new URL(req.url).searchParams.get("session_key"));
  if (!key) return fail(new Error("session_key is required."), 400);
  try {
    return json(await getSessionDrivers(key), 600);
  } catch (e) {
    return fail(e);
  }
}
