"use client";
import { useEffect, useState } from "react";

export function Countdown({ iso, className = "", caption }: { iso: string; className?: string; caption?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (now == null) return <div className={`h-9 ${className}`} />;
  const diff = Math.max(0, new Date(iso).getTime() - now);
  const parts = [
    ["days", Math.floor(diff / 86_400_000)],
    ["hrs", Math.floor((diff % 86_400_000) / 3_600_000)],
    ["min", Math.floor((diff % 3_600_000) / 60_000)],
    ["sec", Math.floor((diff % 60_000) / 1000)],
  ] as const;
  return (
    <div className={`flex gap-3 ${className}`} aria-label="Time until lights out">
      {parts.map(([label, v]) => (
        <div key={label}>
          <div className="display num text-2xl font-bold" style={{ fontWeight: 700 }}>{String(v).padStart(2, "0")}</div>
          <div className="text-[10px] text-mute">{label}</div>
        </div>
      ))}
      <div className="self-center text-xs text-ink-2">{caption ?? `to lights out, ${new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })} your time`}</div>
    </div>
  );
}
