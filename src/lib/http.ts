import "server-only";
import { NextResponse } from "next/server";

export function json(data: unknown, maxAge = 60) {
  return NextResponse.json(data, {
    headers: { "cache-control": `public, max-age=${maxAge}, stale-while-revalidate=${maxAge * 4}` },
  });
}

export function fail(error: unknown, status = 502) {
  const message = error instanceof Error ? error.message : "Upstream data source failed.";
  console.error("[api]", message);
  return NextResponse.json({ error: message }, { status });
}

export const intParam = (v: string | null | undefined) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
