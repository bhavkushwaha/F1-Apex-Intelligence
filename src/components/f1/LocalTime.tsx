"use client";
import { useEffect, useState } from "react";

/** Renders a UTC instant in the visitor's own time zone (after hydration). */
export function LocalTime({ iso, opts }: { iso: string; opts?: Intl.DateTimeFormatOptions }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    setText(new Date(iso).toLocaleString(undefined, opts || { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }));
  }, [iso, opts]);
  return <time dateTime={iso} suppressHydrationWarning>{text ?? new Date(iso).toUTCString().slice(0, 22)}</time>;
}
