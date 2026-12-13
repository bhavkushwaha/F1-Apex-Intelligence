import type { Outline } from "@/lib/circuits";

export function CircuitThumb({ outline, color = "var(--color-ink-2)", size = 64, className = "" }: { outline: Outline | null; color?: string; size?: number; className?: string }) {
  if (!outline) {
    return <div className={`grid place-items-center rounded bg-panel-2 text-[10px] text-mute ${className}`} style={{ width: size, height: size }}>no map</div>;
  }
  const d = `M${outline.points.map((p) => p.join(",")).join("L")}Z`;
  return (
    <svg viewBox="-40 -40 1080 1080" width={size} height={size} className={className} aria-label={`${outline.name} layout`} role="img">
      <path d={d} fill="none" stroke={color} strokeWidth={34} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
